import { useCallback, useEffect, useState } from "react";

import { ApiError, clearToken, getMe, hasToken } from "./api";
import type { PracticeMode, User } from "./api";
import TabBar from "./components/TabBar";
import type { Tab } from "./components/TabBar";
import { applyPreferences, loadPreferences, savePreferences } from "./preferences";
import type { Preferences } from "./preferences";
import AuthScreen from "./screens/AuthScreen";
import AwardsScreen from "./screens/AwardsScreen";
import ProfileScreen from "./screens/ProfileScreen";
import QuestsScreen from "./screens/QuestsScreen";
import QuizScreen from "./screens/QuizScreen";
import WordsHubScreen from "./screens/WordsHubScreen";
import { loadSettings, saveSettings } from "./settings";
import type { RoundSettings } from "./settings";
import { useSlow } from "./useSlow";

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState<boolean>(hasToken());
  const [tab, setTab] = useState<Tab>("practice");
  const [practiceMode, setPracticeMode] = useState<PracticeMode>("regular");
  const [settings, setSettings] = useState<RoundSettings>(loadSettings);
  const [preferences, setPreferences] = useState<Preferences>(loadPreferences);
  const slow = useSlow(checking);

  // Apply the theme, and follow the device setting while "System" is chosen.
  useEffect(() => {
    applyPreferences(preferences);

    if (preferences.mode !== "system") {
      return;
    }

    const query = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = () => applyPreferences(preferences);

    query.addEventListener("change", handleChange);

    return () => query.removeEventListener("change", handleChange);
  }, [preferences]);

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
    setPracticeMode("regular");
  }, []);

  function handleSettingsChange(next: RoundSettings) {
    saveSettings(next);
    setSettings(next);
  }

  function handlePreferencesChange(next: Preferences) {
    savePreferences(next);
    setPreferences(next);
  }

  function handlePracticeWeak() {
    setPracticeMode("weak");
    setTab("practice");
  }

  if (checking) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-page px-6 text-stone-500 dark:text-stone-400">
        <p>Loading…</p>
        {slow && (
          <p role="status" className="mt-2 max-w-xs text-center text-sm">
            The server is waking up. This can take up to a minute.
          </p>
        )}
      </div>
    );
  }

  if (user === null) {
    return <AuthScreen onAuthenticated={setUser} />;
  }

  return (
    <div className="flex h-dvh flex-col bg-page md:flex-row pt-[env(safe-area-inset-top)] text-stone-900 dark:text-stone-50">
      <div className="min-w-0 flex-1 overflow-y-auto">
        {/* The quiz stays mounted so switching tabs doesn't lose the round. */}
        <div className={tab === "practice" ? "h-full" : "hidden"}>
          <QuizScreen
            user={user}
            settings={settings}
            mode={practiceMode}
            vibrate={preferences.vibrate}
            active={tab === "practice"}
            onModeChange={setPracticeMode}
            onUnauthorized={handleLogout}
          />
        </div>

        {tab === "words" && <WordsHubScreen onUnauthorized={handleLogout} />}

        {tab === "quests" && <QuestsScreen onUnauthorized={handleLogout} />}

        {tab === "awards" && <AwardsScreen onUnauthorized={handleLogout} />}

        {tab === "profile" && (
          <ProfileScreen
            user={user}
            settings={settings}
            preferences={preferences}
            onSettingsChange={handleSettingsChange}
            onPreferencesChange={handlePreferencesChange}
            onPracticeWeak={handlePracticeWeak}
            onLogout={handleLogout}
          />
        )}
      </div>

      <TabBar active={tab} onChange={setTab} />
    </div>
  );
}