import type { TaskRecord } from "@tasklist/core";
import { formatAssigneeName } from "@tasklist/core";

type TaskRowUpdate = Partial<Pick<TaskRecord, "pinned">>;

interface TaskRowProps {
  task: TaskRecord;
  isSelected: boolean;
  isContextMenuOpen: boolean;
  onSelect: () => void;
  onOpenContextMenu: () => void;
  onCloseContextMenu: () => void;
  onEditTaskTitle: (taskId: string) => void;
  onAssignToCurrentUser: (taskId: string) => void;
  onClearTaskAssignee: (taskId: string) => void;
  onUpdateTaskDetails: (taskId: string, details: TaskRowUpdate) => void;
  onMoveTaskToTop: (taskId: string) => void;
  onDeleteTask: (taskId: string) => void;
  assignmentDisabled: boolean;
  currentUserAssignmentDisabled: boolean;
}

const statusLabels = {
  todo: "待办",
  doing: "进行中",
  done: "已完成",
  accepted: "已验收"
} as const;

export function TaskRow({
  task,
  isSelected,
  isContextMenuOpen,
  onSelect,
  onOpenContextMenu,
  onCloseContextMenu,
  onEditTaskTitle,
  onAssignToCurrentUser,
  onClearTaskAssignee,
  onUpdateTaskDetails,
  onMoveTaskToTop,
  onDeleteTask,
  assignmentDisabled,
  currentUserAssignmentDisabled
}: TaskRowProps) {
  const isTaskActionDisabled = assignmentDisabled;

  function runContextAction(action: () => void) {
    onCloseContextMenu();
    action();
  }

  return (
    <div
      role="listitem"
      data-task-id={task.id}
      className={`task-row task-row--adaptive ${isSelected ? "task-row--selected" : ""}`}
      onContextMenu={(event) => {
        event.preventDefault();
        onSelect();
        onOpenContextMenu();
      }}
    >
      <button
        type="button"
        className="task-row__select"
        aria-current={isSelected ? "true" : undefined}
        disabled={assignmentDisabled}
        onClick={onSelect}
      >
        <span className="task-row__main">
          <span className="task-row__badges">
            <span className="task-row__priority">优先级 {task.priority}</span>
            <span className="task-row__status">{statusLabels[task.status]}</span>
            {task.pinned ? <span className="task-row__flag">已置顶</span> : null}
            {task.hasAlert ? <span className="task-row__flag">告警</span> : null}
          </span>

          <span className="task-row__title">{task.title}</span>

          <span className="task-row__meta">
            {formatAssigneeName(task.assigneeName)} · {task.versionName ?? "无版本"} ·{" "}
            {task.attachmentCount} 个附件
          </span>
        </span>
      </button>

      <button
        type="button"
        className="task-row__quick-action"
        aria-label={`${task.title}：分配给当前账号`}
        disabled={currentUserAssignmentDisabled}
        onClick={(event) => {
          event.stopPropagation();
          onAssignToCurrentUser(task.id);
        }}
      >
        分配给我
      </button>

      {isContextMenuOpen ? (
        <div
          role="menu"
          aria-label={`${task.title} 操作菜单`}
          className="task-row__context-menu"
        >
          <button
            type="button"
            role="menuitem"
            className="task-row__context-action"
            onClick={() => runContextAction(onSelect)}
          >
            打开详情
          </button>
          <button
            type="button"
            role="menuitem"
            className="task-row__context-action"
            onClick={() => runContextAction(() => onEditTaskTitle(task.id))}
          >
            编辑标题
          </button>
          <button
            type="button"
            role="menuitem"
            className="task-row__context-action"
            disabled={isTaskActionDisabled}
            onClick={() =>
              runContextAction(() =>
                onUpdateTaskDetails(task.id, { pinned: !task.pinned })
              )
            }
          >
            {task.pinned ? "取消置顶" : "置顶任务"}
          </button>
          <button
            type="button"
            role="menuitem"
            className="task-row__context-action"
            disabled={isTaskActionDisabled}
            onClick={() => runContextAction(() => onMoveTaskToTop(task.id))}
          >
            移到顶部
          </button>
          <button
            type="button"
            role="menuitem"
            className="task-row__context-action"
            disabled={currentUserAssignmentDisabled}
            onClick={() => runContextAction(() => onAssignToCurrentUser(task.id))}
          >
            分配给当前账号
          </button>
          <button
            type="button"
            role="menuitem"
            className="task-row__context-action"
            disabled={isTaskActionDisabled}
            onClick={() => runContextAction(() => onClearTaskAssignee(task.id))}
          >
            取消分配
          </button>
          <button
            type="button"
            role="menuitem"
            className="task-row__context-action task-row__context-action--danger"
            disabled={isTaskActionDisabled}
            onClick={() =>
              runContextAction(() => {
                if (window.confirm("确认删除这条任务？")) {
                  onDeleteTask(task.id);
                }
              })
            }
          >
            删除任务
          </button>
        </div>
      ) : null}
    </div>
  );
}
