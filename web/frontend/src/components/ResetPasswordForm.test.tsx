import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../api";
import ResetPasswordForm from "./ResetPasswordForm";

vi.mock("../api", async () => {
  const actual = await vi.importActual<typeof import("../api")>("../api");

  return { ...actual, resetWithCode: vi.fn() };
});

const resetWithCode = vi.mocked(api.resetWithCode);

async function fill(user: ReturnType<typeof userEvent.setup>, repeat = "neues-passwort") {
  await user.type(screen.getByPlaceholderText("Username"), " anna ");
  await user.type(screen.getByPlaceholderText("Recovery code"), "abcd-efgh");
  await user.type(screen.getByPlaceholderText(/New password/), "neues-passwort");
  await user.type(screen.getByPlaceholderText("Repeat the new password"), repeat);
  await user.click(screen.getByRole("button", { name: "Set new password" }));
}

describe("ResetPasswordForm", () => {
  beforeEach(() => {
    resetWithCode.mockReset();
  });

  it("changes the password and shows the new code", async () => {
    resetWithCode.mockResolvedValue("WXYZ-2345-6789-ABCD");
    const onBack = vi.fn();
    const user = userEvent.setup();
    render(<ResetPasswordForm onBack={onBack} />);

    await fill(user);

    expect(resetWithCode).toHaveBeenCalledWith("anna", "abcd-efgh", "neues-passwort");
    expect(await screen.findByText("WXYZ-2345-6789-ABCD")).toBeInTheDocument();

    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: "Back to log in" }));

    expect(onBack).toHaveBeenCalledOnce();
  });

  it("does not send mismatching passwords", async () => {
    const user = userEvent.setup();
    render(<ResetPasswordForm onBack={vi.fn()} />);

    await fill(user, "something-else");

    expect(await screen.findByRole("alert")).toHaveTextContent("do not match");
    expect(resetWithCode).not.toHaveBeenCalled();
  });

  it("shows the error of a wrong code", async () => {
    resetWithCode.mockRejectedValue(new Error("The username or recovery code is not correct."));
    const user = userEvent.setup();
    render(<ResetPasswordForm onBack={vi.fn()} />);

    await fill(user);

    expect(await screen.findByRole("alert")).toHaveTextContent("not correct");
  });
});