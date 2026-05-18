import type {
  AssignmentTarget,
  TaskAttachment,
  TaskPriority,
  TaskRecord,
  TaskStatus
} from "@tasklist/core";
import { TASK_PRIORITIES, TASK_STATUSES, formatAssigneeName } from "@tasklist/core";
import { useLayoutEffect, useRef, useState } from "react";

import { TaskAttachmentSection } from "./TaskAttachmentSection";

type TaskDetailUpdate = Partial<
  Pick<
    TaskRecord,
    "title" | "priority" | "status" | "pinned" | "hasAlert" | "attachmentCount"
  >
>;

interface TaskDetailPanelProps {
  task: TaskRecord | null;
  assignmentTargets: AssignmentTarget[];
  assignmentState: "loading" | "ready" | "error";
  attachmentState?: "attachments-loading" | "attachments-ready" | "attachments-error";
  attachmentMessage?: string | null;
  selectedTaskAttachments?: TaskAttachment[];
  assignmentMessage: string | null;
  taskDetailsMessage: string | null;
  assignmentDisabled: boolean;
  currentUserAssignmentDisabled: boolean;
  taskDetailsDisabled: boolean;
  onAssignToCurrentUser: (taskId: string) => void;
  onAssignTask: (taskId: string, target: AssignmentTarget) => void;
  onClearTaskAssignee: (taskId: string) => void;
  onRetryAssignmentDirectory: () => void;
  onUpdateTaskDetails: (taskId: string, details: TaskDetailUpdate) => void;
  onCreateTaskAttachment?: (taskId: string, file: File) => void;
  onDeleteTaskAttachment?: (taskId: string, attachmentId: string) => void;
  onMoveTaskToTop: (taskId: string) => void;
  onDeleteTask: (taskId: string) => void;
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

const priorityLabels: Record<TaskPriority, string> = {
  S: "S",
  A: "A",
  B: "B",
  C: "C"
};

export function TaskDetailPanel({
  task,
  assignmentTargets,
  assignmentState,
  attachmentState = "attachments-ready",
  attachmentMessage = null,
  selectedTaskAttachments = [],
  assignmentMessage,
  taskDetailsMessage,
  assignmentDisabled,
  currentUserAssignmentDisabled,
  taskDetailsDisabled,
  onAssignToCurrentUser,
  onAssignTask,
  onClearTaskAssignee,
  onRetryAssignmentDirectory,
  onUpdateTaskDetails,
  onCreateTaskAttachment,
  onDeleteTaskAttachment,
  onMoveTaskToTop,
  onDeleteTask
}: TaskDetailPanelProps) {
  const [titleDraft, setTitleDraft] = useState(task?.title ?? "");
  const [priorityDraft, setPriorityDraft] = useState<TaskPriority>(task?.priority ?? "B");
  const [statusDraft, setStatusDraft] = useState<TaskStatus>(task?.status ?? "todo");
  const [draftTaskId, setDraftTaskId] = useState(task?.id ?? null);
  const [isDraftDirty, setIsDraftDirty] = useState(false);
  const [hasRemoteDraftUpdate, setHasRemoteDraftUpdate] = useState(false);
  const lastTaskSignatureRef = useRef(
    task
      ? `${task.title}\u0000${task.priority}\u0000${task.status}\u0000${task.updatedAt}`
      : null
  );
  const selectableTargets = assignmentTargets.filter((target) => !target.isCurrent);
  const showDirectoryError = assignmentState === "error";
  const showLoadingState = assignmentState === "loading";
  const hasVisibleDirectoryTargets = selectableTargets.length > 0;
  const normalizedTitleDraft = titleDraft.trim();
  const hasDetailChanges =
    task !== null &&
    (normalizedTitleDraft !== task.title ||
      priorityDraft !== task.priority ||
      statusDraft !== task.status);

  useLayoutEffect(() => {
    if (!task) {
      setDraftTaskId(null);
      setTitleDraft("");
      setPriorityDraft("B");
      setStatusDraft("todo");
      setIsDraftDirty(false);
      setHasRemoteDraftUpdate(false);
      lastTaskSignatureRef.current = null;
      return;
    }

    const taskSignature = `${task.title}\u0000${task.priority}\u0000${task.status}\u0000${task.updatedAt}`;

    if (draftTaskId !== task.id) {
      setDraftTaskId(task.id);
      setTitleDraft(task.title);
      setPriorityDraft(task.priority);
      setStatusDraft(task.status);
      setIsDraftDirty(false);
      setHasRemoteDraftUpdate(false);
      lastTaskSignatureRef.current = taskSignature;
      return;
    }

    if (lastTaskSignatureRef.current === taskSignature) {
      return;
    }

    lastTaskSignatureRef.current = taskSignature;

    if (!isDraftDirty) {
      setTitleDraft(task.title);
      setPriorityDraft(task.priority);
      setStatusDraft(task.status);
      setHasRemoteDraftUpdate(false);
      return;
    }

    setHasRemoteDraftUpdate(true);
  }, [
    draftTaskId,
    isDraftDirty,
    task?.id,
    task?.priority,
    task?.status,
    task?.title,
    task?.updatedAt
  ]);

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

  const isDetailSaveDisabled =
    taskDetailsDisabled || !hasDetailChanges || normalizedTitleDraft.length === 0;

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
        <section className="detail-panel__section" aria-labelledby="detail-quick-heading">
          <div className="detail-panel__section-heading">
            <p className="panel__kicker">快捷操作</p>
            <h3 id="detail-quick-heading" className="detail-panel__subheading">
              状态切换
            </h3>
          </div>
          <div className="detail-panel__quick-actions" role="group" aria-label="任务快捷操作">
            <button
              type="button"
              className="detail-panel__action"
              disabled={taskDetailsDisabled}
              onClick={() => onUpdateTaskDetails(task.id, { pinned: !task.pinned })}
            >
              {task.pinned ? "取消置顶" : "置顶任务"}
            </button>
            <button
              type="button"
              className="detail-panel__action"
              disabled={taskDetailsDisabled}
              onClick={() => onMoveTaskToTop(task.id)}
            >
              移到顶部
            </button>
            <button
              type="button"
              className="detail-panel__action"
              disabled={taskDetailsDisabled}
              onClick={() => onUpdateTaskDetails(task.id, { hasAlert: !task.hasAlert })}
            >
              {task.hasAlert ? "取消告警" : "标记告警"}
            </button>
            <button
              type="button"
              className="detail-panel__action"
              disabled={taskDetailsDisabled}
              onClick={() =>
                onUpdateTaskDetails(task.id, {
                  status: task.status === "done" ? "todo" : "done"
                })
              }
            >
              {task.status === "done" ? "恢复待办" : "标记完成"}
            </button>
            <button
              type="button"
              className="detail-panel__action detail-panel__action--danger"
              disabled={taskDetailsDisabled}
              onClick={() => {
                if (window.confirm("确认删除这条任务？")) {
                  onDeleteTask(task.id);
                }
              }}
            >
              删除任务
            </button>
          </div>
        </section>

        <section className="detail-panel__section" aria-labelledby="detail-edit-heading">
          <form
            className="detail-panel__edit-form"
            onSubmit={(event) => {
              event.preventDefault();

              if (isDetailSaveDisabled) {
                return;
              }

              const nextDetails = {
                title: normalizedTitleDraft,
                priority: priorityDraft,
                status: statusDraft
              };

              setIsDraftDirty(false);
              setHasRemoteDraftUpdate(false);
              onUpdateTaskDetails(task.id, nextDetails);
            }}
          >
            <div className="detail-panel__section-heading">
              <p className="panel__kicker">编辑</p>
              <h3 id="detail-edit-heading" className="detail-panel__subheading">
                任务属性
              </h3>
            </div>

            <label className="detail-panel__field">
              <span>任务标题</span>
              <input
                id="task-detail-title-input"
                type="text"
                value={titleDraft}
                disabled={taskDetailsDisabled}
                onChange={(event) => {
                  setTitleDraft(event.target.value);
                  setIsDraftDirty(true);
                }}
              />
            </label>

            <div className="detail-panel__field-grid">
              <label className="detail-panel__field">
                <span>任务优先级</span>
                <select
                  value={priorityDraft}
                  disabled={taskDetailsDisabled}
                  onChange={(event) => {
                    setPriorityDraft(event.target.value as TaskPriority);
                    setIsDraftDirty(true);
                  }}
                >
                  {TASK_PRIORITIES.map((priority) => (
                    <option key={priority} value={priority}>
                      {priorityLabels[priority]}
                    </option>
                  ))}
                </select>
              </label>

              <label className="detail-panel__field">
                <span>任务状态</span>
                <select
                  value={statusDraft}
                  disabled={taskDetailsDisabled}
                  onChange={(event) => {
                    setStatusDraft(event.target.value as TaskStatus);
                    setIsDraftDirty(true);
                  }}
                >
                  {TASK_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {statusLabels[status]}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {normalizedTitleDraft.length === 0 ? (
              <p className="detail-panel__section-copy">任务标题不能为空</p>
            ) : null}
            {taskDetailsMessage ? (
              <p className="detail-panel__section-copy">{taskDetailsMessage}</p>
            ) : null}
            {hasRemoteDraftUpdate ? (
              <p className="detail-panel__section-copy">
                这条任务有远端更新，保存前请留意。
              </p>
            ) : null}

            <button
              type="submit"
              className="detail-panel__action detail-panel__action--primary"
              disabled={isDetailSaveDisabled}
            >
              保存详情
            </button>
          </form>
        </section>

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

      <TaskAttachmentSection
        attachmentCount={task.attachmentCount}
        attachmentState={attachmentState}
        attachmentMessage={attachmentMessage}
        syncedAttachments={selectedTaskAttachments}
        onAttachFile={(file) => {
          if (onCreateTaskAttachment) {
            onCreateTaskAttachment(task.id, file);
            return true;
          }

          onUpdateTaskDetails(task.id, {
            attachmentCount: task.attachmentCount + 1
          });
          return true;
        }}
        onDeleteAttachment={(attachmentId) => {
          onDeleteTaskAttachment?.(task.id, attachmentId);
        }}
      />
    </aside>
  );
}
