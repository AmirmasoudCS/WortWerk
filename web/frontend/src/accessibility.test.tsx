import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import App from "./App";
import * as api from "./api";
import { accessibilityProblems } from "./test/axe";
import {
  makeAchievements,
  makeActivity,
  makeCosmetics,
  makeForecast,
  makeGamification,
  makeMixups,
  makeRounds,
  makeRule,
  makeSummary,
  makeUser,
  makeWord,
} from "./test/helpers";

vi.mock("./api", async () => {
  const actual = await vi.importActual<typeof import("./api")>("./api");

  return {
    ...actual,
    hasToken: vi.fn(),
    getMe: vi.fn(),
    getQuestions: vi.fn(),
    getOverview: vi.fn(),
    getSummary: vi.fn(),
    getActivity: vi.fn(),
    getWeakWords: vi.fn(),
    getRoundHistory: vi.fn(),
    getWordList: vi.fn(),
    getArticleRules: vi.fn(),
    getForecast: vi.fn(),
    getMixups: vi.fn(),
    getGamification: vi.fn(),
    getAchievements: vi.fn(),
    getCosmetics: vi.fn(),
    getDaily: vi.fn(),
    hasRecoveryCode: vi.fn(),
  };
});

const DAILY = {
  timezone: "Europe/Berlin",
  daily_goal: 10,
  goals: [10, 20, 30],
  answered_today: 12,
  streak: 3,
  best_streak: 5,
  quests: [
    { id: "answers", name: "Answer 15 words", target: 15, value: 12, done: false, points: 5 },
    { id: "reviews", name: "Get 5 due reviews right", target: 5, value: 5, done: true, points: 5 },
  ],
  weekly_quests: [
    { id: "week_days", name: "Practise on 4 days", target: 4, value: 1, done: false, points: 15 },
  ],
  day_seconds_left: 7200,
  week_seconds_left: 90000,
};

const found: string[] = [];

/** Check the current screen and remember what is wrong, with the screen's name. */
async function check(screenName: string) {
  for (const problem of await accessibilityProblems(document.body)) {
    found.push(`${screenName}: ${problem}`);
  }
}

describe("accessibility (automatic checks)", () => {
  beforeEach(() => {
    found.length = 0;
    vi.resetAllMocks();
    vi.mocked(api.hasToken).mockReturnValue(false);
    vi.mocked(api.getQuestions).mockResolvedValue([{ word_id: 1, german: "Hund", level: "A1" }]);
    vi.mocked(api.getOverview).mockResolvedValue({ due: 1, new: 1, weak: 1, total: 2 });
    vi.mocked(api.getSummary).mockResolvedValue(makeSummary());
    vi.mocked(api.getActivity).mockResolvedValue(makeActivity());
    vi.mocked(api.getWeakWords).mockResolvedValue([
      { word_id: 3, german: "Katze", article: "die", attempts: 4, correct: 1 },
    ]);
    vi.mocked(api.getRoundHistory).mockResolvedValue(makeRounds());
    vi.mocked(api.getWordList).mockResolvedValue([makeWord(), makeWord({ word_id: 2, german: "Katze", article: "die" })]);
    vi.mocked(api.getArticleRules).mockResolvedValue([makeRule()]);
    vi.mocked(api.getForecast).mockResolvedValue(makeForecast());
    vi.mocked(api.getMixups).mockResolvedValue(makeMixups());
    vi.mocked(api.getGamification).mockResolvedValue(makeGamification());
    vi.mocked(api.getAchievements).mockResolvedValue(makeAchievements());
    vi.mocked(api.getCosmetics).mockResolvedValue(makeCosmetics());
    vi.mocked(api.getDaily).mockResolvedValue(DAILY);
    vi.mocked(api.hasRecoveryCode).mockResolvedValue(true);
  });

  it("log-in, sign-up, forgot-password and privacy screens", async () => {
    const user = userEvent.setup();
    render(<App />);

    await check("log-in");

    await user.click(screen.getByRole("button", { name: "Create a new profile" }));
    await check("sign-up");

    await user.click(screen.getByRole("button", { name: "I already have a profile" }));
    await user.click(screen.getByRole("button", { name: "Forgot your password?" }));
    await check("forgot password");

    await user.click(screen.getByRole("button", { name: "Back to log in" }));
    await user.click(screen.getByRole("button", { name: "Privacy" }));
    await check("privacy");

    expect(found).toEqual([]);
  });

  it("every tab of the logged-in app", async () => {
    vi.mocked(api.hasToken).mockReturnValue(true);
    vi.mocked(api.getMe).mockResolvedValue(makeUser());
    const user = userEvent.setup();
    render(<App />);

    await screen.findByRole("heading", { name: "Ready?" });
    await check("practice");

    for (const [tab, heading] of [
      ["Words", /Word list|Words/],
      ["Quests", "Quests"],
      ["Awards", "Achievements"],
      ["Profile", /Profile|TODAY|Today/],
    ] as const) {
      await user.click(screen.getByRole("button", { name: tab }));
      await screen.findAllByText(heading);
      await check(`tab ${tab}`);
    }

    expect(found).toEqual([]);
  });

  it("the ending rules and the collection views", async () => {
    vi.mocked(api.hasToken).mockReturnValue(true);
    vi.mocked(api.getMe).mockResolvedValue(makeUser());
    const user = userEvent.setup();
    render(<App />);

    await screen.findByRole("heading", { name: "Ready?" });
    await user.click(screen.getByRole("button", { name: "Words" }));
    await user.click(await screen.findByRole("button", { name: "Ending rules" }));
    await screen.findByRole("heading", { name: "Ending rules" });
    await check("ending rules");
    
    await user.click(screen.getByRole("button", { name: "Awards" }));
    await user.click(await screen.findByRole("button", { name: "Collection" }));
    await screen.findAllByText(/Titles|Emblems/i);
    await check("collection");

    expect(found).toEqual([]);
      });

});