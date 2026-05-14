# Desktop Local Database And Sync Integration Design

Date: 2026-05-14

Scope: This design covers the first real data slice for the Desktop TaskList workbench. It replaces the current mock startup state with a `Tauri + SQLite` local-first data path and connects Desktop task create/title-edit flows to the existing Cloud `snapshot` and `upsert` sync endpoints.

## 1. Goal

This pass turns the Desktop app from a mock UI prototype into a local-first desktop client with real persistence and basic Cloud sync.

The goal is not to complete the full sync system. The goal is to land one trustworthy vertical slice:

- Desktop starts from local SQLite instead of mock seed data
- Desktop persists task records locally
- Desktop syncs `task` records to Cloud using the existing `snapshot` and `upsert` contracts
- Desktop resolves local-vs-cloud conflicts with a simple, explicit `updatedAt` newest-wins rule
- Desktop surfaces sync state in the existing top-left status module

## 2. Explicit Scope

This pass includes:

- `Tauri` desktop host setup for `apps/desktop`
- SQLite access through the Tauri SQL plugin
- local schema creation for Desktop task data
- workspace-level sync metadata persistence
- startup hydration from SQLite
- background Cloud sync on startup
- local persistence for:
  - quick-entry task creation
  - inline task title editing
- Cloud `upsert` for locally dirty tasks
- Cloud `snapshot` pull and merge
- sync status label and channel derived from runtime state instead of mock constants

This pass does not include:

- LAN transport runtime
- delete sync
- reorder sync
- assignment sync
- attachment upload sync
- background daemon scheduling outside the running app
- end-to-end Tauri window tests
- real file-based SQLite integration tests

## 3. Architecture

The Desktop app should move from a mock-only reducer shell to a layered local-first structure.

### 3.1 Layers

- `apps/desktop/src-tauri/`
  - owns the Tauri host and SQL plugin setup
- `apps/desktop/src/lib/database.ts`
  - owns schema initialization and SQLite reads/writes
- `apps/desktop/src/lib/cloudSyncClient.ts`
  - owns HTTP calls to the Cloud sync endpoints
- `apps/desktop/src/lib/syncEngine.ts`
  - owns dirty-task upsert, snapshot fetch, merge, and sync metadata updates
- `apps/desktop/src/state/useWorkbenchController.ts`
  - owns startup hydration, user action orchestration, sync triggers, and runtime state derivation
- `apps/desktop/src/state/workbenchReducer.ts`
  - remains a pure state transition layer for the view model
- `apps/desktop/src/app/AppShell.tsx`
  - becomes a view that renders controller state and dispatches controller actions

### 3.2 Design Principle

The UI should not know SQL, HTTP, or merge rules.

The database layer should not know view labels such as `已同步` or `同步失败`.

The sync engine should not render UI or manage React state directly.

The controller is the seam that translates persistence and sync facts into the workbench state consumed by the Desktop UI.

## 4. Data Model

This pass should use two SQLite tables and intentionally avoid a general mutation outbox.

### 4.1 `tasks` table

The `tasks` table stores the Desktop app's canonical local task records for the active workspace.

Columns:

- `id`
- `workspace_id`
- `title`
- `priority`
- `status`
- `pinned`
- `sort_index`
- `assignee_id`
- `assignee_name`
- `version_id`
- `version_name`
- `attachment_count`
- `has_alert`
- `updated_at`
- `dirty`
- `last_synced_at`

Notes:

- The business fields should mirror `@tasklist/core` `TaskRecord`
- `dirty` is a local-only flag indicating unsynced local changes
- `last_synced_at` is nullable and only records successful Cloud upsert completion for that row

### 4.2 `sync_state` table

The `sync_state` table stores workspace-level sync metadata.

Columns:

- `workspace_id`
- `last_cursor`
- `last_sync_at`
- `last_sync_error`
- `last_successful_channel`

Notes:

