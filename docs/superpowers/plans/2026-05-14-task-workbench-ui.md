# Task Workbench UI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the first working Desktop-oriented TaskList workbench UI described in the approved design spec, with fast task entry, a dense single-column task stream, status hover details, filters, inline editing, and a right-side detail drawer.

**Architecture:** The repo currently contains product docs only, so implementation starts by creating a small `pnpm` workspace with a single React + TypeScript app in `apps/desktop`. The UI will use a local reducer plus mock domain data first, so layout and interaction can stabilize before any real Cloud/LAN/database integration work.

**Tech Stack:** `pnpm` workspace, Vite, React, TypeScript, Vitest, Testing Library, plain CSS with CSS variables

---

## Current Repo Reality

- The active repo root is `/Users/hlw/Documents/taskListPro/taskListPro`
- Current tracked project files are docs only
- This plan intentionally bootstraps the first runnable UI codebase instead of modifying an existing frontend

## Planned File Structure

- Create: `package.json`
- Create: `pnpm-workspace.yaml`
- Create: `tsconfig.base.json`
- Create: `apps/desktop/package.json`
- Create: `apps/desktop/index.html`
- Create: `apps/desktop/tsconfig.json`
- Create: `apps/desktop/vite.config.ts`
- Create: `apps/desktop/src/main.tsx`
- Create: `apps/desktop/src/App.tsx`
- Create: `apps/desktop/src/app/AppShell.tsx`
- Create: `apps/desktop/src/app/WorkbenchInteractions.test.tsx`
- Create: `apps/desktop/src/app/AppShell.test.tsx`
- Create: `apps/desktop/src/components/StatusCorner.tsx`
- Create: `apps/desktop/src/components/QuickEntryBar.tsx`
- Create: `apps/desktop/src/components/ToolbarFilters.tsx`
- Create: `apps/desktop/src/components/TaskList.tsx`
- Create: `apps/desktop/src/components/TaskRow.tsx`
- Create: `apps/desktop/src/components/TaskActionStrip.tsx`
- Create: `apps/desktop/src/components/TaskDetailDrawer.tsx`
- Create: `apps/desktop/src/components/VersionFilterPopover.tsx`
- Create: `apps/desktop/src/components/EmptyState.tsx`
- Create: `apps/desktop/src/components/TaskList.test.tsx`
- Create: `apps/desktop/src/components/TaskDetailDrawer.test.tsx`
- Create: `apps/desktop/src/components/StatusCorner.test.tsx`
- Create: `apps/desktop/src/domain/types.ts`
- Create: `apps/desktop/src/domain/mockData.ts`
- Create: `apps/desktop/src/state/workbenchReducer.ts`
- Create: `apps/desktop/src/state/workbenchReducer.test.ts`
- Create: `apps/desktop/src/test/setup.ts`
- Create: `apps/desktop/src/styles/tokens.css`
- Create: `apps/desktop/src/styles/global.css`
- Create: `apps/desktop/src/styles/workbench.css`

## Delivery Scope For This Plan

This pass builds a working UI prototype with mock data and local interactions for:

- status corner with hover detail
- quick entry
- only-mine toggle
- version filter popover
- search
- task list
- task row inline editing
- quick actions
- detail drawer
- empty state
- keyboard shortcuts

This pass does not implement:

- real Cloud login
- real LAN sync
- database persistence
- real attachment upload or preview backends
- workspace member administration screens

### Task 1: Bootstrap The Workspace And Smoke-Test The App Shell

**Files:**
- Create: `package.json`
- Create: `pnpm-workspace.yaml`
- Create: `tsconfig.base.json`
- Create: `apps/desktop/package.json`
- Create: `apps/desktop/index.html`
- Create: `apps/desktop/tsconfig.json`
- Create: `apps/desktop/vite.config.ts`
- Create: `apps/desktop/src/main.tsx`
- Create: `apps/desktop/src/App.tsx`
- Create: `apps/desktop/src/app/AppShell.tsx`
- Create: `apps/desktop/src/app/AppShell.test.tsx`
- Create: `apps/desktop/src/test/setup.ts`
- Create: `apps/desktop/src/styles/global.css`

- [ ] **Step 1: Create the workspace manifests and scaffold the desktop app**

```bash
cat > package.json <<'EOF'
{
  "name": "tasklist-pro",
  "private": true,
  "packageManager": "pnpm@10.11.0",
  "scripts": {
    "dev": "pnpm --filter @tasklist/desktop dev",
    "build": "pnpm --filter @tasklist/desktop build",
    "test": "pnpm --filter @tasklist/desktop test -- --run"
  }
}
EOF

cat > pnpm-workspace.yaml <<'EOF'
packages:
  - apps/*
EOF

cat > tsconfig.base.json <<'EOF'
{
  "compilerOptions": {
    "target": "ES2022",
    "useDefineForClassFields": true,
    "lib": ["DOM", "DOM.Iterable", "ES2022"],
    "allowJs": false,
    "skipLibCheck": true,
    "esModuleInterop": true,
    "allowSyntheticDefaultImports": true,
    "strict": true,
    "forceConsistentCasingInFileNames": true,
    "module": "ESNext",
    "moduleResolution": "Node",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "jsx": "react-jsx"
  }
}
EOF

pnpm create vite@latest apps/desktop --template react-ts
```

- [ ] **Step 2: Add a failing smoke test for the target workbench shell**

```tsx
// apps/desktop/src/app/AppShell.test.tsx
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { AppShell } from './AppShell';

describe('AppShell', () => {
  it('renders the desktop workbench frame', () => {
    render(<AppShell />);

    expect(screen.getByRole('banner', { name: 'Task workbench' })).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Add a task and press Enter')).toBeInTheDocument();
  });
});
```

```tsx
// apps/desktop/src/test/setup.ts
import '@testing-library/jest-dom/vitest';
```

```ts
// apps/desktop/vite.config.ts
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.ts'
  }
});
```

- [ ] **Step 3: Run the smoke test and verify it fails because the workbench shell does not exist yet**

