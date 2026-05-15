import { useState } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { TaskRecord } from "@tasklist/core";

import { createDesktopDatabase, createMemorySqlExecutor } from "../lib/database";
import { useWorkbenchController } from "./useWorkbenchController";

type SyncResult = {
  tasks: Array<TaskRecord & { dirty: boolean; lastSyncedAt: string | null }>;
  syncState: {
    workspaceId: string;
    lastCursor: string | null;
    lastSyncAt: string | null;
    lastSyncError: string | null;
    lastSuccessfulChannel: "LOCAL" | "LAN" | "CLOUD" | null;
  };
};

function ControllerHarness(props: {
  database: ReturnType<typeof createDesktopDatabase>;
  renameTaskId?: string;
  syncWorkspace: (workspaceId: string) => Promise<SyncResult>;
}) {
  const controller = useWorkbenchController({
    workspaceId: "ws-desktop",
    workspaceName: "设计实验室",
    database: props.database,
    syncWorkspace: props.syncWorkspace,
    now: () => "2026-05-14T14:00:00.000Z"
  });

  return (
    <div>
      <span>{controller.state.channel}</span>
      <span>{controller.state.syncLabel}</span>
      <button onClick={() => void controller.actions.createTask("编写同步说明")}>
        Create
      </button>
      <button
        onClick={() => {
          if (props.renameTaskId) {
            void controller.actions.updateTaskTitle(props.renameTaskId, "已重命名任务");
          }
        }}
      >
        Rename
      </button>
      {controller.state.tasks.map((task) => (
        <p key={task.id}>{task.title}</p>
      ))}
    </div>
  );
}

function createDeferred<T>() {
  let resolvePromise: (value: T) => void = () => undefined;
  let rejectPromise: (reason?: unknown) => void = () => undefined;
  const promise = new Promise<T>((resolve, reject) => {
    resolvePromise = resolve;
    rejectPromise = reject;
  });

  return {
    promise,
    resolve: resolvePromise,
    reject: rejectPromise
  };
}

async function settleSync(
  database: ReturnType<typeof createDesktopDatabase>,
  cursor: string,
  channel: SyncResult["syncState"]["lastSuccessfulChannel"] = "CLOUD"
): Promise<SyncResult> {
  const dirtyTasks = await database.listDirtyTasks("ws-desktop");

  if (dirtyTasks.length > 0) {
    await database.markTasksSynced(
      dirtyTasks.map((task) => task.id),
      "2026-05-14T14:01:00.000Z"
    );
  }

  return {
    tasks: await database.listTasks("ws-desktop"),
    syncState: {
      workspaceId: "ws-desktop",
      lastCursor: cursor,
      lastSyncAt: "2026-05-14T14:01:00.000Z",
      lastSyncError: null,
      lastSuccessfulChannel: channel
    }
  };
}

