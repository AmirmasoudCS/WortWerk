import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { getDaily, updateDaily } from "../api";
import DailyCard from "./DailyCard";

vi.mock("../api");

const DAILY = {
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  daily_goal: 10,
  goals: [10, 20, 30],
  answered_today: 10,
  streak: 1,
  best_streak: 4,
  weekly_quests: [],
  day_seconds_left: 7200,
  week_seconds_left: 90000,
  quests: [
    { id: "answers", name: "Answer 15 words", target: 15, value: 10, done: false, points: 5 },
  ],
};

describe("DailyCard", () => {
  beforeEach(() => {
    vi.mocked(getDaily).mockReset().mockResolvedValue(DAILY);
    vi.mocked(updateDaily).mockReset().mockResolvedValue({ ...DAILY, daily_goal: 20 });
  });

  it("shows progress and streak", async () => {
    render(<DailyCard />);

    expect(await screen.findByText("10 / 10 answers")).toBeInTheDocument();
    expect(screen.getByText(/Streak: 1 day · Best: 4/)).toBeInTheDocument();
    expect(screen.getByText(/Daily goal reached/)).toBeInTheDocument();
  });

  it("shows the daily quests", async () => {
    render(<DailyCard />);

    expect(await screen.findByText("Answer 15 words")).toBeInTheDocument();
    expect(screen.getByText("10 / 15")).toBeInTheDocument();
  });

  it("changes the goal", async () => {
    render(<DailyCard />);
    await userEvent.click(await screen.findByRole("button", { name: "20" }));

    expect(updateDaily).toHaveBeenCalledWith({ daily_goal: 20 });
    expect(await screen.findByText("10 / 20 answers")).toBeInTheDocument();
  });

  it("saves the time zone on the first visit", async () => {
    vi.mocked(getDaily).mockResolvedValue({ ...DAILY, timezone: null });
    render(<DailyCard />);
    await screen.findByText("10 / 20 answers");

    expect(updateDaily).toHaveBeenCalledWith({ timezone: DAILY.timezone });
  });
});