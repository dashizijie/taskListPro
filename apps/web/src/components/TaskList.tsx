import type { TaskRecord } from "@tasklist/core";

import { TaskRow } from "./TaskRow";

interface TaskListProps {
  tasks: TaskRecord[];
  selectedTaskId: string | null;
  onSelectTask: (taskId: string) => void;
}

export function TaskList({ tasks, selectedTaskId, onSelectTask }: TaskListProps) {
  if (tasks.length === 0) {
    return (
      <div className="task-list__empty">
        <p className="task-list__empty-title">No tasks match these filters.</p>
        <p className="task-list__empty-copy">
          Adjust the browser filters or load a different version slice.
        </p>
      </div>
    );
  }

  return (
    <div className="task-list__rows" role="list" aria-label="Filtered tasks">
      {tasks.map((task) => (
        <div key={task.id} role="listitem">
          <TaskRow
            task={task}
            isSelected={task.id === selectedTaskId}
            onSelect={() => onSelectTask(task.id)}
          />
        </div>
      ))}
    </div>
  );
}
