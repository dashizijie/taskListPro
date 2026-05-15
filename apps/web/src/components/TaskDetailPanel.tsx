import type { TaskRecord } from "@tasklist/core";

import { TaskAttachmentSection } from "./TaskAttachmentSection";

interface TaskDetailPanelProps {
  task: TaskRecord | null;
}

function formatUpdatedAt(updatedAt: string) {
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(updatedAt));
}

const statusLabels = {
  todo: "待办",
  doing: "进行中",
  done: "已完成",
  accepted: "已验收"
} as const;

function formatAssigneeName(value: string | null) {
  if (!value) {
    return "未分配";
  }

  if (value === "Me" || value === "You") {
    return "我";
  }

  return value;
}

export function TaskDetailPanel({ task }: TaskDetailPanelProps) {
  if (!task) {
    return (
      <aside
        className="workbench__sidebar workbench__sidebar--right detail-state"
        aria-label="任务详情"
      >
        <p className="panel__kicker">任务详情</p>
        <h2 className="detail-state__title">尚未选中任务</h2>
        <p className="detail-state__copy">
          选中一条任务后，可在这里查看它的最新摘要。
        </p>
      </aside>
    );
  }

  return (
    <aside
      className="workbench__sidebar workbench__sidebar--right detail-panel"
      aria-label="任务详情"
    >
      <div className="detail-panel__header">
        <p className="panel__kicker">任务详情</p>
        <h2 className="detail-panel__title">{task.title}</h2>
        <p className="detail-panel__copy">
          这里展示当前选中任务的最新同步摘要。
        </p>
      </div>

      <div className="detail-panel__badges" aria-label="选中任务元信息">
        <span className="detail-panel__badge">优先级 {task.priority}</span>
        <span className="detail-panel__badge">{statusLabels[task.status]}</span>
        {task.pinned ? <span className="detail-panel__badge">已置顶</span> : null}
        {task.hasAlert ? <span className="detail-panel__badge">告警</span> : null}
      </div>

      <div className="detail-panel__sections">
        <section className="detail-panel__section" aria-labelledby="detail-assignment-heading">
          <div className="detail-panel__section-heading">
            <p className="panel__kicker">分配</p>
            <h3 id="detail-assignment-heading" className="detail-panel__subheading">
              执行人
            </h3>
          </div>
          <p className="detail-panel__section-value">
            {formatAssigneeName(task.assigneeName)}
          </p>
        </section>

        <section className="detail-panel__section" aria-labelledby="detail-version-heading">
          <div className="detail-panel__section-heading">
            <p className="panel__kicker">版本</p>
            <h3 id="detail-version-heading" className="detail-panel__subheading">
              版本归档
            </h3>
          </div>
          <p className="detail-panel__section-value">
            {task.versionName ?? "无版本"}
          </p>
        </section>

        <section className="detail-panel__section" aria-labelledby="detail-sync-heading">
          <div className="detail-panel__section-heading">
            <p className="panel__kicker">同步状态</p>
            <h3 id="detail-sync-heading" className="detail-panel__subheading">
              最近更新
            </h3>
          </div>
          <p className="detail-panel__section-value">{formatUpdatedAt(task.updatedAt)}</p>
          <p className="detail-panel__section-copy">
            {task.hasAlert
              ? "该任务在下次浏览器同步前需要处理。"
              : "该任务已准备好进入下一次浏览器同步。"}
          </p>
        </section>
      </div>

      <TaskAttachmentSection attachmentCount={task.attachmentCount} />
    </aside>
  );
}
