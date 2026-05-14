interface TaskAttachmentSectionProps {
  attachmentCount: number;
}

export function TaskAttachmentSection({
  attachmentCount
}: TaskAttachmentSectionProps) {
  return (
    <section
      className="attachment-section"
      aria-labelledby="task-attachment-section-heading"
    >
      <div className="detail-panel__section-heading">
        <p className="panel__kicker">Attachments</p>
        <h3
          id="task-attachment-section-heading"
          className="detail-panel__subheading"
        >
          Linked files
        </h3>
      </div>

      {attachmentCount > 0 ? (
        <div className="attachment-section__card">
          <p className="attachment-section__count">
            {attachmentCount} linked files
          </p>
          <p className="attachment-section__copy">
            Browser attachments are ready for review in the synced task packet.
          </p>
        </div>
      ) : (
        <div className="attachment-section__empty">
          <p className="attachment-section__count">No attachments synced yet</p>
          <p className="attachment-section__copy">
            Add links or files later after the browser task is created.
          </p>
        </div>
      )}
    </section>
  );
}
