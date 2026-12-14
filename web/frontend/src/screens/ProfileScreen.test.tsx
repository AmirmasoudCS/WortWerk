import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../api";
import { DEFAULT_PREFERENCES } from "../preferences";
import {
  makeActivity,
  makeCosmetics,
  makeForecast,
  makeGamification,
  makeMixups,
  makeRounds,
  makeSummary,
  makeUser,
  setVibrate,
} from "../test/helpers";
import ProfileScreen from "./ProfileScreen";

vi.mock("../api", async () => {
  const actual = await vi.importActual<typeof import("../api")>("../api");

  return {
    ...actual,
    getSummary: vi.fn(),
    getActivity: vi.fn(),
    getWeakWords: vi.fn(),
    getRoundHistory: vi.fn(),
    getForecast: vi.fn(),
    getMixups: vi.fn(),
    getGamification: vi.fn(),
    getCosmetics: vi.fn(),
  };
});

const getSummary = vi.mocked(api.getSummary);
const getActivity = vi.mocked(api.getActivity);
const getWeakWords = vi.mocked(api.getWeakWords);
const getRoundHistory = vi.mocked(api.getRoundHistory);
const getForecast = vi.mocked(api.getForecast);
const getMixups = vi.mocked(api.getMixups);
const getGamification = vi.mocked(api.getGamification);
const getCosmetics = vi.mocked(api.getCosmetics);

const ROUND = {
  mode: "regular" as const,
  total: 10,
  correct: 9,
  duration_ms: 48000,
  created_at: "2026-12-05 17:40:00",
};

function renderProfile(overrides: Partial<ComponentProps<typeof ProfileScreen>> = {}) {
  const handlers = {
    onSettingsChange: vi.fn(),
    onPreferencesChange: vi.fn(),
    onPracticeWeak: vi.fn(),
    onLogout: vi.fn(),
  };
  const user = userEvent.setup();

  render(
    <ProfileScreen
      user={makeUser()}
      settings={{ size: 10, levels: [] }}
      preferences={DEFAULT_PREFERENCES}
      {...handlers}
      {...overrides}
    />,
  );

  return { user, ...handlers };
}

/** The big number belonging to a statistics tile. */
function tileValue(label: string): HTMLElement | null {
  return screen.getByText(label).previousElementSibling as HTMLElement | null;
}

