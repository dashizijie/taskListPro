import type { TaskRecord } from "@tasklist/core";

import { TaskRow } from "./TaskRow";

interface TaskListProps {
  tasks: TaskRecord[];
  selectedTaskId: string | null;
  onSelectTask: (taskId: string) => void;
  onAssignToCurrentUser: (taskId: string) => void;
  onUpdateTaskDetails: (
    taskId: string,
    details: Partial<Pick<TaskRecord, "pinned">>
  ) => void;
  onMoveTaskToTop: (taskId: string) => void;
  onDeleteTask: (taskId: string) => void;
  assignmentDisabled: boolean;
  currentUserAssignmentDisabled: boolean;
}

export function TaskList({
  tasks,
  selectedTaskId,
  onSelectTask,
  onAssignToCurrentUser,
  onUpdateTaskDetails,
  onMoveTaskToTop,
  onDeleteTask,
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
        <TaskRow
          key={task.id}
          task={task}
          isSelected={task.id === selectedTaskId}
          onSelect={() => onSelectTask(task.id)}
          onAssignToCurrentUser={onAssignToCurrentUser}
          onUpdateTaskDetails={onUpdateTaskDetails}
          onMoveTaskToTop={onMoveTaskToTop}
          onDeleteTask={onDeleteTask}
          assignmentDisabled={assignmentDisabled}
          currentUserAssignmentDisabled={currentUserAssignmentDisabled}
        />
      ))}
    </div>
  );
}
