import { useEffect, useRef } from "react";
import type { TaskRecord } from "../domain/types";
import { formatAssigneeName, type TaskAttachment } from "@tasklist/core";

interface TaskDetailDrawerProps {
  attachmentMessage?: string | null;
  attachments?: TaskAttachment[];
  attachmentState?: "idle" | "loading" | "ready" | "error";
  isOpen: boolean;
  task: TaskRecord | null;
  onAttachFile?: (file: File) => void;
  onClose: () => void;
}

export function TaskDetailDrawer({
  attachmentMessage = null,
  attachments = [],
  attachmentState = "idle",
  isOpen,
  onAttachFile,
  task,
  onClose
}: TaskDetailDrawerProps) {
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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
            {attachmentState === "loading" ? (
              <p>正在加载附件列表</p>
            ) : null}
            {attachmentState === "error" ? (
              <p>{attachmentMessage ?? "附件列表暂不可用"}</p>
            ) : null}
            {attachmentState !== "loading" && attachments.length > 0 ? (
              <ul className="task-drawer__attachment-list">
                {attachments.map((attachment) => (
                  <li key={attachment.id} className="task-drawer__attachment-item">
                    <span>{attachment.name}</span>
                    <span className="task-drawer__attachment-actions">
                      {attachment.previewUrl ? (
                        <a
                          href={attachment.previewUrl}
                          rel="noreferrer"
                          target="_blank"
                        >
                          {`预览 ${attachment.name}`}
                        </a>
                      ) : null}
                      {attachment.downloadUrl ? (
                        <a
                          href={attachment.downloadUrl}
                          rel="noreferrer"
                          target="_blank"
                        >
                          {`下载 ${attachment.name}`}
                        </a>
                      ) : null}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
            {onAttachFile ? (
              <div className="task-drawer__attachment-upload">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                >
                  上传附件
                </button>
                <input
                  ref={fileInputRef}
                  aria-label="选择附件上传"
                  className="task-drawer__file-input"
                  type="file"
                  onChange={(event) => {
                    const file = event.currentTarget.files?.[0] ?? null;

                    if (file) {
                      onAttachFile(file);
                      event.currentTarget.value = "";
                    }
                  }}
                />
              </div>
            ) : null}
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
