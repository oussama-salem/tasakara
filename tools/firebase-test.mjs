// Intentionally hardwired to localhost and a demo project.
import { initializeApp, deleteApp } from "firebase/app";
import {
  getAuth,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  updatePassword,
  reauthenticateWithCredential,
  EmailAuthProvider,
  deleteUser,
} from "firebase/auth";
import {
  getDatabase,
  connectDatabaseEmulator,
  ref,
  update,
  get,
  set,
  remove,
  goOffline,
  goOnline,
} from "firebase/database";
import { setLogLevel } from "firebase/app";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
setLogLevel("silent");
const app = initializeApp({
  projectId: "demo-tasakara",
  apiKey: "demo-only",
  databaseURL: "https://demo-tasakara-default-rtdb.firebaseio.com",
});
const auth = getAuth(app);
connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
const db = getDatabase(app);
connectDatabaseEmulator(db, "127.0.0.1", 9000);
const email = randomUUID() + "@example.test",
  pw = "Test9" + randomUUID();
let count = 0;
const pass = (label) => console.log(++count, "PASS", label);
async function denied(label, fn, match = /permission.denied/i) {
  await assert.rejects(fn, match);
  pass(label);
}
const timeout = setTimeout(() => {
  console.error("Emulator timeout");
  process.exit(2);
}, 90000);
try {
  await denied("unauthenticated read", () => get(ref(db, "users/fake")));
  await denied("unauthenticated write", () =>
    set(ref(db, "users/fake/settings/theme"), "sunset"),
  );
  await denied(
    "invalid registration",
    () => createUserWithEmailAndPassword(auth, "bad", pw),
    /invalid-email/,
  );
  const { user } = await createUserWithEmailAndPassword(auth, email, pw);
  pass("registration");
  const uid = user.uid;
  const target = (p = "") => ref(db, "users/" + uid + "/" + p);
  const profile = { username: "Synthetic", gender: "female", email };
  await update(target(), {
    profile,
    settings: {
      remindersEnabled: false,
      theme: "sunset",
      defaultPriority: "medium",
      showPeriod: true,
    },
  });
  pass("profile and settings");
  await signOut(auth);
  assert.equal(auth.currentUser, null);
  pass("logout");
  await denied(
    "duplicate registration",
    () => createUserWithEmailAndPassword(auth, email, pw),
    /email-already-in-use/,
  );
  await denied(
    "invalid password",
    () => signInWithEmailAndPassword(auth, email, pw + "1"),
    /wrong-password|invalid-credential/,
  );
  await sendPasswordResetEmail(auth, email);
  pass("password reset request");
  await signInWithEmailAndPassword(auth, email, pw);
  pass("login");
  const now = Date.now(),
    task = {
      id: "id1",
      title: "Plan",
      completed: false,
      date: "2028-02-29",
      time: "09:15",
      priority: "high",
      updatedAt: now,
      createdAt: now,
      reminderAt: now + 60000,
      source: "manual",
      checklist: [{ label: "Notes", done: false }],
      repeat: "weekly",
      reminderMinutes: 30,
      description: "Hello",
      category: "Study",
    };
  const reminder = {
    id: "id1",
    taskId: "id1",
    title: "Plan",
    triggerAt: task.reminderAt,
    createdAt: now,
  };
  await update(target(), { "tasks/id1": task, "reminders/id1": reminder });
  pass("atomic task + reminder");
  for (const [label, path, value] of [
    ["invalid date", "tasks/id1/date", "2026-02-29"],
    ["invalid time", "tasks/id1/time", "25:90"],
    ["invalid ID", "tasks/id1/id", "no"],
    ["unknown field", "tasks/id1/unexpected", 1],
    ["unknown collection", "other/data", 1],
    ["invalid profile", "profile/gender", "x"],
    ["invalid settings", "settings/theme", "unlisted"],
    ["invalid timer", "pomodoro/settings/workMinutes", 0],
    ["invalid cycle", "period/cycleLength", 60],
    [
      "invalid record",
      "period/startDates/bad",
      { date: "2026-01-01", timestamp: now },
    ],
    ["invalid reminder", "reminders/id1/triggerAt", 1],
    ["invalid timestamp", "tasks/id1/createdAt", -1],
    ["invalid checklist", "tasks/id1/checklist/0/done", "yes"],
    ["completed with alert", "tasks/id1/completed", true],
  ])
    await denied(label, () => set(target(path), value));
  await update(target(), {
    "tasks/id1": { ...task, completed: true, reminderAt: null },
    "reminders/id1": null,
  });
  pass("atomic completion");
  await update(target(), {
    "period/startDates/2024-02-29": {
      date: "2024-02-29",
      timestamp: now,
      durationDays: 5,
    },
    "period/cycleLength": 30,
  });
  pass("period history");
  const workouts = {};
  for (const date of ["2028-03-06", "2028-03-08", "2028-03-10"]) {
    const id = "gym-" + date;
    workouts["tasks/" + id] = {
      ...task,
      id,
      date,
      title: "Gym · Squat & push",
      category: "Gym",
      repeat: "none",
      checklist: Array.from({ length: 7 }, (_, i) => ({
        label: "Exercise " + i,
        done: false,
      })),
    };
    workouts["reminders/" + id] = {
      ...reminder,
      id,
      taskId: id,
      title: "Gym · Squat & push",
    };
  }
  await update(target(), workouts);
  assert.equal((await get(target("tasks/gym-2028-03-06/checklist"))).size, 7);
  pass("atomic three-workout plan and reminders");
  await set(target("tasks/gym-2028-03-06/checklist/1/done"), true);
  pass("workout progress");
  await denied("unknown cycle setting", () =>
    set(target("settings/privateReminders"), true),
  );
  await denied("invalid tracker visibility", () =>
    set(target("settings/showPeriod"), "yes"),
  );
  // Seed a pre-update fixture with the local emulator's admin interface.
  // This URL and the synthetic namespace never point at a live database.
  const key = "-NsyntheticPushId001";
  const seed = await fetch(
    "http://127.0.0.1:9000/users/" +
      uid +
      "/period/startDates/" +
      key +
      ".json?ns=demo-tasakara-default-rtdb",
    {
      method: "PUT",
      headers: {
        Authorization: "Bearer owner",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        date: "2024-01-31",
        timestamp: now,
        durationDays: 4,
      }),
    },
  );
  assert.equal(seed.ok, true);
  assert.equal(
    (await get(target("period/startDates/" + key + "/date"))).val(),
    "2024-01-31",
  );
  pass("existing push-ID period is readable");
  await update(target(), {
    ["period/startDates/" + key]: null,
    "period/startDates/2024-02-01": {
      date: "2024-02-01",
      timestamp: now,
      durationDays: 5,
    },
  });
  assert.equal((await get(target("period/startDates/" + key))).exists(), false);
  pass("move legacy period to date key");
  await set(target("tasks/-NsyntheticPushId002"), {
    ...task,
    id: "-NsyntheticPushId002",
    source: "chatbot",
    reminderNotificationId: "old-device",
  });
  pass("legacy task fields retained");
  await remove(target("period"));
  assert.equal((await get(target("period"))).exists(), false);
  pass("reset cycle history");
  const session = {
    id: "s1",
    type: "work",
    durationSeconds: 300,
    startedAt: now - 3e5,
    completedAt: now,
  };
  goOffline(db);
  const write = set(target("pomodoro/sessions/s1"), session);
  goOnline(db);
  await write;
  await set(target("pomodoro/sessions/s1"), session);
  assert.equal((await get(target("pomodoro/sessions"))).size, 1);
  pass("offline replay after reconnect");
  await remove(target("tasks/id1"));
  assert(!(await get(target("tasks/id1"))).exists());
  pass("delete");
  await reauthenticateWithCredential(
    auth.currentUser,
    EmailAuthProvider.credential(email, pw),
  );
  await updatePassword(auth.currentUser, pw + "Z");
  pass("change password");
  await signOut(auth);
  await createUserWithEmailAndPassword(
    auth,
    randomUUID() + "@example.test",
    pw,
  );
  pass("account switch");
  await denied("cross-user read", () => get(target()));
  await denied("cross-user write", () => update(target(), { profile }));
  await deleteUser(auth.currentUser);
  await signInWithEmailAndPassword(auth, email, pw + "Z");
  await remove(target());
  await deleteUser(auth.currentUser);
  pass("delete synthetic account");
  console.log(count + " checks passed");
} catch (e) {
  console.error("Check " + (count + 1) + " failed", e.code ?? e.name);
  process.exitCode = 1;
} finally {
  clearTimeout(timeout);
  await deleteApp(app);
}
