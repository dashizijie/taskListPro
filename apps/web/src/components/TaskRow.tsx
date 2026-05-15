import type { TaskRecord } from "@tasklist/core";

interface TaskRowProps {
  task: TaskRecord;
  isSelected: boolean;
  onSelect: () => void;
}

const statusLabels = {
  todo: "待办",
  doing: "进行中",
  done: "已完成",
  accepted: "已验收"
} as const;

function formatAssigneeName(value: string | null) {
  if (!value) {
    return "未分配";
  }

  if (value === "Me" || value === "You") {
    return "我";
  }

  return value;
}

export function TaskRow({ task, isSelected, onSelect }: TaskRowProps) {
  return (
    <button
      type="button"
      className={`task-row ${isSelected ? "task-row--selected" : ""}`}
      aria-current={isSelected ? "true" : undefined}
      onClick={onSelect}
    >
      <span className="task-row__main">
        <span className="task-row__badges">
          <span className="task-row__priority">优先级 {task.priority}</span>
          <span className="task-row__status">{statusLabels[task.status]}</span>
          {task.pinned ? <span className="task-row__flag">已置顶</span> : null}
          {task.hasAlert ? <span className="task-row__flag">告警</span> : null}
        </span>

        <span className="task-row__title">{task.title}</span>

        <span className="task-row__meta">
          {formatAssigneeName(task.assigneeName)} · {task.versionName ?? "无版本"} ·{" "}
          {task.attachmentCount} 个附件
        </span>
      </span>
    </button>
  );
}
