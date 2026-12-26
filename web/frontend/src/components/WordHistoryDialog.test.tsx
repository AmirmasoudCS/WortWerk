import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../api";
import { makeWord, makeWordHistory } from "../test/helpers";
import WordHistoryDialog from "./WordHistoryDialog";

vi.mock("../api", async () => {
  const actual = await vi.importActual<typeof import("../api")>("../api");

  return {
    ...actual,
    getWordHistory: vi.fn(),
  };
});

const getWordHistory = vi.mocked(api.getWordHistory);

const WORD = makeWord({
  word_id: 7,
  german: "Hund",
  article: "der",
  level: "A1",
  status: "learning",
  attempts: 3,
  correct: 2,
});

function renderDialog() {
  const onClose = vi.fn();
  const onUnauthorized = vi.fn();
  const user = userEvent.setup();

  render(<WordHistoryDialog word={WORD} onClose={onClose} onUnauthorized={onUnauthorized} />);

  return { user, onClose, onUnauthorized };
}

describe("WordHistoryDialog", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    getWordHistory.mockResolvedValue(makeWordHistory());
  });

  it("shows the word right away and loads the history for it", async () => {
    getWordHistory.mockReturnValue(new Promise(() => {}));
    renderDialog();

    const dialog = screen.getByRole("dialog", { name: "Hund" });

    expect(within(dialog).getByText("der")).toBeInTheDocument();
    expect(within(dialog).getByText("Hund")).toHaveAttribute("lang", "de");
    expect(within(dialog).getByText("A1 ·")).toBeInTheDocument();
    expect(within(dialog).getByText("Learning")).toBeInTheDocument();
    expect(within(dialog).getByText("Loading history…")).toBeInTheDocument();
    expect(getWordHistory).toHaveBeenCalledWith(7);
  });

  it("puts the focus on the close button", () => {
    getWordHistory.mockReturnValue(new Promise(() => {}));
    renderDialog();

    expect(screen.getByRole("button", { name: "Close" })).toHaveFocus();
  });

  it("shows the results, the average time and the review schedule", async () => {
    renderDialog();

    await screen.findByRole("list", { name: "Answers" });

    expect(screen.getByText("Results").nextElementSibling).toHaveTextContent("2/3 correct");
    expect(screen.getByText("Average answer time").nextElementSibling).toHaveTextContent("2.5 s");
    expect(screen.getByText("Next review").nextElementSibling).toHaveTextContent("due in 7 days");
    expect(screen.getByText("Review stage").nextElementSibling).toHaveTextContent("3 of 6");
  });

  it("lists the answers, newest first", async () => {
    renderDialog();

    const items = within(await screen.findByRole("list", { name: "Answers" })).getAllByRole(
      "listitem",
    );

    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent("Correct");
    expect(items[0]).toHaveTextContent("der");
    expect(items[0]).toHaveTextContent("2.1 s");
    expect(items[1]).toHaveTextContent("Wrong, you picked");
    expect(items[1]).toHaveTextContent("die");
    expect(items[1]).toHaveTextContent("4.0 s");
    expect(items[2]).toHaveTextContent("–");
  });

  it("does not repeat the date of a review that is due now", async () => {
    getWordHistory.mockResolvedValue(
      makeWordHistory({ due_in_days: 0, box: 0, due_at: "2026-12-10T12:00:00Z" }),
    );
    renderDialog();

    await screen.findByRole("list", { name: "Answers" });

    expect(screen.getByText("Next review").nextElementSibling).toHaveTextContent("due now");
    expect(screen.getByText("due now").parentElement?.children).toHaveLength(2);
  });

  it("shows the memory numbers of the review model", async () => {
    getWordHistory.mockResolvedValue(makeWordHistory());
    renderDialog();

    await screen.findByRole("list", { name: "Answers" });

    expect(screen.getByText("Memory strength").nextElementSibling).toHaveTextContent("12.3 days");
    expect(screen.getByText("Chance you remember it").nextElementSibling).toHaveTextContent("87%");
    expect(screen.getByText("Difficulty").nextElementSibling).toHaveTextContent("5.2 of 10");
  });

  it("says when only the latest answers are listed", async () => {
    getWordHistory.mockResolvedValue(makeWordHistory({ attempts: 60, correct: 40 }));
    renderDialog();

    expect(
      await screen.findByText("Showing the latest 3 of 60 answers."),
    ).toBeInTheDocument();
  });

  it("says so when the word was never answered", async () => {
    getWordHistory.mockResolvedValue(
      makeWordHistory({
        status: "new",
        attempts: 0,
        correct: 0,
        avg_response_ms: null,
        box: null,
        due_in_days: null,
        due_at: null,
        stability_days: null,
        difficulty: null,
        recall_now: null,
        answers: [],
      }),
    );
    renderDialog();

    expect(await screen.findByText("You have not answered this word yet.")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Answers" })).toBeNull();
    expect(screen.queryByText("Next review")).toBeNull();
  });

  it("shows an error and can try again", async () => {
    getWordHistory.mockRejectedValueOnce(new api.ApiError(0, "Cannot reach the server."));
    const { user } = renderDialog();

    expect(await screen.findByRole("alert")).toHaveTextContent("Cannot reach the server.");

    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("list", { name: "Answers" })).toBeInTheDocument();
    expect(getWordHistory).toHaveBeenCalledTimes(2);
  });

  it("logs out when the session has expired", async () => {
    getWordHistory.mockRejectedValue(new api.ApiError(401, "Please log in again."));
    const { onUnauthorized } = renderDialog();

    await vi.waitFor(() => expect(onUnauthorized).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("closes with the close button", async () => {
    const { user, onClose } = renderDialog();

    await user.click(screen.getByRole("button", { name: "Close" }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes with the Escape key", async () => {
    const { user, onClose } = renderDialog();

    await user.keyboard("{Escape}");

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes when the dark area around it is clicked, but not when the window is", async () => {
    const { user, onClose } = renderDialog();
    const dialog = screen.getByRole("dialog", { name: "Hund" });

    await user.click(dialog);

    expect(onClose).not.toHaveBeenCalled();

    await user.click(dialog.parentElement as HTMLElement);

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("keeps Tab inside the window", async () => {
    getWordHistory.mockRejectedValue(new api.ApiError(0, "Cannot reach the server."));
    const { user } = renderDialog();

    await screen.findByRole("alert");

    expect(screen.getByRole("button", { name: "Close" })).toHaveFocus();

    await user.tab();
    expect(screen.getByRole("button", { name: "Try again" })).toHaveFocus();

    await user.tab();
    expect(screen.getByRole("button", { name: "Close" })).toHaveFocus();

    await user.tab({ shift: true });
    expect(screen.getByRole("button", { name: "Try again" })).toHaveFocus();
  });
});