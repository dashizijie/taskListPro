import type { ReactNode } from "react";

interface TaskActionStripProps {
  onOpenDrawer: () => void;
  onToggleAssignmentPopover: () => void;
  assignmentPopoverOpen: boolean;
  assignmentPopover: ReactNode;
}

export function TaskActionStrip({
  onOpenDrawer,
  onToggleAssignmentPopover,
  assignmentPopoverOpen,
  assignmentPopover
}: TaskActionStripProps) {
  return (
    <div className="task-action-strip">
      <button
        type="button"
        aria-label="置顶任务"
        className="task-action-strip__button"
        onClick={(event) => {
          event.stopPropagation();
        }}
      >
        置顶
      </button>
      <div className="task-action-strip__assignment">
        <button
          type="button"
          aria-label="分配任务"
          aria-haspopup="dialog"
          aria-expanded={assignmentPopoverOpen}
          className="task-action-strip__button"
          onClick={(event) => {
            event.stopPropagation();
            onToggleAssignmentPopover();
          }}
        >
          分配
        </button>
        {assignmentPopoverOpen ? assignmentPopover : null}
      </div>
      <button
        type="button"
        aria-label="添加附件"
        className="task-action-strip__button"
        onClick={(event) => {
          event.stopPropagation();
          onOpenDrawer();
        }}
      >
        附件
      </button>
      <button
        type="button"
        aria-label="更多任务操作"
        className="task-action-strip__button"
        onClick={(event) => {
          event.stopPropagation();
        }}
      >
        更多
      </button>
    </div>
  );
}