describe("ProfileScreen", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    getSummary.mockResolvedValue(makeSummary());
    getActivity.mockResolvedValue(makeActivity());
    getWeakWords.mockResolvedValue([]);
    getRoundHistory.mockResolvedValue(makeRounds());
    getForecast.mockResolvedValue(makeForecast());
    getMixups.mockResolvedValue(makeMixups());
    getGamification.mockResolvedValue(makeGamification());
    getCosmetics.mockResolvedValue(makeCosmetics());
  });

  it("shows who is logged in", async () => {
    renderProfile();

    expect(screen.getByRole("heading", { name: "Anna K." })).toBeInTheDocument();
    expect(screen.getByText(/@anna/)).toHaveTextContent("since December 2026");

    await screen.findByText("Accuracy");
  });

  it("invites the user to practise when there is no progress yet", async () => {
    getSummary.mockResolvedValue(makeSummary({ attempts: 0, correct: 0, accuracy: 0 }));
    renderProfile();

    expect(
      await screen.findByText("Practise a round and your progress will show up here."),
    ).toBeInTheDocument();
    expect(screen.queryByText("Accuracy")).toBeNull();
  });

  it("shows the statistics", async () => {
    renderProfile();

    await screen.findByText("Accuracy");

    expect(tileValue("Accuracy")).toHaveTextContent("80%");
    expect(tileValue("Avg answer time")).toHaveTextContent("2.5 s");
    expect(tileValue("Answers given")).toHaveTextContent("30");
    expect(tileValue("Words seen")).toHaveTextContent("12/40");
    expect(tileValue("Words mastered")).toHaveTextContent("5");
  });

  it("shows accuracy and speed for each article", async () => {
    renderProfile();

    expect(await screen.findByText("80% · 2.0 s")).toBeInTheDocument();
    expect(screen.getByText("83% · 3.0 s")).toBeInTheDocument();
    expect(screen.getByText("75% · –")).toBeInTheDocument();
  });

  it("switches the chart between answers and speed", async () => {
    const { user } = renderProfile();

    await screen.findByText("Number of answers given per day.");
    await user.click(screen.getByRole("button", { name: "speed" }));

    expect(
      screen.getByText("Average seconds per answer. Shorter bars mean faster answers."),
    ).toBeInTheDocument();
  });

  it("lists weak words and starts weak-word practice", async () => {
    getWeakWords.mockResolvedValue([
      { word_id: 3, german: "Katze", article: "die", attempts: 4, correct: 1 },
    ]);
    const { user, onPracticeWeak } = renderProfile();

    expect(await screen.findByText("Katze")).toBeInTheDocument();
    expect(screen.getByText("1/4")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Practise weak words" }));

    expect(onPracticeWeak).toHaveBeenCalledTimes(1);
  });

  it("hides the weak-word card when there are none", async () => {
    renderProfile();

    await screen.findByText("Accuracy");

    expect(screen.queryByText("Words to review")).toBeNull();
  });

  it("explains that there is no round history yet", async () => {
    renderProfile();

    expect(
      await screen.findByText("Finish a round and your scores and times will appear here."),
    ).toBeInTheDocument();
  });

  it("shows the best and the recent rounds", async () => {
    getRoundHistory.mockResolvedValue(
      makeRounds({ rounds_played: 1, best: [ROUND], recent: [ROUND] }),
    );
    renderProfile();

    expect(await screen.findByText("Best per round size")).toBeInTheDocument();
    expect(screen.getAllByText("9/10")).toHaveLength(2);
    expect(screen.getAllByText("0:48")).toHaveLength(2);
  });

  it("labels weak rounds in the history", async () => {
    getRoundHistory.mockResolvedValue(
      makeRounds({
        rounds_played: 1,
        best: [],
        recent: [{ ...ROUND, mode: "weak", total: 3, correct: 3 }],
      }),
    );
    renderProfile();

    expect(await screen.findByText("Weak words")).toBeInTheDocument();
  });

  it("logs out when the session has expired", async () => {
    getSummary.mockRejectedValue(new api.ApiError(401, "Please log in again."));
    const { onLogout } = renderProfile();

    await waitFor(() => expect(onLogout).toHaveBeenCalled());
  });

  it("shows an error and can try again", async () => {
    getSummary.mockRejectedValueOnce(new Error("Cannot reach the server."));
    const { user } = renderProfile();

    expect(await screen.findByRole("alert")).toHaveTextContent("Cannot reach the server.");

    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("Accuracy")).toBeInTheDocument();
  });

  describe("practice settings", () => {
    it("changes the round size", async () => {
      const { user, onSettingsChange } = renderProfile();

      await user.click(screen.getByRole("button", { name: "20" }));

      expect(onSettingsChange).toHaveBeenCalledWith({ size: 20, levels: [] });
    });

    it("adds a level and keeps the levels in order", async () => {
      const { user, onSettingsChange } = renderProfile({
        settings: { size: 10, levels: ["B1"] },
      });

      await user.click(screen.getByRole("button", { name: "A1" }));

      expect(onSettingsChange).toHaveBeenCalledWith({ size: 10, levels: ["A1", "B1"] });
    });

    it("removes a level that is already selected", async () => {
      const { user, onSettingsChange } = renderProfile({
        settings: { size: 10, levels: ["A1", "B1"] },
      });

      await user.click(screen.getByRole("button", { name: "A1" }));

      expect(onSettingsChange).toHaveBeenCalledWith({ size: 10, levels: ["B1"] });
    });
  });

  describe("appearance", () => {
    it("changes the theme", async () => {
      const { user, onPreferencesChange } = renderProfile();

      await user.click(screen.getByRole("button", { name: "Dark" }));

      expect(onPreferencesChange).toHaveBeenCalledWith({
        ...DEFAULT_PREFERENCES,
        mode: "dark",
      });
    });

    it("changes the accent colour", async () => {
      const { user, onPreferencesChange } = renderProfile();

      await user.click(screen.getByRole("button", { name: "Pink" }));

      expect(onPreferencesChange).toHaveBeenCalledWith({
        ...DEFAULT_PREFERENCES,
        accent: "pink",
      });
    });

    it("marks the current theme and colour as selected", () => {
      renderProfile({
        preferences: { mode: "light", accent: "teal", vibrate: true },
      });

      expect(screen.getByRole("button", { name: "Light" })).toHaveAttribute("aria-pressed", "true");
      expect(screen.getByRole("button", { name: "Dark" })).toHaveAttribute("aria-pressed", "false");
      expect(screen.getByRole("button", { name: "Teal" })).toHaveAttribute("aria-pressed", "true");
    });

    it("disables the vibration switch where the device cannot vibrate", () => {
      renderProfile();

      expect(screen.getByRole("switch")).toBeDisabled();
      expect(screen.getByText(/Not supported on this device/)).toBeInTheDocument();
    });

    it("turns vibration off and on where the device can vibrate", async () => {
      setVibrate(vi.fn());
      const { user, onPreferencesChange } = renderProfile();

      const toggle = screen.getByRole("switch");

      expect(toggle).toBeEnabled();
      expect(toggle).toHaveAttribute("aria-checked", "true");

      await user.click(toggle);

      expect(onPreferencesChange).toHaveBeenCalledWith({
        ...DEFAULT_PREFERENCES,
        vibrate: false,
      });
    });
  });

  it("shows the review forecast once the user has answered", async () => {
    getForecast.mockResolvedValue(makeForecast({ due_now: 7 }));
    renderProfile();

    expect(await screen.findByRole("heading", { name: "Review forecast" })).toBeInTheDocument();
    expect(screen.getByText("Due now").previousElementSibling).toHaveTextContent("7");
  });

  it("shows the title of the user under the name", async () => {
    renderProfile();

    expect(await screen.findByText("Lehrling")).toHaveAttribute("lang", "de");
  });

  it("shows the emblem the user chose", async () => {
    const cosmetics = makeCosmetics();

    cosmetics.active.emblem = {
      id: "emblem_feather",
      type: "emblem",
      name: "Feather",
      detail: null,
      icon: "feather",
    };
    getCosmetics.mockResolvedValue(cosmetics);
    renderProfile();

    expect(await screen.findByRole("img", { name: "Emblem: Feather" })).toBeInTheDocument();
  });

  it("offers the colours that are unlocked and shows the others as locked", async () => {
    renderProfile();

    expect(await screen.findByRole("button", { name: "Indigo" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Sky (locked)" })).toBeDisabled();
  });

  it("shows the level and the points", async () => {
    getGamification.mockResolvedValue(makeGamification({ points: 1240, level: 5 }));
    renderProfile();

    expect(await screen.findByRole("heading", { name: "Level and points" })).toBeInTheDocument();
    expect(screen.getByText("1,240")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /^Level 5,/ })).toBeInTheDocument();
  });

  it("shows the level card even before the first answer", async () => {
    getSummary.mockResolvedValue(makeSummary({ attempts: 0 }));
    renderProfile();

    expect(await screen.findByRole("heading", { name: "Level and points" })).toBeInTheDocument();
    expect(screen.getByText(/Practise a round/)).toBeInTheDocument();
  });

  it("shows which articles get mixed up", async () => {
    renderProfile();

    expect(await screen.findByRole("heading", { name: "Mix-ups" })).toBeInTheDocument();
    expect(screen.getByText("You most often pick der for die words.")).toBeInTheDocument();
  });

  it("does not show a forecast before the first answer", async () => {
    getSummary.mockResolvedValue(makeSummary({ attempts: 0 }));
    renderProfile();

    await screen.findByText(/Practise a round/);

    expect(screen.queryByRole("heading", { name: "Review forecast" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Mix-ups" })).toBeNull();
  });

  it("has an account section for the password and deleting the account", async () => {
    renderProfile();

    expect(screen.getByRole("heading", { name: "Account" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Change password" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete account" })).toBeInTheDocument();

    await screen.findByText("Accuracy");
  });

  it("logs out from the button", async () => {
    const { user, onLogout } = renderProfile();

    await user.click(screen.getByRole("button", { name: "Log out" }));

    expect(onLogout).toHaveBeenCalledTimes(1);
  });
});