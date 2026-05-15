import type { AssignmentTarget } from "@tasklist/core";
import type { TaskRecord } from "../domain/types";

import { EmptyState } from "./EmptyState";
import { TaskRow } from "./TaskRow";

interface TaskListProps {
  selectedTaskId: string | null;
  tasks: TaskRecord[];
  onOpenDrawer: () => void;
  onSelect: (taskId: string) => void;
  onTitleChange: (taskId: string, title: string) => void;
  assignmentTargets: AssignmentTarget[];
  assignmentDirectoryState: "idle" | "loading" | "stale";
  onAssignTask: (taskId: string, target: AssignmentTarget) => void;
  onClearTaskAssignee: (taskId: string) => void;
}

export function TaskList({
  selectedTaskId,
  tasks,
  onOpenDrawer,
  onSelect,
  onTitleChange,
  assignmentTargets,
  assignmentDirectoryState,
  onAssignTask,
  onClearTaskAssignee
}: TaskListProps) {
  if (tasks.length === 0) {
    return <EmptyState />;
  }

  return (
    <section className="task-list" aria-label="任务流">
      {tasks.map((task) => (
        <TaskRow
          key={task.id}
          isSelected={task.id === selectedTaskId}
          task={task}
          onOpenDrawer={onOpenDrawer}
          onSelect={onSelect}
          onTitleChange={onTitleChange}
          assignmentTargets={assignmentTargets}
          assignmentDirectoryState={assignmentDirectoryState}
          onAssignTask={onAssignTask}
          onClearTaskAssignee={onClearTaskAssignee}
        />
      ))}
    </section>
  );
}
