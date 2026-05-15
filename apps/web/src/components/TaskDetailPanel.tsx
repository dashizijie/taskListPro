import type { AssignmentTarget, TaskRecord } from "@tasklist/core";
import { formatAssigneeName } from "@tasklist/core";

import { TaskAttachmentSection } from "./TaskAttachmentSection";

interface TaskDetailPanelProps {
  task: TaskRecord | null;
  assignmentTargets: AssignmentTarget[];
  assignmentState: "loading" | "ready" | "error";
  assignmentMessage: string | null;
  assignmentDisabled: boolean;
  currentUserAssignmentDisabled: boolean;
  onAssignToCurrentUser: (taskId: string) => void;
  onAssignTask: (taskId: string, target: AssignmentTarget) => void;
  onClearTaskAssignee: (taskId: string) => void;
  onRetryAssignmentDirectory: () => void;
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

export function TaskDetailPanel({
  task,
  assignmentTargets,
  assignmentState,
  assignmentMessage,
  assignmentDisabled,
  currentUserAssignmentDisabled,
  onAssignToCurrentUser,
  onAssignTask,
  onClearTaskAssignee,
  onRetryAssignmentDirectory
}: TaskDetailPanelProps) {
  const selectableTargets = assignmentTargets.filter((target) => !target.isCurrent);
  const showDirectoryError = assignmentState === "error";
  const showLoadingState = assignmentState === "loading";
  const hasVisibleDirectoryTargets = selectableTargets.length > 0;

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
          <p className="detail-panel__section-value">{formatAssigneeName(task.assigneeName)}</p>

          {assignmentMessage ? <p className="detail-panel__section-copy">{assignmentMessage}</p> : null}

          <div className="detail-panel__assignment-actions" role="group" aria-label="分配操作">
            <button
              type="button"
              className="detail-panel__action"
              disabled={currentUserAssignmentDisabled}
              onClick={() => onAssignToCurrentUser(task.id)}
            >
              分配给当前账号
            </button>
            <button
              type="button"
              className="detail-panel__action"
              disabled={assignmentDisabled}
              onClick={() => onClearTaskAssignee(task.id)}
            >
              取消分配
            </button>
          </div>

          {showDirectoryError ? (
            <div className="detail-panel__assignment-error" role="group" aria-label="分配目录错误">
              <p className="detail-panel__section-copy">分配目录暂不可用</p>
              <button
                type="button"
                className="detail-panel__action detail-panel__action--secondary"
                onClick={onRetryAssignmentDirectory}
              >
                重试
              </button>
            </div>
          ) : null}

          {showLoadingState ? (
            <p className="detail-panel__section-copy">正在加载可分配对象</p>
          ) : !hasVisibleDirectoryTargets ? (
            <p className="detail-panel__section-copy">当前暂无可分配对象</p>
          ) : (
            <ul className="detail-panel__assignment-targets" aria-label="可分配对象">
              {selectableTargets.map((target) => (
                <li key={target.id}>
                  <button
                    type="button"
                    className="detail-panel__assignment-target"
                    disabled={assignmentDisabled}
                    onClick={() => onAssignTask(task.id, target)}
                  >
                    {target.name}
                  </button>
                </li>
              ))}
            </ul>
          )}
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
