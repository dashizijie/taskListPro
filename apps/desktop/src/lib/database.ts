import type { AssignmentTarget, TaskRecord } from "@tasklist/core";

export interface PersistedTaskRecord extends TaskRecord {
  dirty: boolean;
  lastSyncedAt: string | null;
}

export interface PersistedSyncState {
  workspaceId: string;
  lastCursor: string | null;
  lastSyncAt: string | null;
  lastSyncError: string | null;
  lastSuccessfulChannel: "LOCAL" | "LAN" | "CLOUD" | null;
}

export interface DesktopDatabase {
  initialize(): Promise<void>;
  listTasks(workspaceId: string): Promise<PersistedTaskRecord[]>;
  listDirtyTasks(workspaceId: string): Promise<PersistedTaskRecord[]>;
  upsertTask(
    task: TaskRecord,
    options: { dirty: boolean; lastSyncedAt: string | null }
  ): Promise<void>;
  replaceTasks(workspaceId: string, tasks: PersistedTaskRecord[]): Promise<void>;
  markTasksSynced(taskIds: string[], syncedAt: string): Promise<void>;
  listAssignmentTargets(workspaceId: string): Promise<AssignmentTarget[]>;
  replaceAssignmentTargets(workspaceId: string, targets: AssignmentTarget[]): Promise<void>;
  readSyncState(workspaceId: string): Promise<PersistedSyncState | null>;
  writeSyncState(state: PersistedSyncState): Promise<void>;
}

export interface SqlExecutor {
  execute(query: string, params?: unknown[]): Promise<void>;
  select<T>(query: string, params?: unknown[]): Promise<T[]>;
  tables(): string[];
}

interface TauriSqlDatabase {
  execute(query: string, bindValues?: unknown[]): Promise<unknown>;
  select<T>(query: string, bindValues?: unknown[]): Promise<T[]>;
}

interface TauriSqlModule {
  default: {
    load(connectionString: string): Promise<TauriSqlDatabase>;
  };
}

type TaskRow = {
  id: string;
  workspace_id: string;
  title: string;
  priority: TaskRecord["priority"];
  status: TaskRecord["status"];
  pinned: number;
  sort_index: number;
  assignee_id: string | null;
  assignee_name: string | null;
  version_id: string | null;
  version_name: string | null;
  attachment_count: number;
  has_alert: number;
  updated_at: string;
  dirty: number;
  last_synced_at: string | null;
};

type SyncStateRow = {
  workspace_id: string;
  last_cursor: string | null;
  last_sync_at: string | null;
  last_sync_error: string | null;
  last_successful_channel: "LOCAL" | "LAN" | "CLOUD" | null;
};

type AssignmentTargetRow = {
  workspace_id: string;
  id: string;
  name: string;
  kind: AssignmentTarget["kind"];
  source: AssignmentTarget["source"];
  client_type: string | null;
  online: number;
  last_seen_at: string | null;
  is_current: number;
  sort_order: number;
};

const CREATE_TASKS_TABLE_SQL = `
  create table if not exists tasks (
    id text primary key,
    workspace_id text not null,
    title text not null,
    priority text not null,
    status text not null,
    pinned integer not null,
    sort_index integer not null,
    assignee_id text,
    assignee_name text,
    version_id text,
    version_name text,
    attachment_count integer not null,
    has_alert integer not null,
    updated_at text not null,
    dirty integer not null,
    last_synced_at text
  )
`;

const CREATE_SYNC_STATE_TABLE_SQL = `
  create table if not exists sync_state (
    workspace_id text primary key,
    last_cursor text,
    last_sync_at text,
    last_sync_error text,
    last_successful_channel text
  )
`;

const CREATE_ASSIGNMENT_TARGETS_TABLE_SQL = `
  create table if not exists assignment_targets (
    workspace_id text not null,
    id text not null,
    name text not null,
    kind text not null,
    source text not null,
    client_type text,
    online integer not null,
    last_seen_at text,
    is_current integer not null,
    sort_order integer not null,
    primary key (workspace_id, id)
  )
`;

