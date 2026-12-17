import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../api";
import type { AnswerResult, Question, ReviewOverview } from "../api";
import {
  makeAchievement,
  makeAward,
  makeCosmetic,
  makeRoundSaved,
  makeUser,
  setVibrate,
} from "../test/helpers";
import QuizScreen from "./QuizScreen";

vi.mock("../api", async () => {
  const actual = await vi.importActual<typeof import("../api")>("../api");

  return {
    ...actual,
    getQuestions: vi.fn(),
    getOverview: vi.fn(),
    submitAnswer: vi.fn(),
    saveRound: vi.fn(),
  };
});

const getQuestions = vi.mocked(api.getQuestions);
const getOverview = vi.mocked(api.getOverview);
const submitAnswer = vi.mocked(api.submitAnswer);
const saveRound = vi.mocked(api.saveRound);

const QUESTIONS: Question[] = [
  { word_id: 1, german: "Hund", level: "A1" },
  { word_id: 2, german: "Freiheit", level: "B1" },
];

const OVERVIEW: ReviewOverview = { due: 3, new: 5, weak: 0, total: 8 };

function correct(german: string, article: "der" | "die" | "das"): AnswerResult {
  return {
    is_correct: true,
    correct_article: article,
    german,
    hint: null,
    award: makeAward(),
  };
}

function wrong(
  german: string,
  article: "der" | "die" | "das",
  hint: AnswerResult["hint"] = null,
): AnswerResult {
  return {
    is_correct: false,
    correct_article: article,
    german,
    hint,
    award: makeAward(),
  };
}

function renderQuiz(overrides: Partial<ComponentProps<typeof QuizScreen>> = {}) {
  const onModeChange = vi.fn();
  const onUnauthorized = vi.fn();
  const user = userEvent.setup();

  render(
    <QuizScreen
      user={makeUser()}
      settings={{ size: 10, levels: [] }}
      mode="regular"
      vibrate={true}
      active={true}
      onModeChange={onModeChange}
      onUnauthorized={onUnauthorized}
      {...overrides}
    />,
  );

  return { user, onModeChange, onUnauthorized };
}

async function start(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole("button", { name: "Start" }));
}

