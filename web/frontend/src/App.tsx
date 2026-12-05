import { useCallback, useEffect, useState } from "react";

import { ApiError, clearToken, getMe, hasToken } from "./api";
import type { User } from "./api";
import TabBar from "./components/TabBar";
import type { Tab } from "./components/TabBar";
import AuthScreen from "./screens/AuthScreen";
import ProfileScreen from "./screens/ProfileScreen";
import QuizScreen from "./screens/QuizScreen";
import { loadSettings, saveSettings } from "./settings";
import type { RoundSettings } from "./settings";

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState<boolean>(hasToken());
  const [tab, setTab] = useState<Tab>("practice");
  const [settings, setSettings] = useState<RoundSettings>(loadSettings);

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

  // Must keep a stable identity: the screens reload their data when it changes.
  const handleLogout = useCallback(() => {
    clearToken();
    setUser(null);
    setTab("practice");
  }, []);

  function handleSettingsChange(next: RoundSettings) {
    saveSettings(next);
    setSettings(next);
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

  return (
    <div className="flex h-dvh flex-col bg-stone-50 pt-[env(safe-area-inset-top)] text-stone-900 dark:bg-stone-950 dark:text-stone-50">
      <div className="flex-1 overflow-y-auto">
        {/* The quiz stays mounted so switching tabs doesn't lose the round. */}
        <div className={tab === "practice" ? "h-full" : "hidden"}>
          <QuizScreen
            user={user}
            settings={settings}
            active={tab === "practice"}
            onUnauthorized={handleLogout}
          />
        </div>

        {tab === "profile" && (
          <ProfileScreen
            user={user}
            settings={settings}
            onSettingsChange={handleSettingsChange}
            onLogout={handleLogout}
          />
        )}
      </div>

      <TabBar active={tab} onChange={setTab} />
    </div>
  );
}