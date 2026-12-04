import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Workstation from "@/components/workstation/workstation";

describe("Workstation", () => {
  it("boots the classic 6V6GT push-pull design and shows its figures", () => {
    render(<Workstation />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Glass & Iron");
    // the same headline figures as the legacy app on a fresh start
    expect(screen.getAllByText("168 H").length).toBeGreaterThan(0);
    expect(screen.getAllByText("13.8 Hz").length).toBeGreaterThan(0);
    expect(screen.getAllByText("87.5 %").length).toBeGreaterThan(0);
    // the classic design has no warnings
    expect(screen.getByRole("button", { name: /Diagnostics ✓/ })).toBeTruthy();
  });
});
