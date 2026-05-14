import type { TaskRecord } from "@tasklist/core";

export const SYNC_CHANNELS = ["local", "lan", "cloud"] as const;

export type SyncChannel = (typeof SYNC_CHANNELS)[number];

export const SYNC_ACTIONS = [
  "snapshot",
  "upsert",
  "delete",
  "reorder",
  "presence",
  "assignment"
] as const;

export type SyncAction = (typeof SYNC_ACTIONS)[number];

export interface SyncEnvelope {
  channel: SyncChannel;
  action: SyncAction;
  workspaceId: string;
  entityType: "task";
  entityId: string;
  createdAt: string;
  payload: TaskRecord;
}

export interface UpsertMessage extends Omit<SyncEnvelope, "action"> {
  action: "upsert";
}

export interface SnapshotResponse {
  workspaceId: string;
  cursor: string;
  tasks: TaskRecord[];
}

export interface UpsertRequest {
  workspaceId: string;
  messages: UpsertMessage[];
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
