import type { FormEvent } from "react";
import { useState } from "react";

import type { QuickFilterId } from "../state/useWebWorkbenchController";

const quickFilterLabels: Record<QuickFilterId, string> = {
  all: "全部任务",
  pinned: "已置顶",
  alerts: "需关注",
  unassigned: "未分配"
};

interface TaskListHeaderProps {
  taskCount: number;
  totalTaskCount: number;
  quickFilter: QuickFilterId;
  createDisabled: boolean;
  onCreateTask: (title: string) => Promise<boolean>;
}

export function TaskListHeader({
  taskCount,
  totalTaskCount,
  quickFilter,
  createDisabled,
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
        <p className="panel__kicker">任务列表</p>
        <h2 className="task-list-header__title">当前筛选队列</h2>
        <form className="inline-composer" onSubmit={handleSubmit}>
          <label className="inline-composer__field" htmlFor="new-task-title">
            <span className="sr-only">新任务标题</span>
            <input
              id="new-task-title"
              type="text"
              value={draftTitle}
              placeholder="输入新任务标题"
              disabled={createDisabled}
              onChange={(event) => setDraftTitle(event.target.value)}
            />
          </label>
          <button
            type="submit"
            className="inline-composer__button"
            disabled={!isDraftValid || createDisabled}
          >
            添加任务
          </button>
        </form>
      </div>

      <div className="task-list-header__meta">
        <span className="task-list-header__pill">{quickFilterLabels[quickFilter]}</span>
        <span className="task-list-header__copy">
          {taskCount} / {totalTaskCount} 可见
        </span>
      </div>
    </div>
  );
}
