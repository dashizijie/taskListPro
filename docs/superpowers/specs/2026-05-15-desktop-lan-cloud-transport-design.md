# Desktop LAN/Cloud Transport Design

Date: 2026-05-15

Scope: This design extends the existing Desktop local-first sync slice. It keeps the SQLite-backed workbench and serialized controller flow, and adds a real transport abstraction so Desktop can sync through either `Cloud` or `LAN` without changing the workbench UI contract.

## 1. Goal

The Desktop app already has a real local database, startup hydration, dirty-task persistence, and serialized sync orchestration. This pass makes the transport layer explicit and selectable so Desktop can talk to either:

- the existing Cloud sync service, or
- a LAN host that exposes the same sync endpoints

The workbench top-left status module should stop implying a fixed channel. It should reflect the actual transport used for the latest successful sync, while still showing `LOCAL` when no remote sync has succeeded yet.

## 2. Explicit Scope

This pass includes:

- a shared transport interface for sync fetch/push operations
- a `CloudTransport` implementation for the existing Cloud base URL
- a `LanTransport` implementation for a LAN base URL
- transport-aware sync engine wiring
- persisted sync-state channel expansion to support `LAN`
- runtime state derivation for:
  - `连接中`
  - `同步中`
  - `已同步`
  - `局域网在线`
  - `离线待同步`
  - `同步失败`
- Desktop tests for transport selection and channel/status derivation

This pass does not include:

- LAN discovery
- LAN pairing or authentication UI
- a Desktop LAN host server
- device list UI changes
- attachment transport
- new user-facing sync settings screens

## 3. Current State

The current codebase already has:

- `packages/sync` contracts with `channel` values `local / lan / cloud`
- a Desktop SQLite layer with `tasks` and `sync_state`
- a serialized Desktop controller that hydrates local data, then syncs
- a Cloud-only transport client
- a status corner that renders `LOCAL / LAN / CLOUD` as UI labels

The missing part is the transport seam. Today the sync engine still assumes Cloud is the only real remote transport.

## 4. Design

### 4.1 Transport Abstraction

Desktop should introduce a small transport interface that owns the network boundary:

- `channel`: the sync channel written into sync messages and persisted state
- `fetchSnapshot(workspaceId)`
- `pushDirtyTasks(request)`

Two implementations should exist:

- `CloudTransport`
- `LanTransport`

Both should speak the same endpoint contract:

- `GET /api/v1/sync/snapshot/:workspaceId`
- `POST /api/v1/sync/upsert`

The difference is only the base URL and the emitted channel metadata.

### 4.2 Sync Engine

`syncEngine` should no longer hardcode Cloud as the remote channel. It should accept a transport and use that transport for:

- snapshot fetch
- dirty-task upsert
- sync-message channel stamping
- `lastSuccessfulChannel` updates on success

The merge policy stays the same:

- local dirty rows are pushed first
- snapshot is fetched second
- `updatedAt` still resolves conflicts

### 4.3 Persisted Sync State

`sync_state.last_successful_channel` should support:

- `LOCAL`
- `LAN`
- `CLOUD`
- `null`

Meaning:

- `LOCAL` and `null` both mean no remote transport has succeeded for that workspace yet
- `LAN` means the last successful remote sync came from the LAN transport
- `CLOUD` means the last successful remote sync came from Cloud

The UI should render `LOCAL` when the persisted value is `LOCAL` or `null`.

### 4.4 Runtime Status Rules

Desktop should derive the top-left status label from sync phase, dirty state, and last successful channel:

- bootstrapping or initial connection: `连接中`
- an in-flight sync after startup: `同步中`
- dirty rows plus a failed sync: `离线待同步`
- clean rows plus a failed sync: `同步失败`
- successful LAN sync: `局域网在线`
- successful Cloud sync: `已同步`
- no remote success yet but clean local data: `已同步`

Only `离线待同步` and `同步失败` should carry warning emphasis.

### 4.5 Transport Selection

This pass should make transport selection explicit in app bootstrap, but it does not need a new UI switch.

Recommended selection model:

- default to `CloudTransport`
- allow `LanTransport` through app configuration or environment
- keep selection outside the workbench UI for now

That keeps the implementation real without adding a settings surface before the transport itself exists.

## 5. Desktop Flow

### 5.1 Startup

Desktop should:

1. initialize SQLite
2. hydrate local tasks and sync state
3. render local data immediately
4. start a serialized sync through the configured transport

### 5.2 Local Mutation Flow

For create and title-edit actions:

1. write the local row
2. mark it dirty
3. enqueue a sync through the active transport
4. refresh tasks and sync state from the sync result

If another mutation happens while sync is in flight, the controller should queue one follow-up sync instead of running two remote syncs at once.

### 5.3 Failure Flow

If the selected transport fails:

- local dirty rows stay dirty
- the controller keeps rendering local data
- `last_sync_error` persists the failure summary
- `last_successful_channel` does not advance on failure

If there is no prior successful remote sync, the UI should still treat the workspace as `LOCAL`.

## 6. LAN Minimum Viable Shape

The LAN transport in this pass is a real client, not a discovery stack.

It should:

- accept a configured LAN base URL
- call the same snapshot and upsert endpoints as Cloud
- stamp `channel: "lan"` into sync messages
- persist `lastSuccessfulChannel: "LAN"` on success

It should not:

- discover hosts
- negotiate peers
- open ports
- manage file transfer
- render a new LAN settings screen

That work belongs to a later LAN host/client pass.

## 7. Testing

This pass should add or update tests for:

- transport URL construction and channel stamping
- `syncEngine` selecting the configured transport
- controller state labels for `LOCAL / LAN / CLOUD`
- controller behavior when a sync fails after a dirty local mutation
- database persistence of `LAN` in `last_successful_channel`

The existing Desktop and Web UI tests should keep passing unchanged except for the expected channel/status assertions.

