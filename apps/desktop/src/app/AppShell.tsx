import { filterTasks } from "@tasklist/core";
import { useEffect, useMemo, useRef, useState } from "react";

import { QuickEntryBar } from "../components/QuickEntryBar";
import { StatusCorner } from "../components/StatusCorner";
import { TaskDetailDrawer } from "../components/TaskDetailDrawer";
import { TaskList } from "../components/TaskList";
import { ToolbarFilters } from "../components/ToolbarFilters";
import {
  createDesktopDatabase,
  createLazySqlExecutor,
  createMemorySqlExecutor,
  openTauriSqlExecutor
} from "../lib/database";
import { createAssignmentDirectoryClient } from "../lib/assignmentDirectoryClient";
import { createAssignmentDirectoryRepository } from "../lib/assignmentDirectoryRepository";
import {
  createTaskAttachment,
  fetchTaskAttachments
} from "../lib/attachmentClient";
import { createSyncEngine } from "../lib/syncEngine";
import { resolveDesktopTransport } from "../lib/syncTransport";
import { useWorkbenchController } from "../state/useWorkbenchController";
import type { TaskAttachment } from "@tasklist/core";
import "../styles/tokens.css";
import "../styles/workbench.css";

const isTestEnvironment = typeof process !== "undefined" && process.env.NODE_ENV === "test";
const desktopSyncTransport = resolveDesktopTransport({
  channel: getDesktopSyncTransportMode(),
  cloudBaseUrl: getDesktopSyncBaseUrl("VITE_DESKTOP_CLOUD_BASE_URL", "http://localhost:3000"),
  lanBaseUrl: getDesktopSyncBaseUrl("VITE_DESKTOP_LAN_BASE_URL", "http://127.0.0.1:4010")
});
const assignmentDirectoryTransportMode = getDesktopSyncTransportMode();
const assignmentDirectoryBaseUrl =
  assignmentDirectoryTransportMode === "lan"
    ? getDesktopSyncBaseUrl("VITE_DESKTOP_LAN_BASE_URL", "http://127.0.0.1:4010")
    : getDesktopSyncBaseUrl("VITE_DESKTOP_CLOUD_BASE_URL", "http://localhost:3000");
const database = createDesktopDatabase(
  isTestEnvironment
    ? createMemorySqlExecutor()
    : createLazySqlExecutor(openTauriSqlExecutor)
);
const syncEngine = createSyncEngine({
  database,
  transport: desktopSyncTransport,
  now: () => new Date().toISOString()
});
const assignmentDirectoryClient = createAssignmentDirectoryClient({
  baseUrl: assignmentDirectoryBaseUrl,
  source: assignmentDirectoryTransportMode === "lan" ? "lan" : "cloud"
});
const assignmentDirectoryRepository = createAssignmentDirectoryRepository({
  database,
  fetchTargets: (workspaceId) => assignmentDirectoryClient.fetchTargets(workspaceId)
});
const getNow = () => new Date().toISOString();
const syncWorkspace = (workspaceId: string) => syncEngine.syncWorkspace(workspaceId);
const AUTO_SYNC_INTERVAL_MS = isTestEnvironment ? undefined : 30_000;

function getDesktopSyncTransportMode(): "cloud" | "lan" {
  return import.meta.env.VITE_DESKTOP_SYNC_TRANSPORT === "lan" ? "lan" : "cloud";
}

function getDesktopSyncBaseUrl(
  envKey: "VITE_DESKTOP_CLOUD_BASE_URL" | "VITE_DESKTOP_LAN_BASE_URL",
  fallback: string
): string {
  return import.meta.env[envKey] ?? fallback;
}

