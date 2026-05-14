import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { App } from "../App";
import { WebWorkbench } from "./WebWorkbench";

describe("WebWorkbench", () => {
  it("renders the minimal three-column task workbench shell", () => {
    render(<WebWorkbench />);

    const banner = screen.getByRole("banner", { name: "Web task workbench" });
    expect(banner).toBeInTheDocument();
    expect(
      within(banner).getByRole("heading", { name: "Web task workbench" })
    ).toBeInTheDocument();

    expect(
      screen.getByRole("complementary", { name: "Task filters" })
    ).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Task list" })).toBeInTheDocument();
    expect(
      screen.getByRole("complementary", { name: "Task details" })
    ).toBeInTheDocument();
  });

  it("is rendered by App", () => {
    const { container } = render(<App />);

    expect(
      within(container).getByRole("banner", { name: "Web task workbench" })
    ).toBeInTheDocument();
    expect(
      within(container).getByRole("region", { name: "Task list" })
    ).toBeInTheDocument();
  });
});
