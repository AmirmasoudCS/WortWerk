    import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../api";
import AccountSettings from "./AccountSettings";

vi.mock("../api", async () => {
  const actual = await vi.importActual<typeof import("../api")>("../api");

  return {
    ...actual,
    changePassword: vi.fn(),
    deleteAccount: vi.fn(),
  };
});

const changePassword = vi.mocked(api.changePassword);
const deleteAccount = vi.mocked(api.deleteAccount);

function renderAccount() {
  const onLogout = vi.fn();
  const user = userEvent.setup();

  render(<AccountSettings onLogout={onLogout} />);

  return { user, onLogout };
}

async function fillPasswordForm(
  user: ReturnType<typeof userEvent.setup>,
  values: { current?: string; next?: string; repeat?: string },
) {
  await user.click(screen.getByRole("button", { name: "Change password" }));
  await user.type(screen.getByLabelText("Current password"), values.current ?? "geheim123");
  await user.type(screen.getByLabelText("New password"), values.next ?? "neuespasswort");
  await user.type(
    screen.getByLabelText("Repeat new password"),
    values.repeat ?? "neuespasswort",
  );
}

describe("AccountSettings", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("offers to change the password or delete the account", () => {
    renderAccount();

    expect(screen.getByRole("button", { name: "Change password" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete account" })).toBeInTheDocument();
  });

  it("changes the password and confirms it", async () => {
    changePassword.mockResolvedValue({ status: "ok" });
    const { user, onLogout } = renderAccount();

    await fillPasswordForm(user, {});
    await user.click(screen.getByRole("button", { name: "Save new password" }));

    expect(changePassword).toHaveBeenCalledWith("geheim123", "neuespasswort");
    expect(await screen.findByRole("status")).toHaveTextContent("Your password was changed.");
    expect(screen.queryByLabelText("Current password")).toBeNull();
    expect(onLogout).not.toHaveBeenCalled();
  });

  it("does not send a new password that is too short", async () => {
    const { user } = renderAccount();

    await fillPasswordForm(user, { next: "kurz", repeat: "kurz" });
    await user.click(screen.getByRole("button", { name: "Save new password" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("at least 8 characters");
    expect(changePassword).not.toHaveBeenCalled();
  });

  it("does not send passwords that differ", async () => {
    const { user } = renderAccount();

    await fillPasswordForm(user, { repeat: "andereseingabe" });
    await user.click(screen.getByRole("button", { name: "Save new password" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("do not match");
    expect(changePassword).not.toHaveBeenCalled();
  });

  it("shows the server's message when the current password is wrong", async () => {
    changePassword.mockRejectedValue(
      new api.ApiError(403, "The current password is incorrect."),
    );
    const { user, onLogout } = renderAccount();

    await fillPasswordForm(user, {});
    await user.click(screen.getByRole("button", { name: "Save new password" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The current password is incorrect.",
    );
    expect(onLogout).not.toHaveBeenCalled();
  });

  it("shows the message when too many attempts were made", async () => {
    changePassword.mockRejectedValue(
      new api.ApiError(429, "Too many failed attempts. Try again in 15 minutes."),
    );
    const { user } = renderAccount();

    await fillPasswordForm(user, {});
    await user.click(screen.getByRole("button", { name: "Save new password" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Too many failed attempts");
  });

  it("logs out when the session has expired", async () => {
    changePassword.mockRejectedValue(new api.ApiError(401, "Please log in again."));
    const { user, onLogout } = renderAccount();

    await fillPasswordForm(user, {});
    await user.click(screen.getByRole("button", { name: "Save new password" }));

    await vi.waitFor(() => expect(onLogout).toHaveBeenCalledTimes(1));
  });

  it("cancelling the password form brings back the buttons and clears it", async () => {
    const { user } = renderAccount();

    await fillPasswordForm(user, {});
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.click(screen.getByRole("button", { name: "Change password" }));

    expect(screen.getByLabelText("Current password")).toHaveValue("");
  });

  it("asks for the password before deleting the account", async () => {
    const { user, onLogout } = renderAccount();

    await user.click(screen.getByRole("button", { name: "Delete account" }));

    expect(screen.getByText(/cannot be\s+undone/)).toBeInTheDocument();
    expect(deleteAccount).not.toHaveBeenCalled();
    expect(onLogout).not.toHaveBeenCalled();
  });

  it("deletes the account and logs out", async () => {
    deleteAccount.mockResolvedValue(undefined);
    const { user, onLogout } = renderAccount();

    await user.click(screen.getByRole("button", { name: "Delete account" }));
    await user.type(screen.getByLabelText("Password"), "geheim123");
    await user.click(screen.getByRole("button", { name: "Delete my account" }));

    expect(deleteAccount).toHaveBeenCalledWith("geheim123");
    await vi.waitFor(() => expect(onLogout).toHaveBeenCalledTimes(1));
  });

  it("stays logged in when the password for deleting is wrong", async () => {
    deleteAccount.mockRejectedValue(
      new api.ApiError(403, "The current password is incorrect."),
    );
    const { user, onLogout } = renderAccount();

    await user.click(screen.getByRole("button", { name: "Delete account" }));
    await user.type(screen.getByLabelText("Password"), "falsch1234");
    await user.click(screen.getByRole("button", { name: "Delete my account" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The current password is incorrect.",
    );
    expect(onLogout).not.toHaveBeenCalled();
  });

  it("cancelling the deletion keeps the account", async () => {
    const { user } = renderAccount();

    await user.click(screen.getByRole("button", { name: "Delete account" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(deleteAccount).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Delete account" })).toBeInTheDocument();
  });
});