import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { AssignmentTarget, TaskRecord } from "@tasklist/core";
import type { LanHostStatus } from "../domain/types";

import type { WorkbenchState } from "../domain/types";
import type { DesktopDatabase, PersistedSyncState, PersistedTaskRecord } from "../lib/database";
import { getLanHostStatus, startLanHost, stopLanHost } from "../lib/lanHostCommands";

export function useWorkbenchController(deps: {
  workspaceId: string;
  workspaceName: string;
  database: DesktopDatabase;
  syncWorkspace: (workspaceId: string) => Promise<{
    tasks: PersistedTaskRecord[];
    syncState: PersistedSyncState;
  }>;
  autoSyncIntervalMs?: number;
  assignmentDirectoryRepository: {
    loadCached(workspaceId: string): Promise<AssignmentTarget[]>;
    refresh(workspaceId: string): Promise<{
      state: "idle" | "stale";
      targets: AssignmentTarget[];
    }>;
  };
  now: () => string;
}) {
  const [tasks, setTasks] = useState<PersistedTaskRecord[]>([]);
  const [syncState, setSyncState] = useState<PersistedSyncState | null>(null);
  const [isSyncing, setIsSyncing] = useState(true);
  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const [assignmentTargets, setAssignmentTargets] = useState<AssignmentTarget[]>([]);
  const [assignmentDirectoryState, setAssignmentDirectoryState] = useState<
    "idle" | "loading" | "stale"
  >("loading");
  const [lanHostStatus, setLanHostStatus] = useState<{ running: boolean; port?: number | undefined }>({
    running: false,
    port: undefined
  });
  const tasksRef = useRef(tasks);
  const syncStateRef = useRef(syncState);
  const syncWorkspaceRef = useRef(deps.syncWorkspace);
  const assignmentDirectoryRepositoryRef = useRef(deps.assignmentDirectoryRepository);
  const nowRef = useRef(deps.now);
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
    syncWorkspaceRef.current = deps.syncWorkspace;
  }, [deps.syncWorkspace]);

  useEffect(() => {
    assignmentDirectoryRepositoryRef.current = deps.assignmentDirectoryRepository;
  }, [deps.assignmentDirectoryRepository]);

  useEffect(() => {
    nowRef.current = deps.now;
  }, [deps.now]);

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
          const synced = await syncWorkspaceRef.current(deps.workspaceId);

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
  }, [deps.database, deps.workspaceId]);

  const refreshAssignmentDirectory = useCallback(async () => {
    if (isMountedRef.current) {
      setAssignmentDirectoryState("loading");
    }

    const refreshed = await assignmentDirectoryRepositoryRef.current.refresh(deps.workspaceId);

    if (isMountedRef.current) {
      setAssignmentTargets(refreshed.targets);
      setAssignmentDirectoryState(refreshed.state);
    }
  }, [deps.workspaceId]);

  useEffect(() => {
    let cancelled = false;

    async function hydrateAndSync() {
      await deps.database.initialize();

      const localTasks = await deps.database.listTasks(deps.workspaceId);
      const localSyncState = await deps.database.readSyncState(deps.workspaceId);
      const cachedTargets = await assignmentDirectoryRepositoryRef.current.loadCached(
        deps.workspaceId
      );

      tasksRef.current = localTasks;
      syncStateRef.current = localSyncState;

      if (!cancelled) {
        setTasks(localTasks);
        setSyncState(localSyncState);
        setAssignmentTargets(cachedTargets);
      }

      try {
        await Promise.all([runSync(), refreshAssignmentDirectory()]);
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
  }, [deps.database, runSync, refreshAssignmentDirectory, deps.workspaceId]);

  useEffect(() => {
    if (!deps.autoSyncIntervalMs || deps.autoSyncIntervalMs <= 0) {
      return undefined;
    }

    const intervalId = window.setInterval(() => {
      void runSync();
    }, deps.autoSyncIntervalMs);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [deps.autoSyncIntervalMs, runSync]);

  const updateTaskAssignee = useCallback(
    async (
      taskId: string,
      assignee: { assigneeId: string | null; assigneeName: string | null }
    ) => {
      const currentTask = tasksRef.current.find((task) => task.id === taskId);

      if (!currentTask) {
        return;
      }

      const updatedTask: PersistedTaskRecord = {
        ...currentTask,
        assigneeId: assignee.assigneeId,
        assigneeName: assignee.assigneeName,
        dirty: true,
        updatedAt: nowRef.current()
      };

      setTasks((currentTasks) =>
        currentTasks.map((task) => (task.id === taskId ? updatedTask : task))
      );

      await deps.database.upsertTask(updatedTask, {
        dirty: true,
        lastSyncedAt: updatedTask.lastSyncedAt
      });
      await runSync();
    },
    [deps.database, runSync]
  );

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
          updatedAt: nowRef.current()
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
          updatedAt: nowRef.current()
        };

        setTasks((currentTasks) =>
          currentTasks.map((task) => (task.id === taskId ? updatedTask : task))
        );

        await deps.database.upsertTask(updatedTask, {
          dirty: true,
          lastSyncedAt: updatedTask.lastSyncedAt
        });
        await runSync();
      },
      async updateTaskAttachmentCount(taskId: string, attachmentCount: number) {
        const currentTask = tasksRef.current.find((task) => task.id === taskId);

        if (!currentTask || !Number.isInteger(attachmentCount) || attachmentCount < 0) {
          return;
        }

        const updatedTask: PersistedTaskRecord = {
          ...currentTask,
          attachmentCount,
          dirty: true,
          updatedAt: nowRef.current()
        };

        setTasks((currentTasks) =>
          currentTasks.map((task) => (task.id === taskId ? updatedTask : task))
        );

        await deps.database.upsertTask(updatedTask, {
          dirty: true,
          lastSyncedAt: updatedTask.lastSyncedAt
        });
        await runSync();
      },
      async refreshAssignmentDirectory() {
        await refreshAssignmentDirectory();
      },
      async assignTask(taskId: string, target: AssignmentTarget) {
        await updateTaskAssignee(taskId, {
          assigneeId: target.id,
          assigneeName: target.name
        });
      },
      async clearTaskAssignee(taskId: string) {
        await updateTaskAssignee(taskId, {
          assigneeId: null,
          assigneeName: null
        });
      },
      async startLanHost(port?: number) {
        try {
          await startLanHost(port !== undefined ? { port } : undefined);
          const status = await getLanHostStatus() as LanHostStatus;
          if (isMountedRef.current) {
            setLanHostStatus(status);
          }
        } catch (error) {
          console.error("Failed to start LAN host:", error);
          throw error;
        }
      },

      async stopLanHost() {
        try {
          await stopLanHost();
          const status = await getLanHostStatus() as LanHostStatus;
          if (isMountedRef.current) {
            setLanHostStatus(status);
          }
        } catch (error) {
          console.error("Failed to stop LAN host:", error);
          throw error;
        }
      },

      async refreshLanHostStatus() {
        try {
          const status = await getLanHostStatus() as LanHostStatus;
          if (isMountedRef.current) {
            setLanHostStatus(status);
          }
        } catch (error) {
          console.error("Failed to refresh LAN host status:", error);
        }
      }
    }),
    [deps, refreshAssignmentDirectory, runSync, updateTaskAssignee]
  );

  // Initialize LAN host status
  useEffect(() => {
    void actions.refreshLanHostStatus();
  }, []);

  const baseState = deriveWorkbenchState({
    workspaceName: deps.workspaceName,
    tasks,
    syncState,
    isSyncing,
    isBootstrapping
  });

  return {
    state: {
      ...baseState,
      assignmentTargets,
      assignmentDirectoryState,
      lanHostStatus
    },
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
    tasks: input.tasks.map(({ dirty: _dirty, lastSyncedAt: _lastSyncedAt, ...task }) => task),
    lanHostStatus: { running: false }
  };
}
