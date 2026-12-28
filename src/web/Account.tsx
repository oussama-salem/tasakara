import config from "../../app.json";
import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useAppTheme } from "../context/ThemeContext";
import { usePlanner } from "../context/PlannerContext";
import { useUserSettings } from "../hooks/useUserSettings";
import { useUserProfile } from "../hooks/useUserProfile";
import { usePomodoro } from "../hooks/usePomodoro";
import { requestNotificationPermissions } from "../services/notificationService";
import {
  signupSchema,
  forgotPasswordSchema,
  authSchema,
  updatePasswordSchema,
  getValidationMessage,
} from "../utils/validation";
import { Card, Toggle, useUI, Select, Modal } from "./Shared";

export function Account({ close }: { close: () => void }) {
  const auth = useAuth();
  const [mode, select] = useState<"Login" | "Sign Up" | "Reset password">(
      "Login",
    ),
    [msg, show] = useState("");
  return (
    <Modal close={close} title={mode}>
      <form
        key={mode}
        className="flow"
        onSubmit={async (e) => {
          e.preventDefault();
          const data = Object.fromEntries(new FormData(e.currentTarget));
          try {
            if (mode === "Login") {
              const { email, password } = authSchema.parse(data);
              await auth.signIn(email, password);
            }
            if (mode === "Sign Up") await auth.signUp(signupSchema.parse(data));
            if (mode === "Reset password") {
              await auth.resetPassword(forgotPasswordSchema.parse(data).email);
              show("Check your inbox for a reset link.");
            }
          } catch (e) {
            show(getValidationMessage(e));
          }
        }}
      >
        <p>Use your Android account to sync your planner.</p>
        {mode === "Sign Up" && (
          <label>
            Username
            <input
              required
              name="username"
              maxLength={40}
              placeholder="Your name"
            />
          </label>
        )}
        <label>
          Email
          <input
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            required
          />
        </label>
        {mode !== "Reset password" && (
          <label>
            Password
            <input
              type="password"
              required
              name="password"
              autoComplete={
                mode === "Login" ? "current-password" : "new-password"
              }
            />
          </label>
        )}
        {mode === "Sign Up" && (
          <>
            <label>
              Confirm password
              <input
                required
                type="password"
                autoComplete="new-password"
                name="confirmPassword"
              />
            </label>
            <label>
              Gender
              <select name="gender">
                <option value="female">Female</option>
                <option value="male">Male</option>
              </select>
            </label>
          </>
        )}
        {msg && <div role="alert">{msg}</div>}
        <button className="primary" disabled={auth.authLoading}>
          {mode === "Sign Up"
            ? "Create account"
            : mode === "Login"
              ? "Enter Taskara"
              : "Send reset link"}
        </button>
        <div className="between">
          <button
            type="button"
            onClick={() => {
              select(mode === "Login" ? "Sign Up" : "Login");
              show("");
            }}
          >
            {mode === "Login" ? "Sign Up" : "Back to login"}
          </button>
          {mode === "Login" && (
            <button
              type="button"
              className="plain"
              onClick={() => {
                select("Reset password");
                show("");
              }}
            >
              Forgot password?
            </button>
          )}
        </div>
      </form>
    </Modal>
  );
}
export function Settings() {
  const { run } = useUI(),
    auth = useAuth(),
    store = usePlanner(),
    { themeOptions, setTheme, themeKey } = useAppTheme(),
    { settings: s, update, device: d, deviceUpdate } = useUserSettings(),
    { profile, updateUsername } = useUserProfile(
      auth.user?.uid,
      auth.user?.email,
    ),
    { settings: p, updateSettings } = usePomodoro();
  const [password, change] = useState("");
  const pending = store.current.pending.length;
  const exit = (clear: boolean) => {
    if (
      confirm(
        auth.local
          ? "Permanently erase this device-only planner?"
          : clear
            ? "Clear cached data and sign out?"
            : "Sign out of Taskara?",
      )
    )
      void run(async () => {
        if (clear && !auth.local) await store.clear();
        await auth.signOutUser();
      });
  };
  return (
    <div className="columns">
      <div className="flow">
        <Card title="Profile">
          <form
            key={profile.username}
            className="flow"
            onSubmit={(e) => {
              e.preventDefault();
              const username = String(
                new FormData(e.currentTarget).get("username"),
              ).trim();
              void run(async () => {
                if (username.length < 2)
                  throw Error("Use at least two characters.");
                await updateUsername(username);
              }, "Name saved");
            }}
          >
            <label>
              Username
              <input
                name="username"
                required
                minLength={2}
                maxLength={40}
                defaultValue={profile.username}
              />
            </label>
            <div className="between">
              <small>
                {auth.local ? "Device-only planner" : auth.user?.email}
              </small>
              <button>Save name</button>
            </div>
          </form>
        </Card>
        <Card title="Workspace">
          <div className="row">
            {themeOptions.map((t) => (
              <button
                key={t.key}
                aria-pressed={themeKey === t.key}
                onClick={() => void run(() => setTheme(t.key))}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="twocol">
            <Select
              label="Appearance"
              choices={["system", "dark", "light"] as const}
              value={d.appearance}
              change={(appearance) =>
                void run(() => deviceUpdate({ appearance }))
              }
            />
            <Select
              label="Default priority"
              choices={["low", "medium", "high"] as const}
              value={s.defaultPriority}
              change={(defaultPriority) =>
                void run(() => update({ defaultPriority }))
              }
            />
          </div>
          <Select
            label="Navigation language"
            choices={["English", "Français"] as const}
            value={d.language}
            change={(language) => void run(() => deviceUpdate({ language }))}
          />
          <Toggle
            label="Show period & cycle tracker"
            value={!!s.showPeriod}
            change={(showPeriod) => void run(() => update({ showPeriod }))}
          />
          <small>Hiding Cycle preserves its history.</small>
        </Card>
        <Card title="Notifications">
          <Toggle
            label="Reminders"
            value={s.remindersEnabled}
            change={(v) =>
              void run(async () => {
                if (v && !(await requestNotificationPermissions()))
                  throw Error("Allow notifications for this website first.");
                await update({ remindersEnabled: v });
              })
            }
          />
          {s.remindersEnabled &&
            typeof Notification !== "undefined" &&
            Notification.permission !== "granted" && (
              <button
                onClick={() =>
                  void run(async () => {
                    if (!(await requestNotificationPermissions()))
                      throw Error(
                        "Check notification permissions in your browser settings.",
                      );
                    // Refresh local schedules without changing the shared preference.
                    await deviceUpdate({});
                  }, "Browser notifications enabled")
                }
              >
                Allow notifications in this browser
              </button>
            )}
          <Toggle
            label="Show task titles"
            value={d.showTitles}
            change={(showTitles) =>
              void run(() => deviceUpdate({ showTitles }))
            }
          />
          <Toggle
            label="Focus timer alerts"
            value={p.notificationsEnabled}
            change={(notificationsEnabled) =>
              void run(() => updateSettings({ notificationsEnabled }))
            }
          />
          <Toggle
            label="Motivation & check-ins"
            value={s.motivationalMode}
            change={(motivationalMode) =>
              void run(() => update({ motivationalMode }))
            }
          />
          <small>
            Keep the page open for local alerts. Browser and system settings
            control sound and vibration.
          </small>
        </Card>
      </div>
      <div className="flow">
        <Card title="Data & sync">
          <p>
            {auth.local
              ? "This browser is the only copy of this planner. Signing out erases it."
              : pending + " changes waiting to sync."}
          </p>
          {store.failed && <button onClick={store.retry}>Retry sync</button>}
          {!auth.local && (
            <button disabled={!!pending} onClick={() => exit(true)}>
              Clear cache & sign out
            </button>
          )}
          <button
            disabled={!!pending}
            className="danger"
            onClick={() => exit(false)}
          >
            {auth.local ? "Erase local planner & sign out" : "Sign out"}
          </button>
        </Card>
        {!auth.local && (
          <Card title="Account security">
            <button
              onClick={() => void run(auth.verify, "Verification requested")}
            >
              Send verification email
            </button>
            <form
              className="flow"
              onSubmit={(e) => {
                e.preventDefault();
                const form = e.currentTarget;
                void run(async () => {
                  await auth.changePassword(
                    updatePasswordSchema.parse({
                      password: new FormData(form).get("password"),
                    }).password,
                    password,
                  );
                  form.reset();
                  change("");
                }, "Password updated");
              }}
            >
              <label>
                Current password
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => change(e.target.value)}
                />
              </label>
              <label>
                New password
                <input
                  type="password"
                  required
                  autoComplete="new-password"
                  name="password"
                />
              </label>
              <button>Update password</button>
            </form>
            <button
              disabled={!password || !!pending}
              className="danger"
              onClick={() => {
                if (
                  confirm(
                    "Delete this account and all synced records permanently?",
                  )
                )
                  void run(() => auth.deleteAccount(password));
              }}
            >
              Delete account
            </button>
          </Card>
        )}
        <small>Taskara · Web · {config.expo.version}</small>
      </div>
    </div>
  );
}
