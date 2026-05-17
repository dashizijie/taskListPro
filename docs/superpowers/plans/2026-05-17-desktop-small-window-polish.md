# Desktop Small Window Polish Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the Desktop app behave like a purpose-built 300-500px task window with compact controls, dense adaptive rows, and non-obstructive details/popovers.

**Architecture:** Keep the existing React component boundaries and refine their small-window behavior. `AppShell` owns panel open/close and global Escape handling, `VersionFilterPopover` owns its own popover dismissal, `TaskRow`/`TaskActionStrip` own row density, and `TaskDetailDrawer` becomes an overlay sheet.

**Tech Stack:** React, TypeScript, Vite, Vitest, Testing Library, CSS modules via existing global styles.

---

## File Map

- Modify: `apps/desktop/src/app/AppShell.tsx` to close the detail panel with Escape and keep quick-entry shortcut behavior intact.
- Modify: `apps/desktop/src/app/AppShell.test.tsx` to cover version menu selection dismissal, Escape dismissal, and detail panel Escape close.
- Modify: `apps/desktop/src/components/VersionFilterPopover.tsx` to close on outside click and Escape.
- Modify: `apps/desktop/src/components/TaskDetailDrawer.tsx` to render an overlay sheet with a backdrop and dialog-style semantics.
- Modify: `apps/desktop/src/components/TaskDetailDrawer.test.tsx` to verify close button behavior and overlay semantics.
- Modify: `apps/desktop/src/components/TaskActionStrip.tsx` to make selected-row actions compact and stop row-click bubbling on all action buttons.
- Modify: `apps/desktop/src/components/TaskRow.tsx` to expose a compact meta line for small-window scanning.
- Modify: `apps/desktop/src/components/TaskList.test.tsx` to keep long-title and selected-action coverage aligned with the new markup.
- Modify: `apps/desktop/src/styles/workbench.css` to define compact layout, row density, overlay sheet, popover layering, and safe scroll behavior.

## Task 1: Harden Version Filter Popover Behavior

**Files:**
- Modify: `apps/desktop/src/components/VersionFilterPopover.tsx`
- Modify: `apps/desktop/src/app/AppShell.test.tsx`

- [ ] **Step 1: Add failing tests for selection, outside click, and Escape close**

Add these cases to `apps/desktop/src/app/AppShell.test.tsx`:

```tsx
it("closes the version menu after a version option is selected", () => {
  render(<AppShell />);

  fireEvent.click(screen.getByRole("button", { name: "按版本筛选" }));
  fireEvent.click(screen.getByRole("menuitem", { name: "v1.0" }));

  expect(screen.queryByRole("menu", { name: "版本筛选" })).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "按版本筛选" })).toHaveTextContent("v1.0");
});

it("closes the version menu with Escape", () => {
  render(<AppShell />);

  fireEvent.click(screen.getByRole("button", { name: "按版本筛选" }));
  fireEvent.keyDown(window, { key: "Escape" });

  expect(screen.queryByRole("menu", { name: "版本筛选" })).not.toBeInTheDocument();
});

it("closes the version menu when clicking outside it", () => {
  render(<AppShell />);

  fireEvent.click(screen.getByRole("button", { name: "按版本筛选" }));
  fireEvent.mouseDown(document.body);

  expect(screen.queryByRole("menu", { name: "版本筛选" })).not.toBeInTheDocument();
});
```

- [ ] **Step 2: Run the focused tests to verify the new outside/Escape cases fail**

Run:

```bash
corepack pnpm --filter @tasklist/desktop test -- AppShell.test.tsx
```

Expected: the selection-close test may already pass, while Escape and outside-click tests fail because `VersionFilterPopover` only toggles from its button.

- [ ] **Step 3: Implement popover dismissal**

Update `apps/desktop/src/components/VersionFilterPopover.tsx`:

```tsx
import { useEffect, useRef, useState } from "react";

interface VersionFilterPopoverProps {
  currentValue: string | null;
  onChange: (value: string | null) => void;
}

const options = ["v1.0", "v1.1", "待整理"];

export function VersionFilterPopover({
  currentValue,
  onChange
}: VersionFilterPopoverProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    function handlePointerDown(event: MouseEvent) {
      if (
        rootRef.current &&
        event.target instanceof Node &&
        !rootRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  function selectVersion(value: string | null) {
    onChange(value);
    setOpen(false);
  }

  return (
    <div className="version-filter" ref={rootRef}>
      <button
        aria-label="按版本筛选"
        aria-expanded={open}
        aria-haspopup="menu"
        className="toolbar-filters__button"
        onClick={() => setOpen((currentOpen) => !currentOpen)}
        type="button"
      >
        {currentValue ?? "全部版本"}
      </button>
      {open ? (
        <div className="version-filter__menu" role="menu" aria-label="版本筛选">
          <button type="button" role="menuitem" onClick={() => selectVersion(null)}>
            全部版本
          </button>
          {options.map((option) => (
            <button key={option} type="button" role="menuitem" onClick={() => selectVersion(option)}>
              {option}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
```