const SELECT_TASKS_SQL = `
  select
    id,
    workspace_id,
    title,
    priority,
    status,
    pinned,
    sort_index,
    assignee_id,
    assignee_name,
    version_id,
    version_name,
    attachment_count,
    has_alert,
    updated_at,
    dirty,
    last_synced_at
  from tasks
  where workspace_id = ?
  order by sort_index asc
`;

const SELECT_ASSIGNMENT_TARGETS_SQL = `
  select
    workspace_id,
    id,
    name,
    kind,
    source,
    client_type,
    online,
    last_seen_at,
    is_current,
    sort_order
  from assignment_targets
  where workspace_id = ?
  order by is_current desc, online desc, sort_order asc, name asc
`;

const SELECT_DIRTY_TASKS_SQL = `
  select
    id,
    workspace_id,
    title,
    priority,
    status,
    pinned,
    sort_index,
    assignee_id,
    assignee_name,
    version_id,
    version_name,
    attachment_count,
    has_alert,
    updated_at,
    dirty,
    last_synced_at
  from tasks
  where workspace_id = ? and dirty = 1
  order by sort_index asc
`;

const UPSERT_TASK_SQL = `
  insert into tasks (
    id,
    workspace_id,
    title,
    priority,
    status,
    pinned,
    sort_index,
    assignee_id,
    assignee_name,
    version_id,
    version_name,
    attachment_count,
    has_alert,
    updated_at,
    dirty,
    last_synced_at
  ) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  on conflict(id) do update set
    workspace_id = excluded.workspace_id,
    title = excluded.title,
    priority = excluded.priority,
    status = excluded.status,
    pinned = excluded.pinned,
    sort_index = excluded.sort_index,
    assignee_id = excluded.assignee_id,
    assignee_name = excluded.assignee_name,
    version_id = excluded.version_id,
    version_name = excluded.version_name,
    attachment_count = excluded.attachment_count,
    has_alert = excluded.has_alert,
    updated_at = excluded.updated_at,
    dirty = excluded.dirty,
    last_synced_at = excluded.last_synced_at
`;

const DELETE_TASKS_FOR_WORKSPACE_SQL = `
  delete from tasks
  where workspace_id = ?
`;

const DELETE_ASSIGNMENT_TARGETS_SQL = `
  delete from assignment_targets
  where workspace_id = ?
`;

const BEGIN_TRANSACTION_SQL = `
  begin
`;

const COMMIT_TRANSACTION_SQL = `
  commit
`;

const ROLLBACK_TRANSACTION_SQL = `
  rollback
`;

const MARK_TASK_SYNCED_SQL = `
  update tasks
  set dirty = 0, last_synced_at = ?
  where id = ?
`;

const INSERT_ASSIGNMENT_TARGET_SQL = `
  insert into assignment_targets (
    workspace_id,
    id,
    name,
    kind,
    source,
    client_type,
    online,
    last_seen_at,
    is_current,
    sort_order
  ) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`;

const SELECT_SYNC_STATE_SQL = `
  select
    workspace_id,
    last_cursor,
    last_sync_at,
    last_sync_error,
    last_successful_channel
  from sync_state
  where workspace_id = ?
`;

const UPSERT_SYNC_STATE_SQL = `
  insert into sync_state (
    workspace_id,
    last_cursor,
    last_sync_at,
    last_sync_error,
    last_successful_channel
  ) values (?, ?, ?, ?, ?)
  on conflict(workspace_id) do update set
    last_cursor = excluded.last_cursor,
    last_sync_at = excluded.last_sync_at,
    last_sync_error = excluded.last_sync_error,
    last_successful_channel = excluded.last_successful_channel
`;

