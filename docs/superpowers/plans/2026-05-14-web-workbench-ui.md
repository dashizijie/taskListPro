# Web Workbench UI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the browser-specific TaskList workbench UI described in the approved Web spec: a three-column React + TypeScript + Vite task workspace that reuses shared task and sync contracts, loads task snapshots from the cloud service, supports browsing filters, and keeps details visible while the user organizes tasks.

**Architecture:** This plan adds a dedicated `apps/web` application to the shared monorepo. The web app consumes `packages/core` for task filtering rules and `packages/sync` for HTTP sync contracts, loads snapshots from the Node.js cloud service, stores view preferences in browser `localStorage`, and renders a distinct Web-only three-column UI that does not reuse the Desktop single-column shell.

**Tech Stack:** `pnpm` workspace, React, TypeScript, Vite, Vitest, Testing Library, shared `@tasklist/core`, shared `@tasklist/sync`, browser `fetch`, browser `localStorage`

---

## Prerequisites

This plan assumes the shared monorepo foundation from [2026-05-14-task-workbench-stack-aligned.md](/Users/hlw/Documents/taskListPro/taskListPro/docs/superpowers/plans/2026-05-14-task-workbench-stack-aligned.md) is in place for:

- workspace root manifests
- `packages/core`
- `packages/sync`
- `services/cloud`

If those pieces do not exist yet, execute `Task 1` and `Task 2` from that plan first. This Web plan is intentionally additive and should not duplicate the shared foundation.

## Planned File Structure

- Create: `apps/web/package.json`
- Create: `apps/web/index.html`
- Create: `apps/web/tsconfig.json`
- Create: `apps/web/vite.config.ts`
- Create: `apps/web/src/main.tsx`
- Create: `apps/web/src/App.tsx`
- Create: `apps/web/src/app/WebWorkbench.tsx`
- Create: `apps/web/src/app/WebWorkbench.test.tsx`
- Create: `apps/web/src/app/WebWorkbenchInteractions.test.tsx`
- Create: `apps/web/src/components/WorkbenchTopbar.tsx`
- Create: `apps/web/src/components/WorkbenchSidebar.tsx`
- Create: `apps/web/src/components/SidebarFilterGroup.tsx`
- Create: `apps/web/src/components/SidebarVersionList.tsx`
- Create: `apps/web/src/components/TaskListHeader.tsx`
- Create: `apps/web/src/components/TaskList.tsx`
- Create: `apps/web/src/components/TaskRow.tsx`
- Create: `apps/web/src/components/TaskDetailPanel.tsx`
- Create: `apps/web/src/components/TaskAttachmentSection.tsx`
- Create: `apps/web/src/components/SyncStatusIndicator.tsx`
- Create: `apps/web/src/components/EmptyDetailState.tsx`
- Create: `apps/web/src/lib/cloudApi.ts`
- Create: `apps/web/src/lib/cloudApi.test.ts`
- Create: `apps/web/src/lib/workspacePrefs.ts`
- Create: `apps/web/src/lib/workspacePrefs.test.ts`
- Create: `apps/web/src/state/useWebWorkbenchController.ts`
- Create: `apps/web/src/test/setup.ts`
- Create: `apps/web/src/styles/global.css`
- Create: `apps/web/src/styles/tokens.css`
- Create: `apps/web/src/styles/workbench.css`

## Delivery Scope For This Plan

This pass builds:

- a dedicated `apps/web` browser workbench
- three-column layout
- cloud snapshot loading
- browser-side filter persistence
- list browsing and task selection
- right-side detail panel
- topbar sync indicator
- inline “new task” composer in the list header

This pass does not build:

- member administration pages
- version governance pages
- LAN runtime transport
- browser-side attachment upload backend

### Task 1: Bootstrap The Web App And Smoke-Test The Three-Column Shell

**Files:**
- Create: `apps/web/package.json`
- Create: `apps/web/index.html`
- Create: `apps/web/tsconfig.json`
- Create: `apps/web/vite.config.ts`
- Create: `apps/web/src/main.tsx`
- Create: `apps/web/src/App.tsx`
- Create: `apps/web/src/app/WebWorkbench.tsx`
- Create: `apps/web/src/app/WebWorkbench.test.tsx`
- Create: `apps/web/src/test/setup.ts`
- Create: `apps/web/src/styles/global.css`

- [ ] **Step 1: Create the `apps/web` package and Vite scaffolding**

```bash
pnpm create vite apps/web --template react-ts
```

```json
// apps/web/package.json
{
  "name": "@tasklist/web",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc -p tsconfig.json && vite build",
    "test": "vitest"
  },
  "dependencies": {
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "@tasklist/core": "workspace:*",
    "@tasklist/sync": "workspace:*"
  },
  "devDependencies": {
    "@testing-library/jest-dom": "^6.4.8",
    "@testing-library/react": "^16.0.1",
    "@types/react": "^18.3.3",
    "@types/react-dom": "^18.3.0",
    "@vitejs/plugin-react": "^4.3.1",
    "typescript": "^5.5.4",
    "vite": "^5.4.8",
    "vitest": "^2.0.5"
  }
}
```

```json
// apps/web/tsconfig.json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "types": ["vitest/globals"]
  },
  "include": ["src"]
}
```

```ts
// apps/web/vite.config.ts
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

- [ ] **Step 2: Add a failing shell test for the browser workbench skeleton**

```tsx
// apps/web/src/app/WebWorkbench.test.tsx
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { WebWorkbench } from './WebWorkbench';

