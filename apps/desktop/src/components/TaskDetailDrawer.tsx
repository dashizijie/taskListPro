import { useEffect, useRef } from "react";
import type { TaskRecord } from "../domain/types";
import { formatAssigneeName } from "@tasklist/core";

interface TaskDetailDrawerProps {
  isOpen: boolean;
  task: TaskRecord | null;
  onClose: () => void;
}

export function TaskDetailDrawer({
  isOpen,
  task,
  onClose
}: TaskDetailDrawerProps) {
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (isOpen && task) {
      closeButtonRef.current?.focus();
    }
  }, [isOpen, task]);

  if (!isOpen || !task) {
    return null;
  }

  return (
    <div className="task-drawer-layer">
      <aside
        aria-label="任务详情"
        aria-modal={false}
        className="task-drawer"
        role="dialog"
      >
        <header className="task-drawer__header">
          <h2 className="task-drawer__title">{task.title}</h2>
          <button
            ref={closeButtonRef}
            type="button"
            aria-label="关闭任务详情"
            className="task-drawer__close"
            onClick={onClose}
          >
            关闭
          </button>
        </header>

        <div className="task-drawer__content">
          <section className="task-drawer__section">
            <h3>附件</h3>
            <p>已关联 {task.attachmentCount} 个文件</p>
          </section>

          <section className="task-drawer__section">
            <h3>分配</h3>
            <p>{formatAssigneeName(task.assigneeName)}</p>
          </section>

          <section className="task-drawer__section">
            <h3>版本</h3>
            <p>{task.versionName ?? "无版本"}</p>
          </section>

          <section className="task-drawer__section">
            <h3>同步状态</h3>
            <p>{task.hasAlert ? "需处理" : "正常"}</p>
          </section>
        </div>
      </aside>
      <button
        type="button"
        aria-hidden="true"
        tabIndex={-1}
        className="task-drawer-layer__backdrop"
        onClick={onClose}
      />
    </div>
  );
}
