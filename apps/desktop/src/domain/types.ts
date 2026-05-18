export type { TaskRecord } from "@tasklist/core";

import type { TaskRecord } from "@tasklist/core";

export type SyncHealth = "healthy" | "warning" | "error";
export type SyncChannel = "LOCAL" | "LAN" | "CLOUD";

export interface WorkbenchSyncDetails {
  pendingMutations: number;
  lastSyncAt: string | null;
  lastSyncError: string | null;
}

export interface LanHostStatus {
  running: boolean;
  port?: number | undefined;
}

export interface WorkbenchState {
  workspaceName: string;
  channel: SyncChannel;
  health: SyncHealth;
  syncLabel: string;
  syncDetails: WorkbenchSyncDetails;
  draftTitle: string;
  search: string;
  onlyMine: boolean;
  selectedTaskId: string | null;
  drawerOpen: boolean;
  versionFilter: string | null;
  tasks: TaskRecord[];
  lanHostStatus: LanHostStatus;
}