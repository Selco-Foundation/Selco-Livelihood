import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Notice } from "./notice";

describe("Notice", () => {
  it("renders the warning style by default", () => {
    render(<Notice role="note">Check the vendor</Notice>);

    const notice = screen.getByRole("note");
    expect(notice).toHaveTextContent("Check the vendor");
    expect(notice).toHaveClass("bg-alert-warning", "border-alert-warning-border");
  });

  it("renders the info style", () => {
    render(<Notice variant="info" role="note">Read only</Notice>);

    expect(screen.getByRole("note")).toHaveClass("bg-info", "border-info-foreground");
  });

  it("renders the error style", () => {
    render(<Notice variant="error" role="alert">Upload failed</Notice>);

    expect(screen.getByRole("alert")).toHaveClass("bg-alert-error", "border-destructive");
  });

  it("renders as an output element with the status role when asOutput is set", () => {
    render(<Notice variant="info" asOutput>Saved values only</Notice>);

    const notice = screen.getByRole("status");
    expect(notice.tagName).toBe("OUTPUT");
    expect(notice).toHaveTextContent("Saved values only");
  });
});
