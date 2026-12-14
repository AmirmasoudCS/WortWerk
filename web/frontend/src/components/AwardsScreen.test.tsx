import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../api";
import { makeAchievements, makeCosmetics } from "../test/helpers";
import AwardsScreen from "./AwardsScreen";

vi.mock("../api", async () => {
  const actual = await vi.importActual<typeof import("../api")>("../api");

  return {
    ...actual,
    getAchievements: vi.fn(),
    getCosmetics: vi.fn(),
  };
});

const getAchievements = vi.mocked(api.getAchievements);
const getCosmetics = vi.mocked(api.getCosmetics);

function renderAwards() {
  const onUnauthorized = vi.fn();
  const user = userEvent.setup();

  render(<AwardsScreen onUnauthorized={onUnauthorized} />);

  return { user, onUnauthorized };
}

function viewButton(name: string) {
  return screen.getByRole("button", { name });
}

describe("AwardsScreen", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    getAchievements.mockResolvedValue(makeAchievements());
    getCosmetics.mockResolvedValue(makeCosmetics());
  });

  it("starts with the achievements", async () => {
    renderAwards();

    expect(await screen.findByRole("heading", { name: "Achievements" })).toBeInTheDocument();
    expect(await screen.findByRole("article", { name: "First steps" })).toBeInTheDocument();
    expect(viewButton("Achievements")).toHaveAttribute("aria-pressed", "true");
    expect(viewButton("Collection")).toHaveAttribute("aria-pressed", "false");
    expect(getCosmetics).not.toHaveBeenCalled();
  });

  it("switches to the collection", async () => {
    const { user } = renderAwards();

    await screen.findByRole("article", { name: "First steps" });
    await user.click(viewButton("Collection"));

    expect(await screen.findByRole("heading", { name: "Collection" })).toBeInTheDocument();
    expect(await screen.findByRole("region", { name: "Your profile" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Achievements" })).toBeNull();
    expect(viewButton("Collection")).toHaveAttribute("aria-pressed", "true");
  });

  it("switches back to the achievements", async () => {
    const { user } = renderAwards();

    await screen.findByRole("article", { name: "First steps" });
    await user.click(viewButton("Collection"));
    await screen.findByRole("region", { name: "Your profile" });
    await user.click(viewButton("Achievements"));

    expect(await screen.findByRole("article", { name: "First steps" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Collection" })).toBeNull();
  });

  it("logs out from the collection when the session has expired", async () => {
    getCosmetics.mockRejectedValue(new api.ApiError(401, "Please log in again."));
    const { user, onUnauthorized } = renderAwards();

    await screen.findByRole("article", { name: "First steps" });
    await user.click(viewButton("Collection"));

    await vi.waitFor(() => expect(onUnauthorized).toHaveBeenCalledTimes(1));
  });
});