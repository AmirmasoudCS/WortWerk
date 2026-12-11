import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { makeForecast } from "../test/helpers";
import ForecastCard from "./ForecastCard";

/** The big number belonging to a tile. */
function tileValue(label: string): HTMLElement | null {
  return screen.getByText(label).previousElementSibling as HTMLElement | null;
}

describe("ForecastCard", () => {
  it("shows the due now, next 24 hours and next 7 days numbers", () => {
    render(
      <ForecastCard
        forecast={makeForecast({ due_now: 3, days: [2, 1, 0, 4, 0, 0, 1] })}
      />,
    );

    expect(screen.getByRole("heading", { name: "Review forecast" })).toBeInTheDocument();
    expect(tileValue("Due now")).toHaveTextContent("3");
    expect(tileValue("Next 24 hours")).toHaveTextContent("2");
    expect(tileValue("Next 7 days")).toHaveTextContent("8");
  });

  it("draws one bar for now and one for each day", () => {
    render(
      <ForecastCard
        forecast={makeForecast({ due_now: 3, days: [2, 1, 0, 4, 0, 0, 1] })}
      />,
    );

    const bars = within(screen.getByRole("list", { name: "Reviews coming up" })).getAllByRole(
      "listitem",
    );

    expect(bars).toHaveLength(8);
    expect(bars[0]).toHaveAccessibleName("Now: 3 words");
    expect(bars[1]).toHaveAccessibleName("In 1 day: 2 words");
    expect(bars[4]).toHaveAccessibleName("In 4 days: 4 words");
    expect(bars[7]).toHaveAccessibleName("In 7 days: 1 word");
  });

  it("shows the words due later and the new words", () => {
    render(<ForecastCard forecast={makeForecast({ later: 12, new_words: 5 })} />);

    expect(screen.getByText(/12 words due after that/)).toHaveTextContent(
      "5 new words not started yet",
    );
  });

  it("uses the singular for one word", () => {
    render(<ForecastCard forecast={makeForecast({ later: 1, new_words: 1 })} />);

    expect(screen.getByText(/1 word due after that/)).toHaveTextContent(
      "1 new word not started yet",
    );
  });

  it("copes with nothing being scheduled", () => {
    render(
      <ForecastCard
        forecast={makeForecast({
          due_now: 0,
          days: [0, 0, 0, 0, 0, 0, 0],
          later: 0,
          new_words: 0,
        })}
      />,
    );

    expect(tileValue("Due now")).toHaveTextContent("0");
    expect(tileValue("Next 7 days")).toHaveTextContent("0");
    expect(screen.getByText(/0 words due after that/)).toBeInTheDocument();
  });
});