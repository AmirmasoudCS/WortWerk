import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import App from "./App";
import * as api from "./api";
import {
  makeAchievements,
  makeCosmetics,
  makeActivity,
  makeForecast,
  makeGamification,
  makeMixups,
  makeRounds,
  makeRoundSaved,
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
    clearToken: vi.fn(),
    getMe: vi.fn(),
    getQuestions: vi.fn(),
    getOverview: vi.fn(),
    submitAnswer: vi.fn(),
    saveRound: vi.fn(),
    deleteAccount: vi.fn(),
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
  };
});

const hasToken = vi.mocked(api.hasToken);
const clearToken = vi.mocked(api.clearToken);
const getMe = vi.mocked(api.getMe);
const getQuestions = vi.mocked(api.getQuestions);
const getOverview = vi.mocked(api.getOverview);

function loggedIn() {
  hasToken.mockReturnValue(true);
  getMe.mockResolvedValue(makeUser());
}

describe("App", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    hasToken.mockReturnValue(false);
    getQuestions.mockResolvedValue([{ word_id: 1, german: "Hund", level: "A1" }]);
    getOverview.mockResolvedValue({ due: 0, new: 1, weak: 2, total: 1 });
    vi.mocked(api.saveRound).mockResolvedValue(makeRoundSaved());
    vi.mocked(api.getSummary).mockResolvedValue(makeSummary());
    vi.mocked(api.getActivity).mockResolvedValue(makeActivity());
    vi.mocked(api.getWeakWords).mockResolvedValue([
      { word_id: 3, german: "Katze", article: "die", attempts: 4, correct: 1 },
    ]);
    vi.mocked(api.getRoundHistory).mockResolvedValue(makeRounds());
    vi.mocked(api.getForecast).mockResolvedValue(makeForecast());
    vi.mocked(api.getMixups).mockResolvedValue(makeMixups());
    vi.mocked(api.getGamification).mockResolvedValue(makeGamification());
    vi.mocked(api.getCosmetics).mockResolvedValue(makeCosmetics());
  });

  it("shows the login screen when nobody is logged in", () => {
    render(<App />);

    expect(screen.getByPlaceholderText("Username")).toBeInTheDocument();
    expect(getMe).not.toHaveBeenCalled();
  });

  it("restores the session and opens the practice tab", async () => {
    loggedIn();
    render(<App />);

    expect(await screen.findByText("Hallo, Anna K.")).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Ready?" })).toBeInTheDocument();
  });

  it("drops an expired session", async () => {
    hasToken.mockReturnValue(true);
    getMe.mockRejectedValue(new api.ApiError(401, "Please log in again."));
    render(<App />);

    expect(await screen.findByPlaceholderText("Username")).toBeInTheDocument();
    expect(clearToken).toHaveBeenCalled();
  });

  it("keeps the session when the server cannot be reached", async () => {
    hasToken.mockReturnValue(true);
    getMe.mockRejectedValue(new api.ApiError(0, "Cannot reach the server."));
    render(<App />);

    expect(await screen.findByPlaceholderText("Username")).toBeInTheDocument();
    expect(clearToken).not.toHaveBeenCalled();
  });

  it("switches between the practice and profile tabs", async () => {
    loggedIn();
    const user = userEvent.setup();
    render(<App />);

    await screen.findByRole("heading", { name: "Ready?" });
    await user.click(screen.getByRole("button", { name: "Profile" }));

    expect(await screen.findByRole("heading", { name: "Anna K." })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Practice" }));

    expect(screen.queryByRole("heading", { name: "Anna K." })).toBeNull();
    expect(screen.getByRole("heading", { name: "Ready?" })).toBeInTheDocument();
  });

  it("opens the word list from the tab bar", async () => {
    loggedIn();
    vi.mocked(api.getWordList).mockResolvedValue([
      makeWord({ word_id: 1, german: "Tisch" }),
    ]);
    const user = userEvent.setup();
    render(<App />);

    await screen.findByRole("heading", { name: "Ready?" });
    await user.click(screen.getByRole("button", { name: "Words" }));

    expect(await screen.findByRole("heading", { name: "Words" })).toBeInTheDocument();
    expect(await screen.findByText("Tisch")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Practice" }));

    expect(screen.queryByRole("heading", { name: "Words" })).toBeNull();
    expect(screen.getByRole("heading", { name: "Ready?" })).toBeInTheDocument();
  });

  it("opens the achievements from the tab bar", async () => {
    loggedIn();
    vi.mocked(api.getAchievements).mockResolvedValue(makeAchievements());
    const user = userEvent.setup();
    render(<App />);

    await screen.findByRole("heading", { name: "Ready?" });
    await user.click(screen.getByRole("button", { name: "Awards" }));

    expect(await screen.findByRole("heading", { name: "Achievements" })).toBeInTheDocument();
    expect(await screen.findByRole("article", { name: "First steps" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Practice" }));

    expect(screen.queryByRole("heading", { name: "Achievements" })).toBeNull();
  });

  it("opens the collection from the Awards tab", async () => {
    loggedIn();
    vi.mocked(api.getAchievements).mockResolvedValue(makeAchievements());
    const user = userEvent.setup();
    render(<App />);

    await screen.findByRole("heading", { name: "Ready?" });
    await user.click(screen.getByRole("button", { name: "Awards" }));
    await user.click(await screen.findByRole("button", { name: "Collection" }));

    expect(await screen.findByRole("heading", { name: "Collection" })).toBeInTheDocument();
    expect(await screen.findByRole("region", { name: "Your profile" })).toBeInTheDocument();
  });

  it("opens the ending rules from the Words tab", async () => {
    loggedIn();
    vi.mocked(api.getArticleRules).mockResolvedValue([makeRule({ title: "-heit" })]);
    const user = userEvent.setup();
    render(<App />);

    vi.mocked(api.getWordList).mockResolvedValue([]);
    await screen.findByRole("heading", { name: "Ready?" });
    await user.click(screen.getByRole("button", { name: "Words" }));
    await user.click(await screen.findByRole("button", { name: "Ending rules" }));

    expect(await screen.findByRole("heading", { name: "Ending rules" })).toBeInTheDocument();
    expect(await screen.findByRole("article", { name: "-heit" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Practice" }));

    expect(screen.queryByRole("heading", { name: "Ending rules" })).toBeNull();
  });

  it("starts a weak-word round from the profile", async () => {
    loggedIn();
    const user = userEvent.setup();
    render(<App />);

    await screen.findByRole("heading", { name: "Ready?" });
    await user.click(screen.getByRole("button", { name: "Profile" }));
    await user.click(await screen.findByRole("button", { name: "Practise weak words" }));

    await waitFor(() => expect(getQuestions).toHaveBeenLastCalledWith(10, [], "weak"));
    expect(screen.queryByRole("heading", { name: "Anna K." })).toBeNull();
  });

  it("logs out from the profile and shows the login screen", async () => {
    loggedIn();
    const user = userEvent.setup();
    render(<App />);

    await screen.findByRole("heading", { name: "Ready?" });
    await user.click(screen.getByRole("button", { name: "Profile" }));
    await user.click(await screen.findByRole("button", { name: "Log out" }));

    expect(await screen.findByPlaceholderText("Username")).toBeInTheDocument();
    expect(clearToken).toHaveBeenCalled();
  });

  it("deletes the account from the profile and shows the login screen", async () => {
    loggedIn();
    vi.mocked(api.deleteAccount).mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<App />);

    await screen.findByRole("heading", { name: "Ready?" });
    await user.click(screen.getByRole("button", { name: "Profile" }));
    await user.click(await screen.findByRole("button", { name: "Delete account" }));
    await user.type(screen.getByLabelText("Password"), "geheim123");
    await user.click(screen.getByRole("button", { name: "Delete my account" }));

    expect(await screen.findByPlaceholderText("Username")).toBeInTheDocument();
    expect(api.deleteAccount).toHaveBeenCalledWith("geheim123");
  });

  it("applies the saved theme", async () => {
    localStorage.setItem(
      "wortwerk_preferences",
      JSON.stringify({ mode: "dark", accent: "pink", vibrate: true }),
    );
    render(<App />);

    await waitFor(() => {
      expect(document.documentElement.classList.contains("dark")).toBe(true);
    });
    expect(document.documentElement.dataset.accent).toBe("pink");
  });
});