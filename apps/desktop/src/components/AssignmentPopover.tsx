import type { AssignmentTarget } from "@tasklist/core";

interface AssignmentPopoverProps {
  assignmentTargets: AssignmentTarget[];
  assignmentDirectoryState: "idle" | "loading" | "stale";
  assigneeId: string | null;
  onAssignTask: (target: AssignmentTarget) => void;
  onClearTaskAssignee: () => void;
}

const fallbackCurrentAccount: AssignmentTarget = {
  id: "me",
  workspaceId: "",
  name: "当前账号",
  kind: "self",
  source: "cloud",
  clientType: "desktop-app",
  online: true,
  lastSeenAt: null,
  isCurrent: true,
  sortOrder: 0
};

export function AssignmentPopover({
  assignmentTargets,
  assignmentDirectoryState,
  assigneeId,
  onAssignTask,
  onClearTaskAssignee
}: AssignmentPopoverProps) {
  const currentAccount =
    assignmentTargets.find((target) => target.isCurrent) ?? fallbackCurrentAccount;
  const directoryTargets = assignmentTargets.filter((target) => !target.isCurrent);

  return (
    <section
      role="dialog"
      aria-label="分配任务"
      className="assignment-popover"
      onClick={(event) => event.stopPropagation()}
    >
      <header className="assignment-popover__header">
        <span>分配任务</span>
        {assignmentDirectoryState === "stale" ? (
          <span className="assignment-popover__hint">目录离线，显示上次缓存</span>
        ) : null}
      </header>
      <div className="assignment-popover__list">
        <button
          type="button"
          aria-label={currentAccount.name}
          className={`assignment-popover__option${
            assigneeId === currentAccount.id ? " assignment-popover__option--active" : ""
          }`}
          aria-pressed={assigneeId === currentAccount.id}
          onClick={() => onAssignTask(currentAccount)}
        >
          <span className="assignment-popover__name">{currentAccount.name}</span>
          <span className="assignment-popover__meta">
            {currentAccount.online ? "在线" : "离线"}
          </span>
        </button>
        <button
          type="button"
          aria-label="取消分配"
          className={`assignment-popover__option${
            assigneeId === null ? " assignment-popover__option--active" : ""
          }`}
          aria-pressed={assigneeId === null}
          onClick={onClearTaskAssignee}
        >
          <span className="assignment-popover__name">取消分配</span>
          <span className="assignment-popover__meta">清空负责人</span>
        </button>
        {directoryTargets.map((target) => (
          <button
            key={target.id}
            type="button"
            aria-label={target.name}
            className={`assignment-popover__option${
              assigneeId === target.id ? " assignment-popover__option--active" : ""
            }`}
            aria-pressed={assigneeId === target.id}
            onClick={() => onAssignTask(target)}
          >
            <span className="assignment-popover__name">{target.name}</span>
            <span className="assignment-popover__meta">
              {target.online ? "在线" : "离线"}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
