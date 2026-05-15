import type { TaskRecord } from "@tasklist/core";
import { formatAssigneeName } from "@tasklist/core";

interface TaskRowProps {
  task: TaskRecord;
  isSelected: boolean;
  onSelect: () => void;
  onAssignToCurrentUser: (taskId: string) => void;
  assignmentDisabled: boolean;
  currentUserAssignmentDisabled: boolean;
}

const statusLabels = {
  todo: "待办",
  doing: "进行中",
  done: "已完成",
  accepted: "已验收"
} as const;

export function TaskRow({
  task,
  isSelected,
  onSelect,
  onAssignToCurrentUser,
  assignmentDisabled,
  currentUserAssignmentDisabled
}: TaskRowProps) {
  return (
    <div className={`task-row ${isSelected ? "task-row--selected" : ""}`}>
      <button
        type="button"
        className="task-row__select"
        aria-current={isSelected ? "true" : undefined}
        disabled={assignmentDisabled}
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

      <button
        type="button"
        className="task-row__quick-action"
        aria-label={`${task.title}：分配给当前账号`}
        disabled={currentUserAssignmentDisabled}
        onClick={(event) => {
          event.stopPropagation();
          onAssignToCurrentUser(task.id);
        }}
      >
        分配给当前账号
      </button>
    </div>
  );
}
