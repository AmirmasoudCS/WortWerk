import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../api";
import WordsHubScreen from "./WordsHubScreen";

vi.mock("../api", async () => {
  const actual = await vi.importActual<typeof import("../api")>("../api");

  return { ...actual, getWordList: vi.fn(), getArticleRules: vi.fn() };
});

describe("WordsHubScreen", () => {
  beforeEach(() => {
    vi.mocked(api.getWordList).mockReset().mockResolvedValue([]);
    vi.mocked(api.getArticleRules).mockReset().mockResolvedValue([]);
  });

  it("starts with the word list and switches to the ending rules and back", async () => {
    const user = userEvent.setup();
    render(<WordsHubScreen onUnauthorized={vi.fn()} />);

    expect(screen.getByRole("button", { name: "Word list" })).toHaveAttribute("aria-pressed", "true");
    expect(api.getArticleRules).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Ending rules" }));

    expect(await screen.findByRole("heading", { name: "Ending rules" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ending rules" })).toHaveAttribute("aria-pressed", "true");

    await user.click(screen.getByRole("button", { name: "Word list" }));

    expect(screen.queryByRole("heading", { name: "Ending rules" })).toBeNull();
  });
});