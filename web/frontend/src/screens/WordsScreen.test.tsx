import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../api";
import { makeWord, makeWordHistory } from "../test/helpers";
import WordsScreen from "./WordsScreen";

vi.mock("../api", async () => {
  const actual = await vi.importActual<typeof import("../api")>("../api");

  return {
    ...actual,
    getWordList: vi.fn(),
    getWordHistory: vi.fn(),
  };
});

const getWordList = vi.mocked(api.getWordList);
const getWordHistory = vi.mocked(api.getWordHistory);

const WORDS = [
  makeWord({ word_id: 1, german: "Tisch", article: "der", level: "A1" }),
  makeWord({
    word_id: 2,
    german: "Mädchen",
    article: "das",
    level: "A1",
    status: "learning",
    attempts: 2,
    correct: 2,
    due_in_days: 1,
  }),
  makeWord({
    word_id: 3,
    german: "Freiheit",
    article: "die",
    level: "B1",
    status: "weak",
    attempts: 4,
    correct: 1,
    due_in_days: 0,
  }),
  makeWord({
    word_id: 4,
    german: "Hund",
    article: "der",
    level: "A1",
    status: "mastered",
    attempts: 6,
    correct: 6,
    due_in_days: 14,
  }),
];

function renderWords() {
  const onUnauthorized = vi.fn();
  const user = userEvent.setup();

  render(<WordsScreen onUnauthorized={onUnauthorized} />);

  return { user, onUnauthorized };
}

function group(name: string) {
  return within(screen.getByRole("group", { name }));
}

async function loaded() {
  return screen.findAllByRole("listitem");
}