- `last_cursor` stores the latest Cloud cursor returned by `snapshot` or `upsert`
- `last_sync_error` stores a short persisted failure summary for restart recovery
- `last_successful_channel` allows the controller to restore whether Desktop last successfully talked to `CLOUD`

### 4.3 Why There Is No Outbox Table Yet

This pass syncs only full-task `upsert` messages.

Because there is no delete, reorder, or assignment-specific mutation pipeline yet, the minimum viable local sync marker is `dirty=1` on the task row itself.

That keeps the first real sync slice simple:

- local create/edit updates the row
- the row becomes dirty
- the sync engine reads dirty rows and builds `UpsertMessage[]`
- successful upsert clears dirty

When the product expands to action-specific mutation semantics, a dedicated outbox can be added later without forcing premature complexity into this pass.

## 5. Runtime Flow

### 5.1 Startup

Desktop startup should follow this exact order:

1. initialize the SQLite schema if needed
2. read local tasks and workspace sync metadata
3. build the first `WorkbenchState` from local data
4. render immediately from local state
5. trigger background sync without blocking first paint

If the local database is empty, the UI should render an empty real state rather than falling back to `mockWorkbenchState`.

### 5.2 Sync Order

Each sync run should execute in this order:

1. read dirty local tasks
2. build `UpsertMessage[]`
3. push dirty tasks to `/api/v1/sync/upsert`
4. clear dirty markers for accepted rows and update their `last_synced_at`
5. fetch `/api/v1/sync/snapshot/:workspaceId`
6. merge snapshot tasks with local tasks
7. persist the merged result back to SQLite
8. update the in-memory view state and sync metadata

The reason for `push first, snapshot second` is simple: local state is the startup truth for the Desktop app. Pushing local dirty rows before pulling a remote snapshot reduces the chance that old Cloud data overrides recent local work.

### 5.3 Conflict Resolution

Conflicts are evaluated per `task.id`.

Rules:

- local exists, cloud missing: keep local
- cloud exists, local missing: insert cloud into local storage
- both exist: compare `updatedAt`
- the record with the newer `updatedAt` wins

This pass should treat the task record as a full-record replacement unit, not as a field-level patch model.

That means two implementation rules are mandatory:

- every local create or title edit must write a fresh `updatedAt`
- Cloud upsert continues to send complete `TaskRecord` payloads

## 6. Failure Handling

This pass should use minimal, recoverable failure behavior.

### 6.1 Upsert Failure

If Cloud upsert fails:

- keep local edits in SQLite
- keep `dirty=1`
- persist `last_sync_error`
- do not roll back UI state

### 6.2 Snapshot Failure

If snapshot fetch fails:

- leave local rows untouched
- persist `last_sync_error`
- keep rendering local data

### 6.3 Retry Model

This pass should not add a background retry daemon or exponential retry queue.

Retry happens when:

- the app starts again
- a manual sync trigger is added later
- another eligible user action triggers a new sync run in the same session

## 7. UI Integration

The reducer stays, but it no longer owns the real initial state source.

### 7.1 `useWorkbenchController`

`useWorkbenchController` should own:

- local startup hydration
- user action orchestration
- serialized sync execution
- runtime sync status derivation

The controller should expose:

- `state`
- focused action methods such as `createTask` and `updateTaskTitle`
- possibly a `syncNow` action if a manual trigger is added in this pass

### 7.2 `AppShell`

`AppShell` should stop creating its own reducer from `initialWorkbenchState`.

Instead it should:

- consume `useWorkbenchController`
- read display state from the controller
- call controller actions from `QuickEntryBar` and `TaskList`

### 7.3 Interaction Scope For This Pass

Only these flows must move to the real data path in this pass:

- quick-entry task creation
- inline task title editing

All other UI behaviors can remain on their current local view-state approach until their sync semantics are explicitly designed.

This keeps the implementation focused on a vertical slice that proves:

- Desktop no longer depends on mock startup data
- local writes persist
- Cloud sync works for the highest-value flows

## 8. Sync Status Derivation

