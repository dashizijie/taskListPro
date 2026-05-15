# Web Assignment Design

Date: 2026-05-15

Scope: This design adds task assignment to the Web workbench. It is intentionally separate from the Desktop assignment directory design. The Web flow stays Cloud-first, mouse-friendly, and aligned with the three-column browser workbench.

## 1. Goal

The Web workbench already supports browsing, filtering, selecting, and creating tasks, but it does not yet provide a real assignment workflow. This creates an obvious capability gap with Desktop.

The goal of this pass is to make Web able to:

- load a real assignment directory from Cloud
- let the user assign a task from the right detail panel
- provide one lightweight list action for quickly taking a task as `当前账号`
- keep the interaction browser-native and list-centric
- reuse the existing Cloud upsert path instead of introducing a new sync model

This is not a full collaboration system. It is a narrow pass that closes the main assignment gap without changing the Web workbench architecture.

## 2. Design Summary

The Web assignment flow uses this structure:

- data source: Cloud assignment directory only
- primary write surface: right detail panel
- list-level shortcut: `分配给当前账号`
- update model: optimistic local update followed by Cloud upsert
- failure model: rollback task assignment on write failure and show lightweight error feedback

This preserves the Web workbench's core rhythm:

- left column narrows the working set
- middle column is for browsing and quick task handling
- right column is for formal task editing and organization

## 3. Explicit Scope

This pass includes:

- a Web-only assignment directory client
- controller-owned assignment directory state and actions
- a list-level quick action for `分配给当前账号`
- a formal assignment section in the right detail panel
- optimistic assignment updates with rollback on failure
- interaction and controller test coverage for the new flow

This pass does not include:

- local assignment directory cache in Web
- offline assignment in Web
- a row-level assignment popover
- search within assignment targets
- avatars or profile chips
- member/device management features
- merging Web and Desktop assignment data layers

## 4. UX Principles

This pass follows four rules:

1. Web stays browser-first.
   The main editing surface is the right detail panel, not a dense inline popover copied from Desktop.

2. The list gets only one quick assignment shortcut.
   The middle column should not become a second full assignment surface.

3. `当前账号` remains neutral.
   It is a common action target, not a privileged identity treatment.

4. Cloud is the single source for Web.
   The first version should prefer clarity and predictable online behavior over local cache complexity.

## 5. Data Model And Boundaries

### 5.1 Assignment Target Source

Web reuses the shared `AssignmentTarget` type from `@tasklist/core`.

For this pass:

- targets come only from `/api/v1/assignment-targets/:workspaceId`
- the response is treated as Cloud truth
- no target cache is stored in browser persistence

### 5.2 AssignmentDirectoryClient

Web adds a dedicated client whose only responsibility is to:

- request assignment targets for the active workspace
- normalize the response into `AssignmentTarget[]`

It should not:

- store browser cache
- mutate tasks
- decide UI behavior

### 5.3 Controller Ownership

`useWebWorkbenchController` extends its current responsibilities to own:

- `assignmentTargets`
- `assignmentState`
- `refreshAssignmentDirectory()`
- `assignToCurrentUser(taskId)`
- `assignTask(taskId, target)`
- `clearTaskAssignee(taskId)`

Recommended assignment state:

- `loading`
- `ready`
- `error`

Meaning:

- `loading`: directory request in progress
- `ready`: directory is usable
- `error`: directory request failed and no cached fallback exists

## 6. Interaction Design

### 6.1 Middle Column Quick Action

Each visible task row may expose one lightweight quick action:

- `分配给当前账号`

This action exists only to support fast task claiming.

It is not a general assignment picker. It should not open a full chooser and should not auto-open the right panel.

When clicked:

1. the task row updates immediately to `当前账号`
2. the task is upserted through the existing Web Cloud write path
3. the top-level sync feedback moves through syncing/success/error
4. if the write fails, the task assignment rolls back to the previous value

### 6.2 Right Detail Panel

The right detail panel remains the formal assignment surface.

The assignment section should render:

- current assignee
- `分配给当前账号`
- `取消分配`
- assignment target list from Cloud

Selecting a target should:

1. update the selected task locally
2. update the middle-column row immediately
3. send the Cloud upsert
4. stay in the right panel without navigation changes
5. roll back if the write fails

### 6.3 Loading, Empty, And Error States

Because Web does not cache the directory in this pass, the panel should be explicit:

- loading copy: `正在加载可分配对象`
- empty copy: `当前暂无可分配对象`
- error copy: `分配目录暂不可用`
- retry action: `重试`

These states belong in the right panel assignment section, not as large page-level interruptions.

## 7. Sync And Error Feedback

This pass reuses the existing Web synchronization posture.

Global feedback:

- the top bar reflects syncing, success, or error state for Cloud writes

Local feedback:

- the right panel assignment section may show a short inline error such as `分配更新失败，请重试`

The middle column should remain quiet:

- it updates visible assignment values
- it does not add large inline banners or modal confirmations

## 8. Component And File Plan

Recommended file changes:

- create `apps/web/src/lib/assignmentDirectoryClient.ts`
- add tests in `apps/web/src/lib/assignmentDirectoryClient.test.ts`
- extend `apps/web/src/state/useWebWorkbenchController.ts`
- extend `apps/web/src/components/TaskRow.tsx`
- extend `apps/web/src/components/TaskDetailPanel.tsx`
- wire state/actions in `apps/web/src/app/WebWorkbench.tsx`
- extend interaction coverage in Web component and app tests

The controller should remain the only layer coordinating:

- remote reads for assignment targets
- optimistic task updates
- rollback on failed writes

## 9. Testing Expectations

The implementation should cover at least these cases:

1. assignment directory client reads Cloud targets successfully
2. controller loads assignment targets and exposes ready/error state
3. controller supports `assignToCurrentUser`, `assignTask`, and `clearTaskAssignee`
4. failed assignment writes roll the task back to its previous assignee
5. the detail panel renders loading, empty, and error states correctly
6. clicking `分配给当前账号` updates the visible task row immediately
7. assigning from the detail panel updates both detail and list surfaces

## 10. Out-Of-Scope Follow-Ups

Likely later follow-ups, but not part of this spec:

- browser-side assignment target caching
- offline or stale-directory Web behavior
- richer assignee display treatments
- search or grouping inside the assignment directory
- shared assignment repository abstractions across Desktop and Web

## 11. Design Decision Record

The key choices for this pass are:

- use pure Cloud for Web assignment data
- keep the right detail panel as the formal assignment UI
- expose only `分配给当前账号` as the middle-column shortcut
- apply optimistic updates for responsiveness
- roll back on failed writes instead of leaving the UI in a divergent state

This keeps the Web workbench aligned with its browser-oriented interaction model while closing the current assignment capability gap.