describe('WebWorkbench', () => {
  it('renders the browser workbench frame', () => {
    render(<WebWorkbench />);

    expect(screen.getByRole('banner', { name: 'Web task workbench' })).toBeInTheDocument();
    expect(screen.getByRole('complementary', { name: 'Task filters' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Task list' })).toBeInTheDocument();
    expect(screen.getByRole('complementary', { name: 'Task details' })).toBeInTheDocument();
  });
});
```

```ts
// apps/web/src/test/setup.ts
import '@testing-library/jest-dom/vitest';
```

- [ ] **Step 3: Run the shell test and verify it fails because the workbench shell does not exist yet**

Run:

```bash
pnpm install
pnpm --filter @tasklist/web test -- --run src/app/WebWorkbench.test.tsx
```

Expected: `FAIL` because `WebWorkbench` is not implemented

- [ ] **Step 4: Replace the Vite starter with a minimal three-column shell**

```tsx
// apps/web/src/main.tsx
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
// apps/web/src/App.tsx
import { WebWorkbench } from './app/WebWorkbench';

export default function App() {
  return <WebWorkbench />;
}
```

```tsx
// apps/web/src/app/WebWorkbench.tsx
export function WebWorkbench() {
  return (
    <div className="web-workbench">
      <header aria-label="Web task workbench" className="web-workbench__topbar">
        <h1>Task workbench</h1>
      </header>
      <div className="web-workbench__body">
        <aside aria-label="Task filters" className="web-workbench__sidebar" />
        <section aria-label="Task list" className="web-workbench__list" />
        <aside aria-label="Task details" className="web-workbench__detail" />
      </div>
    </div>
  );
}
```

```css
/* apps/web/src/styles/global.css */
:root {
  color-scheme: light;
  font-family: "IBM Plex Sans", "Segoe UI", sans-serif;
  background: #f2eee7;
  color: #2e312e;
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

.web-workbench {
  min-height: 100vh;
  background: #f2eee7;
}

.web-workbench__topbar {
  border-bottom: 1px solid #ddd4c7;
  padding: 18px 24px;
}

.web-workbench__body {
  display: grid;
  grid-template-columns: 280px minmax(0, 1fr) 360px;
  min-height: calc(100vh - 74px);
}

.web-workbench__sidebar,
.web-workbench__list,
.web-workbench__detail {
  min-height: 100%;
}

.web-workbench__sidebar {
  border-right: 1px solid #e1d9cd;
}

.web-workbench__detail {
  border-left: 1px solid #e1d9cd;
}
```

- [ ] **Step 5: Run the shell test and a production build**

Run:

```bash
pnpm --filter @tasklist/web test -- --run src/app/WebWorkbench.test.tsx
pnpm --filter @tasklist/web build
```

Expected:

- `PASS` for `WebWorkbench.test.tsx`
- Vite build succeeds

- [ ] **Step 6: Commit the web shell**

```bash
git add apps/web
git commit -m "feat: bootstrap web workbench shell"
```

### Task 2: Add The Cloud API Client And Browser Preference Storage

**Files:**
- Create: `apps/web/src/lib/cloudApi.ts`
- Create: `apps/web/src/lib/cloudApi.test.ts`
- Create: `apps/web/src/lib/workspacePrefs.ts`
- Create: `apps/web/src/lib/workspacePrefs.test.ts`

- [ ] **Step 1: Add failing tests for snapshot loading and filter preference persistence**

```ts
// apps/web/src/lib/cloudApi.test.ts
import { describe, expect, it, vi } from 'vitest';

import { fetchWorkspaceSnapshot } from './cloudApi';

describe('fetchWorkspaceSnapshot', () => {
  it('requests the workspace snapshot from the cloud sync service', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ workspaceId: 'ws-1', cursor: null, tasks: [] })
    });

    vi.stubGlobal('fetch', fetchMock);

    const snapshot = await fetchWorkspaceSnapshot('http://localhost:8787', 'ws-1');

    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:8787/api/v1/sync/snapshot/ws-1'
    );
    expect(snapshot.workspaceId).toBe('ws-1');
  });
});
```

```ts
// apps/web/src/lib/workspacePrefs.test.ts
import { describe, expect, it } from 'vitest';

import { loadWorkbenchPrefs, saveWorkbenchPrefs } from './workspacePrefs';

describe('workspacePrefs', () => {
  it('round-trips browser workbench preferences', () => {
    saveWorkbenchPrefs('ws-1', {
      onlyMine: true,
      search: 'sync',
      versionId: 'v1'
    });

    expect(loadWorkbenchPrefs('ws-1')).toEqual({
      onlyMine: true,
      search: 'sync',
      versionId: 'v1'
    });
  });
});
```

- [ ] **Step 2: Run the library tests and verify they fail because the modules do not exist**

Run:

```bash
pnpm --filter @tasklist/web test -- --run src/lib/cloudApi.test.ts src/lib/workspacePrefs.test.ts
```

Expected: `FAIL` because `fetchWorkspaceSnapshot`, `loadWorkbenchPrefs`, and `saveWorkbenchPrefs` are missing

- [ ] **Step 3: Implement the cloud client and localStorage helpers**

```ts
// apps/web/src/lib/cloudApi.ts
import type { TaskRecord } from '@tasklist/core';
import type { SnapshotResponse, SyncEnvelope, UpsertResponse } from '@tasklist/sync';

