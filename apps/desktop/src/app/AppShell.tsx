import { useEffect, useMemo, useRef, useState } from "react";

import { QuickEntryBar } from "../components/QuickEntryBar";
import { StatusCorner } from "../components/StatusCorner";
import { TaskDetailDrawer } from "../components/TaskDetailDrawer";
import { TaskList } from "../components/TaskList";
import { ToolbarFilters } from "../components/ToolbarFilters";
import { fetchSnapshot, pushDirtyTasks } from "../lib/cloudSyncClient";
import {
  createDesktopDatabase,
  createLazySqlExecutor,
  createMemorySqlExecutor,
  openTauriSqlExecutor
} from "../lib/database";
import { createSyncEngine } from "../lib/syncEngine";
import { useWorkbenchController } from "../state/useWorkbenchController";
import "../styles/tokens.css";
import "../styles/workbench.css";

const isTestEnvironment = typeof process !== "undefined" && process.env.NODE_ENV === "test";
const database = createDesktopDatabase(
  isTestEnvironment
    ? createMemorySqlExecutor()
    : createLazySqlExecutor(openTauriSqlExecutor)
);
const syncEngine = createSyncEngine({
  database,
  fetchSnapshot,
  pushDirtyTasks,
  now: () => new Date().toISOString()
});

export function AppShell() {
  const controller = useWorkbenchController({
    workspaceId: "ws-desktop",
    workspaceName: "Design Lab",
    database,
    syncWorkspace: (workspaceId) => syncEngine.syncWorkspace(workspaceId),
    now: () => new Date().toISOString()
  });
  const quickEntryRef = useRef<HTMLInputElement | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [onlyMine, setOnlyMine] = useState(false);
  const [search, setSearch] = useState("");
  const [versionFilter, setVersionFilter] = useState<string | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const target = event.target;
      const isInputTarget =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        (target instanceof HTMLElement && target.isContentEditable);

      if (isInputTarget) {
        return;
      }

      if (event.key.toLowerCase() === "n") {
        event.preventDefault();
        quickEntryRef.current?.focus();
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const state = controller.state;

  const visibleTasks = useMemo(() => {
    return state.tasks.filter((task) => {
      const matchesMine = !onlyMine || task.assigneeName === "Me";
      const matchesSearch =
        search.length === 0 ||
        task.title.toLowerCase().includes(search.toLowerCase());
      const matchesVersion =
        versionFilter === null || task.versionName === versionFilter;

      return matchesMine && matchesSearch && matchesVersion;
    });
  }, [onlyMine, search, state.tasks, versionFilter]);
  const selectedTask =
    state.tasks.find((task) => task.id === selectedTaskId) ?? null;

  useEffect(() => {
    if (!selectedTaskId && state.tasks.length > 0) {
      setSelectedTaskId(state.tasks[0]?.id ?? null);
    }
  }, [selectedTaskId, state.tasks]);

  return (
    <div className="workbench">
      <header aria-label="Task workbench" className="workbench__topbar">
        <StatusCorner
          workspaceName={state.workspaceName}
          channel={state.channel}
          health={state.health}
          syncLabel={state.syncLabel}
          syncDetails={state.syncDetails}
        />
        <QuickEntryBar
          ref={quickEntryRef}
          value={draftTitle}
          onChange={setDraftTitle}
          onSubmit={() => {
            const title = draftTitle.trim();

            if (title.length > 0) {
              void controller.actions.createTask(title);
              setDraftTitle("");
            }
          }}
        />
        <ToolbarFilters
          onlyMine={onlyMine}
          search={search}
          versionFilter={versionFilter}
          onOnlyMineChange={setOnlyMine}
          onSearchChange={setSearch}
          onVersionFilterChange={setVersionFilter}
        />
      </header>

      <main className="workbench__body">
        <TaskList
          selectedTaskId={selectedTaskId}
          tasks={visibleTasks}
          onOpenDrawer={() => setDrawerOpen(true)}
          onSelect={(taskId) => setSelectedTaskId(taskId)}
          onTitleChange={(taskId, title) => {
            void controller.actions.updateTaskTitle(taskId, title);
          }}
        />
        <TaskDetailDrawer
          isOpen={drawerOpen}
          task={selectedTask}
          onClose={() => setDrawerOpen(false)}
        />
      </main>
    </div>
  );
}
