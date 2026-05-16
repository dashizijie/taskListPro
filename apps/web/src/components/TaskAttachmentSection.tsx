import { useState } from "react";

interface TaskAttachmentSectionProps {
  attachmentCount: number;
}

export function TaskAttachmentSection({
  attachmentCount
}: TaskAttachmentSectionProps) {
  const [selectedAttachmentName, setSelectedAttachmentName] = useState<string | null>(null);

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

      <label className="attachment-section__upload">
        <span className="attachment-section__upload-label">添加附件</span>
        <input
          type="file"
          aria-label="添加附件"
          onChange={(event) => {
            setSelectedAttachmentName(event.target.files?.[0]?.name ?? null);
          }}
        />
      </label>

      {selectedAttachmentName ? (
        <div className="attachment-section__notice" role="status">
          <p className="attachment-section__count">附件上传暂未接入当前通道</p>
          <p className="attachment-section__copy">已选择：{selectedAttachmentName}</p>
        </div>
      ) : null}
    </section>
  );
}
