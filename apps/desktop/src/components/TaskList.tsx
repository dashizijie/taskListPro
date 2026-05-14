import type { TaskRecord } from "../domain/types";

import { EmptyState } from "./EmptyState";
import { TaskRow } from "./TaskRow";

interface TaskListProps {
  selectedTaskId: string | null;
  tasks: TaskRecord[];
  onOpenDrawer: () => void;
  onSelect: (taskId: string) => void;
  onTitleChange: (taskId: string, title: string) => void;
}

export function TaskList({
  selectedTaskId,
  tasks,
  onOpenDrawer,
  onSelect,
  onTitleChange
}: TaskListProps) {
  if (tasks.length === 0) {
    return <EmptyState />;
  }

  return (
    <section className="task-list" aria-label="Task stream">
      {tasks.map((task) => (
        <TaskRow
          key={task.id}
          isSelected={task.id === selectedTaskId}
          task={task}
          onOpenDrawer={onOpenDrawer}
          onSelect={onSelect}
          onTitleChange={onTitleChange}
        />
      ))}
    </section>
  );
}