const defaultBaseUrl = import.meta.env.VITE_CLOUD_BASE_URL ?? 'http://localhost:8787';

export async function fetchWorkspaceSnapshot(
  baseUrl: string = defaultBaseUrl,
  workspaceId: string
): Promise<SnapshotResponse> {
  const response = await fetch(`${baseUrl}/api/v1/sync/snapshot/${workspaceId}`);
  if (!response.ok) {
    throw new Error('snapshot request failed');
  }

  return response.json();
}

export async function pushTaskUpsert(
  baseUrl: string = defaultBaseUrl,
  workspaceId: string,
  task: TaskRecord
): Promise<UpsertResponse> {
  const message: SyncEnvelope = {
    channel: 'cloud',
    action: 'upsert',
    workspaceId,
    entityType: 'task',
    entityId: task.id,
    createdAt: new Date().toISOString(),
    payload: task
  };

  const response = await fetch(`${baseUrl}/api/v1/sync/upsert`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      workspaceId,
      messages: [message]
    })
  });

  if (!response.ok) {
    throw new Error('upsert request failed');
  }

  return response.json();
}
```

```ts
// apps/web/src/lib/workspacePrefs.ts
export type WorkbenchPrefs = {
  onlyMine: boolean;
  search: string;
  versionId: string | null;
};

const defaultPrefs: WorkbenchPrefs = {
  onlyMine: false,
  search: '',
  versionId: null
};

function getKey(workspaceId: string) {
  return `tasklist:web:${workspaceId}:prefs`;
}

export function loadWorkbenchPrefs(workspaceId: string): WorkbenchPrefs {
  const raw = window.localStorage.getItem(getKey(workspaceId));
  if (!raw) {
    return defaultPrefs;
  }

  try {
    return { ...defaultPrefs, ...JSON.parse(raw) };
  } catch {
    return defaultPrefs;
  }
}

export function saveWorkbenchPrefs(workspaceId: string, prefs: WorkbenchPrefs) {
  window.localStorage.setItem(getKey(workspaceId), JSON.stringify(prefs));
}
```

- [ ] **Step 4: Run the library tests**

Run:

```bash
pnpm --filter @tasklist/web test -- --run src/lib/cloudApi.test.ts src/lib/workspacePrefs.test.ts
```

Expected: `PASS`

- [ ] **Step 5: Commit the browser data helpers**

```bash
git add apps/web/src/lib
git commit -m "feat: add web cloud client and preference storage"
```

### Task 3: Build The Three-Column Browser Workbench And Filtered Task Browsing

**Files:**
- Create: `apps/web/src/components/WorkbenchTopbar.tsx`
- Create: `apps/web/src/components/WorkbenchSidebar.tsx`
- Create: `apps/web/src/components/SidebarFilterGroup.tsx`
- Create: `apps/web/src/components/SidebarVersionList.tsx`
- Create: `apps/web/src/components/TaskListHeader.tsx`
- Create: `apps/web/src/components/TaskList.tsx`
- Create: `apps/web/src/components/TaskRow.tsx`
- Create: `apps/web/src/components/SyncStatusIndicator.tsx`
- Create: `apps/web/src/components/EmptyDetailState.tsx`
- Create: `apps/web/src/state/useWebWorkbenchController.ts`
- Create: `apps/web/src/styles/tokens.css`
- Create: `apps/web/src/styles/workbench.css`
- Modify: `apps/web/src/app/WebWorkbench.tsx`
- Modify: `apps/web/src/app/WebWorkbench.test.tsx`

- [ ] **Step 1: Expand the workbench test to cover fetched rows and sidebar filters**

```tsx
// apps/web/src/app/WebWorkbench.test.tsx
import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { WebWorkbench } from './WebWorkbench';

describe('WebWorkbench', () => {
  it('renders fetched tasks and the browser filters', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          workspaceId: 'ws-1',
          cursor: null,
          tasks: [
            {
              id: 'task-1',
              workspaceId: 'ws-1',
              title: 'Ship browser workbench',
              priority: 'S',
              status: 'doing',
              pinned: true,
              sortIndex: 10,
              assigneeId: 'me',
              assigneeName: 'Me',
              versionId: 'v1',
              versionName: 'v1.0',
              attachmentCount: 1,
              hasAlert: false,
              updatedAt: '2026-05-14T10:00:00.000Z'
            }
          ]
        })
      })
    );

    render(<WebWorkbench />);

    expect(screen.getByRole('switch', { name: 'Only my tasks' })).toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: 'Search tasks' })).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Ship browser workbench')).toBeInTheDocument();
    });
  });
});
```

- [ ] **Step 2: Run the workbench test and verify it fails because the controller and components are missing**

Run:

```bash
pnpm --filter @tasklist/web test -- --run src/app/WebWorkbench.test.tsx
```

Expected: `FAIL` because the app does not load tasks or render the sidebar controls

- [ ] **Step 3: Implement the controller and three-column browsing components**

```tsx
// apps/web/src/state/useWebWorkbenchController.ts
import { useEffect, useMemo, useState } from 'react';

import { filterTasks, type TaskRecord } from '@tasklist/core';

import { fetchWorkspaceSnapshot } from '../lib/cloudApi';
import { loadWorkbenchPrefs, saveWorkbenchPrefs } from '../lib/workspacePrefs';

const workspaceId = 'ws-1';
const currentAssigneeId = 'me';

