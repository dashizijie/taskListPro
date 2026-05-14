import type { QuickFilterId } from "../state/useWebWorkbenchController";

const quickFilterLabels: Record<QuickFilterId, string> = {
  all: "All tasks",
  pinned: "Pinned",
  alerts: "Needs attention",
  unassigned: "Unassigned"
};

interface TaskListHeaderProps {
  taskCount: number;
  totalTaskCount: number;
  quickFilter: QuickFilterId;
}

export function TaskListHeader({
  taskCount,
  totalTaskCount,
  quickFilter
}: TaskListHeaderProps) {
  return (
    <div className="task-list-header">
      <div>
        <p className="panel__kicker">Task list</p>
        <h2 className="task-list-header__title">Filtered browser queue</h2>
      </div>

      <div className="task-list-header__meta">
        <span className="task-list-header__pill">{quickFilterLabels[quickFilter]}</span>
        <span className="task-list-header__copy">
          {taskCount} visible of {totalTaskCount}
        </span>
      </div>
    </div>
  );
}

