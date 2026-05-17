import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { AppShell } from "./AppShell";

async function createTaskAndOpenDetails(title: string) {
  fireEvent.change(screen.getByLabelText("快速录入"), {
    target: { value: title }
  });
  fireEvent.submit(screen.getByLabelText("快速录入").closest("form") as HTMLFormElement);

  const titleInput = await screen.findByDisplayValue(title);
  const selectedRow = titleInput.closest("article");

  expect(selectedRow).not.toBeNull();

  fireEvent.click(
    within(selectedRow as HTMLElement).getByRole("button", { name: "添加附件" })
  );
}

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

  it("closes the version menu after a version option is selected", () => {
    render(<AppShell />);

    fireEvent.click(screen.getByRole("button", { name: "按版本筛选" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "v1.0" }));

    expect(screen.queryByRole("menu", { name: "版本筛选" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "按版本筛选" })).toHaveTextContent("v1.0");
  });

  it("closes the version menu with Escape", () => {
    render(<AppShell />);

    fireEvent.click(screen.getByRole("button", { name: "按版本筛选" }));
    fireEvent.keyDown(window, { key: "Escape" });

    expect(screen.queryByRole("menu", { name: "版本筛选" })).not.toBeInTheDocument();
  });

  it("closes the version menu when clicking outside it", () => {
    render(<AppShell />);

    fireEvent.click(screen.getByRole("button", { name: "按版本筛选" }));
    fireEvent.mouseDown(document.body);

    expect(screen.queryByRole("menu", { name: "版本筛选" })).not.toBeInTheDocument();
  });

  it("closes the task details dialog with Escape", async () => {
    render(<AppShell />);

    await createTaskAndOpenDetails("验证详情快捷关闭");

    expect(screen.getByRole("dialog", { name: "任务详情" })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });

    expect(screen.queryByRole("dialog", { name: "任务详情" })).not.toBeInTheDocument();
  });

  it("does not focus quick entry with N while the task details dialog is open", async () => {
    render(<AppShell />);

    await createTaskAndOpenDetails("验证详情打开时禁用快捷键");

    expect(screen.getByRole("dialog", { name: "任务详情" })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "n" });

    expect(screen.getByLabelText("快速录入")).not.toHaveFocus();
  });
});
