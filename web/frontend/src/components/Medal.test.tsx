import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import Medal, { GROUP_ICONS } from "./Medal";

function medalOf(element: HTMLElement): HTMLElement {
  return element.firstElementChild as HTMLElement;
}

describe("Medal", () => {
  it("shows the icon of its group and hides itself from screen readers", () => {
    const { container } = render(<Medal group="mastery" tier="gold" />);
    const medal = medalOf(container);

    expect(medal.querySelector("svg")).toHaveAttribute("data-icon", GROUP_ICONS.mastery);
    expect(medal).toHaveAttribute("aria-hidden", "true");
  });

  it("has an icon for every group of achievements", () => {
    for (const [group, icon] of Object.entries(GROUP_ICONS)) {
      const { container, unmount } = render(<Medal group={group} tier={null} />);

      expect(container.querySelector("svg")).toHaveAttribute("data-icon", icon);
      unmount();
    }
  });

  it("has a star for a group it does not know", () => {
    const { container } = render(<Medal group="something-new" tier={null} />);

    expect(container.querySelector("svg")).toHaveAttribute("data-icon", "star");
  });

  it("colours the medal by tier", () => {
    const bronze = render(<Medal group="answers" tier="bronze" />);
    const gold = render(<Medal group="answers" tier="gold" />);
    const plain = render(<Medal group="answers" tier={null} />);

    expect(medalOf(bronze.container).className).toContain("from-amber-600");
    expect(medalOf(gold.container).className).toContain("from-yellow-300");
    expect(medalOf(plain.container).className).toContain("from-accent");
  });

  it("is grey when the achievement is still locked", () => {
    const { container } = render(<Medal group="answers" tier="gold" locked />);

    expect(medalOf(container).className).toContain("bg-stone-200");
    expect(medalOf(container).className).not.toContain("from-yellow-300");
  });

  it("can be small", () => {
    const { container } = render(<Medal group="answers" tier={null} size="xs" />);

    expect(medalOf(container).className).toContain("h-8");
    expect(container.querySelector("svg")).toHaveClass("h-4");
  });
});