export function useWebWorkbenchController() {
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [onlyMine, setOnlyMine] = useState(false);
  const [search, setSearch] = useState('');
  const [versionId, setVersionId] = useState<string | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [syncLabel, setSyncLabel] = useState('Synced');

  useEffect(() => {
    const prefs = loadWorkbenchPrefs(workspaceId);
    setOnlyMine(prefs.onlyMine);
    setSearch(prefs.search);
    setVersionId(prefs.versionId);

    void (async () => {
      setSyncLabel('Loading');
      const snapshot = await fetchWorkspaceSnapshot(undefined, workspaceId);
      setTasks(snapshot.tasks);
      setSelectedTaskId(snapshot.tasks[0]?.id ?? null);
      setSyncLabel('Synced');
    })().catch(() => {
      setSyncLabel('Sync failed');
    });
  }, []);

  useEffect(() => {
    saveWorkbenchPrefs(workspaceId, { onlyMine, search, versionId });
  }, [onlyMine, search, versionId]);

  const visibleTasks = useMemo(
    () =>
      filterTasks(tasks, {
        onlyMine,
        search,
        versionId,
        currentAssigneeId
      }),
    [tasks, onlyMine, search, versionId]
  );

  return {
    workspaceId,
    tasks,
    visibleTasks,
    onlyMine,
    setOnlyMine,
    search,
    setSearch,
    versionId,
    setVersionId,
    selectedTaskId,
    setSelectedTaskId,
    selectedTask: tasks.find((task) => task.id === selectedTaskId) ?? null,
    syncLabel
  };
}
```

```tsx
// apps/web/src/components/SyncStatusIndicator.tsx
type SyncStatusIndicatorProps = {
  label: string;
};

export function SyncStatusIndicator({ label }: SyncStatusIndicatorProps) {
  return (
    <button aria-label="Sync status" className="sync-status-indicator" type="button">
      {label}
    </button>
  );
}
```

```tsx
// apps/web/src/components/WorkbenchTopbar.tsx
import { SyncStatusIndicator } from './SyncStatusIndicator';

type WorkbenchTopbarProps = {
  workspaceName: string;
  syncLabel: string;
  onNewTask: () => void;
};

export function WorkbenchTopbar({
  workspaceName,
  syncLabel,
  onNewTask
}: WorkbenchTopbarProps) {
  return (
    <header aria-label="Web task workbench" className="workbench-topbar">
      <div>
        <strong>{workspaceName}</strong>
        <span className="workbench-topbar__page-label">Task workbench</span>
      </div>
      <div className="workbench-topbar__actions">
        <SyncStatusIndicator label={syncLabel} />
        <button type="button" onClick={onNewTask}>
          New task
        </button>
      </div>
    </header>
  );
}
```

```tsx
// apps/web/src/components/SidebarFilterGroup.tsx
type FilterEntry = {
  key: string;
  label: string;
  active: boolean;
  onSelect: () => void;
};

type SidebarFilterGroupProps = {
  entries: FilterEntry[];
};

export function SidebarFilterGroup({ entries }: SidebarFilterGroupProps) {
  return (
    <nav className="sidebar-filter-group">
      {entries.map((entry) => (
        <button
          key={entry.key}
          className={entry.active ? 'sidebar-filter-group__item sidebar-filter-group__item--active' : 'sidebar-filter-group__item'}
          type="button"
          onClick={entry.onSelect}
        >
          {entry.label}
        </button>
      ))}
    </nav>
  );
}
```

```tsx
// apps/web/src/components/SidebarVersionList.tsx
type SidebarVersionListProps = {
  currentVersionId: string | null;
  versions: Array<{ id: string; name: string }>;
  onSelect: (versionId: string | null) => void;
};

export function SidebarVersionList({
  currentVersionId,
  versions,
  onSelect
}: SidebarVersionListProps) {
  return (
    <section className="sidebar-version-list">
      <h2>Versions</h2>
      <button
        className={currentVersionId === null ? 'sidebar-version-list__item sidebar-version-list__item--active' : 'sidebar-version-list__item'}
        type="button"
        onClick={() => onSelect(null)}
      >
        All versions
      </button>
      {versions.map((version) => (
        <button
          key={version.id}
          className={currentVersionId === version.id ? 'sidebar-version-list__item sidebar-version-list__item--active' : 'sidebar-version-list__item'}
          type="button"
          onClick={() => onSelect(version.id)}
        >
          {version.name}
        </button>
      ))}
    </section>
  );
}
```

```tsx
// apps/web/src/components/WorkbenchSidebar.tsx
import { SidebarFilterGroup } from './SidebarFilterGroup';
import { SidebarVersionList } from './SidebarVersionList';

type WorkbenchSidebarProps = {
  onlyMine: boolean;
  search: string;
  versionId: string | null;
  onOnlyMineChange: (value: boolean) => void;
  onSearchChange: (value: string) => void;
  onVersionChange: (value: string | null) => void;
};

