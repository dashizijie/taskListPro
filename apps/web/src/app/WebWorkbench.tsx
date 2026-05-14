import { TaskDetailPanel } from "../components/TaskDetailPanel";
import { TaskList } from "../components/TaskList";
import { TaskListHeader } from "../components/TaskListHeader";
import { WorkbenchSidebar } from "../components/WorkbenchSidebar";
import { WorkbenchTopbar } from "../components/WorkbenchTopbar";
import { useWebWorkbenchController } from "../state/useWebWorkbenchController";

export function WebWorkbench() {
  const controller = useWebWorkbenchController();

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

      <div className="workbench" aria-label="Task workspace">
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

        <section className="workbench__main" aria-label="Task list">
          <TaskListHeader
            taskCount={controller.taskCount}
            totalTaskCount={controller.totalTaskCount}
            quickFilter={controller.quickFilter}
            onCreateTask={controller.createTask}
          />
          <TaskList
            tasks={controller.tasks}
            selectedTaskId={controller.selectedTaskId}
            onSelectTask={controller.setSelectedTaskId}
          />
        </section>

        <TaskDetailPanel task={controller.selectedTask} />
      </div>
    </div>
  );
}
