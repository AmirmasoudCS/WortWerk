import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../api";
import { makeAchievement, makeAchievements } from "../test/helpers";
import AchievementsScreen from "./AchievementsScreen";

vi.mock("../api", async () => {
  const actual = await vi.importActual<typeof import("../api")>("../api");

  return {
    ...actual,
    getAchievements: vi.fn(),
  };
});

const getAchievements = vi.mocked(api.getAchievements);

function renderAchievements() {
  const onUnauthorized = vi.fn();
  const user = userEvent.setup();

  render(<AchievementsScreen onUnauthorized={onUnauthorized} />);

  return { user, onUnauthorized };
}

function card(name: string) {
  return within(screen.getByRole("article", { name }));
}

function filterButton(name: string) {
  return within(screen.getByRole("group", { name: "Show" })).getByRole("button", { name });
}

describe("AchievementsScreen", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    getAchievements.mockResolvedValue(makeAchievements());
  });

  it("shows a loading message first", () => {
    getAchievements.mockReturnValue(new Promise(() => {}));
    renderAchievements();

    expect(screen.getByRole("heading", { name: "Achievements" })).toBeInTheDocument();
    expect(screen.getByText("Loading achievements…")).toBeInTheDocument();
  });

  it("shows how many achievements are unlocked", async () => {
    renderAchievements();

    const bar = await screen.findByRole("progressbar", { name: "Achievements unlocked" });

    expect(bar).toHaveAttribute("aria-valuenow", "1");
    expect(bar).toHaveAttribute("aria-valuemax", "4");
    expect(screen.getByText("of 4 unlocked")).toBeInTheDocument();
  });

  it("groups the achievements and counts the unlocked ones in each group", async () => {
    renderAchievements();

    await screen.findByRole("article", { name: "First steps" });

    const headings = screen
      .getAllByRole("heading", { level: 2 })
      .map((heading) => heading.textContent);

    expect(headings).toEqual(["Answers1/3", "Accuracy0/1"]);
  });

  it("shows an unlocked achievement with its date", async () => {
    renderAchievements();

    await screen.findByRole("article", { name: "First steps" });

    const first = card("First steps");

    expect(first.getByText("Answer your first word.")).toBeInTheDocument();
    expect(first.getByText(/^Unlocked .*Dec 2026$/)).toBeInTheDocument();
    expect(first.queryByRole("progressbar")).toBeNull();
  });

  it("shows the tier of an achievement that has one", async () => {
    renderAchievements();

    await screen.findByRole("article", { name: "Warm-up" });

    expect(card("Warm-up").getByText("Bronze")).toBeInTheDocument();
    expect(card("Regular").getByText("Silver")).toBeInTheDocument();
    expect(card("First steps").queryByText(/Bronze|Silver|Gold/)).toBeNull();
  });

  it("shows the progress towards a locked achievement", async () => {
    renderAchievements();

    await screen.findByRole("article", { name: "Warm-up" });

    const warmUp = card("Warm-up");
    const bar = warmUp.getByRole("progressbar", { name: "Warm-up progress" });

    expect(bar).toHaveAttribute("aria-valuenow", "37");
    expect(bar).toHaveAttribute("aria-valuemax", "100");
    expect(warmUp.getByText("37 of 100")).toBeInTheDocument();
    expect(warmUp.queryByText(/Unlocked/)).toBeNull();
  });

  it("shows the unit of the progress", async () => {
    renderAchievements();

    await screen.findByRole("article", { name: "Steady aim" });

    expect(card("Steady aim").getByText("87.5% of 90%")).toBeInTheDocument();
  });

  it("counts the achievements in the filter buttons", async () => {
    renderAchievements();

    await screen.findByRole("article", { name: "First steps" });

    expect(filterButton("All (4)")).toHaveAttribute("aria-pressed", "true");
    expect(filterButton("Unlocked (1)")).toBeInTheDocument();
    expect(filterButton("Locked (3)")).toBeInTheDocument();
  });

  it("can show only the unlocked achievements", async () => {
    const { user } = renderAchievements();

    await screen.findByRole("article", { name: "First steps" });
    await user.click(filterButton("Unlocked (1)"));

    expect(screen.getAllByRole("article")).toHaveLength(1);
    expect(screen.getByRole("article", { name: "First steps" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /Accuracy/ })).toBeNull();
  });

  it("can show only the locked achievements", async () => {
    const { user } = renderAchievements();

    await screen.findByRole("article", { name: "First steps" });
    await user.click(filterButton("Locked (3)"));

    expect(screen.getAllByRole("article")).toHaveLength(3);
    expect(screen.queryByRole("article", { name: "First steps" })).toBeNull();
  });

  it("says so when nothing is unlocked yet", async () => {
    getAchievements.mockResolvedValue(
      makeAchievements({
        unlocked: 0,
        achievements: [makeAchievement()],
        total: 1,
      }),
    );
    const { user } = renderAchievements();

    await screen.findByRole("article", { name: "Warm-up" });
    await user.click(filterButton("Unlocked (0)"));

    expect(screen.getByText(/Nothing unlocked yet/)).toBeInTheDocument();
  });

  it("says so when everything is unlocked", async () => {
    getAchievements.mockResolvedValue(
      makeAchievements({
        unlocked: 1,
        total: 1,
        achievements: [makeAchievement({ unlocked: true, unlocked_at: "2026-12-10T12:00:00Z" })],
      }),
    );
    const { user } = renderAchievements();

    await screen.findByRole("article", { name: "Warm-up" });
    await user.click(filterButton("Locked (0)"));

    expect(screen.getByText("Everything is unlocked. Well done!")).toBeInTheDocument();
  });

  it("shows an error and can try again", async () => {
    getAchievements.mockRejectedValueOnce(new api.ApiError(0, "Cannot reach the server."));
    const { user } = renderAchievements();

    expect(await screen.findByRole("alert")).toHaveTextContent("Cannot reach the server.");

    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("article", { name: "First steps" })).toBeInTheDocument();
    expect(getAchievements).toHaveBeenCalledTimes(2);
  });

  it("logs out when the session has expired", async () => {
    getAchievements.mockRejectedValue(new api.ApiError(401, "Please log in again."));
    const { onUnauthorized } = renderAchievements();

    await vi.waitFor(() => expect(onUnauthorized).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("alert")).toBeNull();
  });
});