import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { WorkspaceDrawer } from "./WorkspaceDrawer";

const workspace = {
  id: "ws-web",
  name: "浏览器工作区",
  createdByName: "Alex",
  adminSecretHash: null,
  createdAt: "2026-05-14T08:00:00.000Z",
  updatedAt: "2026-05-14T08:00:00.000Z"
};

const version = {
  id: "v1",
  workspaceId: "ws-web",
  name: "发布看板",
  archivedAt: null,
  createdAt: "2026-05-14T08:00:00.000Z",
  updatedAt: "2026-05-14T08:00:00.000Z"
};

describe("WorkspaceDrawer", () => {
  afterEach(() => {
    cleanup();
  });

  it("enters a selected workspace with the typed member name", () => {
    const onEnterWorkspace = vi.fn();

    render(
      <WorkspaceDrawer
        open
        workspaces={[workspace]}
        workspaceVersions={[]}
        currentWorkspace={workspace}
        currentMemberName={null}
        canManageWorkspace={false}
        onClose={vi.fn()}
        onEnterWorkspace={onEnterWorkspace}
        onCreateWorkspace={vi.fn()}
        onRenameWorkspace={vi.fn()}
        onCreateVersion={vi.fn()}
        onRenameVersion={vi.fn()}
        onArchiveVersion={vi.fn()}
      />
    );

    fireEvent.change(screen.getByLabelText("选择工作区"), {
      target: { value: "ws-web" }
    });
    fireEvent.change(screen.getByLabelText("我的姓名"), {
      target: { value: "Mina" }
    });
    fireEvent.click(screen.getByRole("button", { name: "进入工作区" }));

    expect(onEnterWorkspace).toHaveBeenCalledWith({
      workspaceId: "ws-web",
      memberName: "Mina"
    });
  });

  it("creates a workspace with the creator name", () => {
    const onCreateWorkspace = vi.fn();

    render(
      <WorkspaceDrawer
        open
        workspaces={[]}
        workspaceVersions={[]}
        currentWorkspace={null}
        currentMemberName={null}
        canManageWorkspace={false}
        onClose={vi.fn()}
        onEnterWorkspace={vi.fn()}
        onCreateWorkspace={onCreateWorkspace}
        onRenameWorkspace={vi.fn()}
        onCreateVersion={vi.fn()}
        onRenameVersion={vi.fn()}
        onArchiveVersion={vi.fn()}
      />
    );

    fireEvent.change(screen.getByLabelText("新工作区名称"), {
      target: { value: "移动端筹备" }
    });
    fireEvent.change(screen.getByLabelText("创建者姓名"), {
      target: { value: "晴子" }
    });
    fireEvent.click(screen.getByRole("button", { name: "创建并进入" }));

    expect(onCreateWorkspace).toHaveBeenCalledWith({
      name: "移动端筹备",
      createdByName: "晴子"
    });
  });

  it("shows create workspace progress and failure feedback", () => {
    render(
      <WorkspaceDrawer
        open
        workspaces={[]}
        workspaceVersions={[]}
        currentWorkspace={null}
        currentMemberName={null}
        canManageWorkspace={false}
        createWorkspaceError="创建失败，请确认 Cloud 服务已启动后重试。"
        createWorkspacePending
        onClose={vi.fn()}
        onEnterWorkspace={vi.fn()}
        onCreateWorkspace={vi.fn()}
        onRenameWorkspace={vi.fn()}
        onCreateVersion={vi.fn()}
        onRenameVersion={vi.fn()}
        onArchiveVersion={vi.fn()}
      />
    );

    expect(screen.getByText("创建失败，请确认 Cloud 服务已启动后重试。")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "创建中..." })).toBeDisabled();
  });

  it("shows enter workspace progress and failure feedback", () => {
    render(
      <WorkspaceDrawer
        open
        workspaces={[workspace]}
        workspaceVersions={[]}
        currentWorkspace={workspace}
        currentMemberName="Mina"
        canManageWorkspace={false}
        enterWorkspaceError="进入失败，请确认已选择工作区并填写姓名。"
        enterWorkspacePending
        onClose={vi.fn()}
        onEnterWorkspace={vi.fn()}
        onCreateWorkspace={vi.fn()}
        onRenameWorkspace={vi.fn()}
        onCreateVersion={vi.fn()}
        onRenameVersion={vi.fn()}
        onArchiveVersion={vi.fn()}
      />
    );

    expect(screen.getByText("进入失败，请确认已选择工作区并填写姓名。")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "进入中..." })).toBeDisabled();
  });

  it("shows a read-only management explanation for non-admin members", () => {
    render(
      <WorkspaceDrawer
        open
        workspaces={[workspace]}
        workspaceVersions={[]}
        currentWorkspace={workspace}
        currentMemberName="Mina"
        canManageWorkspace={false}
        onClose={vi.fn()}
        onEnterWorkspace={vi.fn()}
        onCreateWorkspace={vi.fn()}
        onRenameWorkspace={vi.fn()}
        onCreateVersion={vi.fn()}
        onRenameVersion={vi.fn()}
        onArchiveVersion={vi.fn()}
      />
    );

    expect(
      screen.getByText("只有创建该工作区的管理员可以管理工作区和版本。")
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "保存工作区名称" })).not.toBeInTheDocument();
  });

  it("lets admins rename workspaces and manage versions", () => {
    const onRenameWorkspace = vi.fn();
    const onCreateVersion = vi.fn();
    const onRenameVersion = vi.fn();
    const onArchiveVersion = vi.fn();

    render(
      <WorkspaceDrawer
        open
        workspaces={[workspace]}
        workspaceVersions={[version]}
        currentWorkspace={workspace}
        currentMemberName="Alex"
        canManageWorkspace
        onClose={vi.fn()}
        onEnterWorkspace={vi.fn()}
        onCreateWorkspace={vi.fn()}
        onRenameWorkspace={onRenameWorkspace}
        onCreateVersion={onCreateVersion}
        onRenameVersion={onRenameVersion}
        onArchiveVersion={onArchiveVersion}
      />
    );

    fireEvent.change(screen.getByLabelText("工作区名称"), {
      target: { value: "浏览器任务台" }
    });
    fireEvent.click(screen.getByRole("button", { name: "保存工作区名称" }));
    expect(onRenameWorkspace).toHaveBeenCalledWith("浏览器任务台");

    fireEvent.change(screen.getByLabelText("新增版本名称"), {
      target: { value: "内测版本" }
    });
    fireEvent.click(screen.getByRole("button", { name: "新增版本" }));
    expect(onCreateVersion).toHaveBeenCalledWith("内测版本");

    const versionRow = screen.getByRole("group", { name: "发布看板 版本管理" });
    fireEvent.change(within(versionRow).getByLabelText("版本名称"), {
      target: { value: "发布验收" }
    });
    fireEvent.click(within(versionRow).getByRole("button", { name: "重命名" }));
    expect(onRenameVersion).toHaveBeenCalledWith("v1", "发布验收");

    fireEvent.click(within(versionRow).getByRole("button", { name: "归档" }));
    expect(onArchiveVersion).toHaveBeenCalledWith("v1");
  });

  it("shows admin action progress and failure feedback", () => {
    render(
      <WorkspaceDrawer
        open
        workspaces={[workspace]}
        workspaceVersions={[version]}
        currentWorkspace={workspace}
        currentMemberName="Alex"
        canManageWorkspace
        workspaceAdminError="管理操作失败，请确认 Cloud 服务已启动后重试。"
        workspaceAdminPending
        onClose={vi.fn()}
        onEnterWorkspace={vi.fn()}
        onCreateWorkspace={vi.fn()}
        onRenameWorkspace={vi.fn()}
        onCreateVersion={vi.fn()}
        onRenameVersion={vi.fn()}
        onArchiveVersion={vi.fn()}
      />
    );

    expect(screen.getByText("管理操作失败，请确认 Cloud 服务已启动后重试。")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "保存中..." })).toBeDisabled();
    expect(screen.getByRole("button", { name: "处理中..." })).toBeDisabled();
    expect(within(screen.getByRole("group", { name: "发布看板 版本管理" })).getByRole("button", { name: "重命名" })).toBeDisabled();
  });

  it("renders nothing while closed", () => {
    const { container } = render(
      <WorkspaceDrawer
        open={false}
        workspaces={[workspace]}
        workspaceVersions={[]}
        currentWorkspace={workspace}
        currentMemberName={null}
        canManageWorkspace={false}
        onClose={vi.fn()}
        onEnterWorkspace={vi.fn()}
        onCreateWorkspace={vi.fn()}
        onRenameWorkspace={vi.fn()}
        onCreateVersion={vi.fn()}
        onRenameVersion={vi.fn()}
        onArchiveVersion={vi.fn()}
      />
    );

    expect(container).toBeEmptyDOMElement();
  });
});
