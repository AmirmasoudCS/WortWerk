import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { DEFAULT_PREFERENCES, UNLOCKABLE_ACCENTS } from "../preferences";
import { makeCosmetic, makeCosmetics } from "../test/helpers";
import AppearanceSettings from "./AppearanceSettings";

const ACCENT_ITEMS = makeCosmetics().items.filter((item) => item.type === "accent");

// All five colours, as the server lists them once everything is unlocked.
const ALL_UNLOCKED = UNLOCKABLE_ACCENTS.map((accent) =>
  makeCosmetic({
    id: accent.id,
    type: "accent",
    name: accent.label,
    detail: null,
    unlocked: true,
    hint: "Unlocked",
  }),
);

function renderSettings(unlockable = ACCENT_ITEMS, onChange = vi.fn()) {
  const user = userEvent.setup();

  render(
    <AppearanceSettings
      preferences={DEFAULT_PREFERENCES}
      onChange={onChange}
      unlockable={unlockable}
    />,
  );

  return { user, onChange };
}

describe("AppearanceSettings colours", () => {
  it("always offers the seven free colours", () => {
    renderSettings([]);

    for (const name of ["Blue", "Purple", "Pink", "Yellow", "Green", "Orange", "Teal"]) {
      expect(screen.getByRole("button", { name })).toBeEnabled();
    }
  });

  it("offers an unlocked colour like the free ones", async () => {
    const { user, onChange } = renderSettings();

    await user.click(screen.getByRole("button", { name: "Indigo" }));

    expect(onChange).toHaveBeenCalledWith({ ...DEFAULT_PREFERENCES, accent: "indigo" });
  });

  it("shows a locked colour with a lock that cannot be chosen", async () => {
    const { user, onChange } = renderSettings();

    const sky = screen.getByRole("button", { name: "Sky (locked)" });

    expect(sky).toBeDisabled();
    expect(sky.querySelector("svg")).toHaveAttribute("data-icon", "lock");

    await user.click(sky);

    expect(onChange).not.toHaveBeenCalled();
  });

  it("says how to unlock each locked colour", () => {
    renderSettings();

    const list = within(screen.getByRole("list", { name: "Locked colours" }));

    expect(list.getByText("Sky:")).toBeInTheDocument();
    expect(list.getByText(/Warm-up/)).toBeInTheDocument();
    expect(list.queryByText("Indigo:")).toBeNull();
  });

  it("keeps every unlockable colour locked until the server says otherwise", () => {
    renderSettings([]);

    for (const name of ["Indigo", "Sky", "Fuchsia", "Lime", "Slate"]) {
      expect(screen.getByRole("button", { name: `${name} (locked)` })).toBeDisabled();
    }
  });

  it("has no list of locked colours when everything is unlocked", () => {
    renderSettings(ALL_UNLOCKED);

    expect(screen.queryByRole("list", { name: "Locked colours" })).toBeNull();

    for (const accent of UNLOCKABLE_ACCENTS) {
      expect(screen.getByRole("button", { name: accent.label })).toBeEnabled();
    }
  });
});