import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import RecoveryCodePanel from "./RecoveryCodePanel";

describe("RecoveryCodePanel", () => {
  it("shows the code and only continues after the user confirms", async () => {
    const onDone = vi.fn();
    const user = userEvent.setup();
    render(<RecoveryCodePanel code="ABCD-EFGH-JKMN-PQRS" buttonLabel="Continue" onDone={onDone} />);

    expect(screen.getByText("ABCD-EFGH-JKMN-PQRS")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();

    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: "Continue" }));

    expect(onDone).toHaveBeenCalledOnce();
  });

  it("copies the code", async () => {
    const user = userEvent.setup();
    render(<RecoveryCodePanel code="ABCD-EFGH-JKMN-PQRS" buttonLabel="Done" onDone={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: "Copy code" }));

    expect(await screen.findByRole("button", { name: "Copied" })).toBeInTheDocument();
    expect(await navigator.clipboard.readText()).toBe("ABCD-EFGH-JKMN-PQRS");
  });
});