function toTaskRow(
  task: TaskRecord,
  options: { dirty: boolean; lastSyncedAt: string | null }
): TaskRow {
  return {
    id: task.id,
    workspace_id: task.workspaceId,
    title: task.title,
    priority: task.priority,
    status: task.status,
    pinned: task.pinned ? 1 : 0,
    sort_index: task.sortIndex,
    assignee_id: task.assigneeId,
    assignee_name: task.assigneeName,
    version_id: task.versionId,
    version_name: task.versionName,
    attachment_count: task.attachmentCount,
    has_alert: task.hasAlert ? 1 : 0,
    updated_at: task.updatedAt,
    dirty: options.dirty ? 1 : 0,
    last_synced_at: options.lastSyncedAt
  };
}

function fromTaskRow(row: TaskRow): PersistedTaskRecord {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    title: row.title,
    priority: row.priority,
    status: row.status,
    pinned: Boolean(row.pinned),
    sortIndex: row.sort_index,
    assigneeId: row.assignee_id,
    assigneeName: row.assignee_name,
    versionId: row.version_id,
    versionName: row.version_name,
    attachmentCount: row.attachment_count,
    hasAlert: Boolean(row.has_alert),
    updatedAt: row.updated_at,
    dirty: Boolean(row.dirty),
    lastSyncedAt: row.last_synced_at
  };
}

function toTaskParams(row: TaskRow): unknown[] {
  return [
    row.id,
    row.workspace_id,
    row.title,
    row.priority,
    row.status,
    row.pinned,
    row.sort_index,
    row.assignee_id,
    row.assignee_name,
    row.version_id,
    row.version_name,
    row.attachment_count,
    row.has_alert,
    row.updated_at,
    row.dirty,
    row.last_synced_at
  ];
}

function toSyncStateRow(state: PersistedSyncState): SyncStateRow {
  return {
    workspace_id: state.workspaceId,
    last_cursor: state.lastCursor,
    last_sync_at: state.lastSyncAt,
    last_sync_error: state.lastSyncError,
    last_successful_channel: state.lastSuccessfulChannel
  };
}

function fromSyncStateRow(row: SyncStateRow): PersistedSyncState {
  return {
    workspaceId: row.workspace_id,
    lastCursor: row.last_cursor,
    lastSyncAt: row.last_sync_at,
    lastSyncError: row.last_sync_error,
    lastSuccessfulChannel: row.last_successful_channel
  };
}

function toSyncStateParams(row: SyncStateRow): unknown[] {
  return [
    row.workspace_id,
    row.last_cursor,
    row.last_sync_at,
    row.last_sync_error,
    row.last_successful_channel
  ];
}

function toAssignmentTargetRow(target: AssignmentTarget): AssignmentTargetRow {
  return {
    workspace_id: target.workspaceId,
    id: target.id,
    name: target.name,
    kind: target.kind,
    source: target.source,
    client_type: target.clientType,
    online: target.online ? 1 : 0,
    last_seen_at: target.lastSeenAt,
    is_current: target.isCurrent ? 1 : 0,
    sort_order: target.sortOrder
  };
}

function fromAssignmentTargetRow(row: AssignmentTargetRow): AssignmentTarget {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    name: row.name,
    kind: row.kind,
    source: row.source,
    clientType: row.client_type,
    online: Boolean(row.online),
    lastSeenAt: row.last_seen_at,
    isCurrent: Boolean(row.is_current),
    sortOrder: row.sort_order
  };
}

function toAssignmentTargetParams(row: AssignmentTargetRow): unknown[] {
  return [
    row.workspace_id,
    row.id,
    row.name,
    row.kind,
    row.source,
    row.client_type,
    row.online,
    row.last_seen_at,
    row.is_current,
    row.sort_order
  ];
}

export async function openTauriSqlExecutor(): Promise<SqlExecutor> {
  const pluginSqlModule = "@tauri-apps/plugin-sql";
  const pluginSql = (await import(/* @vite-ignore */ pluginSqlModule)) as TauriSqlModule;
  const database = await pluginSql.default.load("sqlite:tasklist.db");

  return {
    async execute(query: string, params?: unknown[]) {
      await database.execute(query, params);
    },
    async select<T>(query: string, params?: unknown[]) {
      return database.select<T>(query, params);
    },
    tables() {
      return [];
    }
  };
}

