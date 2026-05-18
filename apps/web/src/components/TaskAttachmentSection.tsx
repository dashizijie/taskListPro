import { type DragEvent, useCallback, useEffect, useRef, useState } from "react";
import type { TaskAttachment } from "@tasklist/core";

import {
  ATTACHMENT_ACCEPT_VALUE,
  createSelectedAttachment,
  type SelectedAttachment
} from "../lib/attachmentRules";

interface TaskAttachmentSectionProps {
  attachmentCount: number;
  attachmentMessage?: string | null;
  attachmentState?: "attachments-loading" | "attachments-ready" | "attachments-error";
  syncedAttachments?: TaskAttachment[];
  onAttachFile?: (file: File) => boolean | Promise<boolean>;
  onDeleteAttachment?: (attachmentId: string) => void;
}

type TextPreviewState =
  | {
      status: "loading";
    }
  | {
      content: string;
      status: "ready";
      truncated: boolean;
    };

const TEXT_PREVIEW_LIMIT = 1000;

function isEditableEventTarget(target: EventTarget | null) {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    (target instanceof HTMLElement && target.isContentEditable)
  );
}

export function TaskAttachmentSection({
  attachmentCount,
  attachmentMessage = null,
  attachmentState = "attachments-ready",
  syncedAttachments = [],
  onAttachFile,
  onDeleteAttachment
}: TaskAttachmentSectionProps) {
  const [selectedAttachment, setSelectedAttachment] =
    useState<SelectedAttachment | null>(null);
  const [isDraggingAttachment, setIsDraggingAttachment] = useState(false);
  const [textPreview, setTextPreview] = useState<TextPreviewState | null>(null);
  const [syncedTextPreviews, setSyncedTextPreviews] = useState<
    Record<string, TextPreviewState>
  >({});
  const [filePreviewUrl, setFilePreviewUrl] = useState<string | null>(null);
  const previewRequestIdRef = useRef(0);
  const filePreviewUrlRef = useRef<string | null>(null);

  const handleAttachmentFile = useCallback(async (file: File | null) => {
    const previewRequestId = previewRequestIdRef.current + 1;
    previewRequestIdRef.current = previewRequestId;
    revokeFilePreviewUrl();

    if (!file) {
      setSelectedAttachment(null);
      setTextPreview(null);
      setFilePreviewUrl(null);
      return;
    }

    const nextAttachment = createSelectedAttachment(file);
    setSelectedAttachment(nextAttachment);
    setTextPreview(null);
    setFilePreviewUrl(null);

    if (nextAttachment.canAttachToTask) {
      void onAttachFile?.(file);
    }

    if (
      canUseLocalObjectPreview(nextAttachment) &&
      typeof URL.createObjectURL === "function"
    ) {
      const nextPreviewUrl = URL.createObjectURL(file);
      filePreviewUrlRef.current = nextPreviewUrl;
      setFilePreviewUrl(nextPreviewUrl);
      return;
    }

    if (nextAttachment.previewStrategy !== "text") {
      return;
    }

    setTextPreview({ status: "loading" });

    try {
      const text = await readAttachmentText(file);

      if (previewRequestIdRef.current !== previewRequestId) {
        return;
      }

      setTextPreview(getTextPreviewContent(text));
    } catch {
      if (previewRequestIdRef.current === previewRequestId) {
        setTextPreview({
          content: "文本预览读取失败。",
          status: "ready",
          truncated: false
        });
      }
    }
  }, [onAttachFile]);

  useEffect(() => {
    function handleAttachmentPaste(event: ClipboardEvent) {
      if (isEditableEventTarget(event.target)) {
        return;
      }

      const file = event.clipboardData?.files?.[0] ?? null;

      if (!file) {
        return;
      }

      event.preventDefault();
      void handleAttachmentFile(file);
    }

    window.addEventListener("paste", handleAttachmentPaste);

    return () => {
      window.removeEventListener("paste", handleAttachmentPaste);
    };
  }, [handleAttachmentFile]);

  useEffect(() => {
    return () => {
      revokeFilePreviewUrl();
    };
  }, []);

  function handleAttachmentDrag(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setIsDraggingAttachment(true);
  }

  function handleAttachmentDragLeave() {
    setIsDraggingAttachment(false);
  }

  function handleAttachmentDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setIsDraggingAttachment(false);
    void handleAttachmentFile(event.dataTransfer.files?.[0] ?? null);
  }

  function handleClearSelectedAttachment() {
    revokeFilePreviewUrl();
    setSelectedAttachment(null);
    setTextPreview(null);
    setFilePreviewUrl(null);
  }

  async function handleSyncedTextPreview(attachment: TaskAttachment) {
    if (!attachment.previewUrl) {
      return;
    }

    setSyncedTextPreviews((current) => ({
      ...current,
      [attachment.id]: { status: "loading" }
    }));

    try {
      const response = await fetch(attachment.previewUrl);

      if (!response.ok) {
        throw new Error("文本预览请求失败。");
      }

      const text = await response.text();
      setSyncedTextPreviews((current) => ({
        ...current,
        [attachment.id]: getTextPreviewContent(text)
      }));
    } catch {
      setSyncedTextPreviews((current) => ({
        ...current,
        [attachment.id]: {
          content: "文本预览读取失败。",
          status: "ready",
          truncated: false
        }
      }));
    }
  }

  return (
    <section
      className="attachment-section"
      aria-labelledby="task-attachment-section-heading"
    >
      <div className="detail-panel__section-heading">
        <p className="panel__kicker">附件</p>
        <h3
          id="task-attachment-section-heading"
          className="detail-panel__subheading"
        >
          已关联文件
        </h3>
      </div>

      {attachmentCount > 0 ? (
        <div className="attachment-section__card">
          <p className="attachment-section__count">
            {attachmentCount} 个已关联文件
          </p>
          <p className="attachment-section__copy">
            这些附件会随同步任务包一起提供预览。
          </p>
        </div>
      ) : (
        <div className="attachment-section__empty">
          <p className="attachment-section__count">尚未同步任何附件</p>
          <p className="attachment-section__copy">
            可在任务创建后补充链接或文件。
          </p>
        </div>
      )}

      {attachmentMessage ? (
        <p className="attachment-section__copy" role="status">
          {attachmentMessage}
        </p>
      ) : null}

      {attachmentState === "attachments-loading" ? (
        <p className="attachment-section__copy">正在加载附件列表</p>
      ) : attachmentState === "attachments-error" ? (
        <p className="attachment-section__copy">附件列表暂不可用</p>
      ) : syncedAttachments.length > 0 ? (
        <ul className="attachment-section__list" aria-label="已同步附件">
          {syncedAttachments.map((attachment) => {
            const previewKind = getSyncedAttachmentPreviewKind(attachment);
            const syncedTextPreview = syncedTextPreviews[attachment.id] ?? null;

            return (
              <li key={attachment.id} className="attachment-section__item">
                <div>
                  <p className="attachment-section__item-name">{attachment.name}</p>
                  <p className="attachment-section__copy">
                    {formatAttachmentSize(attachment.size)}
                    {attachment.available ? " · 可用" : " · 不可用"}
                  </p>
                </div>
                <div className="attachment-section__item-actions">
                  {attachment.previewUrl ? (
                    <a
                      className="attachment-section__link"
                      href={attachment.previewUrl}
                      aria-label={`预览 ${attachment.name}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      预览
                    </a>
                  ) : null}
                  {attachment.downloadUrl ? (
                    <a
                      className="attachment-section__link"
                      href={attachment.downloadUrl}
                      aria-label={`下载 ${attachment.name}`}
                    >
                      下载
                    </a>
                  ) : null}
                  {previewKind === "text" ? (
                    <button
                      className="attachment-section__clear"
                      type="button"
                      aria-label={`查看文本预览 ${attachment.name}`}
                      disabled={syncedTextPreview?.status === "loading"}
                      onClick={() => {
                        void handleSyncedTextPreview(attachment);
                      }}
                    >
                      查看文本预览
                    </button>
                  ) : null}
                  <button
                    className="attachment-section__clear"
                    type="button"
                    aria-label={`删除附件 ${attachment.name}`}
                    onClick={() => onDeleteAttachment?.(attachment.id)}
                  >
                    删除
                  </button>
                </div>
                {previewKind === "image" ? (
                  <div className="attachment-section__synced-preview">
                    <img
                      className="attachment-section__preview-image"
                      src={attachment.previewUrl ?? undefined}
                      alt={`同步附件图片预览：${attachment.name}`}
                    />
                  </div>
                ) : null}
                {previewKind === "pdf" ? (
                  <div className="attachment-section__synced-preview">
                    <iframe
                      className="attachment-section__preview-frame"
                      src={attachment.previewUrl ?? undefined}
                      title={`同步附件 PDF 预览：${attachment.name}`}
                    />
                  </div>
                ) : null}
                {previewKind === "text" && syncedTextPreview !== null ? (
                  <div className="attachment-section__synced-preview attachment-section__preview">
                    {syncedTextPreview.status === "loading" ? (
                      <p className="attachment-section__preview-copy">
                        正在读取文本预览...
                      </p>
                    ) : (
                      <>
                        <p className="attachment-section__preview-label">文本预览内容</p>
                        {syncedTextPreview.truncated ? (
                          <p className="attachment-section__preview-hint">
                            文本内容较长，已截断显示前 1000 个字符。
                          </p>
                        ) : null}
                        <pre className="attachment-section__preview-text">
                          {syncedTextPreview.content}
                        </pre>
                      </>
                    )}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}

      <label
        className={`attachment-section__upload${
          isDraggingAttachment ? " attachment-section__upload--dragging" : ""
        }`}
        onDragEnter={handleAttachmentDrag}
        onDragOver={handleAttachmentDrag}
        onDragLeave={handleAttachmentDragLeave}
        onDrop={handleAttachmentDrop}
      >
        <span className="attachment-section__upload-label">添加附件</span>
        <span className="attachment-section__copy">
          点击选择、拖拽到这里，或直接粘贴文件。
        </span>
        <input
          type="file"
          aria-label="添加附件"
          accept={ATTACHMENT_ACCEPT_VALUE}
          onChange={(event) => {
            void handleAttachmentFile(event.target.files?.[0] ?? null);
          }}
        />
      </label>

      {selectedAttachment ? (
        <div className="attachment-section__notice" role="status">
          <p className="attachment-section__count">{selectedAttachment.message}</p>
          <p className="attachment-section__copy">已选择：{selectedAttachment.name}</p>
          <p className="attachment-section__copy">
            预览方式：{selectedAttachment.previewLabel}
          </p>
          <button
            className="attachment-section__clear"
            type="button"
            onClick={handleClearSelectedAttachment}
          >
            移除本次选择
          </button>
          <div className="attachment-section__preview">
            {selectedAttachment.previewStrategy === "image" && filePreviewUrl ? (
              <img
                className="attachment-section__preview-image"
                src={filePreviewUrl}
                alt={`附件图片预览：${selectedAttachment.name}`}
              />
            ) : selectedAttachment.previewStrategy === "pdf" && filePreviewUrl ? (
              <iframe
                className="attachment-section__preview-frame"
                src={filePreviewUrl}
                title={`附件 PDF 预览：${selectedAttachment.name}`}
              />
            ) : selectedAttachment.previewStrategy === "text" && textPreview !== null ? (
              <>
                {textPreview.status === "loading" ? (
                  <p className="attachment-section__preview-copy">
                    正在读取文本预览...
                  </p>
                ) : (
                  <>
                    <p className="attachment-section__preview-label">文本预览内容</p>
                    {textPreview.truncated ? (
                      <p className="attachment-section__preview-hint">
                        文本内容较长，已截断显示前 1000 个字符。
                      </p>
                    ) : null}
                    <pre className="attachment-section__preview-text">
                      {textPreview.content}
                    </pre>
                  </>
                )}
              </>
            ) : (
              <p className="attachment-section__preview-copy">
                {selectedAttachment.previewPlaceholder}
              </p>
            )}
          </div>
        </div>
      ) : null}
    </section>
  );

  function revokeFilePreviewUrl() {
    if (!filePreviewUrlRef.current) {
      return;
    }

    if (typeof URL.revokeObjectURL === "function") {
      URL.revokeObjectURL(filePreviewUrlRef.current);
    }

    filePreviewUrlRef.current = null;
  }
}

function formatAttachmentSize(size: number) {
  if (size < 1024) {
    return `${size} B`;
  }

  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(1)} KB`;
  }

  return `${(size / 1024 / 1024).toFixed(1)} MB`;
}

function canUseLocalObjectPreview(attachment: SelectedAttachment) {
  return attachment.previewStrategy === "image" || attachment.previewStrategy === "pdf";
}

function getSyncedAttachmentPreviewKind(attachment: TaskAttachment) {
  if (!attachment.previewUrl) {
    return null;
  }

  if (attachment.mimeType.startsWith("image/")) {
    return "image";
  }

  if (attachment.mimeType === "application/pdf") {
    return "pdf";
  }

  if (
    attachment.mimeType.startsWith("text/") ||
    attachment.mimeType === "application/json" ||
    attachment.mimeType === "application/xml" ||
    attachment.fileName.endsWith(".md") ||
    attachment.fileName.endsWith(".csv")
  ) {
    return "text";
  }

  return null;
}

function getTextPreviewContent(text: string): TextPreviewState {
  if (text.length === 0) {
    return {
      content: "文本文件为空。",
      status: "ready",
      truncated: false
    };
  }

  if (text.length <= TEXT_PREVIEW_LIMIT) {
    return {
      content: text,
      status: "ready",
      truncated: false
    };
  }

  return {
    content: `${text.slice(0, TEXT_PREVIEW_LIMIT)}...`,
    status: "ready",
    truncated: true
  };
}

async function readAttachmentText(file: File) {
  if (typeof file.text === "function") {
    return file.text();
  }

  if (typeof FileReader === "function") {
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();

      reader.addEventListener("load", () => {
        resolve(typeof reader.result === "string" ? reader.result : "");
      });
      reader.addEventListener("error", () => {
        reject(reader.error);
      });
      reader.readAsText(file);
    });
  }

  if (typeof Response === "function") {
    return new Response(file).text();
  }

  return Promise.reject(new Error("无法读取文本附件。"));
}