describe("QuizScreen", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    getQuestions.mockResolvedValue(QUESTIONS);
    getOverview.mockResolvedValue(OVERVIEW);
    saveRound.mockResolvedValue(makeRoundSaved());
  });

  describe("before the round", () => {
    it("shows the start screen with the word and review counts", async () => {
      renderQuiz();

      expect(await screen.findByRole("heading", { name: "Ready?" })).toBeInTheDocument();
      expect(screen.getByText("2 words · All levels")).toBeInTheDocument();
      expect(screen.getByText("3 due for review · 5 new")).toBeInTheDocument();
      expect(getQuestions).toHaveBeenCalledWith(10, [], "regular");
    });

    it("names the chosen levels", async () => {
      renderQuiz({ settings: { size: 10, levels: ["A1", "B1"] } });

      expect(await screen.findByText("2 words · A1, B1")).toBeInTheDocument();
      expect(getQuestions).toHaveBeenCalledWith(10, ["A1", "B1"], "regular");
    });

    it("tells the user when there are no words", async () => {
      getQuestions.mockResolvedValue([]);
      renderQuiz();

      expect(await screen.findByText("No words found for these settings.")).toBeInTheDocument();
    });

    it("shows an error and can try again", async () => {
      getQuestions.mockRejectedValueOnce(new Error("Cannot reach the server."));
      const { user } = renderQuiz();

      expect(await screen.findByRole("alert")).toHaveTextContent("Cannot reach the server.");

      await user.click(screen.getByRole("button", { name: "Try again" }));

      expect(await screen.findByRole("heading", { name: "Ready?" })).toBeInTheDocument();
      expect(getQuestions).toHaveBeenCalledTimes(2);
    });

    it("logs out when the session has expired", async () => {
      getQuestions.mockRejectedValue(new api.ApiError(401, "Please log in again."));
      const { onUnauthorized } = renderQuiz();

      await waitFor(() => expect(onUnauthorized).toHaveBeenCalled());
    });
  });

  describe("weak words", () => {
    it("offers weak-word practice when there are weak words", async () => {
      getOverview.mockResolvedValue({ ...OVERVIEW, weak: 4 });
      const { user, onModeChange } = renderQuiz();

      await user.click(await screen.findByRole("button", { name: "Practise weak words (4)" }));

      expect(onModeChange).toHaveBeenCalledWith("weak");
    });

    it("does not offer it when there are none", async () => {
      renderQuiz();

      await screen.findByRole("heading", { name: "Ready?" });

      expect(screen.queryByRole("button", { name: /Practise weak words/ })).toBeNull();
    });

    it("asks for weak questions in weak mode and can go back", async () => {
      const { user, onModeChange } = renderQuiz({ mode: "weak" });

      expect(
        await screen.findByText("Words you got wrong and haven't recovered yet."),
      ).toBeInTheDocument();
      expect(getQuestions).toHaveBeenCalledWith(10, [], "weak");

      await user.click(screen.getByRole("button", { name: "Back to regular practice" }));

      expect(onModeChange).toHaveBeenCalledWith("regular");
    });

    it("congratulates the user when no word is weak", async () => {
      getQuestions.mockResolvedValue([]);
      const { user, onModeChange } = renderQuiz({ mode: "weak" });

      expect(await screen.findByText("No weak words right now. Nice work!")).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Back to regular practice" }));

      expect(onModeChange).toHaveBeenCalledWith("regular");
    });
  });

  describe("answering", () => {
    it("starts the clock and shows the first word after Start", async () => {
      const { user } = renderQuiz();

      await start(user);

      expect(screen.getByRole("heading", { name: "Hund" })).toBeInTheDocument();
      expect(screen.getByLabelText("Round time")).toHaveTextContent("0:00");

      for (const article of ["der", "die", "das"]) {
        expect(screen.getByRole("button", { name: article })).toBeEnabled();
      }
    });

    it("sends the chosen article and moves on after a correct answer", async () => {
      submitAnswer.mockResolvedValue(correct("Hund", "der"));
      const { user } = renderQuiz();

      await start(user);
      await user.click(screen.getByRole("button", { name: "der" }));

      expect(await screen.findByText("Richtig!")).toBeInTheDocument();
      expect(submitAnswer).toHaveBeenCalledWith(1, "der", expect.any(Number));

      expect(
        await screen.findByRole("heading", { name: "Freiheit" }, { timeout: 3000 }),
      ).toBeInTheDocument();
    });

    it("shows the correct article, the tip and a Continue button after a mistake", async () => {
      submitAnswer.mockResolvedValue(
        wrong("Hund", "der", { text: "Words ending in -heit are always die.", is_exception: false }),
      );
      const { user } = renderQuiz();

      await start(user);
      await user.click(screen.getByRole("button", { name: "die" }));

      expect(await screen.findByText("Not quite:")).toBeInTheDocument();
      expect(screen.getByText(/Words ending in -heit are always die\./)).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "das" })).toBeNull();

      await user.click(screen.getByRole("button", { name: "Continue" }));

      expect(await screen.findByRole("heading", { name: "Freiheit" })).toBeInTheDocument();
    });

    it("shows no tip when there is no rule", async () => {
      submitAnswer.mockResolvedValue(wrong("Hund", "der"));
      const { user } = renderQuiz();

      await start(user);
      await user.click(screen.getByRole("button", { name: "die" }));

      await screen.findByText("Not quite:");

      expect(screen.queryByText("Tip:", { exact: false })).toBeNull();
    });

    it("vibrates on a wrong answer", async () => {
      const vibrate = vi.fn();
      setVibrate(vibrate);
      submitAnswer.mockResolvedValue(wrong("Hund", "der"));
      const { user } = renderQuiz();

      await start(user);
      await user.click(screen.getByRole("button", { name: "die" }));
      await screen.findByText("Not quite:");

      expect(vibrate).toHaveBeenCalledWith([90, 60, 90]);
    });

    it("does not vibrate when vibration is switched off", async () => {
      const vibrate = vi.fn();
      setVibrate(vibrate);
      submitAnswer.mockResolvedValue(wrong("Hund", "der"));
      const { user } = renderQuiz({ vibrate: false });

      await start(user);
      await user.click(screen.getByRole("button", { name: "die" }));
      await screen.findByText("Not quite:");

      expect(vibrate).not.toHaveBeenCalled();
    });

    it("does not vibrate on a correct answer", async () => {
      const vibrate = vi.fn();
      setVibrate(vibrate);
      submitAnswer.mockResolvedValue(correct("Hund", "der"));
      const { user } = renderQuiz();

      await start(user);
      await user.click(screen.getByRole("button", { name: "der" }));
      await screen.findByText("Richtig!");

      expect(vibrate).not.toHaveBeenCalled();
    });
  });

  describe("finishing a round", () => {
    it("shows the result and saves the round once", async () => {
      submitAnswer
        .mockResolvedValueOnce(wrong("Hund", "der"))
        .mockResolvedValueOnce(wrong("Freiheit", "die"));
      const { user } = renderQuiz();

      await start(user);
      await user.click(screen.getByRole("button", { name: "die" }));
      await user.click(await screen.findByRole("button", { name: "Continue" }));
      await user.click(await screen.findByRole("button", { name: "der" }));
      await user.click(await screen.findByRole("button", { name: "Continue" }));

      expect(await screen.findByText("Round complete")).toBeInTheDocument();
      expect(screen.getByText("0% correct")).toBeInTheDocument();
      expect(screen.getByText("Total time")).toBeInTheDocument();
      expect(screen.getByText("Per word")).toBeInTheDocument();

      await waitFor(() => expect(saveRound).toHaveBeenCalledTimes(1));
      expect(saveRound).toHaveBeenCalledWith("regular", 2, 0, expect.any(Number));
    });

    it("lists the missed words with their correct article", async () => {
      submitAnswer
        .mockResolvedValueOnce(wrong("Hund", "der"))
        .mockResolvedValueOnce(wrong("Freiheit", "die"));
      const { user } = renderQuiz();

      await start(user);
      await user.click(screen.getByRole("button", { name: "die" }));
      await user.click(await screen.findByRole("button", { name: "Continue" }));
      await user.click(await screen.findByRole("button", { name: "der" }));
      await user.click(await screen.findByRole("button", { name: "Continue" }));

      await screen.findByText("Round complete");

      expect(screen.getByText("Hund")).toBeInTheDocument();
      expect(screen.getByText("Freiheit")).toBeInTheDocument();
    });

    it("saves weak rounds with their mode", async () => {
      submitAnswer
        .mockResolvedValueOnce(wrong("Hund", "der"))
        .mockResolvedValueOnce(wrong("Freiheit", "die"));
      const { user } = renderQuiz({ mode: "weak" });

      await start(user);
      await user.click(screen.getByRole("button", { name: "die" }));
      await user.click(await screen.findByRole("button", { name: "Continue" }));
      await user.click(await screen.findByRole("button", { name: "der" }));
      await user.click(await screen.findByRole("button", { name: "Continue" }));

      await waitFor(() => expect(saveRound).toHaveBeenCalled());
      expect(saveRound).toHaveBeenCalledWith("weak", 2, 0, expect.any(Number));
    });

    it("goes back to the start screen to practise again", async () => {
      submitAnswer
        .mockResolvedValueOnce(wrong("Hund", "der"))
        .mockResolvedValueOnce(wrong("Freiheit", "die"));
      const { user } = renderQuiz();

      await start(user);
      await user.click(screen.getByRole("button", { name: "die" }));
      await user.click(await screen.findByRole("button", { name: "Continue" }));
      await user.click(await screen.findByRole("button", { name: "der" }));
      await user.click(await screen.findByRole("button", { name: "Continue" }));
      await user.click(await screen.findByRole("button", { name: "Practise again" }));

      expect(await screen.findByRole("heading", { name: "Ready?" })).toBeInTheDocument();
      expect(screen.getByText(/Last round:/)).toBeInTheDocument();
      expect(getQuestions).toHaveBeenCalledTimes(2);
    });
  });

  describe("keyboard shortcuts", () => {
    it.each([
      ["1", "der"],
      ["2", "die"],
      ["3", "das"],
    ])("answers with the key %s", async (key, article) => {
      submitAnswer.mockResolvedValue(correct("Hund", "der"));
      const { user } = renderQuiz();

      await start(user);
      await screen.findByRole("heading", { name: "Hund" });
      await user.keyboard(key);

      expect(submitAnswer).toHaveBeenCalledWith(1, article, expect.any(Number));
    });

    it("ignores other keys", async () => {
      const { user } = renderQuiz();

      await start(user);
      await screen.findByRole("heading", { name: "Hund" });
      await user.keyboard("4a");

      expect(submitAnswer).not.toHaveBeenCalled();
    });

    it("ignores number keys pressed with Ctrl", async () => {
      const { user } = renderQuiz();

      await start(user);
      await screen.findByRole("heading", { name: "Hund" });
      await user.keyboard("{Control>}1{/Control}");

      expect(submitAnswer).not.toHaveBeenCalled();
    });

    it("ignores the keys while the practice tab is hidden", async () => {
      const { user } = renderQuiz({ active: false });

      await start(user);
      await screen.findByRole("heading", { name: "Hund" });
      await user.keyboard("1");

      expect(submitAnswer).not.toHaveBeenCalled();
    });

    it("answers only once per question", async () => {
      submitAnswer.mockResolvedValue(wrong("Hund", "die"));
      const { user } = renderQuiz();

      await start(user);
      await screen.findByRole("heading", { name: "Hund" });
      await user.keyboard("1");
      await user.keyboard("2");

      expect(submitAnswer).toHaveBeenCalledTimes(1);
    });

    it("starts the round with Enter", async () => {
      const { user } = renderQuiz();

      await screen.findByRole("heading", { name: "Ready?" });
      await user.keyboard("{Enter}");

      expect(screen.getByRole("heading", { name: "Hund" })).toBeInTheDocument();
    });

    it("continues with Enter after a wrong answer", async () => {
      submitAnswer.mockResolvedValue(wrong("Hund", "die"));
      const { user } = renderQuiz();

      await screen.findByRole("heading", { name: "Ready?" });
      await user.keyboard("{Enter}");
      await user.keyboard("1");
      await screen.findByRole("button", { name: "Continue" });
      await user.keyboard("{Enter}");

      expect(await screen.findByRole("heading", { name: "Freiheit" })).toBeInTheDocument();
    });

    it("skips the short pause after a correct answer with Enter", async () => {
      submitAnswer.mockResolvedValue(correct("Hund", "der"));
      const { user } = renderQuiz();

      await screen.findByRole("heading", { name: "Ready?" });
      await user.keyboard("{Enter}");
      await user.keyboard("1");
      await screen.findByText("Richtig!");
      await user.keyboard("{Enter}");

      expect(screen.getByRole("heading", { name: "Freiheit" })).toBeInTheDocument();
    });

    it("leaves Enter alone while a button has the focus", async () => {
      getOverview.mockResolvedValue({ ...OVERVIEW, weak: 4 });
      const { user, onModeChange } = renderQuiz();

      await screen.findByRole("heading", { name: "Ready?" });
      await user.tab();

      expect(screen.getByRole("button", { name: /Practise weak words/ })).toHaveFocus();

      await user.keyboard("{Enter}");

      expect(onModeChange).toHaveBeenCalledTimes(1);
      expect(screen.getByRole("heading", { name: "Ready?" })).toBeInTheDocument();
    });

    it("does not skip the result screen with Enter", async () => {
      submitAnswer
        .mockResolvedValueOnce(wrong("Hund", "der"))
        .mockResolvedValueOnce(wrong("Freiheit", "die"));
      const { user } = renderQuiz();

      await screen.findByRole("heading", { name: "Ready?" });
      await user.keyboard("{Enter}");
      await user.keyboard("2");
      await screen.findByRole("button", { name: "Continue" });
      await user.keyboard("{Enter}");
      await screen.findByRole("heading", { name: "Freiheit" });
      await user.keyboard("1");
      await screen.findByRole("button", { name: "Continue" });
      await user.keyboard("{Enter}");
      await screen.findByText("Round complete");
      await user.keyboard("{Enter}");

      expect(screen.getByText("Round complete")).toBeInTheDocument();
      expect(getQuestions).toHaveBeenCalledTimes(1);
    });
  });

  describe("points", () => {
    function withAward(result: AnswerResult, overrides: Parameters<typeof makeAward>[0]) {
      return { ...result, award: makeAward(overrides) };
    }

    /** The big number of the "Points earned" box (not the lines below it). */
    async function pointsTotal() {
      const box = within(await screen.findByRole("region", { name: "Points earned" }));

      return box.getByText("points earned").previousElementSibling;
    }

    /** Every answer is wrong; the award is the same for both words. */
    function answerWrongly(award: Parameters<typeof makeAward>[0] = {}) {
      submitAnswer.mockImplementation(async (wordId) =>
        withAward(
          wordId === 1 ? wrong("Hund", "der") : wrong("Freiheit", "die"),
          award,
        ),
      );
    }

    async function playTwoWrongAnswers(user: ReturnType<typeof userEvent.setup>) {
      await screen.findByRole("heading", { name: "Ready?" });
      await user.keyboard("{Enter}");
      await user.keyboard("2");
      await screen.findByRole("button", { name: "Continue" });
      await user.keyboard("{Enter}");
      await screen.findByRole("heading", { name: "Freiheit" });
      await user.keyboard("1");
      await screen.findByRole("button", { name: "Continue" });
      await user.keyboard("{Enter}");
      await screen.findByText("Round complete");
    }

    it("shows what a correct answer earned", async () => {
      submitAnswer.mockResolvedValue(
        withAward(correct("Hund", "der"), {
          points_earned: 10,
          parts: { first_answers: 10 },
          points_total: 10,
        }),
      );
      const { user } = renderQuiz();

      await start(user);
      await screen.findByRole("heading", { name: "Hund" });
      await user.keyboard("1");

      expect(await screen.findByText("+10")).toBeInTheDocument();
      expect(screen.getByText("First answer")).toBeInTheDocument();
    });

    it("names every part of what an answer earned", async () => {
      submitAnswer.mockResolvedValue(
        withAward(correct("Hund", "der"), {
          points_earned: 31,
          parts: { reviews: 6, mastery: 25 },
          points_total: 31,
        }),
      );
      const { user } = renderQuiz();

      await start(user);
      await screen.findByRole("heading", { name: "Hund" });
      await user.keyboard("1");

      expect(await screen.findByText("+31")).toBeInTheDocument();
      expect(screen.getByText("Review · Mastered!")).toBeInTheDocument();
    });

    it("shows nothing for an answer that earned no points", async () => {
      submitAnswer.mockResolvedValue(wrong("Hund", "der"));
      const { user } = renderQuiz();

      await start(user);
      await screen.findByRole("heading", { name: "Hund" });
      await user.keyboard("2");

      await screen.findByText("Not quite:");

      expect(screen.queryByText(/^\+\d+$/)).toBeNull();
    });

    it("celebrates a new level right after the answer", async () => {
      submitAnswer.mockResolvedValue(
        withAward(correct("Hund", "der"), {
          points_earned: 10,
          parts: { first_answers: 10 },
          points_total: 105,
          level: 2,
          leveled_up: true,
        }),
      );
      const { user } = renderQuiz();

      await start(user);
      await screen.findByRole("heading", { name: "Hund" });
      await user.keyboard("1");

      expect(await screen.findByText(/Level up! You reached level 2/)).toBeInTheDocument();
    });

    it("adds up the points of the round, with the round bonus", async () => {
      submitAnswer
        .mockResolvedValueOnce(
          withAward(wrong("Hund", "der"), {
            points_earned: 3,
            parts: { first_answers: 3 },
            points_total: 3,
          }),
        )
        .mockResolvedValueOnce(
          withAward(wrong("Freiheit", "die"), {
            points_earned: 3,
            parts: { first_answers: 3 },
            points_total: 6,
          }),
        );
      saveRound.mockResolvedValue(
        makeRoundSaved({ points_earned: 5, parts: { rounds: 5 }, points_total: 11 }),
      );
      const { user } = renderQuiz();

      await playTwoWrongAnswers(user);

      const summary = within(await screen.findByRole("region", { name: "Points earned" }));

      expect(await summary.findByText("+11")).toBeInTheDocument();
      expect(summary.getByText("First answers").nextElementSibling).toHaveTextContent("+6");
      expect(summary.getByText("Rounds").nextElementSibling).toHaveTextContent("+5");
    });

    it("still shows the points of the answers when the round cannot be saved", async () => {
      answerWrongly({ points_earned: 3, parts: { first_answers: 3 }, points_total: 3 });
      saveRound.mockRejectedValue(new Error("Cannot reach the server."));
      const { user } = renderQuiz();

      await playTwoWrongAnswers(user);

      expect(await pointsTotal()).toHaveTextContent("+6");
    });

    it("announces a new level on the result screen", async () => {
      answerWrongly();
      saveRound.mockResolvedValue(
        makeRoundSaved({
          points_earned: 5,
          parts: { rounds: 5 },
          points_total: 105,
          level: 2,
          leveled_up: true,
        }),
      );
      const { user } = renderQuiz();

      await playTwoWrongAnswers(user);

      expect(await screen.findByRole("status")).toHaveTextContent(
        "Level up! You reached level 2.",
      );
    });

    it("leaves out the points box when nothing was earned", async () => {
      answerWrongly();
      const { user } = renderQuiz();

      await playTwoWrongAnswers(user);

      expect(screen.queryByRole("region", { name: "Points earned" })).toBeNull();
      expect(screen.queryByRole("status")).toBeNull();
    });

    it("starts counting again in the next round", async () => {
      answerWrongly({ points_earned: 3, parts: { first_answers: 3 }, points_total: 3 });
      const { user } = renderQuiz();

      await playTwoWrongAnswers(user);
      expect(await pointsTotal()).toHaveTextContent("+6");
      await user.click(screen.getByRole("button", { name: "Practise again" }));
      await screen.findByRole("heading", { name: "Ready?" });

      expect(screen.queryByRole("region", { name: "Points earned" })).toBeNull();
    });
  });

  describe("achievements", () => {
    const FIRST_STEPS = makeAchievement({
      id: "first_answer",
      tier: null,
      name: "First steps",
      description: "Answer your first word.",
    });

    const PERFECT = makeAchievement({
      id: "perfect_1",
      group: "rounds",
      tier: null,
      name: "Perfect round",
      description: "Finish a round with every answer correct.",
    });

    function withAchievements(result: AnswerResult, achievements = [FIRST_STEPS]) {
      return {
        ...result,
        award: makeAward({
          points_earned: 10,
          parts: { first_answers: 10 },
          points_total: 10,
          achievements,
        }),
      };
    }

    async function playTwoWrongAnswers(user: ReturnType<typeof userEvent.setup>) {
      await screen.findByRole("heading", { name: "Ready?" });
      await user.keyboard("{Enter}");
      await user.keyboard("2");
      await screen.findByRole("button", { name: "Continue" });
      await user.keyboard("{Enter}");
      await screen.findByRole("heading", { name: "Freiheit" });
      await user.keyboard("1");
      await screen.findByRole("button", { name: "Continue" });
      await user.keyboard("{Enter}");
      await screen.findByText("Round complete");
    }

    it("announces an achievement right after the answer", async () => {
      submitAnswer.mockResolvedValue(withAchievements(correct("Hund", "der")));
      const { user } = renderQuiz();

      await start(user);
      await screen.findByRole("heading", { name: "Hund" });
      await user.keyboard("1");

      expect(await screen.findByText("Achievement unlocked: First steps")).toBeInTheDocument();
    });

    it("announces every achievement an answer unlocked", async () => {
      submitAnswer.mockResolvedValue(
        withAchievements(correct("Hund", "der"), [FIRST_STEPS, PERFECT]),
      );
      const { user } = renderQuiz();

      await start(user);
      await screen.findByRole("heading", { name: "Hund" });
      await user.keyboard("1");

      expect(await screen.findByText("Achievement unlocked: First steps")).toBeInTheDocument();
      expect(screen.getByText("Achievement unlocked: Perfect round")).toBeInTheDocument();
    });

    it("says nothing when an answer unlocked nothing", async () => {
      submitAnswer.mockResolvedValue(correct("Hund", "der"));
      const { user } = renderQuiz();

      await start(user);
      await screen.findByRole("heading", { name: "Hund" });
      await user.keyboard("1");

      await screen.findByText("Richtig!");

      expect(screen.queryByText(/Achievement unlocked/)).toBeNull();
    });

    it("lists the achievements of the round on the result screen", async () => {
      submitAnswer
        .mockResolvedValueOnce(withAchievements(wrong("Hund", "der")))
        .mockResolvedValueOnce(withAchievements(wrong("Freiheit", "die"), []));
      saveRound.mockResolvedValue(
        makeRoundSaved({ achievements: [PERFECT] }),
      );
      const { user } = renderQuiz();

      await playTwoWrongAnswers(user);

      const box = within(await screen.findByRole("region", { name: "Achievements unlocked" }));

      expect(await box.findByText("Perfect round")).toBeInTheDocument();
      expect(box.getByText("First steps")).toBeInTheDocument();
      expect(box.getByText("Answer your first word.")).toBeInTheDocument();
    });

    it("lists an achievement only once on the result screen", async () => {
      submitAnswer.mockImplementation(async (wordId) =>
        withAchievements(wordId === 1 ? wrong("Hund", "der") : wrong("Freiheit", "die")),
      );
      const { user } = renderQuiz();

      await playTwoWrongAnswers(user);

      const box = within(await screen.findByRole("region", { name: "Achievements unlocked" }));

      expect(box.getAllByText("First steps")).toHaveLength(1);
    });

    it("has no achievements box when nothing was unlocked", async () => {
      submitAnswer.mockImplementation(async (wordId) =>
        wordId === 1 ? wrong("Hund", "der") : wrong("Freiheit", "die"),
      );
      const { user } = renderQuiz();

      await playTwoWrongAnswers(user);

      expect(screen.queryByRole("region", { name: "Achievements unlocked" })).toBeNull();
    });
  });

  describe("collection", () => {
    const TITLE = makeCosmetic();
    const EMBLEM = makeCosmetic({
      id: "emblem_feather",
      type: "emblem",
      name: "Feather",
      detail: null,
      icon: "feather",
    });

    async function playTwoWrongAnswers(user: ReturnType<typeof userEvent.setup>) {
      await screen.findByRole("heading", { name: "Ready?" });
      await user.keyboard("{Enter}");
      await user.keyboard("2");
      await screen.findByRole("button", { name: "Continue" });
      await user.keyboard("{Enter}");
      await screen.findByRole("heading", { name: "Freiheit" });
      await user.keyboard("1");
      await screen.findByRole("button", { name: "Continue" });
      await user.keyboard("{Enter}");
      await screen.findByText("Round complete");
    }

    function answerWithCosmetics(cosmetics = [EMBLEM]) {
      submitAnswer.mockImplementation(async (wordId) => ({
        ...(wordId === 1 ? wrong("Hund", "der") : wrong("Freiheit", "die")),
        award: makeAward({ cosmetics }),
      }));
    }

    it("announces something new right after the answer", async () => {
      submitAnswer.mockResolvedValue({
        ...correct("Hund", "der"),
        award: makeAward({ cosmetics: [EMBLEM, TITLE] }),
      });
      const { user } = renderQuiz();

      await start(user);
      await screen.findByRole("heading", { name: "Hund" });
      await user.keyboard("1");

      expect(await screen.findByText("New emblem unlocked: Feather")).toBeInTheDocument();
      expect(screen.getByText("New title unlocked: Wortsammler")).toBeInTheDocument();
    });

    it("says nothing when nothing new was unlocked", async () => {
      submitAnswer.mockResolvedValue(correct("Hund", "der"));
      const { user } = renderQuiz();

      await start(user);
      await screen.findByRole("heading", { name: "Hund" });
      await user.keyboard("1");

      await screen.findByText("Richtig!");

      expect(screen.queryByText(/unlocked:/)).toBeNull();
    });

    it("lists what is new on the result screen, each thing once", async () => {
      answerWithCosmetics();
      saveRound.mockResolvedValue(makeRoundSaved({ cosmetics: [TITLE] }));
      const { user } = renderQuiz();

      await playTwoWrongAnswers(user);

      const box = within(await screen.findByRole("region", { name: "New in your collection" }));

      expect(await box.findByText("New title unlocked: Wortsammler")).toBeInTheDocument();
      expect(box.getAllByText("New emblem unlocked: Feather")).toHaveLength(1);
    });

    it("has no collection box when nothing new was unlocked", async () => {
      answerWithCosmetics([]);
      const { user } = renderQuiz();

      await playTwoWrongAnswers(user);

      expect(screen.queryByRole("region", { name: "New in your collection" })).toBeNull();
    });
  });
});