- [ ] **Step 4: Run the focused tests**

Run:

```bash
corepack pnpm --filter @tasklist/desktop test -- AppShell.test.tsx
```

Expected: all `AppShell` tests pass.

- [ ] **Step 5: Commit Task 1**

```bash
git add apps/desktop/src/components/VersionFilterPopover.tsx apps/desktop/src/app/AppShell.test.tsx
git commit -m "fix: harden desktop version filter dismissal"
```

## Task 2: Convert Details Into a Compact Overlay Sheet

**Files:**
- Modify: `apps/desktop/src/app/AppShell.tsx`
- Modify: `apps/desktop/src/app/AppShell.test.tsx`
- Modify: `apps/desktop/src/components/TaskDetailDrawer.tsx`
- Modify: `apps/desktop/src/components/TaskDetailDrawer.test.tsx`

- [ ] **Step 1: Add failing tests for Escape close and overlay close button**

Add this case to `apps/desktop/src/app/AppShell.test.tsx`:

```tsx
it("opens task details from the selected row and closes them with Escape", () => {
  render(<AppShell />);

  fireEvent.click(screen.getByRole("button", { name: "添加附件" }));
  expect(screen.getByRole("dialog", { name: "任务详情" })).toBeInTheDocument();

  fireEvent.keyDown(window, { key: "Escape" });

  expect(screen.queryByRole("dialog", { name: "任务详情" })).not.toBeInTheDocument();
});
```

Update `apps/desktop/src/components/TaskDetailDrawer.test.tsx` imports and add:

```tsx
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

it("calls onClose from the sheet close button", () => {
  const handleClose = vi.fn();

  render(
    <TaskDetailDrawer
      isOpen
      task={{
        id: "task-1",
        workspaceId: "ws-desktop",
        title: "交付高密度工作台外壳",
        priority: "S",
        status: "doing",
        pinned: true,
        sortIndex: 10,
        assigneeId: "me",
        assigneeName: "当前账号",
        versionId: "v1-0",
        versionName: "v1.0",
        attachmentCount: 2,
        hasAlert: false,
        updatedAt: "2026-05-14T10:00:00.000Z"
      }}
      onClose={handleClose}
    />
  );

  fireEvent.click(screen.getByRole("button", { name: "关闭任务详情" }));

  expect(handleClose).toHaveBeenCalledTimes(1);
});
```

Also update the existing detail query from `getByRole("complementary", { name: "任务详情" })` to `getByRole("dialog", { name: "任务详情" })`.

- [ ] **Step 2: Run focused tests to verify failures**

Run:

```bash
corepack pnpm --filter @tasklist/desktop test -- AppShell.test.tsx TaskDetailDrawer.test.tsx
```

Expected: tests fail because the drawer still uses `role="complementary"` and `AppShell` does not close the drawer on Escape.

- [ ] **Step 3: Add Escape handling in `AppShell.tsx`**

Change the existing `handleKeyDown` logic so Escape is handled before input-target early return:

```tsx
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setDrawerOpen(false);
        return;
      }

      const target = event.target;
      const isInputTarget =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        (target instanceof HTMLElement && target.isContentEditable);

      if (isInputTarget) {
        return;
      }

      if (event.key.toLowerCase() === "n") {
        event.preventDefault();
        quickEntryRef.current?.focus();
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);
```

- [ ] **Step 4: Convert `TaskDetailDrawer.tsx` to an overlay sheet**

Replace the returned `<aside>` with:

```tsx
  return (
    <div className="task-drawer-layer">
      <button
        type="button"
        className="task-drawer-layer__backdrop"
        aria-label="关闭任务详情"
        onClick={onClose}
      />
      <aside
        aria-label="任务详情"
        aria-modal="false"
        className="task-drawer"
        role="dialog"
      >
        <header className="task-drawer__header">
          <h2 className="task-drawer__title">{task.title}</h2>
          <button
            type="button"
            className="task-drawer__close"
            aria-label="关闭任务详情"
            onClick={onClose}
          >
            关闭
          </button>
        </header>

        <div className="task-drawer__content">
          <section className="task-drawer__section">
            <h3>附件</h3>
            <p>已关联 {task.attachmentCount} 个文件</p>
          </section>

          <section className="task-drawer__section">
            <h3>分配</h3>
            <p>{formatAssigneeName(task.assigneeName)}</p>
          </section>

          <section className="task-drawer__section">
            <h3>版本</h3>
            <p>{task.versionName ?? "无版本"}</p>
          </section>

          <section className="task-drawer__section">
            <h3>同步状态</h3>
            <p>{task.hasAlert ? "需处理" : "正常"}</p>
          </section>
        </div>
      </aside>
    </div>
  );
```

