import { EmptyDetailState } from "../components/EmptyDetailState";
import { TaskList } from "../components/TaskList";
import { TaskListHeader } from "../components/TaskListHeader";
import { WorkbenchSidebar } from "../components/WorkbenchSidebar";
import { WorkbenchTopbar } from "../components/WorkbenchTopbar";
import { useWebWorkbenchController } from "../state/useWebWorkbenchController";

export function WebWorkbench() {
  const controller = useWebWorkbenchController();

  return (
    <div className="app-shell">
      <WorkbenchTopbar
        syncStatus={controller.syncStatus}
        syncMessage={controller.syncMessage}
        taskCount={controller.taskCount}
        totalTaskCount={controller.totalTaskCount}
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
          />
          <TaskList
            tasks={controller.tasks}
            selectedTaskId={controller.selectedTaskId}
            onSelectTask={controller.setSelectedTaskId}
          />
        </section>

        <EmptyDetailState />
      </div>
    </div>
  );
}
