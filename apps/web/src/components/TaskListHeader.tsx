import type { FormEvent } from "react";
import { useState } from "react";

import type { QuickFilterId } from "../state/useWebWorkbenchController";

const quickFilterLabels: Record<QuickFilterId, string> = {
  all: "All tasks",
  pinned: "Pinned",
  alerts: "Needs attention",
  unassigned: "Unassigned"
};

interface TaskListHeaderProps {
  taskCount: number;
  totalTaskCount: number;
  quickFilter: QuickFilterId;
  onCreateTask: (title: string) => Promise<boolean>;
}

export function TaskListHeader({
  taskCount,
  totalTaskCount,
  quickFilter,
  onCreateTask
}: TaskListHeaderProps) {
  const [draftTitle, setDraftTitle] = useState("");
  const isDraftValid = draftTitle.trim().length > 0;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const created = await onCreateTask(draftTitle);

    if (created) {
      setDraftTitle("");
    }
  }

  return (
    <div className="task-list-header">
      <div className="task-list-header__intro">
        <p className="panel__kicker">Task list</p>
        <h2 className="task-list-header__title">Filtered browser queue</h2>
        <form className="inline-composer" onSubmit={handleSubmit}>
          <label className="inline-composer__field" htmlFor="new-task-title">
            <span className="sr-only">New task title</span>
            <input
              id="new-task-title"
              type="text"
              value={draftTitle}
              placeholder="Capture a new browser task"
              onChange={(event) => setDraftTitle(event.target.value)}
            />
          </label>
          <button
            type="submit"
            className="inline-composer__button"
            disabled={!isDraftValid}
          >
            Add task
          </button>
        </form>
      </div>

      <div className="task-list-header__meta">
        <span className="task-list-header__pill">{quickFilterLabels[quickFilter]}</span>
        <span className="task-list-header__copy">
          {taskCount} visible of {totalTaskCount}
        </span>
      </div>
    </div>
  );
}