export function WorkbenchSidebar({
  onlyMine,
  search,
  versionId,
  onOnlyMineChange,
  onSearchChange,
  onVersionChange
}: WorkbenchSidebarProps) {
  return (
    <aside aria-label="Task filters" className="workbench-sidebar">
      <div className="workbench-sidebar__workspace">
        <strong>Design Lab</strong>
        <span>Cloud workspace</span>
      </div>
      <label className="workbench-sidebar__mine-toggle">
        <input
          aria-label="Only my tasks"
          checked={onlyMine}
          role="switch"
          type="checkbox"
          onChange={(event) => onOnlyMineChange(event.target.checked)}
        />
        <span>Only my tasks</span>
      </label>
      <SidebarFilterGroup
        entries={[
          { key: 'all', label: 'All tasks', active: !onlyMine, onSelect: () => onOnlyMineChange(false) },
          { key: 'mine', label: 'Assigned to me', active: onlyMine, onSelect: () => onOnlyMineChange(true) },
          { key: 'todo', label: 'In progress', active: false, onSelect: () => {} },
          { key: 'done', label: 'Completed', active: false, onSelect: () => {} }
        ]}
      />
      <SidebarVersionList
        currentVersionId={versionId}
        versions={[
          { id: 'v1', name: 'v1.0' },
          { id: 'v2', name: 'Backlog' }
        ]}
        onSelect={onVersionChange}
      />
      <input
        aria-label="Search tasks"
        className="workbench-sidebar__search"
        role="searchbox"
        type="search"
        value={search}
        onChange={(event) => onSearchChange(event.target.value)}
      />
    </aside>
  );
}
```

```tsx
// apps/web/src/components/TaskListHeader.tsx
type TaskListHeaderProps = {
  taskCount: number;
  onNewTask: () => void;
};

export function TaskListHeader({ taskCount, onNewTask }: TaskListHeaderProps) {
  return (
    <div className="task-list-header">
      <div>
        <h2>Visible tasks</h2>
        <span>{taskCount} tasks</span>
      </div>
      <button type="button" onClick={onNewTask}>
        New task
      </button>
    </div>
  );
}
```

```tsx
// apps/web/src/components/TaskRow.tsx
import type { TaskRecord } from '@tasklist/core';

type TaskRowProps = {
  isSelected: boolean;
  task: TaskRecord;
  onSelect: (taskId: string) => void;
};

export function TaskRow({ isSelected, task, onSelect }: TaskRowProps) {
  return (
    <button
      className={isSelected ? 'task-row task-row--selected' : 'task-row'}
      type="button"
      onClick={() => onSelect(task.id)}
    >
      <span className={`task-row__priority task-row__priority--${task.priority.toLowerCase()}`} />
      <span className="task-row__copy">
        <strong>{task.title}</strong>
        <small>{task.hasAlert ? 'Needs attention' : task.versionName ?? 'No version'}</small>
      </span>
      <span className="task-row__status">{task.status}</span>
      <span className="task-row__assignee">{task.assigneeName ?? 'Unassigned'}</span>
      <span className="task-row__attachments">{task.attachmentCount} files</span>
      <span className="task-row__updated">{task.updatedAt.slice(0, 10)}</span>
    </button>
  );
}
```

```tsx
// apps/web/src/components/TaskList.tsx
import type { TaskRecord } from '@tasklist/core';

import { TaskListHeader } from './TaskListHeader';
import { TaskRow } from './TaskRow';

type TaskListProps = {
  selectedTaskId: string | null;
  tasks: TaskRecord[];
  onNewTask: () => void;
  onSelect: (taskId: string) => void;
};

export function TaskList({
  selectedTaskId,
  tasks,
  onNewTask,
  onSelect
}: TaskListProps) {
  return (
    <section aria-label="Task list" className="task-list">
      <TaskListHeader taskCount={tasks.length} onNewTask={onNewTask} />
      <div className="task-list__rows">
        {tasks.map((task) => (
          <TaskRow
            key={task.id}
            isSelected={task.id === selectedTaskId}
            task={task}
            onSelect={onSelect}
          />
        ))}
      </div>
    </section>
  );
}
```

```tsx
// apps/web/src/components/EmptyDetailState.tsx
export function EmptyDetailState() {
  return (
    <div className="empty-detail-state">
      <h2>Select a task to inspect details</h2>
      <p>The right column stays visible so you can browse and organize without losing context.</p>
    </div>
  );
}
```

```css
/* apps/web/src/styles/tokens.css */
:root {
  --wb-canvas: #f3efe8;
  --wb-panel: #fbf8f2;
  --wb-panel-soft: #f6f1ea;
  --wb-border: #dfd5c8;
  --wb-border-strong: #d0c4b5;
  --wb-text: #2f312f;
  --wb-text-soft: #746e66;
  --wb-accent: #5a7698;
  --wb-selection: #ebe2d6;
  --wb-shadow: 0 1px 2px rgba(70, 53, 31, 0.06);
}
```

```css
/* apps/web/src/styles/workbench.css */
.web-workbench {
  min-height: 100vh;
  background: var(--wb-canvas);
  color: var(--wb-text);
}

.workbench-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 18px 24px;
  border-bottom: 1px solid var(--wb-border);
  background: rgba(251, 248, 242, 0.88);
  backdrop-filter: blur(12px);
}

.web-workbench__body {
  display: grid;
  grid-template-columns: 280px minmax(0, 1fr) 360px;
  min-height: calc(100vh - 77px);
}

.workbench-sidebar,
.task-list,
.empty-detail-state {
  padding: 20px;
}

.workbench-sidebar {
  border-right: 1px solid var(--wb-border);
  background: var(--wb-panel-soft);
}

.task-list {
  background: var(--wb-panel);
}

