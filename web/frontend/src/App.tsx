import { useEffect, useState } from "react";

import { ApiError, clearToken, getMe, hasToken } from "./api";
import type { User } from "./api";
import AuthScreen from "./screens/AuthScreen";
import QuizScreen from "./screens/QuizScreen";

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState<boolean>(hasToken());

  useEffect(() => {
    if (!hasToken()) {
      return;
    }

    let cancelled = false;

    getMe()
      .then((me) => {
        if (!cancelled) {
          setUser(me);
        }
      })
      .catch((error) => {
        // Only drop the session if the server rejected it,
        // not when the network is merely unavailable.
        if (error instanceof ApiError && error.status === 401) {
          clearToken();
        }
      })
      .finally(() => {
        if (!cancelled) {
          setChecking(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  function handleLogout() {
    clearToken();
    setUser(null);
  }

  if (checking) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-stone-50 text-stone-500 dark:bg-stone-950 dark:text-stone-400">
        Loading…
      </div>
    );
  }

  if (user === null) {
    return <AuthScreen onAuthenticated={setUser} />;
  }

  return <QuizScreen user={user} onLogout={handleLogout} />;
}