export function createLazySqlExecutor(
  loadExecutor: () => Promise<SqlExecutor>
): SqlExecutor {
  let executorPromise: Promise<SqlExecutor> | null = null;

  async function getExecutor() {
    executorPromise ??= loadExecutor();
    return executorPromise;
  }

  return {
    async execute(query: string, params?: unknown[]) {
      const executor = await getExecutor();
      await executor.execute(query, params);
    },
    async select<T>(query: string, params?: unknown[]) {
      const executor = await getExecutor();
      return executor.select<T>(query, params);
    },
    tables() {
      return [];
    }
  };
}

export function createDesktopDatabase(executor: SqlExecutor): DesktopDatabase {
  return {
    async initialize() {
      await executor.execute(CREATE_TASKS_TABLE_SQL);
      await executor.execute(CREATE_SYNC_STATE_TABLE_SQL);
      await executor.execute(CREATE_ASSIGNMENT_TARGETS_TABLE_SQL);
    },
    async listTasks(workspaceId) {
      const rows = await executor.select<TaskRow>(SELECT_TASKS_SQL, [workspaceId]);
      return rows.map(fromTaskRow);
    },
    async listDirtyTasks(workspaceId) {
      const rows = await executor.select<TaskRow>(SELECT_DIRTY_TASKS_SQL, [workspaceId]);
      return rows.map(fromTaskRow);
    },
    async upsertTask(task, options) {
      const row = toTaskRow(task, options);
      await executor.execute(UPSERT_TASK_SQL, toTaskParams(row));
    },
    async replaceTasks(workspaceId, tasks) {
      await executor.execute(DELETE_TASKS_FOR_WORKSPACE_SQL, [workspaceId]);

      for (const task of tasks) {
        const row = toTaskRow(task, {
          dirty: task.dirty,
          lastSyncedAt: task.lastSyncedAt
        });

        await executor.execute(UPSERT_TASK_SQL, toTaskParams(row));
      }
    },
    async markTasksSynced(taskIds, syncedAt) {
      for (const taskId of taskIds) {
        await executor.execute(MARK_TASK_SYNCED_SQL, [syncedAt, taskId]);
      }
    },
    async listAssignmentTargets(workspaceId) {
      const rows = await executor.select<AssignmentTargetRow>(SELECT_ASSIGNMENT_TARGETS_SQL, [
        workspaceId
      ]);
      return rows.map(fromAssignmentTargetRow);
    },
    async replaceAssignmentTargets(workspaceId, targets) {
      await executor.execute(BEGIN_TRANSACTION_SQL);

      try {
        await executor.execute(DELETE_ASSIGNMENT_TARGETS_SQL, [workspaceId]);

        for (const target of targets) {
          const row = toAssignmentTargetRow({ ...target, workspaceId });
          await executor.execute(INSERT_ASSIGNMENT_TARGET_SQL, toAssignmentTargetParams(row));
        }

        await executor.execute(COMMIT_TRANSACTION_SQL);
      } catch (error) {
        try {
          await executor.execute(ROLLBACK_TRANSACTION_SQL);
        } catch {
          // Preserve the original write error when rollback also fails.
        }

        throw error;
      }
    },
    async readSyncState(workspaceId) {
      const rows = await executor.select<SyncStateRow>(SELECT_SYNC_STATE_SQL, [workspaceId]);
      const row = rows[0];

      return row ? fromSyncStateRow(row) : null;
    },
    async writeSyncState(state) {
      await executor.execute(UPSERT_SYNC_STATE_SQL, toSyncStateParams(toSyncStateRow(state)));
    }
  };
}

