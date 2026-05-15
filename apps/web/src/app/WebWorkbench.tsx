import { TaskDetailPanel } from "../components/TaskDetailPanel";
import { TaskList } from "../components/TaskList";
import { TaskListHeader } from "../components/TaskListHeader";
import { WorkbenchSidebar } from "../components/WorkbenchSidebar";
import { WorkbenchTopbar } from "../components/WorkbenchTopbar";
import { useWebWorkbenchController } from "../state/useWebWorkbenchController";

export function WebWorkbench() {
  const controller = useWebWorkbenchController();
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

  return (
    <div className="app-shell">
      <WorkbenchTopbar
        workspaceId={controller.workspaceId}
        syncStatus={controller.syncStatus}
        syncMessage={controller.syncMessage}
        taskCount={controller.taskCount}
        totalTaskCount={controller.totalTaskCount}
        onRequestTaskComposer={focusTaskComposer}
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
            onAssignToCurrentUser={controller.assignToCurrentUser}
            assignmentDisabled={controller.isTaskMutating}
            currentUserAssignmentDisabled={currentUserAssignmentDisabled}
          />
        </section>

        <TaskDetailPanel
          task={controller.selectedTask}
          assignmentTargets={controller.assignmentTargets}
          assignmentState={controller.assignmentState}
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
          onMoveTaskToTop={controller.moveTaskToTop}
          onDeleteTask={controller.deleteTask}
        />
      </div>
    </div>
  );
}
