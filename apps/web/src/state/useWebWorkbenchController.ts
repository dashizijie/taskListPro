import type {
  AssignmentTarget,
  TaskPriority,
  TaskRecord,
  TaskStatus,
  WorkspaceRole
} from "@tasklist/core";
import { useEffect, useMemo, useRef, useState } from "react";

import { fetchWorkspaceSnapshot, pushTaskDelete, pushTaskUpsert } from "../lib/cloudApi";
import { fetchAssignmentTargets } from "../lib/assignmentDirectoryClient";
import { fetchWorkspaceRole } from "../lib/workspaceRoleClient";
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
export type AssignmentState = "loading" | "ready" | "error";
export type WorkspaceRoleState = "role-loading" | "role-ready" | "role-error";
export type EditableTaskDetails = Partial<{
  attachmentCount: number;
  title: string;
  priority: TaskPriority;
  status: TaskStatus;
  pinned: boolean;
  hasAlert: boolean;
}>;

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

function createTaskId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `task-${Date.now()}`;
}

function buildDraftTask(
  title: string,
  workspaceId: string,
  currentAssigneeId: string,
  sortIndex: number,
  versionId: string | null,
  versionName: string | null
): TaskRecord {
  const updatedAt = new Date().toISOString();

  return {
    id: createTaskId(),
    workspaceId,
    title,
    priority: "B",
    status: "todo",
    pinned: false,
    sortIndex,
    assigneeId: currentAssigneeId,
    assigneeName: "当前账号",
    versionId,
    versionName,
    attachmentCount: 0,
    hasAlert: false,
    updatedAt
  };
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
    { id: "all", label: "全部任务", count: tasks.length },
    { id: "pinned", label: "已置顶", count: tasks.filter((task) => task.pinned).length },
    { id: "alerts", label: "需关注", count: tasks.filter((task) => task.hasAlert).length },
    {
      id: "unassigned",
      label: "未分配",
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
    { id: null, label: "全部版本", count: tasks.length },
    ...[...versionMap.values()].sort((left, right) => left.label.localeCompare(right.label))
  ];
}

function getVisibleTasks(input: {
  tasks: TaskRecord[];
  onlyMine: boolean;
  search: string;
  versionId: string | null;
  quickFilter: QuickFilterId;
  currentAssigneeId: string;
}) {
  return applyQuickFilter(
    filterTasks(input.tasks, {
      onlyMine: input.onlyMine,
      search: input.search,
      versionId: input.versionId,
      currentAssigneeId: input.currentAssigneeId
    }),
    input.quickFilter
  );
}

