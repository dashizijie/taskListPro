import { SyncStatusIndicator } from "./SyncStatusIndicator";
import type { SyncStatus } from "../state/useWebWorkbenchController";

interface WorkbenchTopbarProps {
  syncStatus: SyncStatus;
  syncMessage: string;
  taskCount: number;
  totalTaskCount: number;
  onCreateTask: () => void | Promise<void>;
}

export function WorkbenchTopbar({
  syncStatus,
  syncMessage,
  taskCount,
  totalTaskCount,
  onCreateTask
}: WorkbenchTopbarProps) {
  return (
    <header className="topbar" role="banner" aria-label="Web task workbench">
      <div className="topbar__intro">
        <div className="topbar__eyebrow">Browser workbench</div>
        <h1 className="topbar__title">Web task workbench</h1>
        <p className="topbar__summary">
          Filtered browser view with warm, organized columns for review and triage.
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
          <SyncStatusIndicator status={syncStatus} message={syncMessage} />
          <button
            type="button"
            className="topbar__action"
            onClick={() => {
              void onCreateTask();
            }}
          >
            New draft
          </button>
        </div>
      </div>
    </header>
  );
}

