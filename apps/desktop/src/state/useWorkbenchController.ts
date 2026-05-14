import { useEffect, useMemo, useState } from "react";

import type { TaskRecord } from "@tasklist/core";

import type { WorkbenchState } from "../domain/types";
import type { DesktopDatabase, PersistedSyncState, PersistedTaskRecord } from "../lib/database";

export function useWorkbenchController(deps: {
  workspaceId: string;
  workspaceName: string;
  database: DesktopDatabase;
  syncWorkspace: (workspaceId: string) => Promise<{
    tasks: PersistedTaskRecord[];
    syncState: PersistedSyncState;
  }>;
  now: () => string;
}) {
  const [tasks, setTasks] = useState<PersistedTaskRecord[]>([]);
  const [syncState, setSyncState] = useState<PersistedSyncState | null>(null);
  const [isSyncing, setIsSyncing] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function hydrateAndSync() {
      await deps.database.initialize();

      const localTasks = await deps.database.listTasks(deps.workspaceId);
      const localSyncState = await deps.database.readSyncState(deps.workspaceId);

      if (!cancelled) {
        setTasks(localTasks);
        setSyncState(localSyncState);
      }

      try {
        const synced = await deps.syncWorkspace(deps.workspaceId);

        if (!cancelled) {
          setTasks(synced.tasks);
          setSyncState(synced.syncState);
        }
      } finally {
        if (!cancelled) {
          setIsSyncing(false);
        }
      }
    }

    void hydrateAndSync();

    return () => {
      cancelled = true;
    };
  }, [
    deps.database,
    deps.syncWorkspace,
    deps.workspaceId,
    deps.workspaceName
  ]);

  const actions = useMemo(
    () => ({
      async createTask(title: string) {
        const nextTask: TaskRecord = {
          id:
            typeof crypto !== "undefined" && "randomUUID" in crypto
              ? `task-${crypto.randomUUID()}`
              : `task-${Date.now()}`,
          workspaceId: deps.workspaceId,
          title,
          priority: "C",
          status: "todo",
          pinned: false,
          sortIndex: 0,
          assigneeId: "me",
          assigneeName: "Me",
          versionId: null,
          versionName: null,
          attachmentCount: 0,
          hasAlert: false,
          updatedAt: deps.now()
        };

        const persistedTask: PersistedTaskRecord = {
          ...nextTask,
          dirty: true,
          lastSyncedAt: null
        };

        setTasks((currentTasks) => [persistedTask, ...currentTasks]);
        await deps.database.upsertTask(nextTask, {
          dirty: true,
          lastSyncedAt: null
        });
      },
      async updateTaskTitle(taskId: string, title: string) {
        const currentTask = tasks.find((task) => task.id === taskId);

        if (!currentTask) {
          return;
        }

        const updatedTask: PersistedTaskRecord = {
          ...currentTask,
          title,
          dirty: true,
          updatedAt: deps.now()
        };

        setTasks((currentTasks) =>
          currentTasks.map((task) => (task.id === taskId ? updatedTask : task))
        );

        await deps.database.upsertTask(updatedTask, {
          dirty: true,
          lastSyncedAt: updatedTask.lastSyncedAt
        });
      }
    }),
    [deps, tasks]
  );

  return {
    state: deriveWorkbenchState({
      workspaceName: deps.workspaceName,
      tasks,
      syncState,
      isSyncing
    }),
    actions
  };
}

function deriveWorkbenchState(input: {
  workspaceName: string;
  tasks: PersistedTaskRecord[];
  syncState: PersistedSyncState | null;
  isSyncing: boolean;
}): WorkbenchState {
  const pendingMutations = input.tasks.filter((task) => task.dirty).length;
  const hasError = Boolean(input.syncState?.lastSyncError);

  return {
    workspaceName: input.workspaceName,
    channel: input.syncState?.lastSuccessfulChannel ?? "LOCAL",
    health: hasError ? "warning" : "healthy",
    syncLabel: input.isSyncing
      ? "连接中"
      : hasError && pendingMutations > 0
        ? "离线待同步"
        : hasError
          ? "同步失败"
          : "已同步",
    syncDetails: {
      pendingMutations,
      lastSyncAt: input.syncState?.lastSyncAt ?? null,
      lastSyncError: input.syncState?.lastSyncError ?? null
    },
    draftTitle: "",
    search: "",
    onlyMine: false,
    selectedTaskId: input.tasks[0]?.id ?? null,
    drawerOpen: false,
    versionFilter: null,
    tasks: input.tasks.map(({ dirty: _dirty, lastSyncedAt: _lastSyncedAt, ...task }) => task)
  };
}