export function useWebWorkbenchController() {
  const initialPrefs = loadWorkbenchPrefs(DEFAULT_WORKSPACE_ID);
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [assignmentTargets, setAssignmentTargets] = useState<AssignmentTarget[]>([]);
  const [assignmentState, setAssignmentState] = useState<AssignmentState>("loading");
  const [currentWorkspaceRole, setCurrentWorkspaceRole] = useState<WorkspaceRole | null>(null);
  const [workspaceRoleState, setWorkspaceRoleState] =
    useState<WorkspaceRoleState>("role-loading");
  const [assignmentMessageState, setAssignmentMessageState] = useState<{
    taskId: string;
    message: string;
  } | null>(null);
  const [taskDetailsMessageState, setTaskDetailsMessageState] = useState<{
    taskId: string;
    message: string;
  } | null>(null);
  const [assignmentPendingTaskId, setAssignmentPendingTaskId] = useState<string | null>(null);
  const [taskDetailsPendingTaskId, setTaskDetailsPendingTaskId] = useState<string | null>(null);
  const [onlyMine, setOnlyMine] = useState(initialPrefs.onlyMine);
  const [search, setSearch] = useState(initialPrefs.search);
  const [versionId, setVersionId] = useState<string | null>(initialPrefs.versionId);
  const [quickFilter, setQuickFilter] = useState<QuickFilterId>("all");
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("syncing");
  const [syncMessage, setSyncMessage] = useState("正在加载工作区快照");
  const selectionPolicyRef = useRef<"preserve-hidden" | "prefer-visible">(
    "preserve-hidden"
  );
  const taskMutationLockRef = useRef<string | null>(null);
  const currentAssignmentTarget = useMemo(
    () => assignmentTargets.find((target) => target.isCurrent) ?? null,
    [assignmentTargets]
  );
  const currentAssigneeIdForFilters =
    currentAssignmentTarget?.id ?? DEFAULT_ASSIGNEE_ID;

  async function loadAssignmentDirectory(options?: {
    preserveTargetsOnError?: boolean;
  }): Promise<boolean> {
    setAssignmentState("loading");
    setAssignmentMessageState(null);

    try {
      const fetchedTargets = await fetchAssignmentTargets(undefined, DEFAULT_WORKSPACE_ID);
      const targets = Array.isArray(fetchedTargets) ? fetchedTargets : [];

      setAssignmentTargets(targets);
      setAssignmentState("ready");
      return true;
    } catch {
      if (!options?.preserveTargetsOnError) {
        setAssignmentTargets([]);
      }

      setAssignmentState("error");
      return false;
    }
  }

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
      setSyncMessage("正在加载工作区快照");

      try {
        const snapshot = await fetchWorkspaceSnapshot(undefined, DEFAULT_WORKSPACE_ID);

        if (cancelled) {
          return;
        }

        const sortedTasks = sortTasks(snapshot.tasks);

        setTasks(sortedTasks);
        setSelectedTaskId(sortedTasks[0]?.id ?? null);
        setSyncStatus("synced");
        setSyncMessage(`快照 ${snapshot.cursor} 已加载`);
      } catch {
        if (cancelled) {
          return;
        }

        setTasks([]);
        setSelectedTaskId(null);
        setSyncStatus("error");
        setSyncMessage("工作区快照暂不可用");
      }
    }

    async function loadAssignmentDirectoryOnBoot() {
      const loaded = await loadAssignmentDirectory({
        preserveTargetsOnError: false
      });

      if (cancelled) {
        return;
      }

      if (!loaded) {
        setAssignmentTargets([]);
      }
    }

    async function loadWorkspaceRole() {
      setWorkspaceRoleState("role-loading");

      try {
        const response = await fetchWorkspaceRole(undefined, DEFAULT_WORKSPACE_ID);

        if (cancelled) {
          return;
        }

        setCurrentWorkspaceRole(response.role);
        setWorkspaceRoleState("role-ready");
      } catch {
        if (cancelled) {
          return;
        }

        setCurrentWorkspaceRole(null);
        setWorkspaceRoleState("role-error");
      }
    }

    void Promise.all([loadSnapshot(), loadAssignmentDirectoryOnBoot(), loadWorkspaceRole()]);

    return () => {
      cancelled = true;
    };
  }, []);

  const browserFilteredTasks = useMemo(
    () =>
      getVisibleTasks({
        tasks,
        onlyMine,
        search,
        versionId,
        quickFilter: "all",
        currentAssigneeId: currentAssigneeIdForFilters
      }),
    [currentAssigneeIdForFilters, onlyMine, search, tasks, versionId]
  );

  const filteredTasks = useMemo(() => {
    return applyQuickFilter(browserFilteredTasks, quickFilter);
  }, [browserFilteredTasks, quickFilter]);

  useEffect(() => {
    if (tasks.length === 0) {
      selectionPolicyRef.current = "preserve-hidden";
      setSelectedTaskId(null);
      return;
    }

    setSelectedTaskId((currentSelectedTaskId) => {
      if (
        currentSelectedTaskId &&
        tasks.some((task) => task.id === currentSelectedTaskId) &&
        (
          selectionPolicyRef.current === "preserve-hidden" ||
          filteredTasks.some((task) => task.id === currentSelectedTaskId)
        )
      ) {
        return currentSelectedTaskId;
      }

      if (filteredTasks.length === 0) {
        return null;
      }

      return filteredTasks[0]?.id ?? null;
    });
    selectionPolicyRef.current = "preserve-hidden";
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
  const assignmentMessage =
    selectedTaskId && assignmentMessageState?.taskId === selectedTaskId
      ? assignmentMessageState.message
      : null;
  const taskDetailsMessage =
    selectedTaskId && taskDetailsMessageState?.taskId === selectedTaskId
      ? taskDetailsMessageState.message
      : null;
  const isAssignmentMutating = assignmentPendingTaskId !== null;
  const isTaskDetailsMutating = taskDetailsPendingTaskId !== null;
  const isTaskMutating = taskMutationLockRef.current !== null;

  async function createTask(title: string) {
    if (taskMutationLockRef.current !== null) {
      return false;
    }

    const normalizedTitle = title.trim();

    if (!normalizedTitle) {
      return false;
    }

    const selectedVersion =
      versionId === null
        ? null
        : versionOptions.find((option) => option.id === versionId) ?? null;
    const nextSortIndex =
      tasks.reduce((lowest, task) => Math.min(lowest, task.sortIndex), 0) - 10;
    const draftTask = buildDraftTask(
      normalizedTitle,
      DEFAULT_WORKSPACE_ID,
      DEFAULT_ASSIGNEE_ID,
      nextSortIndex,
      versionId,
      selectedVersion?.label ?? null
    );

    setTasks((currentTasks) => sortTasks([...currentTasks, draftTask]));
    setSelectedTaskId(draftTask.id);
    setSyncStatus("syncing");
    setSyncMessage("正在保存任务草稿");
    setTaskDetailsMessageState(null);

    try {
      await pushTaskUpsert(
        undefined,
        DEFAULT_WORKSPACE_ID,
        draftTask
      );

      setSyncStatus("synced");
      setSyncMessage("任务已同步到云端");
      return true;
    } catch {
      setSyncStatus("error");
      setSyncMessage("任务同步失败");
      return false;
    }
  }

  async function refreshAssignmentDirectory() {
    return loadAssignmentDirectory({
      preserveTargetsOnError: true
    });
  }

  async function updateTaskAssignment(
    taskId: string,
    assignee: { assigneeId: string | null; assigneeName: string | null }
  ) {
    if (taskMutationLockRef.current !== null) {
      return false;
    }

    const currentTask = tasks.find((task) => task.id === taskId);

    if (!currentTask) {
      return false;
    }

    if (
      currentTask.assigneeId === assignee.assigneeId &&
      currentTask.assigneeName === assignee.assigneeName
    ) {
      return true;
    }

    const previousTasks = tasks;
    const previousSelectedTaskId = selectedTaskId;
    const nextTasks = tasks.map((task) =>
      task.id === taskId
        ? {
            ...task,
            assigneeId: assignee.assigneeId,
            assigneeName: assignee.assigneeName,
            updatedAt: new Date().toISOString()
          }
        : task
    );
    const updatedTask = nextTasks.find((task) => task.id === taskId);

    if (!updatedTask) {
      return false;
    }

    taskMutationLockRef.current = taskId;

    const nextSortedTasks = sortTasks(nextTasks);
    const nextVisibleTasks = getVisibleTasks({
      tasks: nextSortedTasks,
      onlyMine,
      search,
      versionId,
      quickFilter,
      currentAssigneeId: currentAssigneeIdForFilters
    });
    const nextSelectedTaskId =
      selectedTaskId === taskId && !nextVisibleTasks.some((task) => task.id === taskId)
        ? nextVisibleTasks[0]?.id ?? null
        : selectedTaskId;

    selectionPolicyRef.current = "prefer-visible";
    setTasks(nextSortedTasks);
    setSelectedTaskId(nextSelectedTaskId);
    setAssignmentPendingTaskId(taskId);
    setSyncStatus("syncing");
    setSyncMessage("正在同步任务分配");
    setAssignmentMessageState(null);
    setTaskDetailsMessageState(null);

    try {
      await pushTaskUpsert(undefined, DEFAULT_WORKSPACE_ID, updatedTask);
      setAssignmentPendingTaskId(null);
      taskMutationLockRef.current = null;
      setSyncStatus("synced");
      setSyncMessage("任务已同步到云端");
      return true;
    } catch {
      setAssignmentPendingTaskId(null);
      taskMutationLockRef.current = null;
      setTasks(previousTasks);
      setSelectedTaskId(previousSelectedTaskId);
      setSyncStatus("error");
      setSyncMessage("任务同步失败");
      setAssignmentMessageState({
        taskId,
        message: "分配更新失败，请重试"
      });
      return false;
    }
  }

  async function assignTask(taskId: string, target: AssignmentTarget) {
    return updateTaskAssignment(taskId, {
      assigneeId: target.id,
      assigneeName: target.name
    });
  }

  async function clearTaskAssignee(taskId: string) {
    return updateTaskAssignment(taskId, {
      assigneeId: null,
      assigneeName: null
    });
  }

  async function assignToCurrentUser(taskId: string) {
    if (currentAssignmentTarget === null) {
      return false;
    }

    return assignTask(taskId, currentAssignmentTarget);
  }

  async function updateTaskDetails(taskId: string, details: EditableTaskDetails) {
    if (taskMutationLockRef.current !== null) {
      return false;
    }

    const currentTask = tasks.find((task) => task.id === taskId);

    if (!currentTask) {
      return false;
    }

    const nextTitle =
      Object.prototype.hasOwnProperty.call(details, "title")
        ? details.title?.trim() ?? ""
        : currentTask.title;

    if (!nextTitle) {
      return false;
    }

    const nextPriority = details.priority ?? currentTask.priority;
    const nextStatus = details.status ?? currentTask.status;
    const nextPinned = details.pinned ?? currentTask.pinned;
    const nextHasAlert = details.hasAlert ?? currentTask.hasAlert;
    const nextAttachmentCount =
      details.attachmentCount ?? currentTask.attachmentCount;

    if (
      !Number.isInteger(nextAttachmentCount) ||
      nextAttachmentCount < 0
    ) {
      return false;
    }

    if (
      currentTask.title === nextTitle &&
      currentTask.priority === nextPriority &&
      currentTask.status === nextStatus &&
      currentTask.pinned === nextPinned &&
      currentTask.hasAlert === nextHasAlert &&
      currentTask.attachmentCount === nextAttachmentCount
    ) {
      return true;
    }

    const previousTasks = tasks;
    const previousSelectedTaskId = selectedTaskId;
    const nextTasks = tasks.map((task) =>
      task.id === taskId
        ? {
            ...task,
            title: nextTitle,
            priority: nextPriority,
            status: nextStatus,
            pinned: nextPinned,
            hasAlert: nextHasAlert,
            attachmentCount: nextAttachmentCount,
            updatedAt: new Date().toISOString()
          }
        : task
    );
    const updatedTask = nextTasks.find((task) => task.id === taskId);

    if (!updatedTask) {
      return false;
    }

    taskMutationLockRef.current = taskId;

    const nextSortedTasks = sortTasks(nextTasks);
    const nextVisibleTasks = getVisibleTasks({
      tasks: nextSortedTasks,
      onlyMine,
      search,
      versionId,
      quickFilter,
      currentAssigneeId: currentAssigneeIdForFilters
    });
    const nextSelectedTaskId =
      selectedTaskId === taskId && !nextVisibleTasks.some((task) => task.id === taskId)
        ? nextVisibleTasks[0]?.id ?? null
        : selectedTaskId;

    selectionPolicyRef.current = "prefer-visible";
    setTasks(nextSortedTasks);
    setSelectedTaskId(nextSelectedTaskId);
    setTaskDetailsPendingTaskId(taskId);
    setSyncStatus("syncing");
    setSyncMessage("正在同步任务详情");
    setAssignmentMessageState(null);
    setTaskDetailsMessageState(null);

    try {
      await pushTaskUpsert(undefined, DEFAULT_WORKSPACE_ID, updatedTask);
      setTaskDetailsPendingTaskId(null);
      taskMutationLockRef.current = null;
      setSyncStatus("synced");
      setSyncMessage("任务已同步到云端");
      return true;
    } catch {
      setTaskDetailsPendingTaskId(null);
      taskMutationLockRef.current = null;
      setTasks(previousTasks);
      setSelectedTaskId(previousSelectedTaskId);
      setSyncStatus("error");
      setSyncMessage("任务同步失败");
      setTaskDetailsMessageState({
        taskId,
        message: "详情更新失败，请重试"
      });
      return false;
    }
  }

  async function moveTaskToTop(taskId: string) {
    if (taskMutationLockRef.current !== null) {
      return false;
    }

    const currentTask = tasks.find((task) => task.id === taskId);

    if (!currentTask) {
      return false;
    }

    const lowestSortIndex = Math.min(...tasks.map((task) => task.sortIndex));
    const nextSortIndex = lowestSortIndex - 10;

    if (currentTask.sortIndex === nextSortIndex) {
      return true;
    }

    const previousTasks = tasks;
    const previousSelectedTaskId = selectedTaskId;
    const nextTasks = tasks.map((task) =>
      task.id === taskId
        ? {
            ...task,
            sortIndex: nextSortIndex,
            updatedAt: new Date().toISOString()
          }
        : task
    );
    const updatedTask = nextTasks.find((task) => task.id === taskId);

    if (!updatedTask) {
      return false;
    }

    taskMutationLockRef.current = taskId;

    const nextSortedTasks = sortTasks(nextTasks);

    selectionPolicyRef.current = "prefer-visible";
    setTasks(nextSortedTasks);
    setSelectedTaskId(selectedTaskId);
    setTaskDetailsPendingTaskId(taskId);
    setSyncStatus("syncing");
    setSyncMessage("正在移动任务");
    setAssignmentMessageState(null);
    setTaskDetailsMessageState(null);

    try {
      await pushTaskUpsert(undefined, DEFAULT_WORKSPACE_ID, updatedTask);
      setTaskDetailsPendingTaskId(null);
      taskMutationLockRef.current = null;
      setSyncStatus("synced");
      setSyncMessage("任务已同步到云端");
      return true;
    } catch {
      setTaskDetailsPendingTaskId(null);
      taskMutationLockRef.current = null;
      setTasks(previousTasks);
      setSelectedTaskId(previousSelectedTaskId);
      setSyncStatus("error");
      setSyncMessage("任务同步失败");
      setTaskDetailsMessageState({
        taskId,
        message: "任务移动失败，请重试"
      });
      return false;
    }
  }

  async function deleteTask(taskId: string) {
    if (taskMutationLockRef.current !== null) {
      return false;
    }

    const currentTask = tasks.find((task) => task.id === taskId);

    if (!currentTask) {
      return false;
    }

    const previousTasks = tasks;
    const previousSelectedTaskId = selectedTaskId;
    const nextTasks = tasks.filter((task) => task.id !== taskId);
    const nextSortedTasks = sortTasks(nextTasks);
    const nextVisibleTasks = getVisibleTasks({
      tasks: nextSortedTasks,
      onlyMine,
      search,
      versionId,
      quickFilter,
      currentAssigneeId: currentAssigneeIdForFilters
    });
    const nextSelectedTaskId =
      selectedTaskId === taskId
        ? nextVisibleTasks[0]?.id ?? null
        : selectedTaskId;

    taskMutationLockRef.current = taskId;
    selectionPolicyRef.current = "prefer-visible";
    setTasks(nextSortedTasks);
    setSelectedTaskId(nextSelectedTaskId);
    setTaskDetailsPendingTaskId(taskId);
    setSyncStatus("syncing");
    setSyncMessage("正在删除任务");
    setAssignmentMessageState(null);
    setTaskDetailsMessageState(null);

    try {
      await pushTaskDelete(undefined, DEFAULT_WORKSPACE_ID, taskId);
      setTaskDetailsPendingTaskId(null);
      taskMutationLockRef.current = null;
      setSyncStatus("synced");
      setSyncMessage("任务已同步到云端");
      return true;
    } catch {
      setTaskDetailsPendingTaskId(null);
      taskMutationLockRef.current = null;
      setTasks(previousTasks);
      setSelectedTaskId(previousSelectedTaskId);
      setSyncStatus("error");
      setSyncMessage("任务同步失败");
      setTaskDetailsMessageState({
        taskId,
        message: "任务删除失败，请重试"
      });
      return false;
    }
  }

  return {
    workspaceId: DEFAULT_WORKSPACE_ID,
    currentWorkspaceRole,
    workspaceRoleState,
    canManageWorkspace: currentWorkspaceRole === "admin",
    currentAssigneeId: currentAssigneeIdForFilters,
    tasks: filteredTasks,
    assignmentTargets,
    assignmentState,
    assignmentMessage,
    taskDetailsMessage,
    assignmentPendingTaskId,
    isAssignmentMutating,
    isTaskDetailsMutating,
    taskDetailsPendingTaskId,
    isTaskMutating,
    currentAssignmentTarget,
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
    refreshAssignmentDirectory,
    assignToCurrentUser,
    assignTask,
    clearTaskAssignee,
    updateTaskDetails,
    moveTaskToTop,
    deleteTask,
    createTask,
    setOnlyMine,
    setSearch,
    setVersionId,
    setQuickFilter,
    setSelectedTaskId
  };
}
