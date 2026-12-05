import { useState } from "react";
import type { FormEvent } from "react";

import { login, register } from "../api";
import type { User } from "../api";

type Props = {
  onAuthenticated: (user: User) => void;
};

const INPUT_CLASSES =
  "w-full rounded-xl border border-stone-300 bg-white px-4 py-3 text-base " +
  "outline-none focus:border-der focus:ring-2 focus:ring-der/30 " +
  "dark:border-stone-700 dark:bg-stone-900";

export default function AuthScreen({ onAuthenticated }: Props) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const isRegister = mode === "register";

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);

    try {
      const user = isRegister
        ? await register(username.trim(), password, displayName.trim())
        : await login(username.trim(), password);

      onAuthenticated(user);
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
    <div className="min-h-dvh bg-stone-50 text-stone-900 dark:bg-stone-950 dark:text-stone-50">
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-6 pt-[env(safe-area-inset-top)] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <h1 className="text-center text-4xl font-bold tracking-tight">
          Wort<span className="text-der">W</span>erk
        </h1>

        <p className="mt-2 text-center text-stone-500 dark:text-stone-400">
          <span className="font-semibold text-der">der</span>,{" "}
          <span className="font-semibold text-die">die</span> or{" "}
          <span className="font-semibold text-das">das</span>?
        </p>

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
            className="w-full rounded-xl bg-der py-3.5 text-lg font-semibold text-white active:scale-[0.98] disabled:opacity-60"
          >
            {busy ? "Please wait…" : isRegister ? "Create profile" : "Log in"}
          </button>
        </form>

        <button
          type="button"
          onClick={switchMode}
          className="mt-6 text-center text-stone-500 underline-offset-4 hover:underline dark:text-stone-400"
        >
          {isRegister ? "I already have a profile" : "Create a new profile"}
        </button>
      </div>
    </div>
  );
}