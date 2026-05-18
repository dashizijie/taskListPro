# Web Cloud Attachment Metadata Design

## Goal

Build the first real attachment persistence slice for the Web workbench. Adding a file to a selected task should create a workspace-scoped Cloud attachment record, update the task attachment count, and render the synced attachment list in the detail panel.

## Scope

This slice stores attachment metadata plus development-only in-memory file content. It does not introduce durable object storage, implement LAN attachments, or add Desktop attachment persistence. Preview remains local for the just-selected file, while synced records expose Cloud preview and download URLs backed by the in-memory content store.

## Architecture

`packages/core` owns a shared `TaskAttachment` type and validator. `services/cloud` keeps in-memory attachment metadata and content stores keyed by workspace and task, with routes to list, create, preview, download, and delete attachment records. `apps/web` adds an attachment client, controller state for the selected task's attachments, and detail-panel UI that shows synced attachments with preview, download, and delete actions.

## Data Model

`TaskAttachment` contains `id`, `workspaceId`, `taskId`, display `name`, original `fileName`, `mimeType`, `size`, `available`, `sourceType`, `storageId`, `previewUrl`, `downloadUrl`, optional `checksum`, `createdAt`, `updatedAt`, and nullable `deletedAt`.

Created Web attachments use `sourceType: "cloud"`, `available: true`, a generated `storageId`, and route-based preview/download URLs. The request includes `contentBase64`, which Cloud decodes into the in-memory content store. Deleting an attachment soft-deletes the record, removes it from default list responses, and makes content routes return 404.

## API

- `GET /api/v1/workspaces/:workspaceId/tasks/:taskId/attachments` returns `{ workspaceId, taskId, attachments }`.
- `POST /api/v1/workspaces/:workspaceId/tasks/:taskId/attachments` accepts file metadata plus `contentBase64` and returns `{ attachment }`.
- `GET /api/v1/workspaces/:workspaceId/tasks/:taskId/attachments/:attachmentId/preview` returns the stored bytes with the attachment MIME type.
- `GET /api/v1/workspaces/:workspaceId/tasks/:taskId/attachments/:attachmentId/download` returns the stored bytes with `Content-Disposition`.
- `DELETE /api/v1/workspaces/:workspaceId/tasks/:taskId/attachments/:attachmentId` soft-deletes the record and returns `{ attachment }`.

All routes are intentionally in-memory and development-grade, matching the current Cloud service style.

## Web Behavior

When the selected task changes, Web loads its attachment records. When the user selects, drops, or pastes a supported file, Web first creates the Cloud attachment record, then updates the task with the next `attachmentCount`. If attachment creation fails, the local preview remains visible and the task count is not incremented.

The detail panel shows synced attachments separately from the local preview notice. Users can preview, download, or remove a synced attachment; the controller deletes the Cloud record, refreshes the list, and syncs the decremented task count.

## Error Handling

Attachment list failure shows a compact unavailable state. Create/delete failure shows a status message in the attachment section and leaves task data unchanged. Unsupported file types continue to behave as they do today: preview/download messaging appears, but no task attachment is created.

## Tests

Tests cover shared validators, Cloud metadata and content routes, Web client file encoding, controller add/delete flows, and detail-panel rendering. The existing full test/typecheck/build commands remain the final verification gate.
