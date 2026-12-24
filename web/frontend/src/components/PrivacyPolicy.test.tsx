import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import PrivacyPolicy from "./PrivacyPolicy";

describe("PrivacyPolicy", () => {
  it("lists what is stored, what is not and how to delete it", () => {
    render(<PrivacyPolicy />);

    for (const title of [
      "What is stored",
      "What is not stored",
      "Where it lives and who can see it",
      "Deleting your data",
    ]) {
      expect(screen.getByRole("heading", { name: title })).toBeInTheDocument();
    }

    expect(screen.getByText(/Delete account removes your profile/)).toBeInTheDocument();
  });

  it("links to the public issue tracker for questions", () => {
    render(<PrivacyPolicy />);

    expect(screen.getByRole("link", { name: "GitHub" })).toHaveAttribute(
      "href",
      expect.stringContaining("github.com/AmirmasoudCS/WortWerk"),
    );
  });
});