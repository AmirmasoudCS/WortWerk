import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import TabBar from "./TabBar";

describe("TabBar", () => {
  it("shows both tabs and marks the active one", () => {
    render(<TabBar active="profile" onChange={vi.fn()} />);

    expect(screen.getByRole("button", { name: "Profile" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("button", { name: "Practice" })).not.toHaveAttribute(
      "aria-current",
    );
  });

  it("has the tabs in order: Practice, Words, Quests, Rules, Awards, Profile", () => {
    render(<TabBar active="words" onChange={vi.fn()} />);

    const tabs = screen.getAllByRole("button").map((button) => button.textContent);

    expect(tabs).toEqual(["Practice", "Words", "Quests", "Rules", "Awards", "Profile"]);
    expect(screen.getByRole("button", { name: "Words" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("reports the tab that was clicked", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();

    render(<TabBar active="practice" onChange={onChange} />);
    await user.click(screen.getByRole("button", { name: "Profile" }));

    expect(onChange).toHaveBeenCalledWith("profile");
  });

  it("lists the keyboard shortcuts for desktop", () => {
    render(<TabBar active="practice" onChange={vi.fn()} />);

    expect(screen.getByText("Shortcuts")).toBeInTheDocument();
    expect(screen.getByText("answer")).toBeInTheDocument();
    expect(screen.getByText("start / continue")).toBeInTheDocument();
  });
});