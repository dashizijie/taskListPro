import { workspaceRoleLabels, type WorkspaceRole } from "@tasklist/core";

import { SyncStatusIndicator } from "./SyncStatusIndicator";
import type { SyncStatus } from "../state/useWebWorkbenchController";

interface WorkbenchTopbarProps {
  workspaceId: string;
  syncStatus: SyncStatus;
  syncMessage: string;
  taskCount: number;
  totalTaskCount: number;
  currentWorkspaceRole: WorkspaceRole | null;
  workspaceRoleState: "role-loading" | "role-ready" | "role-error";
  canManageWorkspace: boolean;
  onRequestTaskComposer: () => void;
}

export function WorkbenchTopbar({
  workspaceId,
  syncStatus,
  syncMessage,
  taskCount,
  totalTaskCount,
  currentWorkspaceRole,
  workspaceRoleState,
  canManageWorkspace,
  onRequestTaskComposer
}: WorkbenchTopbarProps) {
  const roleLabel =
    workspaceRoleState === "role-loading"
      ? "权限加载中"
      : currentWorkspaceRole
        ? workspaceRoleLabels[currentWorkspaceRole]
        : "权限未知";

  return (
    <header className="topbar" role="banner" aria-label="浏览器任务工作台">
      <div className="topbar__intro">
        <div className="topbar__eyebrow">工作区 {workspaceId}</div>
        <h1 className="topbar__title">浏览器任务台</h1>
        <p className="topbar__summary">
          以鼠标操作为主的任务台，用于筛选、浏览和整理当前任务。
        </p>
      </div>

      <div className="topbar__meta">
        <div className="topbar__count-block">
          <span className="topbar__count">{taskCount}</span>
          <span className="topbar__count-copy">
            显示 {taskCount} / {totalTaskCount} 项任务
          </span>
        </div>

        <div className="topbar__actions">
          <span className={`topbar__role topbar__role--${workspaceRoleState}`}>
            {roleLabel}
          </span>
          <button
            type="button"
            className="topbar__action topbar__action--management"
            disabled={!canManageWorkspace}
            aria-label={
              canManageWorkspace ? "工作区管理" : "工作区管理，需要管理员权限"
            }
          >
            工作区管理
          </button>
          <button
            type="button"
            className="topbar__action"
            onClick={onRequestTaskComposer}
          >
            新建任务
          </button>
          <SyncStatusIndicator status={syncStatus} message={syncMessage} />
        </div>
      </div>
    </header>
  );
}
