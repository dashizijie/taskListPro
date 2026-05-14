import type { TaskRecord } from "@tasklist/core";

export type SyncChannel = "local" | "lan" | "cloud";

export type SyncAction =
  | "snapshot"
  | "upsert"
  | "delete"
  | "reorder"
  | "presence"
  | "assignment";

export interface SyncEnvelope {
  channel: SyncChannel;
  action: SyncAction;
  workspaceId: string;
  entityType: "task";
  entityId: string;
  createdAt: string;
  payload: TaskRecord;
}

export interface SnapshotResponse {
  workspaceId: string;
  cursor: string;
  tasks: TaskRecord[];
}

export interface UpsertRequest {
  workspaceId: string;
  messages: SyncEnvelope[];
}

export interface UpsertResponse {
  accepted: string[];
  cursor: string;
}

export function createSnapshotResponse(
  workspaceId: string,
  tasks: TaskRecord[],
  cursor: string
): SnapshotResponse {
  return {
    workspaceId,
    cursor,
    tasks
  };
}
