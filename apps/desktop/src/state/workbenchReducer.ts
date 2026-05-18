import type { TaskRecord } from "@tasklist/core";

import type { WorkbenchState } from "../domain/types";

export type WorkbenchAction =
  | { type: "draft/setTitle"; value: string }
  | { type: "task/create"; title: string }
  | { type: "task/select"; taskId: string }
  | { type: "task/updateTitle"; taskId: string; title: string }
  | { type: "filter/setSearch"; value: string }
  | { type: "filter/toggleOnlyMine"; value: boolean }
  | { type: "filter/setVersion"; value: string | null }
  | { type: "drawer/setOpen"; value: boolean };

export const initialWorkbenchState: WorkbenchState = {
  workspaceName: "设计实验室",
  channel: "LOCAL",
  health: "healthy",
  syncLabel: "连接中",
  syncDetails: {
    pendingMutations: 0,
    lastSyncAt: null,
    lastSyncError: null
  },
  draftTitle: "",
  search: "",
  onlyMine: false,
  selectedTaskId: null,
  drawerOpen: false,
  versionFilter: null,
  tasks: [],
  lanHostStatus: { running: false }
};

function createTask(title: string): TaskRecord {
  return {
    id:
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? `task-${crypto.randomUUID()}`
        : `task-${Date.now()}`,
    workspaceId: "ws-desktop",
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
    updatedAt: new Date().toISOString()
  };
}

export function workbenchReducer(
  state: WorkbenchState,
  action: WorkbenchAction
): WorkbenchState {
  switch (action.type) {
    case "draft/setTitle":
      return { ...state, draftTitle: action.value };
    case "task/create": {
      const nextTask = createTask(action.title);

      return {
        ...state,
        draftTitle: "",
        selectedTaskId: nextTask.id,
        tasks: [nextTask, ...state.tasks]
      };
    }
    case "task/select":
      return { ...state, selectedTaskId: action.taskId, drawerOpen: false };
    case "task/updateTitle":
      return {
        ...state,
        tasks: state.tasks.map((task) =>
          task.id === action.taskId ? { ...task, title: action.title } : task
        )
      };
    case "filter/setSearch":
      return { ...state, search: action.value };
    case "filter/toggleOnlyMine":
      return { ...state, onlyMine: action.value };
    case "filter/setVersion":
      return { ...state, versionFilter: action.value };
    case "drawer/setOpen":
      return { ...state, drawerOpen: action.value };
    default:
      return state;
  }
}
