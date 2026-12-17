import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { makeCosmetics, makeUser } from "../test/helpers";
import ProfileHeader from "./ProfileHeader";

const USER = makeUser({ display_name: "Anna K.", username: "anna" });

describe("ProfileHeader", () => {
  it("shows the name, the user name and since when", () => {
    render(<ProfileHeader user={USER} since="December 2026" cosmetics={null} />);

    expect(screen.getByRole("heading", { name: "Anna K." })).toBeInTheDocument();
    expect(screen.getByText(/@anna/)).toHaveTextContent("@anna · since December 2026");
    expect(screen.getByText("A")).toBeInTheDocument();
  });

  it("leaves out since when it is not known", () => {
    render(<ProfileHeader user={USER} since="" cosmetics={null} />);

    expect(screen.getByText(/@anna/)).toHaveTextContent(/^@anna$/);
  });

  it("shows the title, in German with its meaning on hover", () => {
    const { active } = makeCosmetics();

    render(<ProfileHeader user={USER} since="" cosmetics={active} />);

    const title = screen.getByText("Lehrling");

    expect(title).toHaveAttribute("lang", "de");
    expect(title).toHaveAttribute("title", "Apprentice");
  });

  it("shows the emblem when one is chosen", () => {
    const { active } = makeCosmetics();
    const cosmetics = {
      ...active,
      emblem: { id: "emblem_feather", type: "emblem" as const, name: "Feather", detail: null, icon: "feather" },
    };

    const { container } = render(<ProfileHeader user={USER} since="" cosmetics={cosmetics} />);

    expect(screen.getByRole("img", { name: "Emblem: Feather" })).toBeInTheDocument();
    expect(container.querySelector('svg[data-icon="feather"]')).not.toBeNull();
  });

  it("shows no emblem and no title when there are none", () => {
    const { active } = makeCosmetics();
    const cosmetics = { ...active, title: null, emblem: null };

    const { container } = render(<ProfileHeader user={USER} since="" cosmetics={cosmetics} />);

    expect(screen.queryByRole("img")).toBeNull();
    expect(container.querySelector("[lang='de']")).toBeNull();
  });

  it("uses the chosen banner and the free one while nothing is loaded", () => {
    const { active } = makeCosmetics();
    const ocean = { ...active, banner: { ...active.banner, id: "ocean", name: "Ocean" } };

    const chosen = render(<ProfileHeader user={USER} since="" cosmetics={ocean} />);

    expect(chosen.container.querySelector("[data-banner]")).toHaveAttribute("data-banner", "ocean");
    expect(chosen.container.querySelector("[data-banner]")?.className).toContain("from-sky-300");

    const waiting = render(<ProfileHeader user={USER} since="" cosmetics={null} />);

    expect(waiting.container.querySelector("[data-banner]")).toHaveAttribute("data-banner", "dawn");
  });
});