import { deviceDefaults } from "../services/settingsService";
import {
  createContext,
  PropsWithChildren,
  useEffect,
  useContext,
  useMemo,
  useSyncExternalStore,
} from "react";
import { ActivityIndicator, AppState, Button, Text, View } from "react-native";
import { onValue, ref, update, type Unsubscribe } from "firebase/database";
import { getRandomBytes } from "expo-crypto";
import { bytesToHex } from "@noble/ciphers/utils";
import { auth, database } from "../config/firebase";
import {
  emptySnapshot,
  enqueue,
  mergeRemote,
  Patch,
  Snapshot,
  Records,
} from "../services/planner";
import { readPrivate, writePrivate, removePrivate } from "../services/storage";
import { defaultPomodoroSettings } from "../services/pomodoroService";
import { advance, idle, Timer } from "../utils/timer";
import { useAuth } from "./AuthContext";

export const newId = () => bytesToHex(getRandomBytes(12));
export const cachePath = (uid: string) => "@taskara/planner/v1/" + uid;
class Planner {
  private state: Snapshot;
  private operations = Promise.resolve();
  private sending = false;
  private active = true;
  private listeners = new Set<() => void>();
  private subscriptions: Unsubscribe[] = [];
  connected = false;
  failed = false;
  ready = false;
  storageError = false;
  version = 0;
  constructor(
    readonly uid: string,
    readonly local: boolean,
  ) {
    this.state = emptySnapshot(local);
  }
  get current() {
    return this.state;
  }
  get settings() {
    return {
      ...defaultPomodoroSettings,
      ...this.state.data.pomodoro?.settings,
    };
  }
  get timer() {
    const t = this.state.timer;
    return t && t.phase !== "idle"
      ? t
      : idle(this.settings, t?.mode, t?.cycles);
  }
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  getVersion = () => this.version;
  private notify() {
    this.version++;
    this.listeners.forEach((fn) => fn());
  }
  private fail = () => {
    if (this.active) {
      this.failed = true;
      this.notify();
    }
  };
  // One ordered write stream per account. Publish the result only after local commit.
  persist = (change: (s: Snapshot) => Snapshot) => {
    const op = this.operations.then(async () => {
      if (!this.active || !this.ready)
        throw Error("The planner is unavailable. Reopen the app.");
      const next = change(this.state);
      if (next === this.state) return;
      try {
        await writePrivate(cachePath(this.uid), JSON.stringify(next));
      } catch {
        this.storageError = true;
        this.notify();
        throw Error("Could not save. Check available storage.");
      }
      this.state = next;
      this.storageError = false;
      this.notify();
    });
    this.operations = op.catch(() => {});
    return op;
  };
  patch = async (change: Patch | ((data: Records) => Patch)) => {
    await this.persist((s) =>
      enqueue(
        s,
        typeof change === "function" ? change(s.data) : change,
        this.local,
      ),
    );
    void this.flush();
  };
  private flush = async () => {
    if (
      this.sending ||
      this.failed ||
      !this.active ||
      !this.connected ||
      this.local
    )
      return;
    this.sending = true;
    try {
      while (
        this.active &&
        this.connected &&
        this.state.pending.length &&
        auth.currentUser?.uid === this.uid
      ) {
        const first = this.state.pending[0];
        await update(ref(database, "users/" + this.uid), first);
        await this.persist((s) => ({ ...s, pending: s.pending.slice(1) }));
      }
    } catch {
      this.fail();
    } finally {
      this.sending = false;
    }
  };
  retry = () => {
    this.failed = false;
    this.notify();
    void this.flush();
  };
  async clear() {
    await this.operations;
    if (this.state.pending.length)
      throw Error("Sync your pending changes first.");
    this.close();
    await removePrivate(cachePath(this.uid));
  }
  async load() {
    this.active = true;
    try {
      const saved = await readPrivate(cachePath(this.uid));
      if (!this.active) return;
      if (saved) {
        const parsed: Snapshot = JSON.parse(saved);
        this.state = {
          ...parsed,
          device: { ...deviceDefaults, ...parsed.device },
        };
      }
      this.ready = true;
      this.storageError = false;
      this.notify();
      if (this.local) return;
      this.subscriptions.push(
        onValue(ref(database, ".info/connected"), (s) => {
          this.connected = s.val() === true;
          this.notify();
          if (this.connected) this.retry();
        }),
        onValue(
          ref(database, "users/" + this.uid),
          (s) => {
            const { tasks, settings, profile, pomodoro, period } =
              s.val() ?? {};
            void this.persist((prev) =>
              mergeRemote(prev, { tasks, settings, profile, pomodoro, period }),
            ).catch(this.fail);
          },
          this.fail,
        ),
      );
    } catch {
      this.storageError = true;
      this.notify();
    }
  }
  close() {
    this.active = false;
    this.subscriptions.forEach((stop) => stop());
    this.subscriptions = [];
  }
  setTimer = (fn: (t: Timer) => Timer) =>
    this.persist((s) => ({ ...s, timer: fn(this.timer) }));
  finish = () =>
    this.persist((s) => {
      const result = advance(this.timer, this.settings, Date.now(), newId());
      if (!result) return s;
      const { session, timer } = result;
      return {
        ...enqueue(
          s,
          { ["pomodoro/sessions/" + session.id]: session },
          this.local,
        ),
        timer,
      };
    })
      .then(() => this.flush())
      .catch(this.fail);
}
const Context = createContext<Planner | null>(null);
export function usePlanner() {
  const store = useContext(Context);
  if (!store) throw Error("Missing planner");
  useSyncExternalStore(store.subscribe, store.getVersion);
  return store;
}
function Clock() {
  const store = usePlanner();
  const { deadline, phase } = store.timer;
  useEffect(() => {
    if (phase !== "running") return;
    const check = () => {
      if (Date.now() >= deadline) void store.finish();
    };
    const timeout = setTimeout(
      check,
      Math.max(0, Math.min(2147483647, deadline - Date.now() + 10)),
    );
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") check();
    });
    const interval = setInterval(check, 5000);
    return () => {
      clearTimeout(timeout);
      clearInterval(interval);
      sub.remove();
    };
  }, [deadline, phase, store]);
  return null;
}
export function PlannerProvider({ children }: PropsWithChildren) {
  const { user, local, signOutUser } = useAuth();
  const uid = user?.uid ?? "signed-out";
  const store = useMemo(
    () => new Planner(uid, local || uid === "signed-out"),
    [uid, local],
  );
  useSyncExternalStore(store.subscribe, store.getVersion);
  useEffect(() => {
    void store.load();
    return () => store.close();
  }, [store]);
  if (!store.ready && user)
    return (
      <View style={{ flex: 1, justifyContent: "center", padding: 28 }}>
        {store.storageError ? (
          <>
            <Text>Unable to open saved data. No changes were made.</Text>
            <Button title="Retry" onPress={() => void store.load()} />
            <Button title="Sign out" onPress={() => void signOutUser()} />
          </>
        ) : (
          <ActivityIndicator />
        )}
      </View>
    );
  return (
    <Context.Provider value={store}>
      {user && <Clock />}
      {children}
    </Context.Provider>
  );
}