- [ ] **Step 5: Run focused tests**

Run:

```bash
corepack pnpm --filter @tasklist/desktop test -- AppShell.test.tsx TaskDetailDrawer.test.tsx
```

Expected: all focused tests pass.

- [ ] **Step 6: Commit Task 2**

```bash
git add apps/desktop/src/app/AppShell.tsx apps/desktop/src/app/AppShell.test.tsx apps/desktop/src/components/TaskDetailDrawer.tsx apps/desktop/src/components/TaskDetailDrawer.test.tsx
git commit -m "feat: show desktop task details as compact sheet"
```

## Task 3: Increase Row Density Without Losing Readability

**Files:**
- Modify: `apps/desktop/src/components/TaskRow.tsx`
- Modify: `apps/desktop/src/components/TaskActionStrip.tsx`
- Modify: `apps/desktop/src/components/TaskList.test.tsx`

- [ ] **Step 1: Update tests for compact meta and action bubbling**

Add this test to `apps/desktop/src/components/TaskList.test.tsx`:

```tsx
it("renders compact metadata in the selected small-window row", () => {
  render(
    <TaskList
      selectedTaskId="task-1"
      tasks={[...tasks]}
      onOpenDrawer={() => {}}
      onSelect={() => {}}
      onTitleChange={() => {}}
      assignmentTargets={assignmentTargets}
      assignmentDirectoryState="idle"
      onAssignTask={() => {}}
      onClearTaskAssignee={() => {}}
    />
  );

  const selectedRow = screen
    .getByDisplayValue("交付高密度工作台外壳")
    .closest("article");

  expect(selectedRow).not.toBeNull();
  expect(within(selectedRow as HTMLElement).getByText("进行中")).toBeInTheDocument();
  expect(within(selectedRow as HTMLElement).getByText("当前账号")).toBeInTheDocument();
  expect(within(selectedRow as HTMLElement).getByText("v1.0")).toBeInTheDocument();
  expect(within(selectedRow as HTMLElement).getByText("2 个附件")).toBeInTheDocument();
});
```

Add this test:

```tsx
it("does not trigger row selection when compact actions are clicked", () => {
  const handleSelect = vi.fn();

  render(
    <TaskList
      selectedTaskId="task-1"
      tasks={[...tasks]}
      onOpenDrawer={() => {}}
      onSelect={handleSelect}
      onTitleChange={() => {}}
      assignmentTargets={assignmentTargets}
      assignmentDirectoryState="idle"
      onAssignTask={() => {}}
      onClearTaskAssignee={() => {}}
    />
  );

  fireEvent.click(screen.getByRole("button", { name: "置顶任务" }));
  fireEvent.click(screen.getByRole("button", { name: "更多任务操作" }));

  expect(handleSelect).not.toHaveBeenCalled();
});
```

- [ ] **Step 2: Run focused tests to verify the action bubbling test fails**

Run:

```bash
corepack pnpm --filter @tasklist/desktop test -- TaskList.test.tsx
```

Expected: the action bubbling test fails because some `TaskActionStrip` buttons do not stop propagation.

- [ ] **Step 3: Update `TaskRow.tsx` to group compact metadata**

Replace the standalone metadata spans after the input with:

```tsx
      <div className="task-row__meta" aria-label={`任务信息 ${task.id}`}>
        <span className="task-row__status">{statusLabels[task.status]}</span>
        <span className="task-row__assignee">{formatAssigneeName(task.assigneeName)}</span>
        <span className="task-row__version">{task.versionName ?? "无版本"}</span>
        <span className="task-row__attachments">{task.attachmentCount} 个附件</span>
      </div>
```

Keep the alert and selected `TaskActionStrip` rendering after the meta block.

- [ ] **Step 4: Stop action clicks from selecting the row**

Update every button in `TaskActionStrip.tsx` so the click handler calls `event.stopPropagation()`. For buttons that do not yet do anything, keep the handler only for propagation control:

```tsx
      <button
        type="button"
        aria-label="置顶任务"
        className="task-action-strip__button"
        onClick={(event) => {
          event.stopPropagation();
        }}
      >
        置顶
      </button>
```

Apply the same propagation guard to `更多任务操作`; keep existing guarded handlers for assignment and attachment.

- [ ] **Step 5: Run focused tests**

Run:

```bash
corepack pnpm --filter @tasklist/desktop test -- TaskList.test.tsx
```

Expected: all `TaskList` tests pass.

- [ ] **Step 6: Commit Task 3**

```bash
git add apps/desktop/src/components/TaskRow.tsx apps/desktop/src/components/TaskActionStrip.tsx apps/desktop/src/components/TaskList.test.tsx
git commit -m "feat: compact desktop task rows"
```

