import type { WorkbenchState } from "./types";

export const mockWorkbenchState: WorkbenchState = {
  workspaceName: "Design Lab",
  channel: "LOCAL",
  health: "healthy",
  syncLabel: "Synced",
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
      title: "Ship dense task workbench shell",
      priority: "S",
      status: "doing",
      pinned: true,
      sortIndex: 10,
      assigneeId: "me",
      assigneeName: "Me",
      versionId: "v1-0",
      versionName: "v1.0",
      attachmentCount: 2,
      hasAlert: false,
      updatedAt: "2026-05-14T10:00:00.000Z"
    },
    {
      id: "task-2",
      workspaceId: "ws-desktop",
      title: "Review LAN hover status copy",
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
