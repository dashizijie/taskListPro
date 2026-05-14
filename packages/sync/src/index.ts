import type { Task, TaskUpsert } from "@tasklist/core";

export type SyncMessageType = "snapshot_requested" | "tasks_upserted";

export interface SnapshotRequestedMessage {
  type: "snapshot_requested";
  workspaceId: string;
}

export interface TasksUpsertedMessage {
  type: "tasks_upserted";
  workspaceId: string;
  tasks: TaskUpsert[];
}

export type SyncMessage = SnapshotRequestedMessage | TasksUpsertedMessage;

export interface SyncSnapshotResponse {
  workspaceId: string;
  tasks: Task[];
  serverTime: string;
}

export interface SyncUpsertRequest {
  workspaceId: string;
  tasks: TaskUpsert[];
}

export interface SyncUpsertResponse {
  workspaceId: string;
  accepted: number;
}

export function createSnapshotResponse(
  workspaceId: string,
  tasks: Task[],
  serverTime = resolveServerTime(tasks)
): SyncSnapshotResponse {
  return {
    workspaceId,
    tasks,
    serverTime
  };
}

function resolveServerTime(tasks: Task[]): string {
  const firstTask = tasks[0];

  if (!firstTask) {
    return new Date(0).toISOString();
  }

  const remainingTasks = tasks.slice(1);

  return remainingTasks.reduce((latest, task) => {
    return task.updatedAt > latest ? task.updatedAt : latest;
  }, firstTask.updatedAt);
}
