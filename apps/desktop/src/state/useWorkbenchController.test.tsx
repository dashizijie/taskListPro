import { useState } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { TaskRecord } from "@tasklist/core";

import { createDesktopDatabase, createMemorySqlExecutor } from "../lib/database";
import { useWorkbenchController } from "./useWorkbenchController";

function ControllerHarness(props: {
  database: ReturnType<typeof createDesktopDatabase>;
  renameTaskId?: string;
  syncWorkspace: (workspaceId: string) => Promise<{
    tasks: Array<TaskRecord & { dirty: boolean; lastSyncedAt: string | null }>;
    syncState: {
      workspaceId: string;
      lastCursor: string | null;
      lastSyncAt: string | null;
      lastSyncError: string | null;
      lastSuccessfulChannel: "LOCAL" | "CLOUD" | null;
    };
  }>;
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
        assigneeName: "我",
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
        assigneeName: "我",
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
