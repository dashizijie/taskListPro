import { useEffect, useMemo, useReducer, useRef } from "react";

import { QuickEntryBar } from "../components/QuickEntryBar";
import { StatusCorner } from "../components/StatusCorner";
import { TaskDetailDrawer } from "../components/TaskDetailDrawer";
import { TaskList } from "../components/TaskList";
import { ToolbarFilters } from "../components/ToolbarFilters";
import {
  initialWorkbenchState,
  workbenchReducer
} from "../state/workbenchReducer";
import "../styles/tokens.css";
import "../styles/workbench.css";

export function AppShell() {
  const [state, dispatch] = useReducer(
    workbenchReducer,
    initialWorkbenchState
  );
  const quickEntryRef = useRef<HTMLInputElement | null>(null);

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

  const visibleTasks = useMemo(() => {
    return state.tasks.filter((task) => {
      const matchesMine = !state.onlyMine || task.assigneeName === "Me";
      const matchesSearch =
        state.search.length === 0 ||
        task.title.toLowerCase().includes(state.search.toLowerCase());
      const matchesVersion =
        state.versionFilter === null || task.versionName === state.versionFilter;

      return matchesMine && matchesSearch && matchesVersion;
    });
  }, [state.onlyMine, state.search, state.tasks, state.versionFilter]);
  const selectedTask =
    state.tasks.find((task) => task.id === state.selectedTaskId) ?? null;

  return (
    <div className="workbench">
      <header aria-label="Task workbench" className="workbench__topbar">
        <StatusCorner
          workspaceName={state.workspaceName}
          channel={state.channel}
          health={state.health}
          syncLabel={state.syncLabel}
        />
        <QuickEntryBar
          ref={quickEntryRef}
          value={state.draftTitle}
          onChange={(value) => dispatch({ type: "draft/setTitle", value })}
          onSubmit={() => {
            const title = state.draftTitle.trim();

            if (title.length > 0) {
              dispatch({ type: "task/create", title });
            }
          }}
        />
        <ToolbarFilters
          onlyMine={state.onlyMine}
          search={state.search}
          versionFilter={state.versionFilter}
          onOnlyMineChange={(value) =>
            dispatch({ type: "filter/toggleOnlyMine", value })
          }
          onSearchChange={(value) =>
            dispatch({ type: "filter/setSearch", value })
          }
          onVersionFilterChange={(value) =>
            dispatch({ type: "filter/setVersion", value })
          }
        />
      </header>

      <main className="workbench__body">
        <TaskList
          selectedTaskId={state.selectedTaskId}
          tasks={visibleTasks}
          onOpenDrawer={() => dispatch({ type: "drawer/setOpen", value: true })}
          onSelect={(taskId) => dispatch({ type: "task/select", taskId })}
          onTitleChange={(taskId, title) =>
            dispatch({ type: "task/updateTitle", taskId, title })
          }
        />
        <TaskDetailDrawer
          isOpen={state.drawerOpen}
          task={selectedTask}
          onClose={() => dispatch({ type: "drawer/setOpen", value: false })}
        />
      </main>
    </div>
  );
}
