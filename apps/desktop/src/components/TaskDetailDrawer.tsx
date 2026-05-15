import type { TaskRecord } from "../domain/types";

interface TaskDetailDrawerProps {
  isOpen: boolean;
  task: TaskRecord | null;
  onClose: () => void;
}

function formatAssigneeName(value: string | null) {
  if (!value) {
    return "未分配";
  }

  if (value === "Me" || value === "You") {
    return "我";
  }

  return value;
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
    <aside
      aria-label="任务详情"
      className="task-drawer"
      role="complementary"
    >
      <header className="task-drawer__header">
        <h2 className="task-drawer__title">{task.title}</h2>
        <button
          type="button"
          className="task-drawer__close"
          onClick={onClose}
        >
          关闭
        </button>
      </header>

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
    </aside>
  );
}
