import type { TaskRecord } from "../domain/types";

import { TaskActionStrip } from "./TaskActionStrip";

interface TaskRowProps {
  isSelected: boolean;
  task: TaskRecord;
  onOpenDrawer: () => void;
  onSelect: (taskId: string) => void;
  onTitleChange: (taskId: string, title: string) => void;
}

export function TaskRow({
  isSelected,
  task,
  onOpenDrawer,
  onSelect,
  onTitleChange
}: TaskRowProps) {
  return (
    <article
      className={`task-row${isSelected ? " task-row--selected" : ""}`}
      onClick={() => onSelect(task.id)}
    >
      <div
        aria-hidden="true"
        className={`task-row__priority task-row__priority--${task.priority.toLowerCase()}`}
      />
      <input
        aria-label={`Task title ${task.id}`}
        className="task-row__title"
        value={task.title}
        onClick={(event) => event.stopPropagation()}
        onChange={(event) => onTitleChange(task.id, event.target.value)}
      />
      <span className="task-row__status">{task.status}</span>
      <span className="task-row__assignee">{task.assigneeName ?? "Unassigned"}</span>
      <span className="task-row__attachments">{task.attachmentCount}</span>
      <span className="task-row__version">{task.versionName ?? "No version"}</span>
      {task.hasAlert ? <span className="task-row__alert">!</span> : null}
      {isSelected ? <TaskActionStrip onOpenDrawer={onOpenDrawer} /> : null}
    </article>
  );
}
