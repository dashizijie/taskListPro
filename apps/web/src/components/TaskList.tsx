import type { TaskRecord } from "@tasklist/core";
import { useEffect, useRef, useState } from "react";

import { TaskRow } from "./TaskRow";

interface TaskListProps {
  tasks: TaskRecord[];
  selectedTaskId: string | null;
  onSelectTask: (taskId: string) => void;
  onEditTaskTitle: (taskId: string) => void;
  onAssignToCurrentUser: (taskId: string) => void;
  onClearTaskAssignee: (taskId: string) => void;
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
  onEditTaskTitle,
  onAssignToCurrentUser,
  onClearTaskAssignee,
  onUpdateTaskDetails,
  onMoveTaskToTop,
  onDeleteTask,
  assignmentDisabled,
  currentUserAssignmentDisabled
}: TaskListProps) {
  const [openContextMenuTaskId, setOpenContextMenuTaskId] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (openContextMenuTaskId === null) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpenContextMenuTaskId(null);
      }
    }

    function handleMouseDown(event: MouseEvent) {
      const openMenu = listRef.current?.querySelector(
        `[data-task-id="${openContextMenuTaskId}"] .task-row__context-menu`
      );

      if (openMenu instanceof HTMLElement && openMenu.contains(event.target as Node)) {
        return;
      }

      setOpenContextMenuTaskId(null);
    }

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleMouseDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleMouseDown);
    };
  }, [openContextMenuTaskId]);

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
    <div ref={listRef} className="task-list__rows" role="list" aria-label="筛选后的任务">
      {tasks.map((task) => (
        <TaskRow
          key={task.id}
          task={task}
          isSelected={task.id === selectedTaskId}
          isContextMenuOpen={task.id === openContextMenuTaskId}
          onSelect={() => onSelectTask(task.id)}
          onOpenContextMenu={() => setOpenContextMenuTaskId(task.id)}
          onCloseContextMenu={() => setOpenContextMenuTaskId(null)}
          onEditTaskTitle={onEditTaskTitle}
          onAssignToCurrentUser={onAssignToCurrentUser}
          onClearTaskAssignee={onClearTaskAssignee}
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
