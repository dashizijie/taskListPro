import type { TaskRecord } from "@tasklist/core";

interface TaskRowProps {
  task: TaskRecord;
  isSelected: boolean;
  onSelect: () => void;
}

export function TaskRow({ task, isSelected, onSelect }: TaskRowProps) {
  return (
    <button
      type="button"
      className={`task-row ${isSelected ? "task-row--selected" : ""}`}
      aria-pressed={isSelected}
      onClick={onSelect}
    >
      <article className="task-row__main">
        <div className="task-row__badges">
          <span className="task-row__priority">Priority {task.priority}</span>
          <span className="task-row__status">{task.status}</span>
          {task.pinned ? <span className="task-row__flag">Pinned</span> : null}
          {task.hasAlert ? <span className="task-row__flag">Alert</span> : null}
        </div>

        <h3 className="task-row__title">{task.title}</h3>

        <p className="task-row__meta">
          {task.assigneeName ?? "Unassigned"} · {task.versionName ?? "No version"} ·{" "}
          {task.attachmentCount} attachments
        </p>
      </article>
    </button>
  );
}
