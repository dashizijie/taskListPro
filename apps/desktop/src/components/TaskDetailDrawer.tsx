import type { TaskRecord } from "../domain/types";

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
    <aside
      aria-label="Task details"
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
          Close
        </button>
      </header>

      <section className="task-drawer__section">
        <h3>Attachments</h3>
        <p>{task.attachmentCount} linked files</p>
      </section>

      <section className="task-drawer__section">
        <h3>Assignment</h3>
        <p>{task.assigneeName ?? "Unassigned"}</p>
      </section>

      <section className="task-drawer__section">
        <h3>Version</h3>
        <p>{task.versionName ?? "No version"}</p>
      </section>

      <section className="task-drawer__section">
        <h3>Sync status</h3>
        <p>{task.hasAlert ? "Action needed" : "Healthy"}</p>
      </section>
    </aside>
  );
}