Run:

```bash
pnpm install
pnpm --filter @tasklist/desktop test -- --run src/app/AppShell.test.tsx
```

Expected: `FAIL` with an import or render error for `AppShell`

- [ ] **Step 4: Replace the Vite starter with a minimal workbench shell**

```tsx
// apps/desktop/src/main.tsx
import React from 'react';
import ReactDOM from 'react-dom/client';

import App from './App';
import './styles/global.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
```

```tsx
// apps/desktop/src/App.tsx
import { AppShell } from './app/AppShell';

export default function App() {
  return <AppShell />;
}
```

```tsx
// apps/desktop/src/app/AppShell.tsx
export function AppShell() {
  return (
    <div className="app-shell">
      <header aria-label="Task workbench" className="app-shell__header">
        <input
          aria-label="Quick entry"
          className="app-shell__input"
          placeholder="Add a task and press Enter"
        />
      </header>
    </div>
  );
}
```

```css
/* apps/desktop/src/styles/global.css */
:root {
  color-scheme: dark;
  font-family: "IBM Plex Sans", "Segoe UI", sans-serif;
  background: #111317;
  color: #f1f4f8;
}

* {
  box-sizing: border-box;
}

html,
body,
#root {
  margin: 0;
  min-height: 100%;
}

body {
  min-height: 100vh;
}

.app-shell {
  min-height: 100vh;
  padding: 24px;
}

.app-shell__header {
  display: flex;
}

.app-shell__input {
  width: 100%;
  border: 1px solid #303743;
  background: #181c22;
  color: inherit;
  padding: 14px 16px;
}
```

- [ ] **Step 5: Run tests and a production build**

Run:

```bash
pnpm --filter @tasklist/desktop test -- --run src/app/AppShell.test.tsx
pnpm --filter @tasklist/desktop build
```

Expected:

- `PASS` for `AppShell.test.tsx`
- Vite build completes with no TypeScript errors

- [ ] **Step 6: Commit the bootstrap**

```bash
git add package.json pnpm-workspace.yaml tsconfig.base.json apps/desktop
git commit -m "feat: bootstrap desktop workbench ui"
```

### Task 2: Add Design Tokens, Status Corner, Quick Entry, And Top Filters

**Files:**
- Create: `apps/desktop/src/components/StatusCorner.tsx`
- Create: `apps/desktop/src/components/QuickEntryBar.tsx`
- Create: `apps/desktop/src/components/ToolbarFilters.tsx`
- Create: `apps/desktop/src/components/StatusCorner.test.tsx`
- Create: `apps/desktop/src/styles/tokens.css`
- Create: `apps/desktop/src/styles/workbench.css`
- Modify: `apps/desktop/src/styles/global.css`
- Modify: `apps/desktop/src/app/AppShell.tsx`
- Modify: `apps/desktop/src/app/AppShell.test.tsx`

- [ ] **Step 1: Extend the shell test to describe the approved top-level layout**

```tsx
// apps/desktop/src/app/AppShell.test.tsx
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { AppShell } from './AppShell';

describe('AppShell', () => {
  it('renders the top-level workbench controls', () => {
    render(<AppShell />);

    expect(screen.getByRole('button', { name: 'Workspace context' })).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Add a task and press Enter')).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'Only my tasks' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Filter by version' })).toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: 'Search tasks' })).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run the shell test and verify it fails because the new controls are missing**

Run:

```bash
pnpm --filter @tasklist/desktop test -- --run src/app/AppShell.test.tsx
```

Expected: `FAIL` because `Workspace context`, `Only my tasks`, `Filter by version`, and `Search tasks` are not rendered

- [ ] **Step 3: Implement the top bar components and desktop tokens**

```tsx
// apps/desktop/src/components/StatusCorner.tsx
type StatusCornerProps = {
  workspaceName: string;
  channel: 'LOCAL' | 'LAN' | 'CLOUD';
  health: 'healthy' | 'warning' | 'error';
};

export function StatusCorner({ workspaceName, channel, health }: StatusCornerProps) {
  return (
    <button
      aria-label="Workspace context"
      className={`status-corner status-corner--${health}`}
      type="button"
    >
      <span className="status-corner__workspace">{workspaceName}</span>
      <span className="status-corner__channel">{channel}</span>
      <span aria-hidden="true" className="status-corner__dot" />
    </button>
  );
}
```

```tsx
// apps/desktop/src/components/QuickEntryBar.tsx
type QuickEntryBarProps = {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
};

export function QuickEntryBar({ value, onChange, onSubmit }: QuickEntryBarProps) {
  return (
    <form
      className="quick-entry"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <input
        aria-label="Quick entry"
        className="quick-entry__input"
        placeholder="Add a task and press Enter"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </form>
  );
}
```

```tsx
// apps/desktop/src/components/ToolbarFilters.tsx
type ToolbarFiltersProps = {
  onlyMine: boolean;
  search: string;
  onOnlyMineChange: (value: boolean) => void;
  onSearchChange: (value: string) => void;
};

export function ToolbarFilters({
  onlyMine,
  search,
  onOnlyMineChange,
  onSearchChange
}: ToolbarFiltersProps) {
  return (
    <div className="toolbar-filters">
      <label className="toolbar-filters__switch">
        <input
          aria-label="Only my tasks"
          checked={onlyMine}
          role="switch"
          type="checkbox"
          onChange={(event) => onOnlyMineChange(event.target.checked)}
        />
        <span>Mine</span>
      </label>
      <button aria-label="Filter by version" className="toolbar-filters__button" type="button">
        All versions
      </button>
      <input
        aria-label="Search tasks"
        className="toolbar-filters__search"
        role="searchbox"
        type="search"
        value={search}
        onChange={(event) => onSearchChange(event.target.value)}
      />
    </div>
  );
}
```

```tsx
// apps/desktop/src/app/AppShell.tsx
import { useState } from 'react';

