import { useState } from "react";

type Props = {
  code: string;
  buttonLabel: string;
  onDone: () => void;
};

/** Shows a recovery code once; the user must confirm that it was saved. */
export default function RecoveryCodePanel({ code, buttonLabel, onDone }: Props) {
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section className="space-y-4">
      <h2 className="text-xl font-bold">Save your recovery code</h2>

      <p className="text-stone-600 dark:text-stone-300">
        If you forget your password, this code is the only way to get your profile back. It is
        shown only once. Keep it in a password manager or a notes app.
      </p>

      <p
        aria-label="Recovery code"
        className="select-all rounded-xl border border-stone-300 bg-white px-4 py-4 text-center font-mono text-xl font-bold tracking-wider dark:border-stone-700 dark:bg-stone-900"
      >
        {code}
      </p>

      <button
        type="button"
        onClick={() => void handleCopy()}
        className="w-full rounded-xl bg-stone-100 py-3 font-semibold active:scale-[0.98] dark:bg-stone-800"
      >
        {copied ? "Copied" : "Copy code"}
      </button>

      <label className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={saved}
          onChange={(event) => setSaved(event.target.checked)}
          className="mt-1 h-5 w-5 shrink-0 accent-[var(--color-accent)]"
        />
        <span>I saved my recovery code</span>
      </label>

      <button
        type="button"
        disabled={!saved}
        onClick={onDone}
        className="w-full rounded-xl bg-accent py-3.5 text-lg font-semibold text-accent-fg active:scale-[0.98] disabled:opacity-40"
      >
        {buttonLabel}
      </button>
    </section>
  );
}