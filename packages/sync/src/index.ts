import type { TaskRecord, TaskRecordUpsert } from "@tasklist/core";

export type SyncMessageType = "snapshot_requested" | "tasks_upserted";

export interface SnapshotRequestedMessage {
  type: "snapshot_requested";
  workspaceId: string;
}

export interface TasksUpsertedMessage {
  type: "tasks_upserted";
  workspaceId: string;
  tasks: TaskRecordUpsert[];
}

export type SyncMessage = SnapshotRequestedMessage | TasksUpsertedMessage;

export interface CloudTransportEnvelope {
  kind: "http";
  version: number;
}

export interface SyncSnapshotPayload {
  workspaceId: string;
  tasks: TaskRecord[];
  serverTime: string;
}

export interface SyncSnapshotResponse {
  transport: CloudTransportEnvelope;
  snapshot: SyncSnapshotPayload;
}

export interface SyncUpsertPayload {
  workspaceId: string;
  tasks: TaskRecordUpsert[];
}

export interface SyncUpsertRequest {
  transport: CloudTransportEnvelope;
  payload: SyncUpsertPayload;
}

export interface SyncUpsertResponse {
  transport: CloudTransportEnvelope;
  result: {
    workspaceId: string;
    accepted: number;
  };
}

export function createSnapshotResponse(
  workspaceId: string,
  tasks: TaskRecord[],
  serverTime = resolveServerTime(tasks)
): SyncSnapshotResponse {
  return {
    transport: defaultTransportEnvelope(),
    snapshot: {
      workspaceId,
      tasks,
      serverTime
    }
  };
}

export function createUpsertResponse(
  workspaceId: string,
  accepted: number
): SyncUpsertResponse {
  return {
    transport: defaultTransportEnvelope(),
    result: {
      workspaceId,
      accepted
    }
  };
}

export function defaultTransportEnvelope(): CloudTransportEnvelope {
  return {
    kind: "http",
    version: 1
  };
}

function resolveServerTime(tasks: TaskRecord[]): string {
  const firstTask = tasks[0];

  if (!firstTask) {
    return new Date(0).toISOString();
  }

  const remainingTasks = tasks.slice(1);

  return remainingTasks.reduce((latest, task) => {
    return task.updatedAt > latest ? task.updatedAt : latest;
  }, firstTask.updatedAt);
}
