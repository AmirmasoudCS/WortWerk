import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../api";
import RecoveryCodeSettings from "./RecoveryCodeSettings";

vi.mock("../api", async () => {
  const actual = await vi.importActual<typeof import("../api")>("../api");

  return { ...actual, hasRecoveryCode: vi.fn(), createRecoveryCode: vi.fn() };
});

const hasRecoveryCode = vi.mocked(api.hasRecoveryCode);
const createRecoveryCode = vi.mocked(api.createRecoveryCode);

describe("RecoveryCodeSettings", () => {
  beforeEach(() => {
    hasRecoveryCode.mockReset().mockResolvedValue(false);
    createRecoveryCode.mockReset();
  });

  it("tells users without a code to create one", async () => {
    render(<RecoveryCodeSettings />);

    expect(await screen.findByText(/no recovery code yet/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create a recovery code" })).toBeInTheDocument();
  });

  it("creates a code after the password and shows it once", async () => {
    createRecoveryCode.mockResolvedValue("ABCD-EFGH-JKMN-PQRS");
    const user = userEvent.setup();
    render(<RecoveryCodeSettings />);

    await user.click(await screen.findByRole("button", { name: "Create a recovery code" }));
    await user.type(screen.getByPlaceholderText("Your password"), "geheim123");
    await user.click(screen.getByRole("button", { name: "Create code" }));

    expect(createRecoveryCode).toHaveBeenCalledWith("geheim123");
    expect(await screen.findByText("ABCD-EFGH-JKMN-PQRS")).toBeInTheDocument();

    hasRecoveryCode.mockResolvedValue(true);
    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: "Done" }));

    expect(screen.queryByText("ABCD-EFGH-JKMN-PQRS")).toBeNull();
    expect(await screen.findByRole("button", { name: "Create a new recovery code" })).toBeInTheDocument();
  });

  it("shows the error of a wrong password", async () => {
    createRecoveryCode.mockRejectedValue(new Error("The password is incorrect."));
    const user = userEvent.setup();
    render(<RecoveryCodeSettings />);

    await user.click(await screen.findByRole("button", { name: "Create a recovery code" }));
    await user.type(screen.getByPlaceholderText("Your password"), "wrong");
    await user.click(screen.getByRole("button", { name: "Create code" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("incorrect");
  });
});