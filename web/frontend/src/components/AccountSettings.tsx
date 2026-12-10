import { useState } from "react";
import type { FormEvent } from "react";

import { ApiError, changePassword, deleteAccount } from "../api";

const MIN_PASSWORD_LENGTH = 8;

type Props = {
  onLogout: () => void;
};

type Panel = "none" | "password" | "delete";

type FormProps = {
  onDone: () => void;
  onCancel: () => void;
  onLogout: () => void;
};

const SECTION_TITLE_CLASSES =
  "text-sm font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400";

const INPUT_CLASSES =
  "w-full rounded-xl border border-stone-300 bg-white px-4 py-3 text-base " +
  "outline-none focus:border-accent focus:ring-2 focus:ring-accent/30 " +
  "dark:border-stone-700 dark:bg-stone-900";

const SECONDARY_BUTTON_CLASSES =
  "w-full rounded-xl bg-stone-100 py-3 font-semibold active:scale-[0.98] dark:bg-stone-800";

function errorMessage(caught: unknown): string {
  return caught instanceof Error ? caught.message : "Something went wrong.";
}

function ChangePasswordForm({ onDone, onCancel, onLogout }: FormProps) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");

    if (next.length < MIN_PASSWORD_LENGTH) {
      setError(`The new password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }

    if (next !== repeat) {
      setError("The new passwords do not match.");
      return;
    }

    setBusy(true);

    try {
      await changePassword(current, next);
      onDone();
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        onLogout();
        return;
      }

      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-4 space-y-3">
      <input
        className={INPUT_CLASSES}
        type="password"
        placeholder="Current password"
        aria-label="Current password"
        value={current}
        onChange={(event) => setCurrent(event.target.value)}
        autoComplete="current-password"
        required
      />
      <input
        className={INPUT_CLASSES}
        type="password"
        placeholder="New password (min. 8 characters)"
        aria-label="New password"
        value={next}
        onChange={(event) => setNext(event.target.value)}
        autoComplete="new-password"
        required
      />
      <input
        className={INPUT_CLASSES}
        type="password"
        placeholder="Repeat new password"
        aria-label="Repeat new password"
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
        className="w-full rounded-xl bg-accent py-3 font-semibold text-accent-fg active:scale-[0.98] disabled:opacity-60"
      >
        {busy ? "Please wait…" : "Save new password"}
      </button>
      <button type="button" onClick={onCancel} className={SECONDARY_BUTTON_CLASSES}>
        Cancel
      </button>
    </form>
  );
}

function DeleteAccountForm({ onCancel, onLogout }: Omit<FormProps, "onDone">) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);

    try {
      await deleteAccount(password);
      onLogout();
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        onLogout();
        return;
      }

      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-4 space-y-3">
      <p className="text-sm text-stone-600 dark:text-stone-300">
        This permanently deletes your profile and all your progress. It cannot be
        undone. Enter your password to confirm.
      </p>
      <input
        className={INPUT_CLASSES}
        type="password"
        placeholder="Password"
        aria-label="Password"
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
        className="w-full rounded-xl bg-rose-600 py-3 font-semibold text-white active:scale-[0.98] disabled:opacity-60"
      >
        {busy ? "Please wait…" : "Delete my account"}
      </button>
      <button type="button" onClick={onCancel} className={SECONDARY_BUTTON_CLASSES}>
        Cancel
      </button>
    </form>
  );
}

export default function AccountSettings({ onLogout }: Props) {
  const [panel, setPanel] = useState<Panel>("none");
  const [notice, setNotice] = useState("");

  function open(next: Panel) {
    setNotice("");
    setPanel(next);
  }

  function handlePasswordChanged() {
    setPanel("none");
    setNotice("Your password was changed.");
  }

  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
      <h2 className={SECTION_TITLE_CLASSES}>Account</h2>

      {notice && (
        <p role="status" className="mt-4 text-sm font-medium text-emerald-600 dark:text-emerald-400">
          {notice}
        </p>
      )}

      {panel === "none" && (
        <div className="mt-4 space-y-2">
          <button
            type="button"
            onClick={() => open("password")}
            className={SECONDARY_BUTTON_CLASSES}
          >
            Change password
          </button>
          <button
            type="button"
            onClick={() => open("delete")}
            className="w-full rounded-xl py-3 font-semibold text-rose-600 active:scale-[0.98] dark:text-rose-400"
          >
            Delete account
          </button>
        </div>
      )}

      {panel === "password" && (
        <ChangePasswordForm
          onDone={handlePasswordChanged}
          onCancel={() => open("none")}
          onLogout={onLogout}
        />
      )}

      {panel === "delete" && (
        <DeleteAccountForm
          onCancel={() => open("none")}
          onLogout={onLogout}
        />
      )}
    </section>
  );
}