export function createMemorySqlExecutor(): SqlExecutor {
  const createdTables = new Set<string>();
  const tasks = new Map<string, TaskRow>();
  const syncStates = new Map<string, SyncStateRow>();
  const assignmentTargets = new Map<string, AssignmentTargetRow>();
  let transactionSnapshot: {
    tasks: Map<string, TaskRow>;
    syncStates: Map<string, SyncStateRow>;
    assignmentTargets: Map<string, AssignmentTargetRow>;
  } | null = null;

  function ensureAssignmentTargetsTable() {
    if (!createdTables.has("assignment_targets")) {
      throw new Error("no such table: assignment_targets");
    }
  }

  return {
    async execute(query: string, params: unknown[] = []) {
      const normalized = normalizeSql(query);

      if (normalized === normalizeSql(CREATE_TASKS_TABLE_SQL)) {
        createdTables.add("tasks");
        return;
      }

      if (normalized === normalizeSql(CREATE_SYNC_STATE_TABLE_SQL)) {
        createdTables.add("sync_state");
        return;
      }

      if (normalized === normalizeSql(CREATE_ASSIGNMENT_TARGETS_TABLE_SQL)) {
        createdTables.add("assignment_targets");
        return;
      }

      if (normalized === normalizeSql(BEGIN_TRANSACTION_SQL)) {
        if (transactionSnapshot) {
          throw new Error("nested transactions are not supported");
        }

        transactionSnapshot = {
          tasks: cloneTaskRowMap(tasks),
          syncStates: cloneSyncStateRowMap(syncStates),
          assignmentTargets: cloneAssignmentTargetRowMap(assignmentTargets)
        };
        return;
      }

      if (normalized === normalizeSql(COMMIT_TRANSACTION_SQL)) {
        transactionSnapshot = null;
        return;
      }

      if (normalized === normalizeSql(ROLLBACK_TRANSACTION_SQL)) {
        if (!transactionSnapshot) {
          return;
        }

        restoreMap(tasks, transactionSnapshot.tasks);
        restoreMap(syncStates, transactionSnapshot.syncStates);
        restoreMap(assignmentTargets, transactionSnapshot.assignmentTargets);
        transactionSnapshot = null;
        return;
      }

      if (normalized === normalizeSql(UPSERT_TASK_SQL)) {
        const row = taskRowFromParams(params);
        tasks.set(row.id, row);
        return;
      }

      if (normalized === normalizeSql(DELETE_TASKS_FOR_WORKSPACE_SQL)) {
        const workspaceId = params[0];

        if (typeof workspaceId !== "string") {
          throw new Error("workspace_id must be a string");
        }

        for (const [taskId, task] of tasks.entries()) {
          if (task.workspace_id === workspaceId) {
            tasks.delete(taskId);
          }
        }

        return;
      }

      if (normalized === normalizeSql(DELETE_ASSIGNMENT_TARGETS_SQL)) {
        ensureAssignmentTargetsTable();
        const workspaceId = params[0];

        if (typeof workspaceId !== "string") {
          throw new Error("workspace_id must be a string");
        }

        for (const [key, row] of assignmentTargets.entries()) {
          if (row.workspace_id === workspaceId) {
            assignmentTargets.delete(key);
          }
        }

        return;
      }

      if (normalized === normalizeSql(MARK_TASK_SYNCED_SQL)) {
        const [syncedAt, taskId] = params;

        if (typeof syncedAt !== "string" || typeof taskId !== "string") {
          throw new Error("mark synced params are invalid");
        }

        const current = tasks.get(taskId);

        if (!current) {
          return;
        }

        tasks.set(taskId, {
          ...current,
          dirty: 0,
          last_synced_at: syncedAt
        });
        return;
      }

      if (normalized === normalizeSql(INSERT_ASSIGNMENT_TARGET_SQL)) {
        ensureAssignmentTargetsTable();
        const row = assignmentTargetRowFromParams(params);
        const key = `${row.workspace_id}:${row.id}`;

        if (assignmentTargets.has(key)) {
          throw new Error(
            "UNIQUE constraint failed: assignment_targets.workspace_id, assignment_targets.id"
          );
        }

        assignmentTargets.set(key, row);
        return;
      }

      if (normalized === normalizeSql(UPSERT_SYNC_STATE_SQL)) {
        const row = syncStateRowFromParams(params);
        syncStates.set(row.workspace_id, row);
        return;
      }

      throw new Error(`Unsupported SQL execute: ${normalized}`);
    },
    async select<T>(query: string, params: unknown[] = []) {
      const normalized = normalizeSql(query);

      if (normalized === normalizeSql(SELECT_TASKS_SQL)) {
        const workspaceId = params[0];

        if (typeof workspaceId !== "string") {
          throw new Error("workspace_id must be a string");
        }

        return tasksForWorkspace(tasks, workspaceId).map(cloneTaskRow) as T[];
      }

      if (normalized === normalizeSql(SELECT_DIRTY_TASKS_SQL)) {
        const workspaceId = params[0];

        if (typeof workspaceId !== "string") {
          throw new Error("workspace_id must be a string");
        }

        return tasksForWorkspace(tasks, workspaceId)
          .filter((task) => task.dirty === 1)
          .map(cloneTaskRow) as T[];
      }

      if (normalized === normalizeSql(SELECT_SYNC_STATE_SQL)) {
        const workspaceId = params[0];

        if (typeof workspaceId !== "string") {
          throw new Error("workspace_id must be a string");
        }

        const row = syncStates.get(workspaceId);
        return row ? ([{ ...row }] as T[]) : [];
      }

      if (normalized === normalizeSql(SELECT_ASSIGNMENT_TARGETS_SQL)) {
        ensureAssignmentTargetsTable();
        const workspaceId = params[0];

        if (typeof workspaceId !== "string") {
          throw new Error("workspace_id must be a string");
        }

        return assignmentTargetsForWorkspace(assignmentTargets, workspaceId).map(
          cloneAssignmentTargetRow
        ) as T[];
      }

      throw new Error(`Unsupported SQL select: ${normalized}`);
    },
    tables() {
      return [...createdTables].sort();
    }
  };
}

