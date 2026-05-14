import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { AppShell } from "./AppShell";

describe("AppShell", () => {
  it("renders the top-level workbench controls and a runtime sync label", () => {
    render(<AppShell />);

    expect(
      screen.getByRole("button", { name: "Workspace context" })
    ).toBeInTheDocument();
    expect(screen.getByText("连接中")).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText("Add a task and press Enter")
    ).toBeInTheDocument();
    expect(
      screen.getByRole("switch", { name: "Only my tasks" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Filter by version" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("searchbox", { name: "Search tasks" })
    ).toBeInTheDocument();
  });
});
