# Desktop Assignment Directory Design

Date: 2026-05-15

Scope: This design adds a real Desktop assignment entry backed by a real assignment directory. It keeps the current local-first task model, uses the active `LAN` or `CLOUD` transport to fetch assignable targets, and caches that directory in local SQLite so Desktop can still assign while offline.

## 1. Goal

The Desktop workbench already shows assignment state on tasks, but the `分配` action is still a placeholder. This pass turns that action into a working assignment flow.

The goal is not to build a full member-management system. The goal is to make Desktop able to:

- load a real assignment directory from the active remote channel
- cache that directory locally by workspace
- open a lightweight assignment panel from a task row
- assign a task to:
  - `当前账号`
  - `取消分配`
  - a real cached member or device target
- persist the task mutation through the existing local database and sync flow

## 2. Explicit Scope

This pass includes:

- a Desktop-only assignment directory client
- a local SQLite cache for assignment targets
- a repository layer that reads cache, refreshes from the active transport, and falls back to stale cache on failure
- controller state for assignment targets and directory freshness
- a real Desktop `分配` popover
- assignment actions that update `assigneeId` and `assigneeName` on tasks and reuse the existing dirty-task sync path

This pass does not include:

- Web assignment UI changes
- a full member administration surface
- avatar rendering
- target search
- real-time presence streaming
- complex member/device deduplication rules
- protocol unification with task snapshot payloads
- new sync-engine responsibilities for directory data

## 3. Current State

The current Desktop codebase already has:

- a local SQLite-backed task store
- a serialized task sync flow through `syncEngine`
- transport-aware remote sync selection (`LAN` or `CLOUD`)
- task-level `assigneeId` and `assigneeName`
- `只看我的任务` filtering based on `assigneeId`
- a neutral display rule for current-self assignment labels

The current Desktop codebase does not yet have:

- a local table for assignment targets
- a remote directory client
- a controller-owned assignment directory state
- a real assignment popover or picker

## 4. Design Principles

This pass follows four rules:

1. Keep the task sync path stable.
   Assignment directory loading should not be folded into the existing task snapshot contract in this pass.

2. Prefer remote truth with local fallback.
   The active remote transport should be the primary source, but Desktop should keep the last successful directory cache for offline use.

3. Keep current-self neutral in the UI.
   `当前账号` should remain selectable and visible, but not visually privileged beyond stable placement near the top of the list.

4. Add a clean data boundary.
   Directory fetch, cache, and ordering should live below the controller in a dedicated repository instead of being spread through UI logic.

## 5. Data Model

### 5.1 AssignmentTarget

Desktop should introduce a local directory entity for assignable targets:

- `id`: the value written into `task.assigneeId`
- `workspaceId`
- `name`: the value written into `task.assigneeName`
- `kind`: `self | member | device`
- `source`: `cloud | lan`
- `clientType`: optional, for device-style targets such as `desktop-app`, `web-app`, `lan-host`, `lan-client`
- `online`: boolean
- `lastSeenAt`: nullable ISO timestamp
- `isCurrent`: boolean
- `sortOrder`: numeric rank for stable list ordering

This entity is intentionally small. It is not a full account/device/member schema. It is just enough to power assignment selection and stable display.

### 5.2 Local SQLite Cache

Desktop should add an `assignment_targets` table with a composite identity scoped by workspace.

Recommended columns:

- `workspace_id`
- `id`
- `name`
- `kind`
- `source`
- `client_type`
- `online`
- `last_seen_at`
- `is_current`
- `sort_order`

Recommended primary key:

- `(workspace_id, id)`

Update policy for this pass:

- refreshes replace the full target set for one workspace
- failed refreshes leave the previous cache intact
- offline mode reads the latest cached rows without mutation

This pass should avoid partial merge logic. Full replacement is easier to reason about and is sufficient for a first working directory cache.

## 6. Data Sources

### 6.1 Remote Truth

The assignment directory should come from the active remote channel:

- `CLOUD` mode reads the Cloud directory endpoint
- `LAN` mode reads the LAN directory endpoint

The exact endpoint contract can be introduced specifically for directory reads in this pass. It should not require changing the existing task snapshot contract.

### 6.2 Local Fallback

If the remote directory fetch fails:

- Desktop should continue using cached `assignment_targets`
- the assignment panel should still open
- the UI should clearly indicate that the shown directory is cached

Recommended copy:

- `目录离线，显示上次缓存`

This warning should be informative, not blocking.

## 7. Layering

### 7.1 AssignmentDirectoryClient

Desktop should add a transport-aware directory client whose only responsibility is to fetch assignment targets from the active remote channel.

Responsibilities:

- build the directory request from the configured transport
- normalize the remote response into `AssignmentTarget[]`
- avoid local caching concerns

It should not:

- write SQLite
- sort UI rows
- mutate tasks

### 7.2 AssignmentDirectoryRepository

Desktop should add a repository layer above the client and database.

Responsibilities:

- read cached targets for a workspace
- refresh targets from the active client
- replace the local cache on success
- return cached targets on remote failure
- apply stable ordering for display

This keeps the controller narrow and keeps cache fallback logic out of the UI.

### 7.3 Controller

`useWorkbenchController` should own:

- `assignmentTargets`
- `assignmentDirectoryState`
- `refreshAssignmentDirectory()`
- `assignTask(taskId, target)`
- `clearTaskAssignee(taskId)`

Recommended directory state:

- `idle`
- `loading`
- `stale`

Meaning:

- `idle`: directory loaded from cache or remote and currently usable
- `loading`: refresh in progress
- `stale`: remote refresh failed and cached data is being shown

The controller should load cached targets during workspace hydration and then attempt a remote refresh.

## 8. Assignment UI

### 8.1 Entry Point

The existing Desktop `分配` action in the task row should open a lightweight popover, not a full-screen drawer.

The popover should feel like a dense desktop tool surface:

- compact
- list-first
- keyboard-friendly
- no oversized cards or profile treatments

### 8.2 Popover Contents

The popover should render, in order:

1. `当前账号`
2. `取消分配`
3. real cached targets from the repository

Rules:

- if the current task already matches a target, that row is highlighted
- `当前账号` remains neutral in styling, even if it is pinned near the top
- `取消分配` should clear both `assigneeId` and `assigneeName`
- when `assignmentDirectoryState === "stale"`, show the cached-directory hint above the target list

### 8.3 First-Pass Ordering

For this pass, ordering should be simple and deterministic:

1. `当前账号`
2. online targets
3. offline targets
4. within the same section, ascending `sortOrder`, then name

This is enough for a stable first version without building the full merged member/device ranking model yet.

## 9. Task Mutation Flow

Selecting a target should:

1. update the task locally
2. set `assigneeId`
3. set `assigneeName`
4. mark the row dirty
5. reuse the current `upsertTask -> runSync()` flow

Clearing assignment should:

1. set `assigneeId = null`
2. set `assigneeName = null`
3. follow the same local-first dirty sync path

This pass should not create a separate assignment-specific sync pipeline. The task record remains the source of truth for task assignment state.

## 10. Interaction With Only-Mine Filtering

`只看我的任务` should continue to rely on `assigneeId`, not rendered display labels.

That means:

- assigning to `当前账号` must write the real current-self `assigneeId`
- neutral UI labels must not change filter semantics
- cached directory rows do not affect filtering by themselves

This preserves the current behavior and avoids regressions in existing task filtering.

## 11. Testing

This pass should add or update tests for four layers:

### 11.1 Database

- creates the `assignment_targets` table
- replaces workspace targets in full
- reads cached targets in stable order

### 11.2 Repository

- writes fresh remote targets into cache
- returns cached targets when refresh fails
- marks stale state correctly after remote failure

### 11.3 Controller

- hydrates cached targets
- refreshes from remote after startup
- assigns a task to a selected target
- clears assignment
- preserves existing sync behavior after assignment mutation

### 11.4 UI

- clicking `分配` opens the popover
- the popover renders `当前账号`, `取消分配`, and cached targets
- selecting a target updates the task row display
- stale directory mode shows the cached hint

## 12. Out Of Scope For Follow-Up Passes

The following work should be deferred:

- unified account/member/device identity merging
- richer online status visuals
- avatars and target badges
- directory search
- presence subscriptions
- shared Web/Desktop directory repository
- moving directory data into the shared sync snapshot contract

That work can come later once the first real Desktop assignment entry is stable and the remote directory contract is proven.