`channel` and `syncLabel` should stop being fixed mock values and should instead be computed from runtime state.

### 8.1 Channel Rules

- initial local hydration only: `LOCAL`
- successful Cloud sync in this session: `CLOUD`
- Cloud failure while local data remains usable: stay on `LOCAL`

`LAN` remains part of the shared enum but is not actively driven by this pass.

### 8.2 Label Rules

- `连接中`
  - app has started sync but has no completed result yet
- `同步中`
  - a sync run is currently active
- `已同步`
  - no dirty tasks remain and the latest sync completed successfully
- `离线待同步`
  - dirty tasks remain and the latest network attempt failed
- `同步失败`
  - the latest server response failed in a non-recoverable way such as 4xx or 5xx

The status corner remains visually the same component, but its values become derived runtime facts instead of mock constants.

## 9. Testing Strategy

This pass should use three test layers.

### 9.1 Database Tests

Test:

- schema initialization
- task reads/writes
- dirty flag updates
- sync metadata reads/writes

To keep tests off the real Tauri runtime, `database.ts` should depend on a narrow SQL executor interface. Production can use the Tauri SQL plugin implementation, while tests use an in-memory fake.

### 9.2 Sync Engine Tests

Test:

- dirty rows become correct `UpsertMessage[]`
- accepted upserts clear dirty flags
- snapshot merges honor `updatedAt` newest-wins
- failures preserve local dirty rows and persist sync error metadata

This is the most important logic layer in the pass.

### 9.3 Controller And UI Integration Tests

Test:

- startup renders local SQLite-backed tasks
- sync transitions surface `连接中` and `同步中`
- creating a task updates UI and persistence state
- editing a title updates UI and persistence state
- successful sync transitions the status corner to `已同步`

These tests should run in Vitest with injected fakes rather than a real Tauri window runtime.

## 10. Planned File Changes

Expected new files:

- `apps/desktop/src/lib/database.ts`
- `apps/desktop/src/lib/database.test.ts`
- `apps/desktop/src/lib/cloudSyncClient.ts`
- `apps/desktop/src/lib/cloudSyncClient.test.ts`
- `apps/desktop/src/lib/syncEngine.ts`
- `apps/desktop/src/lib/syncEngine.test.ts`
- `apps/desktop/src/state/useWorkbenchController.ts`
- `apps/desktop/src/state/useWorkbenchController.test.tsx`
- `apps/desktop/src-tauri/Cargo.toml`
- `apps/desktop/src-tauri/build.rs`
- `apps/desktop/src-tauri/src/main.rs`
- `apps/desktop/src-tauri/src/lib.rs`
- `apps/desktop/src-tauri/tauri.conf.json`

Expected modified files:

- `apps/desktop/package.json`
- `apps/desktop/src/app/AppShell.tsx`
- `apps/desktop/src/app/AppShell.test.tsx`
- `apps/desktop/src/app/WorkbenchInteractions.test.tsx`
- `apps/desktop/src/domain/types.ts`
- `apps/desktop/src/state/workbenchReducer.ts`
- `apps/desktop/src/components/StatusCorner.tsx`

## 11. Completion Criteria

This design is complete when the Desktop app can do all of the following in one running session:

- start from SQLite-backed local task data
- create a task and persist it locally
- edit a task title and persist it locally
- mark changed tasks dirty
- upsert dirty tasks to Cloud
- pull Cloud snapshot data
- merge local and Cloud tasks using `updatedAt`
- re-render the task stream from the merged result
- surface sync state through the existing Desktop status module

## 12. Out-Of-Scope Risks And Follow-Up

Known follow-up areas after this pass:

- task delete semantics
- task reorder semantics
- assignment-specific sync
- attachment sync
- LAN runtime transport
- manual sync trigger UX
- durable retry scheduling
- database migrations beyond `CREATE TABLE IF NOT EXISTS`

Those are intentionally deferred so this pass can land one reliable local-first Desktop slice instead of a broad, under-verified sync system.
