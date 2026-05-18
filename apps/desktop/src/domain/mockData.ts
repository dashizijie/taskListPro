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
      title: "默认桌面任务",
      priority: "S",
      status: "doing",
      pinned: false,
      sortIndex: 10,
      assigneeId: "me",
      assigneeName: "当前账号",
      versionId: "v1-0",
      versionName: "v1.0",
      attachmentCount: 0,
      hasAlert: false,
      updatedAt: "2026-05-14T10:00:00.000Z"
    }
  ],
  lanHostStatus: { running: false }
};
