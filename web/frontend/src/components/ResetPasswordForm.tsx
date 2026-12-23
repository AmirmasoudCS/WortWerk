import { useState } from "react";
import type { FormEvent } from "react";

import { resetWithCode } from "../api";
import RecoveryCodePanel from "./RecoveryCodePanel";

const MIN_PASSWORD_LENGTH = 8;

type Props = {
  onBack: () => void;
};

const INPUT_CLASSES =
  "w-full rounded-xl border border-stone-300 bg-white px-4 py-3 text-base " +
  "outline-none focus:border-accent focus:ring-2 focus:ring-accent/30 " +
  "dark:border-stone-700 dark:bg-stone-900";

export default function ResetPasswordForm({ onBack }: Props) {
  const [username, setUsername] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [newCode, setNewCode] = useState("");

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");

    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`The new password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }

    if (password !== repeat) {
      setError("The new passwords do not match.");
      return;
    }

    setBusy(true);

    try {
      setNewCode(await resetWithCode(username.trim(), code.trim(), password));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  if (newCode) {
    return (
      <div className="mt-8 space-y-4">
        <p role="status" className="font-semibold text-accent-text">
          Your password was changed. The old code no longer works.
        </p>
        <RecoveryCodePanel code={newCode} buttonLabel="Back to log in" onDone={onBack} />
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mt-8 space-y-4">
      <h2 className="text-xl font-bold">Forgot your password?</h2>

      <p className="text-stone-600 dark:text-stone-300">
        Enter your username and the recovery code you saved when you created your profile.
      </p>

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

      <input
        className={INPUT_CLASSES}
        type="text"
        placeholder="Recovery code"
        value={code}
        onChange={(event) => setCode(event.target.value)}
        autoComplete="off"
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
        required
      />

      <input
        className={INPUT_CLASSES}
        type="password"
        placeholder="New password (min. 8 characters)"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        autoComplete="new-password"
        required
      />

      <input
        className={INPUT_CLASSES}
        type="password"
        placeholder="Repeat the new password"
        value={repeat}
        onChange={(event) => setRepeat(event.target.value)}
        autoComplete="new-password"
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
        {busy ? "Please wait…" : "Set new password"}
      </button>

      <button
        type="button"
        onClick={onBack}
        className="w-full text-center text-stone-500 underline-offset-4 hover:underline dark:text-stone-400"
      >
        Back to log in
      </button>
    </form>
  );
}