import { useEffect, useState } from "react";

import { TaskDetailPanel } from "../components/TaskDetailPanel";
import { TaskList } from "../components/TaskList";
import { TaskListHeader } from "../components/TaskListHeader";
import { WorkbenchSidebar } from "../components/WorkbenchSidebar";
import { WorkbenchTopbar } from "../components/WorkbenchTopbar";
import { WorkspaceDrawer } from "../components/WorkspaceDrawer";
import { useWebWorkbenchController } from "../state/useWebWorkbenchController";

export function WebWorkbench() {
  const controller = useWebWorkbenchController();
  const [pendingTitleEditTaskId, setPendingTitleEditTaskId] = useState<string | null>(null);
  const [workspaceDrawerOpen, setWorkspaceDrawerOpen] = useState(false);
  const [enterWorkspacePending, setEnterWorkspacePending] = useState(false);
  const [enterWorkspaceError, setEnterWorkspaceError] = useState<string | null>(null);
  const [createWorkspacePending, setCreateWorkspacePending] = useState(false);
  const [createWorkspaceError, setCreateWorkspaceError] = useState<string | null>(null);
  const [workspaceAdminPending, setWorkspaceAdminPending] = useState(false);
  const [workspaceAdminError, setWorkspaceAdminError] = useState<string | null>(null);
  const currentUserAssignmentDisabled =
    controller.isTaskMutating ||
    controller.assignmentState === "loading" ||
    controller.currentAssignmentTarget === null;

  function focusTaskComposer() {
    const taskComposerInput = document.getElementById("new-task-title");

    if (taskComposerInput instanceof HTMLInputElement) {
      taskComposerInput.focus();
      taskComposerInput.select();
    }
  }

  function focusTaskTitleEditor(taskId: string) {
    controller.setSelectedTaskId(taskId);
    setPendingTitleEditTaskId(taskId);
  }

  async function runWorkspaceAdminAction(action: () => Promise<boolean>) {
    setWorkspaceAdminPending(true);
    setWorkspaceAdminError(null);

    try {
      const succeeded = await action();

      if (!succeeded) {
        setWorkspaceAdminError("管理操作失败，请确认 Cloud 服务已启动后重试。");
      }
    } finally {
      setWorkspaceAdminPending(false);
    }
  }

  useEffect(() => {
    if (
      pendingTitleEditTaskId === null ||
      controller.selectedTaskId !== pendingTitleEditTaskId
    ) {
      return;
    }

    const titleInput = document.getElementById("task-detail-title-input");

    if (titleInput instanceof HTMLInputElement) {
      titleInput.focus();
      titleInput.select();
      setPendingTitleEditTaskId(null);
    }
  }, [controller.selectedTaskId, pendingTitleEditTaskId]);

  useEffect(() => {
    function isEditableEventTarget(target: EventTarget | null) {
      return (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        (target instanceof HTMLElement && target.isContentEditable)
      );
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (isEditableEventTarget(event.target)) {
        return;
      }

      if (event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }

      if (event.key.toLowerCase() === "n") {
        event.preventDefault();
        focusTaskComposer();
        return;
      }

      if (
        (event.key === "Delete" || event.key === "Backspace") &&
        controller.selectedTask !== null &&
        !controller.isTaskMutating
      ) {
        event.preventDefault();

        if (window.confirm("确认删除这条任务？")) {
          void controller.deleteTask(controller.selectedTask.id);
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [controller]);

  return (
    <div className="app-shell">
      <WorkbenchTopbar
        workspaceId={controller.workspaceId}
        currentWorkspaceName={controller.currentWorkspace?.name ?? null}
        currentMemberName={controller.currentMemberName}
        syncStatus={controller.syncStatus}
        syncMessage={controller.syncMessage}
        taskCount={controller.taskCount}
        totalTaskCount={controller.totalTaskCount}
        currentWorkspaceRole={controller.currentWorkspaceRole}
        workspaceRoleState={controller.workspaceRoleState}
        onOpenWorkspaceDrawer={() => setWorkspaceDrawerOpen(true)}
        onRequestTaskComposer={focusTaskComposer}
      />

      <WorkspaceDrawer
        open={workspaceDrawerOpen}
        workspaces={controller.workspaces}
        workspaceVersions={controller.workspaceVersions}
        currentWorkspace={controller.currentWorkspace}
        currentMemberName={controller.currentMemberName}
        canManageWorkspace={controller.canManageWorkspace}
        enterWorkspacePending={enterWorkspacePending}
        enterWorkspaceError={enterWorkspaceError}
        createWorkspacePending={createWorkspacePending}
        createWorkspaceError={createWorkspaceError}
        workspaceAdminPending={workspaceAdminPending}
        workspaceAdminError={workspaceAdminError}
        onClose={() => setWorkspaceDrawerOpen(false)}
        onEnterWorkspace={(input) => {
          setEnterWorkspacePending(true);
          setEnterWorkspaceError(null);
          void controller
            .enterWorkspace(input)
            .then((entered) => {
              if (entered) {
                setWorkspaceDrawerOpen(false);
                return;
              }

              setEnterWorkspaceError("进入失败，请确认已选择工作区并填写姓名。");
            })
            .finally(() => {
              setEnterWorkspacePending(false);
            });
        }}
        onCreateWorkspace={(input) => {
          setCreateWorkspacePending(true);
          setCreateWorkspaceError(null);
          void controller
            .createWorkspace(input)
            .then((created) => {
              if (created) {
                setWorkspaceDrawerOpen(false);
                return;
              }

              setCreateWorkspaceError("创建失败，请确认 Cloud 服务已启动后重试。");
            })
            .finally(() => {
              setCreateWorkspacePending(false);
            });
        }}
        onRenameWorkspace={(name) => {
          void runWorkspaceAdminAction(() => controller.renameWorkspace(name));
        }}
        onCreateVersion={(name) => {
          void runWorkspaceAdminAction(() => controller.createWorkspaceVersion(name));
        }}
        onRenameVersion={(versionId, name) => {
          void runWorkspaceAdminAction(() =>
            controller.renameWorkspaceVersion(versionId, name)
          );
        }}
        onArchiveVersion={(versionId) => {
          void runWorkspaceAdminAction(() => controller.archiveWorkspaceVersion(versionId));
        }}
      />

      <div className="workbench" aria-label="任务工作区">
        <WorkbenchSidebar
          onlyMine={controller.onlyMine}
          search={controller.search}
          quickFilter={controller.quickFilter}
          quickFilters={controller.quickFilters}
          versionId={controller.versionId}
          versionOptions={controller.versionOptions}
          onOnlyMineChange={controller.setOnlyMine}
          onSearchChange={controller.setSearch}
          onQuickFilterChange={controller.setQuickFilter}
          onVersionChange={controller.setVersionId}
        />

        <section className="workbench__main" aria-label="任务列表">
          <TaskListHeader
            taskCount={controller.taskCount}
            totalTaskCount={controller.totalTaskCount}
            quickFilter={controller.quickFilter}
            createDisabled={controller.isTaskMutating}
            onCreateTask={controller.createTask}
          />
          <TaskList
            tasks={controller.tasks}
            selectedTaskId={controller.selectedTaskId}
            onSelectTask={controller.setSelectedTaskId}
            onEditTaskTitle={focusTaskTitleEditor}
            onAssignToCurrentUser={controller.assignToCurrentUser}
            onClearTaskAssignee={controller.clearTaskAssignee}
            onUpdateTaskDetails={controller.updateTaskDetails}
            onMoveTaskToTop={controller.moveTaskToTop}
            onDeleteTask={controller.deleteTask}
            assignmentDisabled={controller.isTaskMutating}
            currentUserAssignmentDisabled={currentUserAssignmentDisabled}
          />
        </section>

        <TaskDetailPanel
          task={controller.selectedTask}
          assignmentTargets={controller.assignmentTargets}
          assignmentState={controller.assignmentState}
          attachmentState={controller.attachmentState}
          attachmentMessage={controller.attachmentMessage}
          selectedTaskAttachments={controller.selectedTaskAttachments}
          assignmentMessage={controller.assignmentMessage}
          taskDetailsMessage={controller.taskDetailsMessage}
          assignmentDisabled={controller.isTaskMutating}
          currentUserAssignmentDisabled={currentUserAssignmentDisabled}
          taskDetailsDisabled={controller.isTaskMutating}
          onAssignToCurrentUser={controller.assignToCurrentUser}
          onAssignTask={controller.assignTask}
          onClearTaskAssignee={controller.clearTaskAssignee}
          onRetryAssignmentDirectory={controller.refreshAssignmentDirectory}
          onUpdateTaskDetails={controller.updateTaskDetails}
          onCreateTaskAttachment={controller.createTaskAttachment}
          onDeleteTaskAttachment={controller.deleteTaskAttachment}
          onMoveTaskToTop={controller.moveTaskToTop}
          onDeleteTask={controller.deleteTask}
        />
      </div>
    </div>
  );
}
