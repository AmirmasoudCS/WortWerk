import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import DailyProgress from "./DailyProgress";

describe("DailyProgress", () => {
  it("shows the progress towards the goal", () => {
    render(<DailyProgress answered={4} goal={10} />);

    expect(screen.getByText("4 / 10 answers")).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Daily goal" })).toHaveAttribute("aria-valuenow", "4");
    expect(screen.queryByText(/Daily goal reached/)).toBeNull();
  });

  it("caps the bar and celebrates when the goal is passed", () => {
    render(<DailyProgress answered={30} goal={10} />);

    expect(screen.getByText("30 / 10 answers")).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Daily goal" })).toHaveAttribute("aria-valuenow", "10");
    expect(screen.getByText(/Daily goal reached/)).toBeInTheDocument();
  });
});