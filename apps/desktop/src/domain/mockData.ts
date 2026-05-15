import type { WorkbenchState } from "./types";

export const mockWorkbenchState: WorkbenchState = {
  workspaceName: "设计实验室",
  channel: "LOCAL",
  health: "healthy",
  syncLabel: "已同步",
  syncDetails: {
    pendingMutations: 0,
    lastSyncAt: "2026-05-14T09:41:00.000Z",
    lastSyncError: null
  },
  draftTitle: "",
  search: "",
  onlyMine: false,
  selectedTaskId: "task-1",
  drawerOpen: false,
  versionFilter: null,
  tasks: [
    {
      id: "task-1",
      workspaceId: "ws-desktop",
      title: "交付高密度任务工作台框架",
      priority: "S",
      status: "doing",
      pinned: true,
      sortIndex: 10,
      assigneeId: "me",
      assigneeName: "当前账号",
      versionId: "v1-0",
      versionName: "v1.0",
      attachmentCount: 2,
      hasAlert: false,
      updatedAt: "2026-05-14T10:00:00.000Z"
    },
    {
      id: "task-2",
      workspaceId: "ws-desktop",
      title: "检查局域网状态悬浮文案",
      priority: "B",
      status: "todo",
      pinned: false,
      sortIndex: 20,
      assigneeId: null,
      assigneeName: null,
      versionId: null,
      versionName: null,
      attachmentCount: 0,
      hasAlert: true,
      updatedAt: "2026-05-14T11:30:00.000Z"
    }
  ]
};