import { QuickEntryBar } from '../components/QuickEntryBar';
import { StatusCorner } from '../components/StatusCorner';
import { ToolbarFilters } from '../components/ToolbarFilters';
import '../styles/tokens.css';
import '../styles/workbench.css';

export function AppShell() {
  const [draftTitle, setDraftTitle] = useState('');
  const [search, setSearch] = useState('');
  const [onlyMine, setOnlyMine] = useState(false);

  return (
    <div className="workbench">
      <header aria-label="Task workbench" className="workbench__topbar">
        <StatusCorner channel="LOCAL" health="healthy" workspaceName="Design Lab" />
        <QuickEntryBar
          value={draftTitle}
          onChange={setDraftTitle}
          onSubmit={() => setDraftTitle('')}
        />
        <ToolbarFilters
          onlyMine={onlyMine}
          search={search}
          onOnlyMineChange={setOnlyMine}
          onSearchChange={setSearch}
        />
      </header>
    </div>
  );
}
```

```css
/* apps/desktop/src/styles/tokens.css */
:root {
  --bg-canvas: #0f1216;
  --bg-panel: #161b21;
  --bg-panel-strong: #1c232c;
  --border-strong: #323a45;
  --border-soft: #262d36;
  --text-main: #edf3f9;
  --text-soft: #98a7b8;
  --accent-selection: #89a8ff;
  --accent-warning: #f5a524;
  --accent-danger: #ff6b5f;
  --accent-success: #48b983;
  --shadow-panel: inset 0 1px 0 rgba(255, 255, 255, 0.02);
}
```

```css
/* apps/desktop/src/styles/workbench.css */
.workbench {
  min-height: 100vh;
  background:
    linear-gradient(180deg, rgba(255, 255, 255, 0.02), transparent 180px),
    var(--bg-canvas);
  color: var(--text-main);
  padding: 18px;
}

.workbench__topbar {
  display: grid;
  grid-template-columns: 180px minmax(320px, 1fr) auto;
  gap: 12px;
  align-items: center;
}

.status-corner,
.quick-entry__input,
.toolbar-filters__button,
.toolbar-filters__search,
.toolbar-filters__switch {
  border: 1px solid var(--border-strong);
  background: var(--bg-panel);
  box-shadow: var(--shadow-panel);
  color: var(--text-main);
}
```

- [ ] **Step 4: Run the updated shell test**

Run:

```bash
pnpm --filter @tasklist/desktop test -- --run src/app/AppShell.test.tsx
```

Expected: `PASS`

- [ ] **Step 5: Commit the workbench shell**

```bash
git add apps/desktop/src/components apps/desktop/src/styles apps/desktop/src/app/AppShell.tsx apps/desktop/src/app/AppShell.test.tsx
git commit -m "feat: add top bar workbench shell"
```

### Task 3: Add Domain Types, Mock Data, And Reducer-Driven Workbench State

**Files:**
- Create: `apps/desktop/src/domain/types.ts`
- Create: `apps/desktop/src/domain/mockData.ts`
- Create: `apps/desktop/src/state/workbenchReducer.ts`
- Create: `apps/desktop/src/state/workbenchReducer.test.ts`
- Modify: `apps/desktop/src/app/AppShell.tsx`

- [ ] **Step 1: Write reducer tests for the core list interactions**

```ts
// apps/desktop/src/state/workbenchReducer.test.ts
import { describe, expect, it } from 'vitest';

import { initialWorkbenchState, workbenchReducer } from './workbenchReducer';

describe('workbenchReducer', () => {
  it('creates a new task at the top of the list', () => {
    const next = workbenchReducer(initialWorkbenchState, {
      type: 'task/create',
      title: 'Write design review summary'
    });

    expect(next.tasks[0].title).toBe('Write design review summary');
    expect(next.tasks[0].priority).toBe('C');
    expect(next.tasks[0].status).toBe('todo');
  });

  it('selects a task without opening the drawer', () => {
    const firstTaskId = initialWorkbenchState.tasks[0].id;
    const next = workbenchReducer(initialWorkbenchState, {
      type: 'task/select',
      taskId: firstTaskId
    });

    expect(next.selectedTaskId).toBe(firstTaskId);
    expect(next.drawerOpen).toBe(false);
  });

  it('toggles the only-mine workspace filter', () => {
    const next = workbenchReducer(initialWorkbenchState, {
      type: 'filter/toggleOnlyMine',
      value: true
    });

    expect(next.onlyMine).toBe(true);
  });
});
```

- [ ] **Step 2: Run the reducer tests and verify they fail because the state layer is missing**

Run:

```bash
pnpm --filter @tasklist/desktop test -- --run src/state/workbenchReducer.test.ts
```

Expected: `FAIL` because `workbenchReducer` and `initialWorkbenchState` do not exist

- [ ] **Step 3: Implement types, seed data, and the reducer**

```ts
// apps/desktop/src/domain/types.ts
export type TaskPriority = 'S' | 'A' | 'B' | 'C';
export type TaskStatus = 'todo' | 'doing' | 'done' | 'accepted';
export type SyncHealth = 'healthy' | 'warning' | 'error';
export type SyncChannel = 'LOCAL' | 'LAN' | 'CLOUD';

export type TaskRecord = {
  id: string;
  title: string;
  priority: TaskPriority;
  status: TaskStatus;
  pinned: boolean;
  assigneeName: string | null;
  versionName: string | null;
  attachmentCount: number;
  hasAlert: boolean;
};

export type WorkbenchState = {
  workspaceName: string;
  channel: SyncChannel;
  health: SyncHealth;
  syncLabel: string;
  draftTitle: string;
  search: string;
  onlyMine: boolean;
  selectedTaskId: string | null;
  drawerOpen: boolean;
  versionFilter: string | null;
  tasks: TaskRecord[];
};
```

```ts
// apps/desktop/src/domain/mockData.ts
import type { WorkbenchState } from './types';

