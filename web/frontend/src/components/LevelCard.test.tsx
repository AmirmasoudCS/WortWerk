import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { makeGamification } from "../test/helpers";
import LevelCard from "./LevelCard";

describe("LevelCard", () => {
  it("shows the level and the points", () => {
    render(<LevelCard summary={makeGamification({ points: 1240, level: 5 })} />);

    expect(screen.getByRole("heading", { name: "Level and points" })).toBeInTheDocument();
    expect(screen.getByText("1,240")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /^Level 5,/ })).toBeInTheDocument();
  });

  it("says how many points are missing for the next level", () => {
    render(
      <LevelCard summary={makeGamification({ level: 5, points_to_next: 1180 })} />,
    );

    expect(screen.getByText("1,180 points to level 6")).toBeInTheDocument();
  });

  it("describes the progress to the next level in words", () => {
    render(
      <LevelCard
        summary={makeGamification({
          level: 2,
          level_start: 100,
          next_level_at: 300,
          points_into_level: 100,
        })}
      />,
    );

    expect(
      screen.getByRole("img", { name: "Level 2, 50% of the way to level 3" }),
    ).toBeInTheDocument();
  });

  it("lists where the points come from", () => {
    render(
      <LevelCard
        summary={makeGamification({
          points: 100,
          breakdown: {
            first_answers: 60,
            reviews: 15,
            extra_practice: 0,
            mastery: 25,
            rounds: 0,
            quests: 0,
          },
        })}
      />,
    );

    const items = within(screen.getByRole("list", { name: "Points by source" })).getAllByRole(
      "listitem",
    );

    expect(items.map((item) => item.textContent)).toEqual([
      "First answers60",
      "Reviews15",
      "Extra practice0",
      "Mastery bonuses25",
      "Rounds0",
      "Daily quests0",
    ]);
  });

  it("starts with an empty card", () => {
    render(
      <LevelCard
        summary={makeGamification({
          points: 0,
          level: 1,
          level_start: 0,
          next_level_at: 100,
          points_into_level: 0,
          points_to_next: 100,
          breakdown: {
            first_answers: 0,
            reviews: 0,
            extra_practice: 0,
            mastery: 0,
            rounds: 0,
            quests: 0,
          },
        })}
      />,
    );

    expect(screen.getByText("100 points to level 2")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Level 1, 0% of the way to level 2" })).toBeInTheDocument();
  });

  it("explains how points are earned", () => {
    render(<LevelCard summary={makeGamification()} />);

    const rules = within(screen.getByRole("list", { name: "How points are earned" }));

    expect(screen.getByText("How points work")).toBeInTheDocument();
    expect(rules.getByText("First answer to a word:")).toBeInTheDocument();
    expect(rules.getByText("+10 if correct, +3 if wrong")).toBeInTheDocument();
    expect(screen.getByText(/A wrong answer never costs points/)).toBeInTheDocument();
  });
});