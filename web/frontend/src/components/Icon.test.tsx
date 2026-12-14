import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import Icon, { ICON_NAMES } from "./Icon";

describe("Icon", () => {
  it("draws the icon with the given name", () => {
    const { container } = render(<Icon name="trophy" />);

    expect(container.querySelector("svg")).toHaveAttribute("data-icon", "trophy");
  });

  it("is decoration, hidden from screen readers", () => {
    const { container } = render(<Icon name="brain" />);

    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("passes the class on", () => {
    const { container } = render(<Icon name="flame" className="h-6 w-6" />);

    expect(container.querySelector("svg")).toHaveClass("h-6", "w-6");
  });

  it("draws a star for a name it does not know", () => {
    const { container } = render(<Icon name="no-such-icon" />);

    expect(container.querySelector("svg")).toHaveAttribute("data-icon", "star");
  });

  it("knows every icon the server can ask for", () => {
    for (const name of [
      "feather",
      "sparkles",
      "leaf",
      "brain",
      "target",
      "rocket",
      "shield",
      "star",
      "flame",
      "book-open",
      "gem",
      "trophy",
      "crown",
    ]) {
      expect(ICON_NAMES).toContain(name);
    }
  });

  it("draws every icon it knows", () => {
    for (const name of ICON_NAMES) {
      const { container, unmount } = render(<Icon name={name} />);

      expect(container.querySelector("svg")).toHaveAttribute("data-icon", name);
      unmount();
    }
  });
});