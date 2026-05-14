import type { TaskRecord } from "@tasklist/core";

import { TaskAttachmentSection } from "./TaskAttachmentSection";

interface TaskDetailPanelProps {
  task: TaskRecord | null;
}

function formatUpdatedAt(updatedAt: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  }).format(new Date(updatedAt));
}

export function TaskDetailPanel({ task }: TaskDetailPanelProps) {
  if (!task) {
    return (
      <aside
        className="workbench__sidebar workbench__sidebar--right detail-state"
        aria-label="Task details"
      >
        <p className="panel__kicker">Task details</p>
        <h2 className="detail-state__title">Nothing selected yet</h2>
        <p className="detail-state__copy">
          Select a task to inspect its latest browser-ready summary.
        </p>
      </aside>
    );
  }

  return (
    <aside
      className="workbench__sidebar workbench__sidebar--right detail-panel"
      aria-label="Task details"
    >
      <div className="detail-panel__header">
        <p className="panel__kicker">Task details</p>
        <h2 className="detail-panel__title">{task.title}</h2>
        <p className="detail-panel__copy">
          Selected browser task with the latest sync-ready metadata.
        </p>
      </div>

      <div className="detail-panel__badges" aria-label="Selected task metadata">
        <span className="detail-panel__badge">Priority {task.priority}</span>
        <span className="detail-panel__badge">{task.status}</span>
        {task.pinned ? <span className="detail-panel__badge">Pinned</span> : null}
        {task.hasAlert ? <span className="detail-panel__badge">Alert</span> : null}
      </div>

      <div className="detail-panel__sections">
        <section className="detail-panel__section" aria-labelledby="detail-assignment-heading">
          <div className="detail-panel__section-heading">
            <p className="panel__kicker">Assignment</p>
            <h3 id="detail-assignment-heading" className="detail-panel__subheading">
              Assignee
            </h3>
          </div>
          <p className="detail-panel__section-value">
            {task.assigneeName ?? "Unassigned"}
          </p>
        </section>

        <section className="detail-panel__section" aria-labelledby="detail-version-heading">
          <div className="detail-panel__section-heading">
            <p className="panel__kicker">Version</p>
            <h3 id="detail-version-heading" className="detail-panel__subheading">
              Version slice
            </h3>
          </div>
          <p className="detail-panel__section-value">
            {task.versionName ?? "No version"}
          </p>
        </section>

        <section className="detail-panel__section" aria-labelledby="detail-sync-heading">
          <div className="detail-panel__section-heading">
            <p className="panel__kicker">Sync health</p>
            <h3 id="detail-sync-heading" className="detail-panel__subheading">
              Updated
            </h3>
          </div>
          <p className="detail-panel__section-value">{formatUpdatedAt(task.updatedAt)}</p>
          <p className="detail-panel__section-copy">
            {task.hasAlert
              ? "This task needs attention before the next browser sync."
              : "This task is ready for the next browser sync cycle."}
          </p>
        </section>
      </div>

      <TaskAttachmentSection attachmentCount={task.attachmentCount} />
    </aside>
  );
}
