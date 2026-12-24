import { useState } from "react";
import type { FormEvent } from "react";

import { login, register } from "../api";
import type { User } from "../api";
<<<<<<< HEAD
import { useSlow } from "../useSlow";
=======
>>>>>>> origin/main
import PrivacyPolicy from "../components/PrivacyPolicy";
import RecoveryCodePanel from "../components/RecoveryCodePanel";
import ResetPasswordForm from "../components/ResetPasswordForm";

type Props = {
  onAuthenticated: (user: User) => void;
};

const INPUT_CLASSES =
  "w-full rounded-xl border border-stone-300 bg-white px-4 py-3 text-base " +
  "outline-none focus:border-accent focus:ring-2 focus:ring-accent/30 " +
  "dark:border-stone-700 dark:bg-stone-900";

export default function AuthScreen({ onAuthenticated }: Props) {
  const [mode, setMode] = useState<"login" | "register" | "forgot" | "privacy">("login");
  const [pending, setPending] = useState<{ user: User; code: string } | null>(null);
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const slow = useSlow(busy);

  const isRegister = mode === "register";

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);

    try {
      if (isRegister) {
        const created = await register(username.trim(), password, displayName.trim());

        // The profile is shown after the user has seen the recovery code.
        setPending({ user: created.user, code: created.recoveryCode });
      } else {
        onAuthenticated(await login(username.trim(), password));
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  function switchMode() {
    setMode(isRegister ? "login" : "register");
    setError("");
  }

  return (
    <div className="min-h-dvh bg-page text-stone-900 dark:text-stone-50">
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-6 pt-[env(safe-area-inset-top)] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <h1 className="text-center text-4xl font-bold tracking-tight">
          Wort<span className="text-accent-text">W</span>erk
        </h1>

        <p className="mt-2 text-center text-stone-500 dark:text-stone-400">
          <span className="font-semibold text-der">der</span>,{" "}
          <span className="font-semibold text-die">die</span> or{" "}
          <span className="font-semibold text-das">das</span>?
        </p>

        {pending ? (
          <div className="mt-8">
            <RecoveryCodePanel
              code={pending.code}
              buttonLabel="Continue"
              onDone={() => onAuthenticated(pending.user)}
            />
          </div>
        ) : mode === "forgot" ? (
          <ResetPasswordForm onBack={() => setMode("login")} />
        ) : mode === "privacy" ? (
          <div className="mt-8 space-y-4">
            <PrivacyPolicy />
            <button
              type="button"
              onClick={() => setMode("login")}
              className="w-full rounded-xl bg-stone-100 py-3 font-semibold dark:bg-stone-800"
            >
              Back
            </button>
          </div>
        ) : (
          <>
            <form onSubmit={handleSubmit} className="mt-10 space-y-4">
              <input
                className={INPUT_CLASSES}
                type="text"
                placeholder="Username"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                required
              />

              {isRegister && (
                <input
                  className={INPUT_CLASSES}
                  type="text"
                  placeholder="Display name (optional)"
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  autoComplete="nickname"
                />
              )}

              <input
                className={INPUT_CLASSES}
                type="password"
                placeholder={isRegister ? "Password (min. 8 characters)" : "Password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete={isRegister ? "new-password" : "current-password"}
                required
              />

              {error && (
                <p role="alert" className="text-sm font-medium text-die dark:text-rose-400">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-xl bg-accent py-3.5 text-lg font-semibold text-accent-fg active:scale-[0.98] disabled:opacity-60"
              >
                {busy ? "Please wait…" : isRegister ? "Create profile" : "Log in"}
              </button>
<<<<<<< HEAD

              {slow && (
                <p role="status" className="text-center text-sm text-stone-500 dark:text-stone-400">
                  The server may be waking up. This can take up to a minute.
                </p>
              )}
=======
>>>>>>> origin/main
            </form>

            <button
              type="button"
              onClick={switchMode}
              className="mt-6 text-center text-stone-500 underline-offset-4 hover:underline dark:text-stone-400"
            >
              {isRegister ? "I already have a profile" : "Create a new profile"}
            </button>

            {!isRegister && (
              <button
                type="button"
                onClick={() => setMode("forgot")}
                className="mt-4 text-center text-stone-500 underline-offset-4 hover:underline dark:text-stone-400"
              >
                Forgot your password?
              </button>
            )}

            <button
              type="button"
              onClick={() => setMode("privacy")}
              className="mt-6 text-center text-sm text-stone-400 underline-offset-4 hover:underline dark:text-stone-500"
            >
              Privacy
            </button>
          </>
        )}
      </div>
    </div>
  );
}