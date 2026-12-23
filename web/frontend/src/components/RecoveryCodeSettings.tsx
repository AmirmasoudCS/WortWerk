import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";

import { createRecoveryCode, hasRecoveryCode } from "../api";
import RecoveryCodePanel from "./RecoveryCodePanel";

const INPUT_CLASSES =
  "w-full rounded-xl border border-stone-300 bg-white px-4 py-3 text-base " +
  "outline-none focus:border-accent focus:ring-2 focus:ring-accent/30 " +
  "dark:border-stone-700 dark:bg-stone-900";

export default function RecoveryCodeSettings() {
  const [hasCode, setHasCode] = useState<boolean | null>(null);
  const [asking, setAsking] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState("");

  const load = useCallback(async () => {
    try {
      const status = await hasRecoveryCode();
      setHasCode(status === undefined ? null : status);
    } catch {
      setHasCode(null);
    }
  }, []);

  useEffect(() => {
    async function start() {
      await load();
    }
    void start();
  }, [load]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);

    try {
      setCode(await createRecoveryCode(password));
      setPassword("");
      setAsking(false);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  function handleDone() {
    setCode("");
    void load();
  }

  return (
    <section className="space-y-3 rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
      <h2 className="text-sm font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
        Recovery code
      </h2>

      {code ? (
        <RecoveryCodePanel code={code} buttonLabel="Done" onDone={handleDone} />
      ) : (
        <>
          <p className="text-stone-600 dark:text-stone-300">
            {hasCode === false
              ? "You have no recovery code yet. Without one, a forgotten password cannot be reset."
              : "The recovery code lets you set a new password if you forget it. Creating a new code makes the old one stop working."}
          </p>

          {asking ? (
            <form onSubmit={handleSubmit} className="space-y-3">
              <input
                className={INPUT_CLASSES}
                type="password"
                placeholder="Your password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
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
                className="w-full rounded-xl bg-accent py-3 font-semibold text-accent-fg active:scale-[0.98] disabled:opacity-60"
              >
                {busy ? "Please wait…" : "Create code"}
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setAsking(true)}
              className="w-full rounded-xl bg-stone-100 py-3 font-semibold active:scale-[0.98] dark:bg-stone-800"
            >
              {hasCode === false ? "Create a recovery code" : "Create a new recovery code"}
            </button>
          )}
        </>
      )}
    </section>
  );
}