export const mockWorkbenchState: WorkbenchState = {
  workspaceName: 'Design Lab',
  channel: 'LOCAL',
  health: 'healthy',
  syncLabel: 'Synced',
  draftTitle: '',
  search: '',
  onlyMine: false,
  selectedTaskId: 'task-1',
  drawerOpen: false,
  versionFilter: null,
  tasks: [
    {
      id: 'task-1',
      title: 'Ship dense task workbench shell',
      priority: 'S',
      status: 'doing',
      pinned: true,
      assigneeName: 'Me',
      versionName: 'v1.0',
      attachmentCount: 2,
      hasAlert: false
    },
    {
      id: 'task-2',
      title: 'Review LAN hover status copy',
      priority: 'B',
      status: 'todo',
      pinned: false,
      assigneeName: null,
      versionName: null,
      attachmentCount: 0,
      hasAlert: true
    }
  ]
};
```

```ts
// apps/desktop/src/state/workbenchReducer.ts
import { mockWorkbenchState } from '../domain/mockData';
import type { TaskRecord, WorkbenchState } from '../domain/types';

type WorkbenchAction =
  | { type: 'draft/setTitle'; value: string }
  | { type: 'task/create'; title: string }
  | { type: 'task/select'; taskId: string }
  | { type: 'task/updateTitle'; taskId: string; title: string }
  | { type: 'filter/setSearch'; value: string }
  | { type: 'filter/toggleOnlyMine'; value: boolean }
  | { type: 'drawer/setOpen'; value: boolean };

export const initialWorkbenchState: WorkbenchState = mockWorkbenchState;

function createTask(title: string): TaskRecord {
  return {
    id: `task-${crypto.randomUUID()}`,
    title,
    priority: 'C',
    status: 'todo',
    pinned: false,
    assigneeName: 'Me',
    versionName: null,
    attachmentCount: 0,
    hasAlert: false
  };
}

export function workbenchReducer(
  state: WorkbenchState,
  action: WorkbenchAction
): WorkbenchState {
  switch (action.type) {
    case 'draft/setTitle':
      return { ...state, draftTitle: action.value };
    case 'task/create': {
      const nextTask = createTask(action.title);
      return {
        ...state,
        draftTitle: '',
        selectedTaskId: nextTask.id,
        tasks: [nextTask, ...state.tasks]
      };
    }
    case 'task/select':
      return { ...state, selectedTaskId: action.taskId, drawerOpen: false };
    case 'task/updateTitle':
      return {
        ...state,
        tasks: state.tasks.map((task) =>
          task.id === action.taskId ? { ...task, title: action.title } : task
        )
      };
    case 'filter/setSearch':
      return { ...state, search: action.value };
    case 'filter/toggleOnlyMine':
      return { ...state, onlyMine: action.value };
    case 'drawer/setOpen':
      return { ...state, drawerOpen: action.value };
    default:
      return state;
  }
}
```

```tsx
// apps/desktop/src/app/AppShell.tsx
import { useReducer } from 'react';

import { QuickEntryBar } from '../components/QuickEntryBar';
import { StatusCorner } from '../components/StatusCorner';
import { ToolbarFilters } from '../components/ToolbarFilters';
import { initialWorkbenchState, workbenchReducer } from '../state/workbenchReducer';
import '../styles/tokens.css';
import '../styles/workbench.css';

export function AppShell() {
  const [state, dispatch] = useReducer(workbenchReducer, initialWorkbenchState);

  return (
    <div className="workbench">
      <header aria-label="Task workbench" className="workbench__topbar">
        <StatusCorner
          channel={state.channel}
          health={state.health}
          workspaceName={state.workspaceName}
        />
        <QuickEntryBar
          value={state.draftTitle}
          onChange={(value) => dispatch({ type: 'draft/setTitle', value })}
          onSubmit={() => {
            if (state.draftTitle.trim().length > 0) {
              dispatch({ type: 'task/create', title: state.draftTitle.trim() });
            }
          }}
        />
        <ToolbarFilters
          onlyMine={state.onlyMine}
          search={state.search}
          onOnlyMineChange={(value) => dispatch({ type: 'filter/toggleOnlyMine', value })}
          onSearchChange={(value) => dispatch({ type: 'filter/setSearch', value })}
        />
      </header>
    </div>
  );
}
```

- [ ] **Step 4: Run the reducer tests and the existing shell tests**

Run:

```bash
pnpm --filter @tasklist/desktop test -- --run src/state/workbenchReducer.test.ts src/app/AppShell.test.tsx
```

Expected: `PASS`

- [ ] **Step 5: Commit the reducer layer**

```bash
git add apps/desktop/src/domain apps/desktop/src/state apps/desktop/src/app/AppShell.tsx
git commit -m "feat: add reducer-driven workbench state"
```

### Task 4: Build The Dense Task Stream, Inline Editing, And Row Quick Actions

**Files:**
- Create: `apps/desktop/src/components/TaskList.tsx`
- Create: `apps/desktop/src/components/TaskRow.tsx`
- Create: `apps/desktop/src/components/TaskActionStrip.tsx`
- Create: `apps/desktop/src/components/TaskList.test.tsx`
- Modify: `apps/desktop/src/app/AppShell.tsx`
- Modify: `apps/desktop/src/styles/workbench.css`
- Modify: `apps/desktop/src/state/workbenchReducer.ts`

- [ ] **Step 1: Write a list interaction test for selection and inline editing**

```tsx
// apps/desktop/src/components/TaskList.test.tsx
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { TaskList } from './TaskList';

const tasks = [
  {
    id: 'task-1',
    title: 'Ship dense task workbench shell',
    priority: 'S',
    status: 'doing',
    pinned: true,
    assigneeName: 'Me',
    versionName: 'v1.0',
    attachmentCount: 2,
    hasAlert: false
  },
  {
    id: 'task-2',
    title: 'Review LAN hover status copy',
    priority: 'B',
    status: 'todo',
    pinned: false,
    assigneeName: null,
    versionName: null,
    attachmentCount: 0,
    hasAlert: true
  }
] as const;

