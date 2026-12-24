import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../api";
import { makeUser } from "../test/helpers";
import AuthScreen from "./AuthScreen";

vi.mock("../api", async () => {
  const actual = await vi.importActual<typeof import("../api")>("../api");

  return { ...actual, login: vi.fn(), register: vi.fn() };
});

const login = vi.mocked(api.login);
const register = vi.mocked(api.register);

function renderAuth() {
  const onAuthenticated = vi.fn();
  const user = userEvent.setup();

  render(<AuthScreen onAuthenticated={onAuthenticated} />);

  return { user, onAuthenticated };
}

describe("AuthScreen", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("logs in with the trimmed username and the password", async () => {
    login.mockResolvedValue(makeUser());
    const { user, onAuthenticated } = renderAuth();

    await user.type(screen.getByPlaceholderText("Username"), "  anna ");
    await user.type(screen.getByPlaceholderText("Password"), "geheim123");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(login).toHaveBeenCalledWith("anna", "geheim123");
    expect(onAuthenticated).toHaveBeenCalledWith(makeUser());
  });

  it("shows the error when the login fails", async () => {
    login.mockRejectedValue(new Error("Incorrect username or password."));
    const { user, onAuthenticated } = renderAuth();

    await user.type(screen.getByPlaceholderText("Username"), "anna");
    await user.type(screen.getByPlaceholderText("Password"), "falsch1234");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Incorrect username or password.",
    );
    expect(onAuthenticated).not.toHaveBeenCalled();
  });

  it("creates a profile with an optional display name", async () => {
    register.mockResolvedValue({ user: makeUser(), recoveryCode: "ABCD-EFGH-JKMN-PQRS" });
    const { user, onAuthenticated } = renderAuth();

    expect(screen.queryByPlaceholderText("Display name (optional)")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Create a new profile" }));
    await user.type(screen.getByPlaceholderText("Username"), "anna");
    await user.type(screen.getByPlaceholderText("Display name (optional)"), "Anna K.");
    await user.type(screen.getByPlaceholderText(/Password/), "geheim123");
    await user.click(screen.getByRole("button", { name: "Create profile" }));

    expect(register).toHaveBeenCalledWith("anna", "geheim123", "Anna K.");
    expect(await screen.findByText("ABCD-EFGH-JKMN-PQRS")).toBeInTheDocument();
    expect(onAuthenticated).not.toHaveBeenCalled();

    await user.click(screen.getByRole("checkbox", { name: "I saved my recovery code" }));
    await user.click(screen.getByRole("button", { name: "Continue" }));

    expect(onAuthenticated).toHaveBeenCalledOnce();
  });

  it("opens the forgot-password form and goes back", async () => {
    const { user } = renderAuth();

    await user.click(screen.getByRole("button", { name: "Forgot your password?" }));

    expect(screen.getByPlaceholderText("Recovery code")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Back to log in" }));

    expect(screen.getByRole("button", { name: "Log in" })).toBeInTheDocument();
  });

  it("shows the privacy page without logging in", async () => {
    const { user } = renderAuth();

    await user.click(screen.getByRole("button", { name: "Privacy" }));

    expect(screen.getByRole("heading", { name: "What is stored" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Back" }));

    expect(screen.getByRole("button", { name: "Log in" })).toBeInTheDocument();
  });

  it("can switch back from registering to logging in", async () => {
    const { user } = renderAuth();

    await user.click(screen.getByRole("button", { name: "Create a new profile" }));
    await user.click(screen.getByRole("button", { name: "I already have a profile" }));

    expect(screen.getByRole("button", { name: "Log in" })).toBeInTheDocument();
  });

  it("says the server may be waking up when logging in takes long", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    login.mockReturnValue(new Promise(() => {}));
    const { user } = renderAuth();

    await user.type(screen.getByPlaceholderText("Username"), "anna");
    await user.type(screen.getByPlaceholderText("Password"), "geheim123");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(screen.queryByRole("status")).toBeNull();

    act(() => vi.advanceTimersByTime(4500));

    expect(await screen.findByRole("status")).toHaveTextContent("waking up");
  });
});