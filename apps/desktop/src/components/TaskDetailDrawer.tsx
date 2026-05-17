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
  if (!isOpen || !task) {
    return null;
  }

  return (
    <div className="task-drawer-layer">
      <button
        type="button"
        aria-label="关闭详情背景"
        className="task-drawer__backdrop"
        onClick={onClose}
      />
      <aside
        aria-label="任务详情"
        aria-modal={false}
        className="task-drawer"
        role="dialog"
      >
        <header className="task-drawer__header">
          <h2 className="task-drawer__title">{task.title}</h2>
          <button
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
    </div>
  );
}
