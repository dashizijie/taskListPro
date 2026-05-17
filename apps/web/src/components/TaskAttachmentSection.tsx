import { type DragEvent, useEffect, useState } from "react";

import {
  ATTACHMENT_ACCEPT_VALUE,
  createSelectedAttachment,
  type SelectedAttachment
} from "../lib/attachmentRules";

interface TaskAttachmentSectionProps {
  attachmentCount: number;
}

function isEditableEventTarget(target: EventTarget | null) {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    (target instanceof HTMLElement && target.isContentEditable)
  );
}

export function TaskAttachmentSection({
  attachmentCount
}: TaskAttachmentSectionProps) {
  const [selectedAttachment, setSelectedAttachment] =
    useState<SelectedAttachment | null>(null);
  const [isDraggingAttachment, setIsDraggingAttachment] = useState(false);

  function handleAttachmentFile(file: File | null) {
    setSelectedAttachment(file ? createSelectedAttachment(file) : null);
  }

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
      handleAttachmentFile(file);
    }

    window.addEventListener("paste", handleAttachmentPaste);

    return () => {
      window.removeEventListener("paste", handleAttachmentPaste);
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
    handleAttachmentFile(event.dataTransfer.files?.[0] ?? null);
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
            handleAttachmentFile(event.target.files?.[0] ?? null);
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
          <div className="attachment-section__preview">
            <p className="attachment-section__preview-copy">
              {selectedAttachment.previewPlaceholder}
            </p>
          </div>
        </div>
      ) : null}
    </section>
  );
}
