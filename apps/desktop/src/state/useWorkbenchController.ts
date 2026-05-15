import { useCallback, useEffect, useMemo, useRef, useState } from "react";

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
  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const tasksRef = useRef(tasks);
  const syncStateRef = useRef(syncState);
  const isMountedRef = useRef(true);
  const syncInFlightRef = useRef<Promise<void> | null>(null);
  const queuedSyncRef = useRef(false);

  useEffect(() => {
    tasksRef.current = tasks;
  }, [tasks]);

  useEffect(() => {
    syncStateRef.current = syncState;
  }, [syncState]);

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const runSync = useCallback(async () => {
    if (syncInFlightRef.current) {
      queuedSyncRef.current = true;
      return syncInFlightRef.current;
    }

    const syncPromise = (async () => {
      do {
        queuedSyncRef.current = false;

        if (isMountedRef.current) {
          setIsSyncing(true);
        }

        try {
          const synced = await deps.syncWorkspace(deps.workspaceId);

          if (isMountedRef.current) {
            setTasks(synced.tasks);
            setSyncState(synced.syncState);
          }
        } catch (error) {
          const failedSyncState: PersistedSyncState = {
            workspaceId: deps.workspaceId,
            lastCursor: syncStateRef.current?.lastCursor ?? null,
            lastSyncAt: syncStateRef.current?.lastSyncAt ?? null,
            lastSyncError: error instanceof Error ? error.message : "unknown sync error",
            lastSuccessfulChannel:
              syncStateRef.current?.lastSuccessfulChannel ?? null
          };

          await deps.database.writeSyncState(failedSyncState);

          if (isMountedRef.current) {
            setSyncState(failedSyncState);
          }
        }
      } while (queuedSyncRef.current);

      if (isMountedRef.current) {
        setIsSyncing(false);
      }
    })();

    syncInFlightRef.current = syncPromise;

    try {
      await syncPromise;
    } finally {
      syncInFlightRef.current = null;
    }
  }, [deps.database, deps.syncWorkspace, deps.workspaceId]);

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
        await runSync();
      } finally {
        if (!cancelled) {
          setIsBootstrapping(false);
        }
      }
    }

    void hydrateAndSync();

    return () => {
      cancelled = true;
    };
  }, [
    deps.database,
    runSync,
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
          assigneeName: "当前账号",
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
        await runSync();
      },
      async updateTaskTitle(taskId: string, title: string) {
        const currentTask = tasksRef.current.find((task) => task.id === taskId);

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
        await runSync();
      }
    }),
    [deps, runSync]
  );

  return {
    state: deriveWorkbenchState({
      workspaceName: deps.workspaceName,
      tasks,
      syncState,
      isSyncing,
      isBootstrapping
    }),
    actions
  };
}

function deriveWorkbenchState(input: {
  workspaceName: string;
  tasks: PersistedTaskRecord[];
  syncState: PersistedSyncState | null;
  isSyncing: boolean;
  isBootstrapping: boolean;
}): WorkbenchState {
  const pendingMutations = input.tasks.filter((task) => task.dirty).length;
  const hasError = Boolean(input.syncState?.lastSyncError);

  const syncLabel = input.isBootstrapping && input.isSyncing
    ? "连接中"
    : input.isSyncing
      ? "同步中"
      : hasError && pendingMutations > 0
        ? "离线待同步"
        : hasError
          ? "同步失败"
          : input.syncState?.lastSuccessfulChannel === "LAN"
            ? "局域网在线"
            : "已同步";

  return {
    workspaceName: input.workspaceName,
    channel: input.syncState?.lastSuccessfulChannel ?? "LOCAL",
    health: hasError ? "warning" : "healthy",
    syncLabel,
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
