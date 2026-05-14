interface TaskActionStripProps {
  onOpenDrawer: () => void;
}

export function TaskActionStrip({ onOpenDrawer }: TaskActionStripProps) {
  return (
    <div className="task-action-strip">
      <button type="button" aria-label="Pin task" className="task-action-strip__button">
        Pin
      </button>
      <button
        type="button"
        aria-label="Assign to me"
        className="task-action-strip__button"
      >
        Mine
      </button>
      <button
        type="button"
        aria-label="Add attachment"
        className="task-action-strip__button"
        onClick={onOpenDrawer}
      >
        Attach
      </button>
      <button
        type="button"
        aria-label="More task actions"
        className="task-action-strip__button"
      >
        More
      </button>
    </div>
  );
}