.task-row {
  width: 100%;
  display: grid;
  grid-template-columns: 10px minmax(0, 1.8fr) auto auto auto auto;
  align-items: center;
  gap: 12px;
  border: 1px solid transparent;
  border-bottom-color: var(--wb-border);
  background: transparent;
  padding: 14px 12px;
  text-align: left;
}

.task-row--selected {
  background: var(--wb-selection);
  border-color: var(--wb-border-strong);
}
```

```tsx
// apps/web/src/app/WebWorkbench.tsx
import '../styles/tokens.css';
import '../styles/workbench.css';

import { EmptyDetailState } from '../components/EmptyDetailState';
import { TaskList } from '../components/TaskList';
import { WorkbenchSidebar } from '../components/WorkbenchSidebar';
import { WorkbenchTopbar } from '../components/WorkbenchTopbar';
import { useWebWorkbenchController } from '../state/useWebWorkbenchController';

export function WebWorkbench() {
  const controller = useWebWorkbenchController();

  return (
    <div className="web-workbench">
      <WorkbenchTopbar
        workspaceName="Design Lab"
        syncLabel={controller.syncLabel}
        onNewTask={() => {}}
      />
      <div className="web-workbench__body">
        <WorkbenchSidebar
          onlyMine={controller.onlyMine}
          search={controller.search}
          versionId={controller.versionId}
          onOnlyMineChange={controller.setOnlyMine}
          onSearchChange={controller.setSearch}
          onVersionChange={controller.setVersionId}
        />
        <TaskList
          selectedTaskId={controller.selectedTaskId}
          tasks={controller.visibleTasks}
          onNewTask={() => {}}
          onSelect={controller.setSelectedTaskId}
        />
        <aside aria-label="Task details" className="web-workbench__detail">
          <EmptyDetailState />
        </aside>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Run the workbench test**

Run:

```bash
pnpm --filter @tasklist/web test -- --run src/app/WebWorkbench.test.tsx
```

Expected: `PASS`

- [ ] **Step 5: Commit the browser workbench browsing shell**

```bash
git add apps/web/src
git commit -m "feat: add web browsing workbench shell"
```

### Task 4: Add The Detail Panel, Inline Composer, And Sync Feedback Flow

**Files:**
- Create: `apps/web/src/components/TaskDetailPanel.tsx`
- Create: `apps/web/src/components/TaskAttachmentSection.tsx`
- Modify: `apps/web/src/components/TaskListHeader.tsx`
- Modify: `apps/web/src/components/TaskList.tsx`
- Modify: `apps/web/src/components/WorkbenchTopbar.tsx`
- Modify: `apps/web/src/state/useWebWorkbenchController.ts`
- Modify: `apps/web/src/app/WebWorkbench.tsx`
- Create: `apps/web/src/app/WebWorkbenchInteractions.test.tsx`
- Modify: `apps/web/src/styles/workbench.css`

- [ ] **Step 1: Add failing interaction tests for detail updates and task creation**

```tsx
// apps/web/src/app/WebWorkbenchInteractions.test.tsx
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { WebWorkbench } from './WebWorkbench';

function createFetchSequence() {
  return vi
    .fn()
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        workspaceId: 'ws-1',
        cursor: null,
        tasks: [
          {
            id: 'task-1',
            workspaceId: 'ws-1',
            title: 'Ship browser workbench',
            priority: 'S',
            status: 'doing',
            pinned: true,
            sortIndex: 10,
            assigneeId: 'me',
            assigneeName: 'Me',
            versionId: 'v1',
            versionName: 'v1.0',
            attachmentCount: 2,
            hasAlert: false,
            updatedAt: '2026-05-14T10:00:00.000Z'
          }
        ]
      })
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        accepted: ['task-2'],
        cursor: 'cursor-2'
      })
    });
}

describe('WebWorkbench interactions', () => {
  it('updates the right panel when the selected task changes', async () => {
    vi.stubGlobal('fetch', createFetchSequence());
    render(<WebWorkbench />);

    await waitFor(() => {
      expect(screen.getByText('Ship browser workbench')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Ship browser workbench/i }));

    expect(screen.getByText('Assignment')).toBeInTheDocument();
    expect(screen.getByText('Me')).toBeInTheDocument();
  });

  it('creates a new task from the list header and shows syncing feedback', async () => {
    vi.stubGlobal('fetch', createFetchSequence());
    render(<WebWorkbench />);

    await waitFor(() => {
      expect(screen.getByText('Ship browser workbench')).toBeInTheDocument();
    });

    fireEvent.click(screen.getAllByRole('button', { name: 'New task' })[0]);
    fireEvent.change(screen.getByLabelText('New task title'), {
      target: { value: 'Draft browser filters copy' }
    });
    fireEvent.submit(screen.getByRole('form', { name: 'New task composer' }));

    await waitFor(() => {
      expect(screen.getByText('Synced')).toBeInTheDocument();
    });

    expect(screen.getByText('Draft browser filters copy')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run the interaction test and verify it fails because the detail panel and create flow are missing**

Run:

```bash
pnpm --filter @tasklist/web test -- --run src/app/WebWorkbenchInteractions.test.tsx
```

Expected: `FAIL` because no detail panel or task composer exists

- [ ] **Step 3: Implement the detail panel, inline composer, and create-sync flow**

```tsx
// apps/web/src/components/TaskAttachmentSection.tsx
type TaskAttachmentSectionProps = {
  attachmentCount: number;
};

export function TaskAttachmentSection({
  attachmentCount
}: TaskAttachmentSectionProps) {
  return (
    <section className="task-attachment-section">
      <h3>Attachments</h3>
      <p>{attachmentCount} linked files</p>
    </section>
  );
}
```

```tsx
// apps/web/src/components/TaskDetailPanel.tsx
import type { TaskRecord } from '@tasklist/core';

import { EmptyDetailState } from './EmptyDetailState';
import { TaskAttachmentSection } from './TaskAttachmentSection';

type TaskDetailPanelProps = {
  task: TaskRecord | null;
};

export function TaskDetailPanel({ task }: TaskDetailPanelProps) {
  if (!task) {
    return <EmptyDetailState />;
  }

  return (
    <aside aria-label="Task details" className="task-detail-panel">
      <header className="task-detail-panel__header">
        <h2>{task.title}</h2>
        <span>{task.status}</span>
      </header>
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
        <p>{task.hasAlert ? 'Needs attention' : 'Healthy'}</p>
      </section>
      <TaskAttachmentSection attachmentCount={task.attachmentCount} />
    </aside>
  );
}
```

```tsx
// apps/web/src/components/TaskListHeader.tsx
type TaskListHeaderProps = {
  composerOpen: boolean;
  composerTitle: string;
  taskCount: number;
  onComposerChange: (value: string) => void;
  onComposerSubmit: () => void;
  onNewTask: () => void;
};

export function TaskListHeader({
  composerOpen,
  composerTitle,
  taskCount,
  onComposerChange,
  onComposerSubmit,
  onNewTask
}: TaskListHeaderProps) {
  return (
    <div className="task-list-header">
      <div>
        <h2>Visible tasks</h2>
        <span>{taskCount} tasks</span>
      </div>
      <button type="button" onClick={onNewTask}>
        New task
      </button>
      {composerOpen ? (
        <form
          aria-label="New task composer"
          className="task-list-header__composer"
          onSubmit={(event) => {
            event.preventDefault();
            onComposerSubmit();
          }}
        >
          <input
            aria-label="New task title"
            value={composerTitle}
            onChange={(event) => onComposerChange(event.target.value)}
          />
        </form>
      ) : null}
    </div>
  );
}
```

```tsx
// apps/web/src/components/TaskList.tsx
import type { TaskRecord } from '@tasklist/core';

import { TaskListHeader } from './TaskListHeader';
import { TaskRow } from './TaskRow';

type TaskListProps = {
  composerOpen: boolean;
  composerTitle: string;
  selectedTaskId: string | null;
  tasks: TaskRecord[];
  onComposerChange: (value: string) => void;
  onComposerSubmit: () => void;
  onNewTask: () => void;
  onSelect: (taskId: string) => void;
};

export function TaskList({
  composerOpen,
  composerTitle,
  selectedTaskId,
  tasks,
  onComposerChange,
  onComposerSubmit,
  onNewTask,
  onSelect
}: TaskListProps) {
  return (
    <section aria-label="Task list" className="task-list">
      <TaskListHeader
        composerOpen={composerOpen}
        composerTitle={composerTitle}
        taskCount={tasks.length}
        onComposerChange={onComposerChange}
        onComposerSubmit={onComposerSubmit}
        onNewTask={onNewTask}
      />
      <div className="task-list__rows">
        {tasks.map((task) => (
          <TaskRow
            key={task.id}
            isSelected={task.id === selectedTaskId}
            task={task}
            onSelect={onSelect}
          />
        ))}
      </div>
    </section>
  );
}
```

```tsx
// apps/web/src/state/useWebWorkbenchController.ts
import { useEffect, useMemo, useState } from 'react';

import { filterTasks, type TaskRecord } from '@tasklist/core';

import { fetchWorkspaceSnapshot, pushTaskUpsert } from '../lib/cloudApi';
import { loadWorkbenchPrefs, saveWorkbenchPrefs } from '../lib/workspacePrefs';

const workspaceId = 'ws-1';
const currentAssigneeId = 'me';

export function useWebWorkbenchController() {
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [onlyMine, setOnlyMine] = useState(false);
  const [search, setSearch] = useState('');
  const [versionId, setVersionId] = useState<string | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [syncLabel, setSyncLabel] = useState('Synced');
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerTitle, setComposerTitle] = useState('');

  useEffect(() => {
    const prefs = loadWorkbenchPrefs(workspaceId);
    setOnlyMine(prefs.onlyMine);
    setSearch(prefs.search);
    setVersionId(prefs.versionId);

    void (async () => {
      setSyncLabel('Loading');
      const snapshot = await fetchWorkspaceSnapshot(undefined, workspaceId);
      setTasks(snapshot.tasks);
      setSelectedTaskId(snapshot.tasks[0]?.id ?? null);
      setSyncLabel('Synced');
    })().catch(() => {
      setSyncLabel('Sync failed');
    });
  }, []);

  useEffect(() => {
    saveWorkbenchPrefs(workspaceId, { onlyMine, search, versionId });
  }, [onlyMine, search, versionId]);

  const visibleTasks = useMemo(
    () =>
      filterTasks(tasks, {
        onlyMine,
        search,
        versionId,
        currentAssigneeId
      }),
    [tasks, onlyMine, search, versionId]
  );

  async function submitComposer() {
    const title = composerTitle.trim();
    if (title.length === 0) {
      return;
    }

    const nextTask: TaskRecord = {
      id: `task-${crypto.randomUUID()}`,
      workspaceId,
      title,
      priority: 'C',
      status: 'todo',
      pinned: false,
      sortIndex: 0,
      assigneeId: currentAssigneeId,
      assigneeName: 'Me',
      versionId,
      versionName: versionId === 'v1' ? 'v1.0' : versionId === 'v2' ? 'Backlog' : null,
      attachmentCount: 0,
      hasAlert: false,
      updatedAt: new Date().toISOString()
    };

    setTasks((current) => [nextTask, ...current]);
    setSelectedTaskId(nextTask.id);
    setComposerTitle('');
    setComposerOpen(false);
    setSyncLabel('Syncing');

    try {
      await pushTaskUpsert(undefined, workspaceId, nextTask);
      setSyncLabel('Synced');
    } catch {
      setSyncLabel('Sync failed');
    }
  }

  return {
    visibleTasks,
    onlyMine,
    setOnlyMine,
    search,
    setSearch,
    versionId,
    setVersionId,
    selectedTaskId,
    setSelectedTaskId,
    selectedTask: tasks.find((task) => task.id === selectedTaskId) ?? null,
    syncLabel,
    composerOpen,
    composerTitle,
    setComposerTitle,
    openComposer: () => setComposerOpen(true),
    submitComposer
  };
}
```

```tsx
// apps/web/src/app/WebWorkbench.tsx
import '../styles/tokens.css';
import '../styles/workbench.css';

import { TaskDetailPanel } from '../components/TaskDetailPanel';
import { TaskList } from '../components/TaskList';
import { WorkbenchSidebar } from '../components/WorkbenchSidebar';
import { WorkbenchTopbar } from '../components/WorkbenchTopbar';
import { useWebWorkbenchController } from '../state/useWebWorkbenchController';

export function WebWorkbench() {
  const controller = useWebWorkbenchController();

  return (
    <div className="web-workbench">
      <WorkbenchTopbar
        workspaceName="Design Lab"
        syncLabel={controller.syncLabel}
        onNewTask={controller.openComposer}
      />
      <div className="web-workbench__body">
        <WorkbenchSidebar
          onlyMine={controller.onlyMine}
          search={controller.search}
          versionId={controller.versionId}
          onOnlyMineChange={controller.setOnlyMine}
          onSearchChange={controller.setSearch}
          onVersionChange={controller.setVersionId}
        />
        <TaskList
          composerOpen={controller.composerOpen}
          composerTitle={controller.composerTitle}
          selectedTaskId={controller.selectedTaskId}
          tasks={controller.visibleTasks}
          onComposerChange={controller.setComposerTitle}
          onComposerSubmit={controller.submitComposer}
          onNewTask={controller.openComposer}
          onSelect={controller.setSelectedTaskId}
        />
        <TaskDetailPanel task={controller.selectedTask} />
      </div>
    </div>
  );
}
```

```css
/* apps/web/src/styles/workbench.css */
.web-workbench__detail,
.task-detail-panel {
  height: 100%;
}

.web-workbench__detail {
  border-left: 1px solid var(--wb-border);
  background: #f8f4ed;
  padding: 20px;
}

.task-list-header {
  display: grid;
  gap: 12px;
  margin-bottom: 16px;
}

.task-list-header__composer input {
  width: 100%;
  border: 1px solid var(--wb-border-strong);
  background: #fffdf8;
  padding: 12px 14px;
}

.task-detail-panel__header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
}

