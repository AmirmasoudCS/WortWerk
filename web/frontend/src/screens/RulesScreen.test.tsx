import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../api";
import { makeRule } from "../test/helpers";
import RulesScreen from "./RulesScreen";

vi.mock("../api", async () => {
  const actual = await vi.importActual<typeof import("../api")>("../api");

  return {
    ...actual,
    getArticleRules: vi.fn(),
  };
});

const getArticleRules = vi.mocked(api.getArticleRules);

const RULES = [
  makeRule({
    title: "-heit",
    article: "die",
    strength: "always",
    description: "Words ending in -heit are always die.",
    example: "die Gesundheit",
    follows: [
      { german: "Freiheit", article: "die" },
      { german: "Gesundheit", article: "die" },
    ],
  }),
  makeRule({
    kind: "category",
    title: "Months",
    article: "der",
    strength: "always",
    description: "Months are always der.",
    example: "der Januar",
    follows: [{ german: "Mai", article: "der" }],
    exceptions: [{ german: "Dezember", article: "die" }],
  }),
  makeRule({
    title: "-ung",
    article: "die",
    strength: "nearly always",
    description: "Words ending in -ung are nearly always die.",
    example: "die Zeitung",
    follows: [{ german: "Zeitung", article: "die" }],
    exceptions: [{ german: "Sprung", article: "der" }],
  }),
  makeRule({
    title: "-e",
    article: "die",
    strength: "mostly",
    description: "Most words ending in -e are die.",
    example: "die Lampe",
    note: "There are many exceptions, such as male people and animals.",
  }),
];

function renderRules() {
  const onUnauthorized = vi.fn();
  const user = userEvent.setup();

  render(<RulesScreen onUnauthorized={onUnauthorized} />);

  return { user, onUnauthorized };
}

function card(title: string) {
  return within(screen.getByRole("article", { name: title }));
}

describe("RulesScreen", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    getArticleRules.mockResolvedValue(RULES);
  });

  it("shows a loading message first", () => {
    getArticleRules.mockReturnValue(new Promise(() => {}));
    renderRules();

    expect(screen.getByRole("heading", { name: "Ending rules" })).toBeInTheDocument();
    expect(screen.getByText("Loading rules…")).toBeInTheDocument();
  });

  it("groups the rules by strength, strongest first", async () => {
    renderRules();

    await screen.findByRole("article", { name: "-heit" });

    const headings = screen
      .getAllByRole("heading", { level: 2 })
      .map((heading) => heading.firstChild?.textContent);

    expect(headings).toEqual(["Always", "Nearly always", "Mostly"]);
  });

  it("shows the rule, its article and an example", async () => {
    renderRules();

    await screen.findByRole("article", { name: "-heit" });

    const heit = card("-heit");

    expect(heit.getByRole("heading", { name: "-heit" })).toBeInTheDocument();
    expect(heit.getByText("die")).toBeInTheDocument();
    expect(heit.getByText("Words ending in -heit are always die.")).toBeInTheDocument();
    expect(heit.getByText("die Gesundheit")).toHaveAttribute("lang", "de");
  });

  it("shows the note of a rule that has one", async () => {
    renderRules();

    await screen.findByRole("article", { name: "-e" });

    expect(card("-e").getByText(/many exceptions/)).toBeInTheDocument();
    expect(card("-heit").queryByText(/many exceptions/)).toBeNull();
  });

  it("lists the words that follow a rule alphabetically", async () => {
    renderRules();

    await screen.findByRole("article", { name: "-heit" });

    const words = within(
      card("-heit").getByRole("list", { name: "Words that follow the rule" }),
    ).getAllByRole("listitem");

    expect(words.map((word) => word.textContent)).toEqual(["Freiheit", "Gesundheit"]);
    expect(words[0]).toHaveAttribute("lang", "de");
  });

  it("lists the exceptions with their article", async () => {
    renderRules();

    await screen.findByRole("article", { name: "-ung" });

    const exceptions = within(card("-ung").getByRole("list", { name: "Exceptions" }));

    expect(exceptions.getByText("Sprung")).toBeInTheDocument();
    expect(exceptions.getByText("der")).toBeInTheDocument();
    expect(card("-heit").queryByRole("list", { name: "Exceptions" })).toBeNull();
  });

  it("summarizes how the vocabulary fits each rule", async () => {
    renderRules();

    await screen.findByRole("article", { name: "-heit" });

    expect(card("-heit").getByText("2 words follow it")).toBeInTheDocument();
    expect(card("-ung").getByText("1 word follows it · 1 exception")).toBeInTheDocument();
    expect(
      card("-e").getByText("No words with this rule in your vocabulary yet."),
    ).toBeInTheDocument();
  });

  it("filters the rules by article", async () => {
    const { user } = renderRules();

    await screen.findByRole("article", { name: "-heit" });
    await user.click(
      within(screen.getByRole("group", { name: "Article" })).getByRole("button", {
        name: "der",
      }),
    );

    expect(screen.getByRole("article", { name: "Months" })).toBeInTheDocument();
    expect(screen.queryByRole("article", { name: "-heit" })).toBeNull();
    expect(screen.queryByRole("heading", { name: /Nearly always/ })).toBeNull();

    await user.click(
      within(screen.getByRole("group", { name: "Article" })).getByRole("button", {
        name: "All",
      }),
    );

    expect(screen.getByRole("article", { name: "-heit" })).toBeInTheDocument();
  });

  it("says so when there are no rules", async () => {
    getArticleRules.mockResolvedValue([]);
    renderRules();

    expect(await screen.findByText("There are no rules yet.")).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Article" })).toBeNull();
  });

  it("shows an error and can try again", async () => {
    getArticleRules.mockRejectedValueOnce(new api.ApiError(0, "Cannot reach the server."));
    const { user } = renderRules();

    expect(await screen.findByRole("alert")).toHaveTextContent("Cannot reach the server.");

    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("article", { name: "-heit" })).toBeInTheDocument();
    expect(getArticleRules).toHaveBeenCalledTimes(2);
  });

  it("logs out when the session has expired", async () => {
    getArticleRules.mockRejectedValue(new api.ApiError(401, "Please log in again."));
    const { onUnauthorized } = renderRules();

    await vi.waitFor(() => expect(onUnauthorized).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("alert")).toBeNull();
  });
});