function normalizeSql(query: string): string {
  return query.replace(/\s+/g, " ").trim().toLowerCase();
}

function taskRowFromParams(params: unknown[]): TaskRow {
  const [
    id,
    workspaceId,
    title,
    priority,
    status,
    pinned,
    sortIndex,
    assigneeId,
    assigneeName,
    versionId,
    versionName,
    attachmentCount,
    hasAlert,
    updatedAt,
    dirty,
    lastSyncedAt
  ] = params;

  if (
    typeof id !== "string" ||
    typeof workspaceId !== "string" ||
    typeof title !== "string" ||
    typeof priority !== "string" ||
    typeof status !== "string" ||
    typeof pinned !== "number" ||
    typeof sortIndex !== "number" ||
    typeof attachmentCount !== "number" ||
    typeof hasAlert !== "number" ||
    typeof updatedAt !== "string" ||
    typeof dirty !== "number"
  ) {
    throw new Error("task params are invalid");
  }

  return {
    id,
    workspace_id: workspaceId,
    title,
    priority: priority as TaskRecord["priority"],
    status: status as TaskRecord["status"],
    pinned,
    sort_index: sortIndex,
    assignee_id: stringOrNull(assigneeId),
    assignee_name: stringOrNull(assigneeName),
    version_id: stringOrNull(versionId),
    version_name: stringOrNull(versionName),
    attachment_count: attachmentCount,
    has_alert: hasAlert,
    updated_at: updatedAt,
    dirty,
    last_synced_at: stringOrNull(lastSyncedAt)
  };
}