@media (max-width: 1180px) {
  .web-workbench__body {
    grid-template-columns: 240px minmax(0, 1fr);
  }

  .web-workbench__detail {
    grid-column: 1 / -1;
    border-left: 0;
    border-top: 1px solid var(--wb-border);
  }
}
```

- [ ] **Step 4: Run the interaction tests, the web test suite, and a production build**

Run:

```bash
pnpm --filter @tasklist/web test -- --run
pnpm --filter @tasklist/web build
```

Expected:

- all Web Vitest specs `PASS`
- the browser bundle builds successfully

- [ ] **Step 5: Commit the Web detail and create flow**

```bash
git add apps/web/src
git commit -m "feat: finish web workbench interaction flow"
```

## Self-Review

### Spec Coverage

- `顶部全局条`: covered by Task 3 and Task 4
- `左栏浏览与筛选栏`: covered by Task 3
- `中栏任务主列表`: covered by Task 3
- `右栏详情与整理面板`: covered by Task 4
- `三栏浏览台`: covered by Task 1 and Task 3
- `浏览与整理优先`: covered by Task 3 and Task 4
- `Cloud / 同步状态入口`: covered by Task 3 and Task 4
- `Web 新建任务按钮 + 内嵌输入行`: covered by Task 4
- `本地浏览偏好持久化`: covered by Task 2 and Task 3

### Placeholder Scan

- No `TBD`
- No `TODO`
- No “implement later”
- No missing file names or unnamed UI regions

### Type Consistency

- `TaskRecord` comes from `@tasklist/core` in every step
- cloud snapshot and upsert contracts come from `@tasklist/sync`
- browser preference shape lives only in `workspacePrefs.ts`
- the Web UI uses `WebWorkbench`, not Desktop `AppShell`

## Execution Handoff

Plan complete and saved to `docs/superpowers/plans/2026-05-14-web-workbench-ui.md`. Two execution options:

**1. Subagent-Driven (recommended)** - I dispatch a fresh subagent per task, review between tasks, fast iteration

**2. Inline Execution** - Execute tasks in this session using executing-plans, batch execution with checkpoints

Which approach?