describe("WordsScreen", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    getWordList.mockResolvedValue(WORDS);
    getWordHistory.mockResolvedValue(makeWordHistory({ word_id: 4, german: "Hund" }));
  });

  it("shows a loading message first", () => {
    getWordList.mockReturnValue(new Promise(() => {}));
    renderWords();

    expect(screen.getByRole("heading", { name: "Words" })).toBeInTheDocument();
    expect(screen.getByText("Loading words…")).toBeInTheDocument();
  });

  it("lists the words alphabetically with the count", async () => {
    renderWords();

    const items = await loaded();

    expect(items).toHaveLength(4);
    expect(items[0]).toHaveTextContent("Freiheit");
    expect(items[1]).toHaveTextContent("Hund");
    expect(items[2]).toHaveTextContent("Mädchen");
    expect(items[3]).toHaveTextContent("Tisch");
    expect(screen.getByText("4 of 4 words")).toBeInTheDocument();
  });

  it("marks the German words as German and shows each article", async () => {
    renderWords();

    const [freiheit] = await loaded();

    expect(within(freiheit).getByText("Freiheit")).toHaveAttribute("lang", "de");
    expect(within(freiheit).getByText("die")).toBeInTheDocument();
  });

  it("shows level, result, due date and status of each word", async () => {
    renderWords();

    const [freiheit, hund, maedchen, tisch] = await loaded();

    expect(freiheit).toHaveTextContent("B1 · 1/4 correct · due now");
    expect(within(freiheit).getByText("Weak")).toBeInTheDocument();
    expect(hund).toHaveTextContent("A1 · 6/6 correct · due in 14 days");
    expect(within(hund).getByText("Mastered")).toBeInTheDocument();
    expect(maedchen).toHaveTextContent("A1 · 2/2 correct · due tomorrow");
    expect(within(maedchen).getByText("Learning")).toBeInTheDocument();
    expect(tisch).toHaveTextContent("A1 · not practised yet");
    expect(within(tisch).getByText("New")).toBeInTheDocument();
  });

  it("narrows the list while typing", async () => {
    const { user } = renderWords();

    await loaded();
    await user.type(screen.getByLabelText("Search words"), "hund");

    const items = screen.getAllByRole("listitem");

    expect(items).toHaveLength(1);
    expect(items[0]).toHaveTextContent("Hund");
    expect(screen.getByText("1 of 4 words")).toBeInTheDocument();
  });

  it.each(["madchen", "maedchen", "MÄDCHEN"])(
    "finds Mädchen when searching for %s",
    async (query) => {
      const { user } = renderWords();

      await loaded();
      await user.type(screen.getByLabelText("Search words"), query);

      const items = screen.getAllByRole("listitem");

      expect(items).toHaveLength(1);
      expect(items[0]).toHaveTextContent("Mädchen");
    },
  );

  it("tells when nothing matches and can clear the filters", async () => {
    const { user } = renderWords();

    await loaded();
    await user.type(screen.getByLabelText("Search words"), "xyz");

    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
    expect(screen.getByText("No words match your search.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Clear filters" }));

    expect(screen.getAllByRole("listitem")).toHaveLength(4);
    expect(screen.getByLabelText("Search words")).toHaveValue("");
  });

  it("shows how many words each status has", async () => {
    renderWords();

    await loaded();

    const status = group("Status");

    expect(status.getByRole("button", { name: "All (4)" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(status.getByRole("button", { name: "New (1)" })).toBeInTheDocument();
    expect(status.getByRole("button", { name: "Learning (1)" })).toBeInTheDocument();
    expect(status.getByRole("button", { name: "Weak (1)" })).toBeInTheDocument();
    expect(status.getByRole("button", { name: "Mastered (1)" })).toBeInTheDocument();
  });

  it("filters by status", async () => {
    const { user } = renderWords();

    await loaded();
    await user.click(group("Status").getByRole("button", { name: "Weak (1)" }));

    const items = screen.getAllByRole("listitem");

    expect(items).toHaveLength(1);
    expect(items[0]).toHaveTextContent("Freiheit");
    expect(group("Status").getByRole("button", { name: "Weak (1)" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await user.click(group("Status").getByRole("button", { name: /^All/ }));

    expect(screen.getAllByRole("listitem")).toHaveLength(4);
  });

  it("filters by article", async () => {
    const { user } = renderWords();

    await loaded();
    await user.click(group("Article").getByRole("button", { name: "der" }));

    const items = screen.getAllByRole("listitem");

    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent("Hund");
    expect(items[1]).toHaveTextContent("Tisch");
  });

  it("filters by level", async () => {
    const { user } = renderWords();

    await loaded();
    await user.click(group("Level").getByRole("button", { name: "B1" }));

    const items = screen.getAllByRole("listitem");

    expect(items).toHaveLength(1);
    expect(items[0]).toHaveTextContent("Freiheit");
  });

  it("only offers levels when the words have more than one", async () => {
    getWordList.mockResolvedValue([
      makeWord({ word_id: 1, german: "Tisch", level: "A1" }),
      makeWord({ word_id: 2, german: "Hund", level: "A1" }),
    ]);
    renderWords();

    await loaded();

    expect(screen.queryByRole("group", { name: "Level" })).toBeNull();
  });

  it("combines the search with the filters and updates the status counts", async () => {
    const { user } = renderWords();

    await loaded();
    await user.click(group("Article").getByRole("button", { name: "der" }));
    await user.type(screen.getByLabelText("Search words"), "hund");

    const items = screen.getAllByRole("listitem");

    expect(items).toHaveLength(1);
    expect(items[0]).toHaveTextContent("Hund");
    expect(screen.getByText("1 of 4 words")).toBeInTheDocument();
    expect(group("Status").getByRole("button", { name: "Mastered (1)" })).toBeInTheDocument();
    expect(group("Status").getByRole("button", { name: "Weak (0)" })).toBeInTheDocument();
  });

  it("says so when there are no words", async () => {
    getWordList.mockResolvedValue([]);
    renderWords();

    expect(await screen.findByText("There are no words yet.")).toBeInTheDocument();
    expect(screen.queryByLabelText("Search words")).toBeNull();
  });

  it("opens the history of a word when it is tapped", async () => {
    const { user } = renderWords();

    const [, hund] = await loaded();

    await user.click(within(hund).getByRole("button"));

    const dialog = await screen.findByRole("dialog", { name: "Hund" });

    expect(getWordHistory).toHaveBeenCalledWith(4);
    expect(await within(dialog).findByRole("list", { name: "Answers" })).toBeInTheDocument();
  });

  it("closes the history and gives the focus back to the word", async () => {
    const { user } = renderWords();

    const [, hund] = await loaded();
    const row = within(hund).getByRole("button");

    await user.click(row);
    await screen.findByRole("dialog", { name: "Hund" });
    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(row).toHaveFocus();
  });

  it("closes the history with the close button", async () => {
    const { user } = renderWords();

    const [freiheit] = await loaded();

    getWordHistory.mockResolvedValue(makeWordHistory({ word_id: 3, german: "Freiheit" }));
    await user.click(within(freiheit).getByRole("button"));
    await user.click(await screen.findByRole("button", { name: "Close" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(getWordHistory).toHaveBeenCalledWith(3);
  });

  it("logs out when the history says the session has expired", async () => {
    getWordHistory.mockRejectedValue(new api.ApiError(401, "Please log in again."));
    const { user, onUnauthorized } = renderWords();

    const [, hund] = await loaded();

    await user.click(within(hund).getByRole("button"));

    await vi.waitFor(() => expect(onUnauthorized).toHaveBeenCalledTimes(1));
  });

  it("shows an error and can try again", async () => {
    getWordList.mockRejectedValueOnce(new api.ApiError(0, "Cannot reach the server."));
    const { user } = renderWords();

    expect(await screen.findByRole("alert")).toHaveTextContent("Cannot reach the server.");

    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(await loaded()).toHaveLength(4);
    expect(getWordList).toHaveBeenCalledTimes(2);
  });

  it("logs out when the session has expired", async () => {
    getWordList.mockRejectedValue(new api.ApiError(401, "Please log in again."));
    const { onUnauthorized } = renderWords();

    await vi.waitFor(() => expect(onUnauthorized).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("alert")).toBeNull();
  });
});