function syncStateRowFromParams(params: unknown[]): SyncStateRow {
  const [workspaceId, lastCursor, lastSyncAt, lastSyncError, lastSuccessfulChannel] = params;

  if (typeof workspaceId !== "string") {
    throw new Error("workspace_id must be a string");
  }

  if (
    lastSuccessfulChannel !== null &&
    lastSuccessfulChannel !== "LOCAL" &&
    lastSuccessfulChannel !== "LAN" &&
    lastSuccessfulChannel !== "CLOUD"
  ) {
    throw new Error("last_successful_channel is invalid");
  }

  return {
    workspace_id: workspaceId,
    last_cursor: stringOrNull(lastCursor),
    last_sync_at: stringOrNull(lastSyncAt),
    last_sync_error: stringOrNull(lastSyncError),
    last_successful_channel: lastSuccessfulChannel
  };
}

function assignmentTargetRowFromParams(params: unknown[]): AssignmentTargetRow {
  const [
    workspaceId,
    id,
    name,
    kind,
    source,
    clientType,
    online,
    lastSeenAt,
    isCurrent,
    sortOrder
  ] = params;

  if (
    typeof workspaceId !== "string" ||
    typeof id !== "string" ||
    typeof name !== "string" ||
    typeof kind !== "string" ||
    typeof source !== "string" ||
    typeof online !== "number" ||
    typeof isCurrent !== "number" ||
    typeof sortOrder !== "number"
  ) {
    throw new Error("assignment target params are invalid");
  }

  return {
    workspace_id: workspaceId,
    id,
    name,
    kind: kind as AssignmentTarget["kind"],
    source: source as AssignmentTarget["source"],
    client_type: stringOrNull(clientType),
    online,
    last_seen_at: stringOrNull(lastSeenAt),
    is_current: isCurrent,
    sort_order: sortOrder
  };
}

function tasksForWorkspace(tasks: Map<string, TaskRow>, workspaceId: string): TaskRow[] {
  return [...tasks.values()]
    .filter((task) => task.workspace_id === workspaceId)
    .sort((left, right) => left.sort_index - right.sort_index);
}

function cloneTaskRow(task: TaskRow): TaskRow {
  return { ...task };
}

function cloneSyncStateRow(row: SyncStateRow): SyncStateRow {
  return { ...row };
}

function assignmentTargetsForWorkspace(
  targets: Map<string, AssignmentTargetRow>,
  workspaceId: string
): AssignmentTargetRow[] {
  return [...targets.values()]
    .filter((target) => target.workspace_id === workspaceId)
    .sort((left, right) => {
      if (left.is_current !== right.is_current) {
        return right.is_current - left.is_current;
      }

      if (left.online !== right.online) {
        return right.online - left.online;
      }

      if (left.sort_order !== right.sort_order) {
        return left.sort_order - right.sort_order;
      }

      // SQLite's default `order by name asc` is deterministic but not locale-aware;
      // use code-unit comparison here to keep the in-memory executor stable.
      if (left.name < right.name) {
        return -1;
      }

      if (left.name > right.name) {
        return 1;
      }

      return 0;
    });
}

function cloneAssignmentTargetRow(row: AssignmentTargetRow): AssignmentTargetRow {
  return { ...row };
}

function cloneTaskRowMap(rows: Map<string, TaskRow>): Map<string, TaskRow> {
  return new Map([...rows.entries()].map(([key, row]) => [key, cloneTaskRow(row)]));
}

function cloneSyncStateRowMap(
  rows: Map<string, SyncStateRow>
): Map<string, SyncStateRow> {
  return new Map([...rows.entries()].map(([key, row]) => [key, cloneSyncStateRow(row)]));
}

function cloneAssignmentTargetRowMap(
  rows: Map<string, AssignmentTargetRow>
): Map<string, AssignmentTargetRow> {
  return new Map(
    [...rows.entries()].map(([key, row]) => [key, cloneAssignmentTargetRow(row)])
  );
}

function restoreMap<T>(target: Map<string, T>, source: Map<string, T>) {
  target.clear();

  for (const [key, value] of source.entries()) {
    target.set(key, value);
  }
}

function stringOrNull(value: unknown): string | null {
  if (value === null) {
    return null;
  }

  if (typeof value === "string") {
    return value;
  }

  throw new Error("expected string or null");
}
