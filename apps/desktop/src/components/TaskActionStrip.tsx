interface TaskActionStripProps {
  onOpenDrawer: () => void;
}

export function TaskActionStrip({ onOpenDrawer }: TaskActionStripProps) {
  return (
    <div className="task-action-strip">
      <button type="button" aria-label="置顶任务" className="task-action-strip__button">
        置顶
      </button>
      <button
        type="button"
        aria-label="分配任务"
        className="task-action-strip__button"
      >
        分配
      </button>
      <button
        type="button"
        aria-label="添加附件"
        className="task-action-strip__button"
        onClick={onOpenDrawer}
      >
        附件
      </button>
      <button
        type="button"
        aria-label="更多任务操作"
        className="task-action-strip__button"
      >
        更多
      </button>
    </div>
  );
}
