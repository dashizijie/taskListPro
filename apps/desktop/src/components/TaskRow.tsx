import type { TaskRecord } from "../domain/types";

import { TaskActionStrip } from "./TaskActionStrip";
import { formatAssigneeName } from "@tasklist/core";

interface TaskRowProps {
  isSelected: boolean;
  task: TaskRecord;
  onOpenDrawer: () => void;
  onSelect: (taskId: string) => void;
  onTitleChange: (taskId: string, title: string) => void;
}

const statusLabels = {
  todo: "待办",
  doing: "进行中",
  done: "已完成",
  accepted: "已验收"
} as const;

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
        aria-label={`任务标题 ${task.id}`}
        className="task-row__title"
        value={task.title}
        onClick={(event) => event.stopPropagation()}
        onChange={(event) => onTitleChange(task.id, event.target.value)}
      />
      <span className="task-row__status">{statusLabels[task.status]}</span>
      <span className="task-row__assignee">{formatAssigneeName(task.assigneeName)}</span>
      <span className="task-row__attachments">{task.attachmentCount}</span>
      <span className="task-row__version">{task.versionName ?? "无版本"}</span>
      {task.hasAlert ? <span className="task-row__alert">!</span> : null}
      {isSelected ? <TaskActionStrip onOpenDrawer={onOpenDrawer} /> : null}
    </article>
  );
}
