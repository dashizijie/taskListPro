import type { TaskRecord } from "@tasklist/core";
import type { UpsertMessage } from "@tasklist/sync";

import type { DesktopSyncTransport } from "./syncTransport";
import type {
  DesktopDatabase,
  PersistedSyncState,
  PersistedTaskRecord
} from "./database";

export interface SyncEngine {
  syncWorkspace(workspaceId: string): Promise<{
    tasks: PersistedTaskRecord[];
    syncState: PersistedSyncState;
  }>;
}

export function createSyncEngine(deps: {
  database: DesktopDatabase;
  transport: DesktopSyncTransport;
  now: () => string;
}): SyncEngine {
  return {
    async syncWorkspace(workspaceId: string) {
      const dirtyTasks = await deps.database.listDirtyTasks(workspaceId);
      let latestCursor = (await deps.database.readSyncState(workspaceId))?.lastCursor ?? null;
      let latestSuccessfulChannel:
        | PersistedSyncState["lastSuccessfulChannel"]
        | null = null;

      try {
        if (dirtyTasks.length > 0) {
          const messages = dirtyTasks.map<UpsertMessage>((task) => ({
            channel: deps.transport.channel,
            action: "upsert",
            workspaceId,
            entityType: "task",
            entityId: task.id,
            createdAt: deps.now(),
            payload: stripPersistenceFields(task)
          }));

          const upsertResponse = await deps.transport.pushDirtyTasks({
            workspaceId,
            messages
          });
          latestCursor = upsertResponse.cursor;
          latestSuccessfulChannel = toPersistedChannel(deps.transport.channel);

          await deps.database.markTasksSynced(upsertResponse.accepted, deps.now());
        }

        const snapshot = await deps.transport.fetchSnapshot(workspaceId);
        latestCursor = snapshot.cursor;
        latestSuccessfulChannel = toPersistedChannel(deps.transport.channel);
        const localTasks = await deps.database.listTasks(workspaceId);
        const mergedTasks = mergeTasks(localTasks, snapshot.tasks);
        await deps.database.replaceTasks(workspaceId, mergedTasks);

        const syncState: PersistedSyncState = {
          workspaceId,
          lastCursor: latestCursor,
          lastSyncAt: deps.now(),
          lastSyncError: null,
          lastSuccessfulChannel: latestSuccessfulChannel
        };

        await deps.database.writeSyncState(syncState);

        return {
          tasks: mergedTasks,
          syncState
        };
      } catch (error) {
        const previousSyncState = await deps.database.readSyncState(workspaceId);
        const syncState: PersistedSyncState = {
          workspaceId,
          lastCursor: latestCursor ?? previousSyncState?.lastCursor ?? null,
          lastSyncAt: previousSyncState?.lastSyncAt ?? null,
          lastSyncError: error instanceof Error ? error.message : "unknown sync error",
          lastSuccessfulChannel:
            latestSuccessfulChannel ?? previousSyncState?.lastSuccessfulChannel ?? null
        };

        await deps.database.writeSyncState(syncState);

        return {
          tasks: await deps.database.listTasks(workspaceId),
          syncState
        };
      }
    }
  };
}

function stripPersistenceFields(task: PersistedTaskRecord): TaskRecord {
  const { dirty: _dirty, lastSyncedAt: _lastSyncedAt, ...record } = task;
  return record;
}

function toPersistedChannel(channel: "cloud" | "lan"): "CLOUD" | "LAN" {
  return channel === "lan" ? "LAN" : "CLOUD";
}

function mergeTasks(
  localTasks: PersistedTaskRecord[],
  cloudTasks: TaskRecord[]
): PersistedTaskRecord[] {
  const mergedTasks = new Map<string, PersistedTaskRecord>();

  for (const localTask of localTasks) {
    mergedTasks.set(localTask.id, localTask);
  }

  for (const cloudTask of cloudTasks) {
    const localTask = mergedTasks.get(cloudTask.id);

    if (!localTask) {
      mergedTasks.set(cloudTask.id, {
        ...cloudTask,
        dirty: false,
        lastSyncedAt: null
      });
      continue;
    }

    if (cloudTask.updatedAt > localTask.updatedAt) {
      mergedTasks.set(cloudTask.id, {
        ...cloudTask,
        dirty: false,
        lastSyncedAt: localTask.lastSyncedAt
      });
    }
  }

  return [...mergedTasks.values()].sort((left, right) => left.sortIndex - right.sortIndex);
}
