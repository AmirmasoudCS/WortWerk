import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { getDaily } from "../api";
import QuestsScreen from "./QuestsScreen";

vi.mock("../api");

const QUEST = { id: "answers", name: "Answer 15 words", target: 15, value: 15, done: true, points: 5 };

describe("QuestsScreen", () => {
  it("lists daily and weekly quests and ticks finished ones", async () => {
    vi.mocked(getDaily).mockResolvedValue({
      timezone: "UTC",
      daily_goal: 10,
      goals: [10],
      answered_today: 15,
      streak: 1,
      best_streak: 1,
      quests: [QUEST],
      weekly_quests: [{ ...QUEST, id: "week_days", name: "Practise on 4 days", done: false }],
      day_seconds_left: 7200,
      week_seconds_left: 90_000,
    });
    render(<QuestsScreen onUnauthorized={vi.fn()} />);

    expect(await screen.findByRole("checkbox", { name: "Answer 15 words" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Practise on 4 days" })).not.toBeChecked();
    expect(screen.getByText("2h 0m left")).toBeInTheDocument();
    expect(screen.getByText("15 / 10 answers")).toBeInTheDocument();
    expect(screen.getByText(/Streak: 1 day · Best: 1/)).toBeInTheDocument();
  });
});