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

export interface BaseSyncEnvelope {
  channel: SyncChannel;
  action: SyncAction;
  workspaceId: string;
  entityType: "task";
  entityId: string;
  createdAt: string;
}

export interface UpsertMessage extends BaseSyncEnvelope {
  action: "upsert";
  payload: TaskRecord;
}

export interface SnapshotMessage extends BaseSyncEnvelope {
  action: "snapshot";
  payload: null;
}

export interface DeleteMessage extends BaseSyncEnvelope {
  action: "delete";
  payload: null;
}

export interface ReorderMessage extends BaseSyncEnvelope {
  action: "reorder";
  payload: {
    orderedIds: string[];
  };
}

export interface PresenceMessage extends BaseSyncEnvelope {
  action: "presence";
  payload: {
    assigneeId: string | null;
  };
}

export interface AssignmentMessage extends BaseSyncEnvelope {
  action: "assignment";
  payload: {
    assigneeId: string | null;
    assigneeName: string | null;
  };
}

export type SyncEnvelope =
  | UpsertMessage
  | SnapshotMessage
  | DeleteMessage
  | ReorderMessage
  | PresenceMessage
  | AssignmentMessage;

export interface SnapshotResponse {
  workspaceId: string;
  cursor: string;
  tasks: TaskRecord[];
}

export interface UpsertRequest {
  workspaceId: string;
  messages: UpsertMessage[];
}

export interface DeleteRequest {
  workspaceId: string;
  messages: DeleteMessage[];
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
