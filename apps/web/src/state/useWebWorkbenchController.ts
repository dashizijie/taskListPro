import type { TaskRecord } from "@tasklist/core";
import { useEffect, useMemo, useState } from "react";

import { fetchWorkspaceSnapshot } from "../lib/cloudApi";
import {
  loadWorkbenchPrefs,
  saveWorkbenchPrefs
} from "../lib/workspacePrefs";
import { filterTasks } from "@tasklist/core";

export type QuickFilterId = "all" | "pinned" | "alerts" | "unassigned";

export interface QuickFilterOption {
  id: QuickFilterId;
  label: string;
  count: number;
}

export interface VersionOption {
  id: string | null;
  label: string;
  count: number;
}

export type SyncStatus = "syncing" | "synced" | "error";

const DEFAULT_WORKSPACE_ID = import.meta.env.VITE_WEB_WORKSPACE_ID ?? "ws-web";
const DEFAULT_ASSIGNEE_ID = import.meta.env.VITE_WEB_ASSIGNEE_ID ?? "user-1";

function sortTasks(tasks: TaskRecord[]): TaskRecord[] {
  return [...tasks].sort((left, right) => {
    if (left.pinned !== right.pinned) {
      return Number(right.pinned) - Number(left.pinned);
    }

    if (left.sortIndex !== right.sortIndex) {
      return left.sortIndex - right.sortIndex;
    }

    return right.updatedAt.localeCompare(left.updatedAt);
  });
}

function applyQuickFilter(tasks: TaskRecord[], quickFilter: QuickFilterId): TaskRecord[] {
  switch (quickFilter) {
    case "pinned":
      return tasks.filter((task) => task.pinned);
    case "alerts":
      return tasks.filter((task) => task.hasAlert);
    case "unassigned":
      return tasks.filter((task) => task.assigneeId === null);
    case "all":
    default:
      return tasks;
  }
}

function buildQuickFilters(tasks: TaskRecord[]): QuickFilterOption[] {
  return [
    { id: "all", label: "All tasks", count: tasks.length },
    { id: "pinned", label: "Pinned", count: tasks.filter((task) => task.pinned).length },
    { id: "alerts", label: "Needs attention", count: tasks.filter((task) => task.hasAlert).length },
    {
      id: "unassigned",
      label: "Unassigned",
      count: tasks.filter((task) => task.assigneeId === null).length
    }
  ];
}

function buildVersionOptions(tasks: TaskRecord[]): VersionOption[] {
  const versionMap = new Map<string, VersionOption>();

  for (const task of tasks) {
    if (!task.versionId) {
      continue;
    }

    const current = versionMap.get(task.versionId);

    if (current) {
      current.count += 1;
      continue;
    }

    versionMap.set(task.versionId, {
      id: task.versionId,
      label: task.versionName ?? task.versionId,
      count: 1
    });
  }

  return [
    { id: null, label: "All versions", count: tasks.length },
    ...[...versionMap.values()].sort((left, right) => left.label.localeCompare(right.label))
  ];
}

export function useWebWorkbenchController() {
  const initialPrefs = loadWorkbenchPrefs(DEFAULT_WORKSPACE_ID);
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [onlyMine, setOnlyMine] = useState(initialPrefs.onlyMine);
  const [search, setSearch] = useState(initialPrefs.search);
  const [versionId, setVersionId] = useState<string | null>(initialPrefs.versionId);
  const [quickFilter, setQuickFilter] = useState<QuickFilterId>("all");
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("syncing");
  const [syncMessage, setSyncMessage] = useState("Loading browser snapshot");

  useEffect(() => {
    saveWorkbenchPrefs(DEFAULT_WORKSPACE_ID, {
      onlyMine,
      search,
      versionId
    });
  }, [onlyMine, search, versionId]);

  useEffect(() => {
    let cancelled = false;

    async function loadSnapshot() {
      setSyncStatus("syncing");
      setSyncMessage("Loading browser snapshot");

      try {
        const snapshot = await fetchWorkspaceSnapshot(undefined, DEFAULT_WORKSPACE_ID);

        if (cancelled) {
          return;
        }

        setTasks(sortTasks(snapshot.tasks));
        setSyncStatus("synced");
        setSyncMessage(`Snapshot ${snapshot.cursor} loaded`);
      } catch {
        if (cancelled) {
          return;
        }

        setTasks([]);
        setSyncStatus("error");
        setSyncMessage("Snapshot unavailable");
      }
    }

    void loadSnapshot();

    return () => {
      cancelled = true;
    };
  }, []);

  const browserFilteredTasks = useMemo(
    () =>
      filterTasks(tasks, {
        onlyMine,
        search,
        versionId,
        currentAssigneeId: DEFAULT_ASSIGNEE_ID
      }),
    [onlyMine, search, tasks, versionId]
  );

  const filteredTasks = useMemo(() => {
    return applyQuickFilter(browserFilteredTasks, quickFilter);
  }, [browserFilteredTasks, quickFilter]);

  useEffect(() => {
    if (tasks.length === 0) {
      setSelectedTaskId(null);
      return;
    }

    setSelectedTaskId((currentSelectedTaskId) => {
      if (
        currentSelectedTaskId &&
        tasks.some((task) => task.id === currentSelectedTaskId)
      ) {
        return currentSelectedTaskId;
      }

      if (filteredTasks.length === 0) {
        return null;
      }

      return filteredTasks[0]?.id ?? null;
    });
  }, [filteredTasks, tasks]);

  const quickFilters = useMemo(
    () => buildQuickFilters(browserFilteredTasks),
    [browserFilteredTasks]
  );
  const versionOptions = useMemo(() => buildVersionOptions(tasks), [tasks]);
  const selectedTask = useMemo(
    () => tasks.find((task) => task.id === selectedTaskId) ?? null,
    [selectedTaskId, tasks]
  );

  return {
    workspaceId: DEFAULT_WORKSPACE_ID,
    currentAssigneeId: DEFAULT_ASSIGNEE_ID,
    tasks: filteredTasks,
    selectedTaskId,
    selectedTask,
    taskCount: filteredTasks.length,
    totalTaskCount: tasks.length,
    onlyMine,
    search,
    versionId,
    quickFilter,
    quickFilters,
    versionOptions,
    syncStatus,
    syncMessage,
    setOnlyMine,
    setSearch,
    setVersionId,
    setQuickFilter,
    setSelectedTaskId
  };
}