## Task 4: Apply Compact Small-Window CSS

**Files:**
- Modify: `apps/desktop/src/styles/workbench.css`

- [ ] **Step 1: Review existing CSS selectors before editing**

Run:

```bash
rg -n "workbench__topbar|toolbar-filters|task-row|task-action-strip|task-drawer|version-filter" apps/desktop/src/styles/workbench.css
```

Expected: output shows all selectors that will be updated in one CSS pass.

- [ ] **Step 2: Update layout and layers in `workbench.css`**

Apply these CSS changes while preserving existing tokens:

```css
.workbench {
  min-height: 100vh;
  padding: 68px 12px 12px;
  background: var(--dt-bg-canvas);
  color: var(--dt-text-primary);
}

.workbench__topbar {
  display: grid;
  grid-template-columns: 1fr;
  gap: 8px;
  margin-bottom: 10px;
}

.workbench__body {
  position: relative;
  display: grid;
  grid-template-columns: 1fr;
  gap: 10px;
  min-height: 420px;
}

.status-card {
  min-height: 44px;
  padding: 8px 10px;
  border-radius: 10px;
}

.quick-entry {
  min-height: 44px;
  padding: 0 12px;
  border-radius: 10px;
}

.toolbar-filters {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(104px, auto);
  gap: 8px;
}

.toolbar-filters__search {
  grid-column: 1 / -1;
}

.version-filter {
  position: relative;
  z-index: 30;
}

.version-filter__menu {
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  z-index: 50;
  width: min(220px, calc(100vw - 24px));
  max-height: 240px;
  overflow-y: auto;
}

.task-list {
  display: grid;
  gap: 8px;
}

.task-row {
  grid-template-columns: 8px minmax(0, 1fr) auto;
  row-gap: 6px;
  min-height: auto;
  padding: 10px;
  border-radius: 12px;
}

.task-row__title {
  min-width: 0;
  white-space: normal;
  overflow-wrap: anywhere;
  line-height: 1.35;
}

.task-row__meta {
  grid-column: 2 / 4;
  display: flex;
  flex-wrap: wrap;
  gap: 4px 8px;
  min-width: 0;
  color: var(--dt-text-muted);
  font-size: 0.78rem;
  line-height: 1.3;
}

.task-action-strip {
  grid-column: 2 / 4;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
}

.task-action-strip__button {
  min-height: 36px;
  padding: 0 8px;
  font-size: 0.78rem;
}

.task-drawer-layer {
  position: fixed;
  inset: 0;
  z-index: 80;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding: 0 12px 12px;
  pointer-events: none;
}

.task-drawer-layer__backdrop {
  position: absolute;
  inset: 0;
  border: 0;
  background: rgba(28, 42, 38, 0.22);
  pointer-events: auto;
}

.task-drawer {
  position: relative;
  z-index: 1;
  width: min(100%, 476px);
  max-height: min(62vh, 460px);
  overflow: hidden;
  pointer-events: auto;
}

.task-drawer__content {
  display: grid;
  gap: 8px;
  overflow-y: auto;
  padding-right: 2px;
}
```

Adjust exact values if they conflict with existing token names, but keep the behavior: compact top, dense list, bounded popover, fixed overlay sheet.

- [ ] **Step 3: Run Desktop tests**

Run:

```bash
corepack pnpm --filter @tasklist/desktop test
```

Expected: all Desktop tests pass.

- [ ] **Step 4: Run Desktop typecheck**

Run:

```bash
corepack pnpm --filter @tasklist/desktop typecheck
```

Expected: typecheck passes.

- [ ] **Step 5: Run Desktop build**

Run:

```bash
corepack pnpm --filter @tasklist/desktop build
```

Expected: build completes successfully.

- [ ] **Step 6: Commit Task 4**

```bash
git add apps/desktop/src/styles/workbench.css
git commit -m "style: polish desktop small window layout"
```

## Task 5: Final Verification

**Files:**
- No source modifications expected.

- [ ] **Step 1: Run the repo checks impacted by Desktop**

Run:

```bash
corepack pnpm --workspace-concurrency=1 -r test
corepack pnpm -r typecheck
corepack pnpm --filter @tasklist/desktop build
```

Expected: all tests, typechecks, and Desktop build pass.

- [ ] **Step 2: Check git status**

Run:

```bash
git status --short
```

Expected: only pre-existing untracked files remain, or the working tree is clean for files touched by this plan.

## Self-Review

- Spec coverage: top compression, adaptive rows, overlay details, popover dismissal, Escape behavior, and testing are all represented.
- Placeholder scan: no TBD/TODO/fill-later items remain.
- Type consistency: component and prop names match the current codebase (`TaskDetailDrawer`, `TaskActionStrip`, `VersionFilterPopover`, `drawerOpen`, `selectedTaskId`).