describe("useWorkbenchController", () => {
  it("hydrates from local SQLite-backed tasks before Cloud sync finishes", async () => {
    const database = createDesktopDatabase(createMemorySqlExecutor());
    await database.initialize();
    await database.upsertTask(
      {
        id: "task-1",
        workspaceId: "ws-desktop",
        title: "本地首条任务",
        priority: "C",
        status: "todo",
        pinned: false,
        sortIndex: 10,
        assigneeId: "me",
        assigneeName: "当前账号",
        versionId: null,
        versionName: null,
        attachmentCount: 0,
        hasAlert: false,
        updatedAt: "2026-05-14T14:00:00.000Z"
      },
      { dirty: false, lastSyncedAt: null }
    );

    render(
      <ControllerHarness
        database={database}
        syncWorkspace={vi.fn().mockResolvedValue({
          tasks: await database.listTasks("ws-desktop"),
          syncState: {
            workspaceId: "ws-desktop",
            lastCursor: "ws-desktop:1",
            lastSyncAt: "2026-05-14T14:01:00.000Z",
            lastSyncError: null,
            lastSuccessfulChannel: "CLOUD"
          }
        })}
      />
    );

    expect(await screen.findByText("本地首条任务")).toBeInTheDocument();
  });

  it("shows LAN channel and the online label after a successful LAN sync", async () => {
    const database = createDesktopDatabase(createMemorySqlExecutor());
    await database.initialize();

    render(
      <ControllerHarness
        database={database}
        syncWorkspace={vi
          .fn()
          .mockImplementation(async () => settleSync(database, "ws-desktop:1", "LAN"))}
      />
    );

    await screen.findByText("局域网在线");
    expect(screen.getByText("LAN")).toBeInTheDocument();
  });

  it("persists create and rename actions through the database layer", async () => {
    const database = createDesktopDatabase(createMemorySqlExecutor());
    await database.initialize();
    await database.upsertTask(
      {
        id: "task-1",
        workspaceId: "ws-desktop",
        title: "已有任务",
        priority: "C",
        status: "todo",
        pinned: false,
        sortIndex: 10,
        assigneeId: "me",
        assigneeName: "当前账号",
        versionId: null,
        versionName: null,
        attachmentCount: 0,
        hasAlert: false,
        updatedAt: "2026-05-14T14:00:00.000Z"
      },
      { dirty: false, lastSyncedAt: null }
    );
    const syncWorkspace = vi.fn().mockResolvedValue({
      tasks: await database.listTasks("ws-desktop"),
      syncState: {
        workspaceId: "ws-desktop",
        lastCursor: "ws-desktop:1",
        lastSyncAt: "2026-05-14T14:01:00.000Z",
        lastSyncError: null,
        lastSuccessfulChannel: "CLOUD"
      }
    });

    render(
      <ControllerHarness
        database={database}
        renameTaskId="task-1"
        syncWorkspace={syncWorkspace}
      />
    );

    await screen.findByText("已同步");

    fireEvent.click(screen.getByRole("button", { name: "Create" }));
    await screen.findByText("编写同步说明");

    const [createdTask] = await database.listTasks("ws-desktop");
    expect(createdTask?.dirty).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "Rename" }));

    await waitFor(async () => {
      const renamedTask = (await database.listTasks("ws-desktop")).find(
        (task) => task.id === "task-1"
      );
      expect(renamedTask?.title).toBe("已重命名任务");
    });
  });

  it("queues a follow-up sync instead of running concurrent syncs for rapid mutations", async () => {
    const database = createDesktopDatabase(createMemorySqlExecutor());
    await database.initialize();
    await database.upsertTask(
      {
        id: "task-1",
        workspaceId: "ws-desktop",
        title: "已有任务",
        priority: "C",
        status: "todo",
        pinned: false,
        sortIndex: 10,
        assigneeId: "me",
        assigneeName: "当前账号",
        versionId: null,
        versionName: null,
        attachmentCount: 0,
        hasAlert: false,
        updatedAt: "2026-05-14T14:00:00.000Z"
      },
      { dirty: false, lastSyncedAt: null }
    );

    const deferredSync = createDeferred<SyncResult>();
    const syncWorkspace = vi
      .fn()
      .mockImplementationOnce(async () => settleSync(database, "ws-desktop:1", "LAN"))
      .mockImplementationOnce(() => deferredSync.promise)
      .mockImplementationOnce(async () => settleSync(database, "ws-desktop:3", "LAN"));

    render(
      <ControllerHarness
        database={database}
        renameTaskId="task-1"
        syncWorkspace={syncWorkspace}
      />
    );

    await screen.findByText("局域网在线");
    expect(screen.getByText("LAN")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Create" }));

    await waitFor(() => {
      expect(syncWorkspace).toHaveBeenCalledTimes(2);
    });
    expect(screen.getByText("同步中")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Rename" }));

    await waitFor(() => {
      expect(screen.getByText("已重命名任务")).toBeInTheDocument();
    });
    expect(syncWorkspace).toHaveBeenCalledTimes(2);

    deferredSync.resolve(await settleSync(database, "ws-desktop:2", "LAN"));

    await waitFor(() => {
      expect(syncWorkspace).toHaveBeenCalledTimes(3);
    });
    await screen.findByText("局域网在线");

    await waitFor(async () => {
      expect(await database.listDirtyTasks("ws-desktop")).toHaveLength(0);
    });
  });

  it("keeps dirty local changes and shows offline pending state when a mutation sync fails", async () => {
    const database = createDesktopDatabase(createMemorySqlExecutor());
    await database.initialize();
    const syncWorkspace = vi
      .fn()
      .mockImplementationOnce(async () => settleSync(database, "ws-desktop:1"))
      .mockRejectedValueOnce(new Error("offline"));

    render(
      <ControllerHarness
        database={database}
        syncWorkspace={syncWorkspace}
      />
    );

    await screen.findByText("已同步");

    fireEvent.click(screen.getByRole("button", { name: "Create" }));
    await screen.findByText("编写同步说明");

    await waitFor(() => {
      expect(screen.getByText("离线待同步")).toBeInTheDocument();
    });

    await waitFor(async () => {
      const dirtyTasks = await database.listDirtyTasks("ws-desktop");
      expect(dirtyTasks).toHaveLength(1);
      expect(dirtyTasks[0]?.title).toBe("编写同步说明");
    });
  });

  it("runs startup sync only once even if the component re-renders", async () => {
    const database = createDesktopDatabase(createMemorySqlExecutor());
    await database.initialize();
    const syncWorkspace = vi.fn().mockResolvedValue({
      tasks: [],
      syncState: {
        workspaceId: "ws-desktop",
        lastCursor: "ws-desktop:1",
        lastSyncAt: "2026-05-14T14:01:00.000Z",
        lastSyncError: null,
        lastSuccessfulChannel: "CLOUD"
      }
    });

    function Parent() {
      const [tick, setTick] = useState(0);

      return (
        <div>
          <button onClick={() => setTick((value) => value + 1)}>Rerender</button>
          <span>{tick}</span>
          <ControllerHarness
            database={database}
            syncWorkspace={syncWorkspace}
          />
        </div>
      );
    }

    render(<Parent />);
    await screen.findByText("已同步");

    fireEvent.click(screen.getByRole("button", { name: "Rerender" }));

    await waitFor(() => {
      expect(syncWorkspace).toHaveBeenCalledTimes(1);
    });
  });
});
