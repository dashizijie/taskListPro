# Web Cloud Attachment Metadata Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Persist Web task attachment metadata and development-only in-memory content through Cloud, then render the selected task's synced attachment list.

**Architecture:** Add a shared `TaskAttachment` contract in `packages/core`, in-memory Cloud metadata/content routes in `services/cloud`, and Web client/controller/UI wiring in `apps/web`. Cloud stores metadata plus decoded `contentBase64`, and exposes preview/download routes for development use.

**Tech Stack:** TypeScript, React 19, Vite, Vitest, Testing Library, Fastify, pnpm workspace packages.

---

## File Map

- Modify `packages/core/src/index.ts`: add attachment source constants, `TaskAttachment`, and `isTaskAttachment`.
- Modify `services/cloud/src/index.ts`: add in-memory attachment records/content and list/create/preview/download/delete routes.
- Modify `services/cloud/test/routes.test.ts`: cover attachment route behavior.
- Create `apps/web/src/lib/attachmentClient.ts`: Web API client for listing, creating with base64 file content, and deleting task attachments.
- Create `apps/web/src/lib/attachmentClient.test.ts`: validate request/response behavior.
- Modify `apps/web/src/state/useWebWorkbenchController.ts`: load attachments for the selected task and expose create/delete actions.
- Modify `apps/web/src/state/useWebWorkbenchController.test.tsx`: cover add/delete behavior and failure state.
- Modify `apps/web/src/components/TaskAttachmentSection.tsx`: render synced attachments with preview/download/delete actions and call async create/delete actions.
- Modify `apps/web/src/components/TaskDetailPanel.tsx`: pass attachment props through.
- Modify component and app tests that construct `TaskDetailPanel`/controller wrappers.

## Task 1: Shared Type and Cloud Routes

- [ ] Add failing tests in `services/cloud/test/routes.test.ts` for list/create/preview/download/delete attachment metadata and content.
- [ ] Run `corepack pnpm --filter @tasklist/cloud test -- --run test/routes.test.ts` and confirm missing route failures.
- [ ] Add `TaskAttachmentSource`, `TaskAttachment`, and `isTaskAttachment` to `packages/core/src/index.ts`.
- [ ] Implement Cloud in-memory attachment store and routes.
- [ ] Run `corepack pnpm --filter @tasklist/cloud test -- --run test/routes.test.ts` and `corepack pnpm --filter @tasklist/core build`.

## Task 2: Web Attachment Client

- [ ] Add failing `apps/web/src/lib/attachmentClient.test.ts` covering list/create with base64 content/delete and invalid responses.
- [ ] Run `corepack pnpm --filter @tasklist/web test -- --run src/lib/attachmentClient.test.ts` and confirm module-not-found failure.
- [ ] Implement `apps/web/src/lib/attachmentClient.ts`.
- [ ] Run the focused client test.

## Task 3: Web Controller and UI

- [ ] Add failing controller tests for loading selected task attachments, successful add, failed add, and delete.
- [ ] Add failing component tests for synced attachment list plus preview, download, and delete actions.
- [ ] Extend `useWebWorkbenchController` with attachment state/actions.
- [ ] Update `TaskAttachmentSection` and `TaskDetailPanel` props/rendering.
- [ ] Run focused Web tests.

## Task 4: Verification

- [ ] Run `corepack pnpm -r test`.
- [ ] Run `corepack pnpm -r typecheck`.
- [ ] Run `corepack pnpm -r build`.
- [ ] Review `git status --short` and summarize changed files.

## Self-Review

The plan covers the approved Web/Cloud attachment slice: shared model, Cloud in-memory metadata/content persistence, Web client, controller state, UI list/preview/download/delete, and verification. It intentionally excludes durable object storage, LAN/Desktop persistence, and production auth.
