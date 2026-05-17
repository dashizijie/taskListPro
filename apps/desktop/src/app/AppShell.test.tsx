import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { AppShell } from "./AppShell";

describe("AppShell", () => {
  it("renders the top-level workbench controls and a runtime sync label", () => {
    render(<AppShell />);

    expect(
      screen.getByRole("button", { name: "工作区上下文" })
    ).toBeInTheDocument();
    expect(screen.getByText("连接中")).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText("输入任务标题，按 Enter 创建")
    ).toBeInTheDocument();
    expect(
      screen.getByRole("switch", { name: "只看我的任务" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "按版本筛选" })
    ).toBeInTheDocument();
    expect(screen.queryByRole("menu", { name: "版本筛选" })).not.toBeInTheDocument();
    expect(
      screen.getByRole("searchbox", { name: "搜索任务" })
    ).toBeInTheDocument();
  });

  it("opens the version menu only after the filter button is clicked", () => {
    render(<AppShell />);

    fireEvent.click(screen.getByRole("button", { name: "按版本筛选" }));

    expect(screen.getByRole("menu", { name: "版本筛选" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "全部版本" })).toBeInTheDocument();
  });
});
