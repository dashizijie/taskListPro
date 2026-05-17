# Lightweight Workspace Admin Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the approved lightweight workspace admin flow: everyone can enter a workspace with a local name, creators become local admins, and admins can manage workspaces and versions.

**Architecture:** Add shared workspace/version types in `packages/core`, lightweight in-memory workspace/version routes in `services/cloud`, and Web clients/controller/UI for the workspace drawer. Keep identity local to the browser via localStorage and keep server authorization explicitly non-production for this slice.

**Tech Stack:** TypeScript, React 19, Vite, Vitest, Testing Library, Fastify, pnpm workspace packages.

---

## File Map

- Modify `packages/core/src/index.ts`: add `WorkspaceSummary`, `WorkspaceVersion`, validators, and helpers for local admin checks.
- Modify `services/cloud/src/index.ts`: add in-memory workspaces and versions, plus CRUD-like routes from the spec.
- Modify `services/cloud/test/routes.test.ts`: cover workspace list/create/rename and version list/create/rename/archive.
- Create `apps/web/src/lib/workspaceAdminClient.ts`: Web client for workspace and version routes.
- Create `apps/web/src/lib/workspaceAdminClient.test.ts`: validate client request/response behavior.
- Create `apps/web/src/lib/workspaceIdentity.ts`: localStorage helpers for current workspace/name/admin workspace IDs.
- Create `apps/web/src/lib/workspaceIdentity.test.ts`: verify local identity persistence and malformed-data fallback.
- Modify `apps/web/src/state/useWebWorkbenchController.ts`: load local identity, workspace summaries, versions, and switch workspace.
- Modify `apps/web/src/state/useWebWorkbenchController.test.tsx`: cover entering and creating workspaces plus admin computation.
- Create `apps/web/src/components/WorkspaceDrawer.tsx`: drawer UI for entering/creating workspace and admin version management.
- Create `apps/web/src/components/WorkspaceDrawer.test.tsx`: component-level interaction coverage.
- Modify `apps/web/src/components/WorkbenchTopbar.tsx`: open workspace drawer and display current workspace/name.
- Modify `apps/web/src/app/WebWorkbench.tsx`: wire drawer state and controller actions.
- Modify `apps/web/src/styles/workbench.css`: drawer layout and admin controls.
- Modify existing Web app tests to include workspace/admin bootstrap requests.

## Task 1: Core and Cloud Workspace/Version API

- [ ] Add failing route tests in `services/cloud/test/routes.test.ts`:
  - `GET /api/v1/workspaces` returns seeded workspaces including `ws-web`.
  - `POST /api/v1/workspaces` creates a workspace with `createdByName`.
  - `PATCH /api/v1/workspaces/:workspaceId` renames a workspace.
  - `GET /api/v1/workspaces/:workspaceId/versions` returns seeded active versions.
  - `POST /api/v1/workspaces/:workspaceId/versions` creates a version.
  - `PATCH /api/v1/workspaces/:workspaceId/versions/:versionId` renames a version.
  - `POST /api/v1/workspaces/:workspaceId/versions/:versionId/archive` archives without deleting tasks.
- [ ] Run `corepack pnpm --filter @tasklist/cloud test -- routes.test.ts` and confirm the new tests fail with missing routes.
- [ ] Add shared `WorkspaceSummary` and `WorkspaceVersion` types plus basic validators to `packages/core/src/index.ts`.
- [ ] Implement in-memory workspace and version stores in `services/cloud/src/index.ts`.
- [ ] Run `corepack pnpm --filter @tasklist/cloud test -- routes.test.ts` and `corepack pnpm --filter @tasklist/core build`.
- [ ] Commit as `feat: add workspace admin cloud routes`.

## Task 2: Web Clients and Local Identity

- [ ] Add failing tests for `workspaceAdminClient` covering list/create/rename/archive and invalid responses.
- [ ] Add failing tests for `workspaceIdentity` covering empty localStorage, save/load, admin workspace IDs, and malformed JSON.
- [ ] Implement `apps/web/src/lib/workspaceAdminClient.ts`.
- [ ] Implement `apps/web/src/lib/workspaceIdentity.ts`.
- [ ] Run `corepack pnpm --filter @tasklist/web test -- workspaceAdminClient.test.ts workspaceIdentity.test.ts`.
- [ ] Commit as `feat: add web workspace admin clients`.

## Task 3: Controller Workspace Switching

- [ ] Add failing controller tests for loading local identity, entering a workspace with a name, creating a workspace as local admin, and rejecting same-name admin without local admin ID.
- [ ] Extend `useWebWorkbenchController` to expose workspace list, versions, local identity, `canManageWorkspace`, and actions.
- [ ] Ensure switching workspace reloads snapshot, assignment targets, versions, and role awareness for the new workspace.
- [ ] Run `corepack pnpm --filter @tasklist/web test -- useWebWorkbenchController.test.tsx`.
- [ ] Commit as `feat: wire workspace identity into web controller`.

## Task 4: Workspace Drawer UI

- [ ] Add failing component tests for opening drawer, entering an existing workspace, creating a workspace, admin-only rename, and admin-only version actions.
- [ ] Implement `WorkspaceDrawer.tsx`.
- [ ] Wire `WorkbenchTopbar` and `WebWorkbench` to open/close drawer and pass controller actions.
- [ ] Add CSS for right-side drawer and compact forms.
- [ ] Run drawer and WebWorkbench tests.
- [ ] Commit as `feat: add workspace management drawer`.

## Task 5: Full Web Integration and Verification

- [ ] Update interaction tests so current workspace/name appear in the topbar.
- [ ] Add integration tests for admin version create/rename/archive and member read-only management notice.
- [ ] Run `corepack pnpm --filter @tasklist/web test`.
- [ ] Run `corepack pnpm --filter @tasklist/web build`.
- [ ] Run `corepack pnpm --filter @tasklist/cloud test`.
- [ ] Run `corepack pnpm --filter @tasklist/cloud build`.
- [ ] Commit as `test: cover lightweight workspace admin flow`.

## Self-Review

- Spec coverage: workspace entry, local name, local creator-admin, workspace create/rename, version create/rename/archive, and non-member-management boundaries are covered.
- Scope intentionally excludes member administration, admin transfer, real auth, workspace deletion, and management password activation.
- Type consistency: use `WorkspaceSummary`, `WorkspaceVersion`, `LocalWorkspaceIdentity`, and `canManageWorkspace` throughout.

