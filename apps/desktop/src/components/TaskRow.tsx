import { useEffect, useState } from "react";

import type { AssignmentTarget } from "@tasklist/core";
import type { TaskRecord } from "../domain/types";

import { formatAssigneeName } from "@tasklist/core";

import { AssignmentPopover } from "./AssignmentPopover";
import { TaskActionStrip } from "./TaskActionStrip";

interface TaskRowProps {
  isSelected: boolean;
  task: TaskRecord;
  onOpenDrawer: () => void;
  onSelect: (taskId: string) => void;
  onTitleChange: (taskId: string, title: string) => void;
  assignmentTargets: AssignmentTarget[];
  assignmentDirectoryState: "idle" | "loading" | "stale";
  onAssignTask: (taskId: string, target: AssignmentTarget) => void;
  onClearTaskAssignee: (taskId: string) => void;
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
  onTitleChange,
  assignmentTargets,
  assignmentDirectoryState,
  onAssignTask,
  onClearTaskAssignee
}: TaskRowProps) {
  const [assignmentPopoverOpen, setAssignmentPopoverOpen] = useState(false);

  useEffect(() => {
    if (!isSelected) {
      setAssignmentPopoverOpen(false);
    }
  }, [isSelected]);

  return (
    <article
      className={`task-row task-row--compact${isSelected ? " task-row--selected" : ""}`}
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
      <div className="task-row__meta" aria-label={`任务信息 ${task.id}`}>
        <span className="task-row__status">{statusLabels[task.status]}</span>
        <span className="task-row__assignee">{formatAssigneeName(task.assigneeName)}</span>
        <span className="task-row__version">{task.versionName ?? "无版本"}</span>
        <span className="task-row__attachments">{task.attachmentCount} 个附件</span>
      </div>
      {task.hasAlert ? <span className="task-row__alert">!</span> : null}
      {isSelected ? (
        <TaskActionStrip
          onOpenDrawer={onOpenDrawer}
          onToggleAssignmentPopover={() =>
            setAssignmentPopoverOpen((currentOpen) => !currentOpen)
          }
          assignmentPopoverOpen={assignmentPopoverOpen}
          assignmentPopover={
            <AssignmentPopover
              assignmentTargets={assignmentTargets}
              assignmentDirectoryState={assignmentDirectoryState}
              assigneeId={task.assigneeId}
              onAssignTask={(target) => {
                setAssignmentPopoverOpen(false);
                onAssignTask(task.id, target);
              }}
              onClearTaskAssignee={() => {
                setAssignmentPopoverOpen(false);
                onClearTaskAssignee(task.id);
              }}
            />
          }
        />
      ) : null}
    </article>
  );
}
