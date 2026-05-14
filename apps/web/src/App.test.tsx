import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { App } from "./App";

describe("App shell", () => {
  it("renders the minimal three-column task workbench shell", () => {
    render(<App />);

    expect(
      screen.getByRole("banner", { name: "Web task workbench" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("complementary", { name: "Task filters" })
    ).toBeInTheDocument();
    expect(screen.getByRole("main", { name: "Task list" })).toBeInTheDocument();
    expect(
      screen.getByRole("complementary", { name: "Task details" })
    ).toBeInTheDocument();
  });
});