export function AppShell() {
  const controller = useWorkbenchController({
    workspaceId: "ws-desktop",
    workspaceName: "设计实验室",
    database,
    syncWorkspace,
    assignmentDirectoryRepository,
    now: getNow,
    ...(AUTO_SYNC_INTERVAL_MS === undefined
      ? {}
      : { autoSyncIntervalMs: AUTO_SYNC_INTERVAL_MS })
  });
  const quickEntryRef = useRef<HTMLInputElement | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [onlyMine, setOnlyMine] = useState(false);
  const [search, setSearch] = useState("");
  const [versionFilter, setVersionFilter] = useState<string | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedTaskAttachments, setSelectedTaskAttachments] = useState<TaskAttachment[]>([]);
  const [attachmentState, setAttachmentState] =
    useState<"idle" | "loading" | "ready" | "error">("idle");
  const [attachmentMessage, setAttachmentMessage] = useState<string | null>(null);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && drawerOpen) {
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

      const dialogOpen =
        drawerOpen || document.querySelector('[role="dialog"]') !== null;

      if (dialogOpen) {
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
  }, [drawerOpen]);

  const state = controller.state;
  const currentAssigneeId =
    state.assignmentTargets.find((target) => target.isCurrent)?.id ?? "me";

  const visibleTasks = useMemo(() => {
    return filterTasks(state.tasks, {
      onlyMine,
      search,
      versionId: null,
      currentAssigneeId
    }).filter((task) => versionFilter === null || task.versionName === versionFilter);
  }, [currentAssigneeId, onlyMine, search, state.tasks, versionFilter]);
  const selectedTask =
    state.tasks.find((task) => task.id === selectedTaskId) ?? null;

  useEffect(() => {
    if (!selectedTaskId && state.tasks.length > 0) {
      setSelectedTaskId(state.tasks[0]?.id ?? null);
    }
  }, [selectedTaskId, state.tasks]);

  useEffect(() => {
    let cancelled = false;

    async function loadAttachments() {
      if (!drawerOpen || !selectedTask) {
        setSelectedTaskAttachments([]);
        setAttachmentState("idle");
        setAttachmentMessage(null);
        return;
      }

      setAttachmentState("loading");
      setAttachmentMessage(null);

      try {
        const attachments = await fetchTaskAttachments(
          selectedTask.workspaceId,
          selectedTask.id
        );

        if (cancelled) {
          return;
        }

        setSelectedTaskAttachments(attachments);
        setAttachmentState("ready");
      } catch {
        if (cancelled) {
          return;
        }

        setSelectedTaskAttachments([]);
        setAttachmentState("error");
        setAttachmentMessage("附件列表暂不可用");
      }
    }

    void loadAttachments();

    return () => {
      cancelled = true;
    };
  }, [drawerOpen, selectedTask]);

  async function handleAttachFile(file: File) {
    if (!selectedTask) {
      return;
    }

    setAttachmentState("loading");
    setAttachmentMessage(null);

    try {
      const attachment = await createTaskAttachment(
        selectedTask.workspaceId,
        selectedTask.id,
        file
      );
      const nextAttachments = [
        ...selectedTaskAttachments.filter((item) => item.id !== attachment.id),
        attachment
      ];

      setSelectedTaskAttachments(nextAttachments);
      setAttachmentState("ready");
      setAttachmentMessage("附件已同步");
      await controller.actions.updateTaskAttachmentCount(
        selectedTask.id,
        nextAttachments.filter((item) => item.deletedAt === null).length
      );
    } catch {
      setAttachmentState("error");
      setAttachmentMessage("附件上传失败，请重试");
    }
  }

  return (
    <div className="workbench">
      <header aria-label="任务工作台" className="workbench__topbar">
        <StatusCorner
          workspaceName={state.workspaceName}
          channel={state.channel}
          health={state.health}
          syncLabel={state.syncLabel}
          syncDetails={state.syncDetails}
          lanHostStatus={state.lanHostStatus}
        />
        <QuickEntryBar
          ref={quickEntryRef}
          value={draftTitle}
          onChange={setDraftTitle}
          onSubmit={() => {
            const title = draftTitle.trim();

            if (title.length > 0) {
              void controller.actions.createTask(title);
              setDraftTitle("");
            }
          }}
        />
        <ToolbarFilters
          onlyMine={onlyMine}
          search={search}
          versionFilter={versionFilter}
          onOnlyMineChange={setOnlyMine}
          onSearchChange={setSearch}
          onVersionFilterChange={setVersionFilter}
        />
      </header>

      <main className="workbench__body">
        <TaskList
          selectedTaskId={selectedTaskId}
          tasks={visibleTasks}
          onOpenDrawer={() => setDrawerOpen(true)}
          onSelect={(taskId) => setSelectedTaskId(taskId)}
          onTitleChange={(taskId, title) => {
            void controller.actions.updateTaskTitle(taskId, title);
          }}
          assignmentTargets={state.assignmentTargets}
          assignmentDirectoryState={state.assignmentDirectoryState}
          onAssignTask={(taskId, target) => {
            void controller.actions.assignTask(taskId, target);
          }}
          onClearTaskAssignee={(taskId) => {
            void controller.actions.clearTaskAssignee(taskId);
          }}
        />
        <TaskDetailDrawer
          attachmentMessage={attachmentMessage}
          attachments={selectedTaskAttachments}
          attachmentState={attachmentState}
          isOpen={drawerOpen}
          onAttachFile={(file) => {
            void handleAttachFile(file);
          }}
          task={selectedTask}
          onClose={() => setDrawerOpen(false)}
        />
      </main>
    </div>
  );
}
