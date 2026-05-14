import { SyncStatusIndicator } from "./SyncStatusIndicator";
import type { SyncStatus } from "../state/useWebWorkbenchController";

interface WorkbenchTopbarProps {
  workspaceId: string;
  syncStatus: SyncStatus;
  syncMessage: string;
  taskCount: number;
  totalTaskCount: number;
  onRequestTaskComposer: () => void;
}

export function WorkbenchTopbar({
  workspaceId,
  syncStatus,
  syncMessage,
  taskCount,
  totalTaskCount,
  onRequestTaskComposer
}: WorkbenchTopbarProps) {
  return (
    <header className="topbar" role="banner" aria-label="Web task workbench">
      <div className="topbar__intro">
        <div className="topbar__eyebrow">Workspace {workspaceId}</div>
        <h1 className="topbar__title">Web task workbench</h1>
        <p className="topbar__summary">
          Mouse-first browser desk for filtering, reviewing, and tightening live task queues.
        </p>
      </div>

      <div className="topbar__meta">
        <div className="topbar__count-block">
          <span className="topbar__count">{taskCount}</span>
          <span className="topbar__count-copy">
            Showing {taskCount} of {totalTaskCount} tasks
          </span>
        </div>

        <div className="topbar__actions">
          <button
            type="button"
            className="topbar__action"
            onClick={onRequestTaskComposer}
          >
            New task
          </button>
          <SyncStatusIndicator status={syncStatus} message={syncMessage} />
        </div>
      </div>
    </header>
  );
}