describe('TaskList', () => {
  it('shows row quick actions for the selected task', () => {
    render(
      <TaskList
        selectedTaskId="task-1"
        tasks={[...tasks]}
        onOpenDrawer={() => {}}
        onSelect={() => {}}
        onTitleChange={() => {}}
      />
    );

    expect(screen.getByRole('button', { name: 'Pin task' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Assign to me' })).toBeInTheDocument();
  });

  it('lets the user edit the selected title inline', () => {
    render(
      <TaskList
        selectedTaskId="task-1"
        tasks={[...tasks]}
        onOpenDrawer={() => {}}
        onSelect={() => {}}
        onTitleChange={() => {}}
      />
    );

    const input = screen.getByDisplayValue('Ship dense task workbench shell');
    fireEvent.change(input, { target: { value: 'Ship polished workbench shell' } });

    expect(screen.getByDisplayValue('Ship polished workbench shell')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run the list test and verify it fails because the task stream components are missing**

Run:

```bash
pnpm --filter @tasklist/desktop test -- --run src/components/TaskList.test.tsx
```

Expected: `FAIL` because `TaskList` does not exist

- [ ] **Step 3: Implement the task stream components and wire them into the shell**

```tsx
// apps/desktop/src/components/TaskActionStrip.tsx
type TaskActionStripProps = {
  onOpenDrawer: () => void;
};

export function TaskActionStrip({ onOpenDrawer }: TaskActionStripProps) {
  return (
    <div className="task-action-strip">
      <button aria-label="Pin task" type="button">Pin</button>
      <button aria-label="Assign to me" type="button">Mine</button>
      <button aria-label="Add attachment" type="button" onClick={onOpenDrawer}>
        Attach
      </button>
      <button aria-label="More task actions" type="button">More</button>
    </div>
  );
}
```

```tsx
// apps/desktop/src/components/TaskRow.tsx
import type { TaskRecord } from '../domain/types';

import { TaskActionStrip } from './TaskActionStrip';

type TaskRowProps = {
  isSelected: boolean;
  task: TaskRecord;
  onOpenDrawer: () => void;
  onSelect: (taskId: string) => void;
  onTitleChange: (taskId: string, title: string) => void;
};

export function TaskRow({
  isSelected,
  task,
  onOpenDrawer,
  onSelect,
  onTitleChange
}: TaskRowProps) {
  return (
    <article
      className={`task-row${isSelected ? ' task-row--selected' : ''}`}
      onClick={() => onSelect(task.id)}
    >
      <div className={`task-row__priority task-row__priority--${task.priority.toLowerCase()}`} />
      <input
        aria-label={`Task title ${task.id}`}
        className="task-row__title"
        value={task.title}
        onChange={(event) => onTitleChange(task.id, event.target.value)}
      />
      <span className="task-row__status">{task.status}</span>
      <span className="task-row__assignee">{task.assigneeName ?? 'Unassigned'}</span>
      <span className="task-row__attachments">{task.attachmentCount}</span>
      <span className="task-row__version">{task.versionName ?? 'No version'}</span>
      {task.hasAlert ? <span className="task-row__alert">!</span> : null}
      {isSelected ? <TaskActionStrip onOpenDrawer={onOpenDrawer} /> : null}
    </article>
  );
}
```

```tsx
// apps/desktop/src/components/TaskList.tsx
import type { TaskRecord } from '../domain/types';

import { EmptyState } from './EmptyState';
import { TaskRow } from './TaskRow';

type TaskListProps = {
  selectedTaskId: string | null;
  tasks: TaskRecord[];
  onOpenDrawer: () => void;
  onSelect: (taskId: string) => void;
  onTitleChange: (taskId: string, title: string) => void;
};

export function TaskList({
  selectedTaskId,
  tasks,
  onOpenDrawer,
  onSelect,
  onTitleChange
}: TaskListProps) {
  if (tasks.length === 0) {
    return <EmptyState />;
  }

  return (
    <section className="task-list">
      {tasks.map((task) => (
        <TaskRow
          key={task.id}
          isSelected={task.id === selectedTaskId}
          task={task}
          onOpenDrawer={onOpenDrawer}
          onSelect={onSelect}
          onTitleChange={onTitleChange}
        />
      ))}
    </section>
  );
}
```

```tsx
// apps/desktop/src/components/EmptyState.tsx
export function EmptyState() {
  return (
    <section className="empty-state">
      <h2>There are no tasks yet</h2>
      <p>Press N to create one, or start typing in the quick entry bar.</p>
    </section>
  );
}
```

```tsx
// apps/desktop/src/app/AppShell.tsx
import { useMemo, useReducer } from 'react';

import { QuickEntryBar } from '../components/QuickEntryBar';
import { StatusCorner } from '../components/StatusCorner';
import { TaskList } from '../components/TaskList';
import { ToolbarFilters } from '../components/ToolbarFilters';
import { initialWorkbenchState, workbenchReducer } from '../state/workbenchReducer';
import '../styles/tokens.css';
import '../styles/workbench.css';

export function AppShell() {
  const [state, dispatch] = useReducer(workbenchReducer, initialWorkbenchState);

  const visibleTasks = useMemo(() => {
    return state.tasks.filter((task) => {
      const matchesMine = !state.onlyMine || task.assigneeName === 'Me';
      const matchesSearch =
        state.search.length === 0 ||
        task.title.toLowerCase().includes(state.search.toLowerCase());

      return matchesMine && matchesSearch;
    });
  }, [state.onlyMine, state.search, state.tasks]);

  return (
    <div className="workbench">
      <header aria-label="Task workbench" className="workbench__topbar">
        <StatusCorner
          channel={state.channel}
          health={state.health}
          workspaceName={state.workspaceName}
        />
        <QuickEntryBar
          value={state.draftTitle}
          onChange={(value) => dispatch({ type: 'draft/setTitle', value })}
          onSubmit={() => {
            if (state.draftTitle.trim().length > 0) {
              dispatch({ type: 'task/create', title: state.draftTitle.trim() });
            }
          }}
        />
        <ToolbarFilters
          onlyMine={state.onlyMine}
          search={state.search}
          onOnlyMineChange={(value) => dispatch({ type: 'filter/toggleOnlyMine', value })}
          onSearchChange={(value) => dispatch({ type: 'filter/setSearch', value })}
        />
      </header>
      <TaskList
        selectedTaskId={state.selectedTaskId}
        tasks={visibleTasks}
        onOpenDrawer={() => dispatch({ type: 'drawer/setOpen', value: true })}
        onSelect={(taskId) => dispatch({ type: 'task/select', taskId })}
        onTitleChange={(taskId, title) => dispatch({ type: 'task/updateTitle', taskId, title })}
      />
    </div>
  );
}
```

```ts
// apps/desktop/src/state/workbenchReducer.ts
type WorkbenchAction =
  | { type: 'draft/setTitle'; value: string }
  | { type: 'task/create'; title: string }
  | { type: 'task/select'; taskId: string }
  | { type: 'task/updateTitle'; taskId: string; title: string }
  | { type: 'filter/setSearch'; value: string }
  | { type: 'filter/toggleOnlyMine'; value: boolean }
  | { type: 'drawer/setOpen'; value: boolean };

// add this case inside workbenchReducer
case 'draft/setTitle':
  return { ...state, draftTitle: action.value };

case 'task/create': {
  const nextTask = createTask(action.title);
  return {
    ...state,
    draftTitle: '',
    selectedTaskId: nextTask.id,
    tasks: [nextTask, ...state.tasks]
  };
}
```

- [ ] **Step 4: Run list tests and shell tests**

Run:

```bash
pnpm --filter @tasklist/desktop test -- --run src/components/TaskList.test.tsx src/app/AppShell.test.tsx
```

Expected: `PASS`

- [ ] **Step 5: Commit the task stream**

```bash
git add apps/desktop/src/components apps/desktop/src/app/AppShell.tsx apps/desktop/src/state/workbenchReducer.ts apps/desktop/src/styles/workbench.css
git commit -m "feat: add dense task stream ui"
```

### Task 5: Add The Drawer, Version Filter Popover, And Task Detail Surface

**Files:**
- Create: `apps/desktop/src/components/TaskDetailDrawer.tsx`
- Create: `apps/desktop/src/components/VersionFilterPopover.tsx`
- Create: `apps/desktop/src/components/TaskDetailDrawer.test.tsx`
- Modify: `apps/desktop/src/components/ToolbarFilters.tsx`
- Modify: `apps/desktop/src/app/AppShell.tsx`
- Modify: `apps/desktop/src/state/workbenchReducer.ts`
- Modify: `apps/desktop/src/styles/workbench.css`

- [ ] **Step 1: Write a failing drawer test that keeps deep editing out of the main list**

```tsx
// apps/desktop/src/components/TaskDetailDrawer.test.tsx
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { TaskDetailDrawer } from './TaskDetailDrawer';

describe('TaskDetailDrawer', () => {
  it('renders attachment, assignment, version, and sync sections for the selected task', () => {
    render(
      <TaskDetailDrawer
        isOpen
        task={{
          id: 'task-1',
          title: 'Ship dense task workbench shell',
          priority: 'S',
          status: 'doing',
          pinned: true,
          assigneeName: 'Me',
          versionName: 'v1.0',
          attachmentCount: 2,
          hasAlert: false
        }}
        onClose={() => {}}
      />
    );

    expect(screen.getByRole('complementary', { name: 'Task details' })).toBeInTheDocument();
    expect(screen.getByText('Attachments')).toBeInTheDocument();
    expect(screen.getByText('Assignment')).toBeInTheDocument();
    expect(screen.getByText('Version')).toBeInTheDocument();
    expect(screen.getByText('Sync status')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run the drawer test and verify it fails because the detail surface is missing**

Run:

```bash
pnpm --filter @tasklist/desktop test -- --run src/components/TaskDetailDrawer.test.tsx
```

Expected: `FAIL` because `TaskDetailDrawer` does not exist

- [ ] **Step 3: Implement the drawer and version filter popover**

```tsx
// apps/desktop/src/components/TaskDetailDrawer.tsx
import type { TaskRecord } from '../domain/types';

type TaskDetailDrawerProps = {
  isOpen: boolean;
  task: TaskRecord | null;
  onClose: () => void;
};

export function TaskDetailDrawer({ isOpen, task, onClose }: TaskDetailDrawerProps) {
  if (!isOpen || !task) {
    return null;
  }

  return (
    <aside aria-label="Task details" className="task-drawer" role="complementary">
      <header className="task-drawer__header">
        <h2>{task.title}</h2>
        <button type="button" onClick={onClose}>
          Close
        </button>
      </header>
      <section>
        <h3>Attachments</h3>
        <p>{task.attachmentCount} linked files</p>
      </section>
      <section>
        <h3>Assignment</h3>
        <p>{task.assigneeName ?? 'Unassigned'}</p>
      </section>
      <section>
        <h3>Version</h3>
        <p>{task.versionName ?? 'No version'}</p>
      </section>
      <section>
        <h3>Sync status</h3>
        <p>{task.hasAlert ? 'Action needed' : 'Healthy'}</p>
      </section>
    </aside>
  );
}
```

```tsx
// apps/desktop/src/components/VersionFilterPopover.tsx
type VersionFilterPopoverProps = {
  currentValue: string | null;
  onChange: (value: string | null) => void;
};

const options = ['v1.0', 'v1.1', 'Backlog'];

export function VersionFilterPopover({
  currentValue,
  onChange
}: VersionFilterPopoverProps) {
  return (
    <div className="version-filter">
      <button aria-label="Filter by version" className="toolbar-filters__button" type="button">
        {currentValue ?? 'All versions'}
      </button>
      <div className="version-filter__menu">
        <button type="button" onClick={() => onChange(null)}>
          All versions
        </button>
        {options.map((option) => (
          <button key={option} type="button" onClick={() => onChange(option)}>
            {option}
          </button>
        ))}
      </div>
    </div>
  );
}
```

```tsx
// apps/desktop/src/components/ToolbarFilters.tsx
import { VersionFilterPopover } from './VersionFilterPopover';

type ToolbarFiltersProps = {
  onlyMine: boolean;
  search: string;
  versionFilter: string | null;
  onOnlyMineChange: (value: boolean) => void;
  onSearchChange: (value: string) => void;
  onVersionFilterChange: (value: string | null) => void;
};

export function ToolbarFilters({
  onlyMine,
  search,
  versionFilter,
  onOnlyMineChange,
  onSearchChange,
  onVersionFilterChange
}: ToolbarFiltersProps) {
  return (
    <div className="toolbar-filters">
      <label className="toolbar-filters__switch">
        <input
          aria-label="Only my tasks"
          checked={onlyMine}
          role="switch"
          type="checkbox"
          onChange={(event) => onOnlyMineChange(event.target.checked)}
        />
        <span>Mine</span>
      </label>
      <VersionFilterPopover currentValue={versionFilter} onChange={onVersionFilterChange} />
      <input
        aria-label="Search tasks"
        className="toolbar-filters__search"
        role="searchbox"
        type="search"
        value={search}
        onChange={(event) => onSearchChange(event.target.value)}
      />
    </div>
  );
}
```

```ts
// apps/desktop/src/state/workbenchReducer.ts
type WorkbenchAction =
  | { type: 'draft/setTitle'; value: string }
  | { type: 'task/create'; title: string }
  | { type: 'task/select'; taskId: string }
  | { type: 'task/updateTitle'; taskId: string; title: string }
  | { type: 'filter/setSearch'; value: string }
  | { type: 'filter/toggleOnlyMine'; value: boolean }
  | { type: 'filter/setVersion'; value: string | null }
  | { type: 'drawer/setOpen'; value: boolean };

case 'filter/setVersion':
  return { ...state, versionFilter: action.value };
```

```tsx
// apps/desktop/src/app/AppShell.tsx
import { useMemo, useReducer } from 'react';

import { QuickEntryBar } from '../components/QuickEntryBar';
import { StatusCorner } from '../components/StatusCorner';
import { TaskDetailDrawer } from '../components/TaskDetailDrawer';
import { TaskList } from '../components/TaskList';
import { ToolbarFilters } from '../components/ToolbarFilters';
import { initialWorkbenchState, workbenchReducer } from '../state/workbenchReducer';
import '../styles/tokens.css';
import '../styles/workbench.css';

export function AppShell() {
  const [state, dispatch] = useReducer(workbenchReducer, initialWorkbenchState);

  const visibleTasks = useMemo(() => {
    return state.tasks.filter((task) => {
      const matchesMine = !state.onlyMine || task.assigneeName === 'Me';
      const matchesSearch =
        state.search.length === 0 ||
        task.title.toLowerCase().includes(state.search.toLowerCase());
      const matchesVersion =
        state.versionFilter === null || task.versionName === state.versionFilter;

      return matchesMine && matchesSearch && matchesVersion;
    });
  }, [state.onlyMine, state.search, state.tasks, state.versionFilter]);

  const selectedTask =
    state.tasks.find((task) => task.id === state.selectedTaskId) ?? null;

  return (
    <div className="workbench">
      <header aria-label="Task workbench" className="workbench__topbar">
        <StatusCorner
          channel={state.channel}
          health={state.health}
          workspaceName={state.workspaceName}
        />
        <QuickEntryBar
          value={state.draftTitle}
          onChange={(value) => dispatch({ type: 'draft/setTitle', value })}
          onSubmit={() => {
            if (state.draftTitle.trim().length > 0) {
              dispatch({ type: 'task/create', title: state.draftTitle.trim() });
            }
          }}
        />
        <ToolbarFilters
          onlyMine={state.onlyMine}
          search={state.search}
          versionFilter={state.versionFilter}
          onOnlyMineChange={(value) => dispatch({ type: 'filter/toggleOnlyMine', value })}
          onSearchChange={(value) => dispatch({ type: 'filter/setSearch', value })}
          onVersionFilterChange={(value) => dispatch({ type: 'filter/setVersion', value })}
        />
      </header>
      <main className="workbench__body">
        <TaskList
          selectedTaskId={state.selectedTaskId}
          tasks={visibleTasks}
          onOpenDrawer={() => dispatch({ type: 'drawer/setOpen', value: true })}
          onSelect={(taskId) => dispatch({ type: 'task/select', taskId })}
          onTitleChange={(taskId, title) => dispatch({ type: 'task/updateTitle', taskId, title })}
        />
        <TaskDetailDrawer
          isOpen={state.drawerOpen}
          task={selectedTask}
          onClose={() => dispatch({ type: 'drawer/setOpen', value: false })}
        />
      </main>
    </div>
  );
}
```

- [ ] **Step 4: Run the drawer test and full UI smoke tests**

Run:

```bash
pnpm --filter @tasklist/desktop test -- --run src/components/TaskDetailDrawer.test.tsx src/components/TaskList.test.tsx src/app/AppShell.test.tsx
```

Expected: `PASS`

- [ ] **Step 5: Commit the deep-edit surfaces**

```bash
git add apps/desktop/src/components apps/desktop/src/app/AppShell.tsx apps/desktop/src/state/workbenchReducer.ts apps/desktop/src/styles/workbench.css
git commit -m "feat: add task drawer and version filter"
```

### Task 6: Add Status Hover Details, Keyboard Shortcuts, And Final Interaction Coverage

**Files:**
- Create: `apps/desktop/src/app/WorkbenchInteractions.test.tsx`
- Modify: `apps/desktop/src/components/StatusCorner.tsx`
- Modify: `apps/desktop/src/components/StatusCorner.test.tsx`
- Modify: `apps/desktop/src/app/AppShell.tsx`
- Modify: `apps/desktop/src/styles/workbench.css`

- [ ] **Step 1: Write interaction tests for hover status details and the `N` shortcut**

```tsx
// apps/desktop/src/app/WorkbenchInteractions.test.tsx
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { AppShell } from './AppShell';

describe('Workbench interactions', () => {
  it('shows the status hover panel from the workspace corner', async () => {
    render(<AppShell />);

    fireEvent.mouseEnter(screen.getByRole('button', { name: 'Workspace context' }));

    expect(screen.getByText('Pending mutations')).toBeInTheDocument();
    expect(screen.getByText('Last sync')).toBeInTheDocument();
  });

  it('focuses quick entry when the user presses N outside edit mode', () => {
    render(<AppShell />);

    fireEvent.keyDown(window, { key: 'n' });

    expect(screen.getByLabelText('Quick entry')).toHaveFocus();
  });
});
```

```tsx
// apps/desktop/src/components/StatusCorner.test.tsx
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { StatusCorner } from './StatusCorner';

describe('StatusCorner', () => {
  it('renders sync detail content on hover', () => {
    render(<StatusCorner channel="LAN" health="warning" workspaceName="Design Lab" />);

    fireEvent.mouseEnter(screen.getByRole('button', { name: 'Workspace context' }));

    expect(screen.getByText('Pending mutations')).toBeInTheDocument();
    expect(screen.getByText('Connection')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run the interaction tests and verify they fail because hover detail and shortcut handling are missing**

Run:

```bash
pnpm --filter @tasklist/desktop test -- --run src/components/StatusCorner.test.tsx src/app/WorkbenchInteractions.test.tsx
```

Expected: `FAIL` because the hover panel content and keyboard shortcut handling are not implemented

- [ ] **Step 3: Implement hover detail content and global shortcut wiring**

```tsx
// apps/desktop/src/components/StatusCorner.tsx
import { useState } from 'react';

type StatusCornerProps = {
  workspaceName: string;
  channel: 'LOCAL' | 'LAN' | 'CLOUD';
  health: 'healthy' | 'warning' | 'error';
};

export function StatusCorner({ workspaceName, channel, health }: StatusCornerProps) {
  const [open, setOpen] = useState(false);

  return (
    <div
      className={`status-corner-wrapper status-corner-wrapper--${health}`}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        aria-label="Workspace context"
        className={`status-corner status-corner--${health}`}
        type="button"
      >
        <span className="status-corner__workspace">{workspaceName}</span>
        <span className="status-corner__channel">{channel}</span>
        <span aria-hidden="true" className="status-corner__dot" />
      </button>
      {open ? (
        <section className="status-hover-card">
          <p>Last sync</p>
          <strong>09:41</strong>
          <p>Pending mutations</p>
          <strong>0</strong>
          <p>Connection</p>
          <strong>{channel}</strong>
        </section>
      ) : null}
    </div>
  );
}
```

```tsx
// apps/desktop/src/app/AppShell.tsx
import { useEffect, useMemo, useReducer, useRef } from 'react';

// inside AppShell
const quickEntryRef = useRef<HTMLInputElement | null>(null);

useEffect(() => {
  function onKeyDown(event: KeyboardEvent) {
    const target = event.target as HTMLElement | null;
    const isEditable =
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target?.isContentEditable === true;

    if (!isEditable && event.key.toLowerCase() === 'n') {
      event.preventDefault();
      quickEntryRef.current?.focus();
    }
  }

  window.addEventListener('keydown', onKeyDown);
  return () => window.removeEventListener('keydown', onKeyDown);
}, []);
```

```tsx
// apps/desktop/src/components/QuickEntryBar.tsx
import { forwardRef } from 'react';

type QuickEntryBarProps = {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
};

export const QuickEntryBar = forwardRef<HTMLInputElement, QuickEntryBarProps>(
  function QuickEntryBar({ value, onChange, onSubmit }, ref) {
    return (
      <form
        className="quick-entry"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        <input
          ref={ref}
          aria-label="Quick entry"
          className="quick-entry__input"
          placeholder="Add a task and press Enter"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      </form>
    );
  }
);
```

And update the `QuickEntryBar` call site:

```tsx
<QuickEntryBar
  ref={quickEntryRef}
  value={state.draftTitle}
  onChange={(value) => dispatch({ type: 'draft/setTitle', value })}
  onSubmit={() => {
    if (state.draftTitle.trim().length > 0) {
      dispatch({ type: 'task/create', title: state.draftTitle.trim() });
    }
  }}
/>
```

- [ ] **Step 4: Run the full test suite and a production build**

Run:

```bash
pnpm --filter @tasklist/desktop test -- --run
pnpm --filter @tasklist/desktop build
```

Expected:

- all Vitest specs `PASS`
- production build completes successfully

- [ ] **Step 5: Commit the final interaction polish**

```bash
git add apps/desktop/src
git commit -m "feat: finish task workbench interactions"
```

## Self-Review

### Spec Coverage

- `左上状态角标`: covered by Task 2 and Task 6
- `顶部快速输入条`: covered by Task 2, Task 3, and Task 6
- `顶部右侧轻筛选区`: covered by Task 2 and Task 5
- `主任务流列表`: covered by Task 4
- `右侧详情抽屉`: covered by Task 5
- `轻选中 / 快编辑 / 深展开`: covered by Task 4 and Task 5
- `只看我的任务 / 版本筛选 / 搜索`: covered by Task 3 and Task 5
- `异常状态分层反馈`: covered by Task 4, Task 5, and Task 6
- `N` 快捷键和 hover 状态详情: covered by Task 6

### Placeholder Scan

- No `TBD`
- No `TODO`
- No “implement later”
- No undefined “write tests for the above” steps

### Type Consistency

- `TaskRecord`, `WorkbenchState`, `SyncChannel`, and `SyncHealth` are defined once in `src/domain/types.ts`
- reducer action names stay consistent across later tasks
- `QuickEntryBar`, `TaskList`, `TaskDetailDrawer`, and `StatusCorner` props match their call sites in later tasks
