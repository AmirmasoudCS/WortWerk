import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { makeMixups } from "../test/helpers";
import MixupsCard from "./MixupsCard";

describe("MixupsCard", () => {
  it("names the most common mix-up", () => {
    render(<MixupsCard mixups={makeMixups()} />);

    expect(screen.getByRole("heading", { name: "Mix-ups" })).toBeInTheDocument();
    expect(screen.getByText("You most often pick der for die words.")).toBeInTheDocument();
  });

  it("lists every mix-up with its numbers", () => {
    render(<MixupsCard mixups={makeMixups()} />);

    const items = within(screen.getByRole("list", { name: "Most common mix-ups" })).getAllByRole(
      "listitem",
    );

    expect(items).toHaveLength(2);
    expect(items[0]).toHaveAccessibleName(
      "Correct answer die, your answer der: 4 times, 20%",
    );
    expect(items[1]).toHaveAccessibleName(
      "Correct answer das, your answer die: 2 times, 10%",
    );
  });

  it("shows how often, the share and example words", () => {
    render(<MixupsCard mixups={makeMixups()} />);

    const [first, second] = screen.getAllByRole("listitem");

    expect(within(first).getByText("4 times")).toBeInTheDocument();
    expect(
      within(first).getByText("20% of your answers to die words were der."),
    ).toBeInTheDocument();
    expect(within(first).getByText("Katze, Lampe")).toHaveAttribute("lang", "de");
    expect(within(second).getByText("Buch")).toBeInTheDocument();
  });

  it("labels the correct article and the article that was picked", () => {
    render(<MixupsCard mixups={makeMixups()} />);

    const [first] = screen.getAllByRole("listitem");

    expect(within(first).getByText("Correct")).toBeInTheDocument();
    expect(within(first).getByText("Your answer")).toBeInTheDocument();
    expect(within(first).getByText("Correct").nextElementSibling).toHaveTextContent("die");
    expect(within(first).getByText("Your answer").nextElementSibling).toHaveTextContent("der");
  });

  it("uses the singular for one time", () => {
    const mixups = makeMixups({
      total_wrong: 1,
      pairs: [
        {
          correct: "das",
          chosen: "der",
          count: 1,
          attempts: 1,
          rate: 100,
          examples: ["Buch"],
        },
      ],
    });

    render(<MixupsCard mixups={mixups} />);

    expect(screen.getByText("1 time")).toBeInTheDocument();
  });

  it("leaves out the examples when there are none", () => {
    const mixups = makeMixups({
      pairs: [
        {
          correct: "das",
          chosen: "der",
          count: 1,
          attempts: 1,
          rate: 100,
          examples: [],
        },
      ],
    });

    render(<MixupsCard mixups={mixups} />);

    expect(screen.queryByText(/e\.g\./)).toBeNull();
  });

  it("says how many answers were wrong in total", () => {
    render(<MixupsCard mixups={makeMixups({ total_wrong: 6, total_answers: 60 })} />);

    expect(screen.getByText("6 of your 60 answers were wrong.")).toBeInTheDocument();
  });

  it("says so when every answer was correct", () => {
    render(
      <MixupsCard mixups={makeMixups({ total_answers: 20, total_wrong: 0, pairs: [] })} />,
    );

    expect(
      screen.getByText("No mix-ups so far: every answer was correct."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Most common mix-ups" })).toBeNull();
  });
});