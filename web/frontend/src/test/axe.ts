import axe from "axe-core";

/**
 * Return the accessibility problems axe finds in a part of the page.
 *
 * Colour contrast needs real colours and layout, which the test
 * environment does not have, so it is left to a browser check (Lighthouse).
 */
export async function accessibilityProblems(element: Element): Promise<string[]> {
  // The test environment has no stylesheet, so the practice screen that is
  // hidden on other tabs (a Tailwind "hidden" class) must be hidden by hand,
  // like a real browser would hide it.
  for (const hidden of document.querySelectorAll<HTMLElement>(".hidden")) {
    hidden.style.display = "none";
  }

  const results = await axe.run(element, {
    rules: { "color-contrast": { enabled: false } },
  });

  return results.violations.map(
    (violation) =>
      `${violation.id}: ${violation.help} -> ${violation.nodes
        .map((node) => node.target.join(" "))
        .join(" | ")}`,
  );
}