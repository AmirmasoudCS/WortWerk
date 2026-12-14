import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../api";
import { makeCosmetics } from "../test/helpers";
import CollectionView from "./CollectionView";

vi.mock("../api", async () => {
  const actual = await vi.importActual<typeof import("../api")>("../api");

  return {
    ...actual,
    getCosmetics: vi.fn(),
    saveCosmetics: vi.fn(),
  };
});

const getCosmetics = vi.mocked(api.getCosmetics);
const saveCosmetics = vi.mocked(api.saveCosmetics);

function renderCollection() {
  const onUnauthorized = vi.fn();
  const user = userEvent.setup();

  render(<CollectionView onUnauthorized={onUnauthorized} />);

  return { user, onUnauthorized };
}

describe("CollectionView", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    getCosmetics.mockResolvedValue(makeCosmetics());
  });

  it("shows a loading message first", () => {
    getCosmetics.mockReturnValue(new Promise(() => {}));
    renderCollection();

    expect(screen.getByRole("heading", { name: "Collection" })).toBeInTheDocument();
    expect(screen.getByText("Loading collection…")).toBeInTheDocument();
  });

  it("shows what is on the profile now", async () => {
    renderCollection();

    const preview = within(await screen.findByRole("region", { name: "Your profile" }));

    expect(preview.getByText("Lehrling")).toHaveAttribute("lang", "de");
    expect(preview.getByText("No emblem")).toBeInTheDocument();
  });

  it("has a section for each kind with the number unlocked", async () => {
    renderCollection();

    await screen.findByRole("region", { name: "Your profile" });

    const headings = screen
      .getAllByRole("heading", { level: 2 })
      .map((heading) => heading.textContent);

    expect(headings).toEqual(["Titles2/3", "Emblems1/2", "Banners1/2", "Colours1/2"]);
  });

  it("shows a title in German with its meaning", async () => {
    renderCollection();

    await screen.findByRole("region", { name: "Your profile" });

    const tile = screen.getByRole("button", { name: /Lehrling/ });

    expect(within(tile).getByText("Lehrling")).toHaveAttribute("lang", "de");
    expect(within(tile).getByText("Apprentice")).toBeInTheDocument();
  });

  it("marks the automatic title as chosen when nothing is chosen", async () => {
    renderCollection();

    await screen.findByRole("region", { name: "Your profile" });

    expect(screen.getByRole("button", { name: /Automatic/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /Lehrling/ })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: /No emblem/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /Dawn/ })).toHaveAttribute("aria-pressed", "true");
  });

  it("chooses an unlocked title", async () => {
    const chosen = makeCosmetics({
      equipped: { title: "lehrling", emblem: null, banner: null },
    });
    saveCosmetics.mockResolvedValue(chosen);
    const { user } = renderCollection();

    await screen.findByRole("region", { name: "Your profile" });
    await user.click(screen.getByRole("button", { name: /Lehrling/ }));

    expect(saveCosmetics).toHaveBeenCalledWith({ title: "lehrling" });
    expect(await screen.findByRole("button", { name: /Lehrling/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: /Automatic/ })).toHaveAttribute("aria-pressed", "false");
  });

  it("goes back to the automatic title", async () => {
    getCosmetics.mockResolvedValue(
      makeCosmetics({ equipped: { title: "lehrling", emblem: null, banner: null } }),
    );
    saveCosmetics.mockResolvedValue(makeCosmetics());
    const { user } = renderCollection();

    await screen.findByRole("region", { name: "Your profile" });
    await user.click(screen.getByRole("button", { name: /Automatic/ }));

    expect(saveCosmetics).toHaveBeenCalledWith({ title: null });
  });

  it("chooses an emblem and shows it on the profile preview", async () => {
    const chosen = makeCosmetics();

    chosen.equipped.emblem = "emblem_feather";
    chosen.active.emblem = {
      id: "emblem_feather",
      type: "emblem",
      name: "Feather",
      detail: null,
      icon: "feather",
    };
    saveCosmetics.mockResolvedValue(chosen);
    const { user } = renderCollection();

    await screen.findByRole("region", { name: "Your profile" });
    await user.click(screen.getByRole("button", { name: /Feather/ }));

    expect(saveCosmetics).toHaveBeenCalledWith({ emblem: "emblem_feather" });
    expect(await screen.findByRole("img", { name: "Emblem: Feather" })).toBeInTheDocument();
  });

  it("chooses a banner", async () => {
    saveCosmetics.mockResolvedValue(makeCosmetics());
    const { user } = renderCollection();

    await screen.findByRole("region", { name: "Your profile" });
    await user.click(screen.getByRole("button", { name: /Dawn/ }));

    expect(saveCosmetics).toHaveBeenCalledWith({ banner: "dawn" });
  });

  it("shows how to unlock what is locked and does not allow choosing it", async () => {
    const { user } = renderCollection();

    await screen.findByRole("region", { name: "Your profile" });

    const crown = screen.getByRole("button", { name: /Crown/ });

    expect(crown).toBeDisabled();
    expect(within(crown).getByText(/Wortmeister/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Wortsammler/ })).toBeDisabled();
    expect(within(screen.getByRole("button", { name: /Wortsammler/ })).getByText("Reach level 5")).toBeInTheDocument();

    await user.click(crown);

    expect(saveCosmetics).not.toHaveBeenCalled();
  });

  it("lists the colours with how to unlock them, but does not choose them here", async () => {
    renderCollection();

    await screen.findByRole("region", { name: "Your profile" });

    const colours = screen.getByRole("region", { name: /^Colours/ });

    expect(within(colours).getByText("Indigo")).toBeInTheDocument();
    expect(within(colours).getByText("Unlocked")).toBeInTheDocument();
    expect(within(colours).getByText(/Warm-up/)).toBeInTheDocument();
    expect(within(colours).queryAllByRole("button")).toHaveLength(0);
    expect(within(colours).getByText(/Appearance/)).toBeInTheDocument();
  });

  it("shows why a choice was refused and keeps what was shown", async () => {
    saveCosmetics.mockRejectedValue(new api.ApiError(403, "Feather is not unlocked yet."));
    const { user } = renderCollection();

    await screen.findByRole("region", { name: "Your profile" });
    await user.click(screen.getByRole("button", { name: /Feather/ }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Feather is not unlocked yet.");
    expect(screen.getByRole("button", { name: /Automatic/ })).toHaveAttribute("aria-pressed", "true");
  });

  it("logs out when the session has expired while choosing", async () => {
    saveCosmetics.mockRejectedValue(new api.ApiError(401, "Please log in again."));
    const { user, onUnauthorized } = renderCollection();

    await screen.findByRole("region", { name: "Your profile" });
    await user.click(screen.getByRole("button", { name: /Feather/ }));

    await vi.waitFor(() => expect(onUnauthorized).toHaveBeenCalledTimes(1));
  });

  it("shows an error and can try again", async () => {
    getCosmetics.mockRejectedValueOnce(new api.ApiError(0, "Cannot reach the server."));
    const { user } = renderCollection();

    expect(await screen.findByRole("alert")).toHaveTextContent("Cannot reach the server.");

    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("region", { name: "Your profile" })).toBeInTheDocument();
    expect(getCosmetics).toHaveBeenCalledTimes(2);
  });

  it("logs out when the session has expired while loading", async () => {
    getCosmetics.mockRejectedValue(new api.ApiError(401, "Please log in again."));
    const { onUnauthorized } = renderCollection();

    await vi.waitFor(() => expect(onUnauthorized).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("alert")).toBeNull();
  });
});