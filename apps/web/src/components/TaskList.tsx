import type { TaskRecord } from "@tasklist/core";

import { TaskRow } from "./TaskRow";

interface TaskListProps {
  tasks: TaskRecord[];
  selectedTaskId: string | null;
  onSelectTask: (taskId: string) => void;
  onAssignToCurrentUser: (taskId: string) => void;
  assignmentDisabled: boolean;
  currentUserAssignmentDisabled: boolean;
}

export function TaskList({
  tasks,
  selectedTaskId,
  onSelectTask,
  onAssignToCurrentUser,
  assignmentDisabled,
  currentUserAssignmentDisabled
}: TaskListProps) {
  if (tasks.length === 0) {
    return (
      <div className="task-list__empty">
        <p className="task-list__empty-title">没有匹配当前筛选条件的任务。</p>
        <p className="task-list__empty-copy">
          调整筛选条件，或切换其他版本视图。
        </p>
      </div>
    );
  }

  return (
    <div className="task-list__rows" role="list" aria-label="筛选后的任务">
      {tasks.map((task) => (
        <div key={task.id} role="listitem" data-task-id={task.id}>
          <TaskRow
            task={task}
            isSelected={task.id === selectedTaskId}
            onSelect={() => onSelectTask(task.id)}
            onAssignToCurrentUser={onAssignToCurrentUser}
            assignmentDisabled={assignmentDisabled}
            currentUserAssignmentDisabled={currentUserAssignmentDisabled}
          />
        </div>
      ))}
    </div>
  );
}
