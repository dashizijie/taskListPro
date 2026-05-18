import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { AssignmentTarget, TaskAttachment, TaskRecord } from "@tasklist/core";

import { TaskDetailPanel } from "./TaskDetailPanel";

function createTask(overrides?: Partial<TaskRecord>): TaskRecord {
  return {
    id: "task-1",
    workspaceId: "ws-web",
    title: "检查分配面板",
    priority: "B",
    status: "todo",
    pinned: false,
    sortIndex: 10,
    assigneeId: null,
    assigneeName: null,
    versionId: null,
    versionName: null,
    attachmentCount: 0,
    hasAlert: false,
    updatedAt: "2026-05-15T08:00:00.000Z",
    ...overrides
  };
}

function createTarget(overrides?: Partial<AssignmentTarget>): AssignmentTarget {
  return {
    id: "user-2",
    workspaceId: "ws-web",
    name: "Mina",
    kind: "member",
    source: "cloud",
    clientType: null,
    online: true,
    lastSeenAt: "2026-05-15T08:10:00.000Z",
    isCurrent: false,
    sortOrder: 20,
    ...overrides
  };
}

function createAttachment(overrides?: Partial<TaskAttachment>): TaskAttachment {
  return {
    id: "attachment-1",
    workspaceId: "ws-web",
    taskId: "task-1",
    name: "需求说明.md",
    fileName: "需求说明.md",
    mimeType: "text/markdown",
    size: 42,
    available: true,
    sourceType: "cloud",
    storageId: "cloud:ws-web:task-1:attachment-1",
    previewUrl: "/preview",
    downloadUrl: "/download",
    checksum: null,
    createdAt: "2026-05-18T08:00:00.000Z",
    updatedAt: "2026-05-18T08:00:00.000Z",
    deletedAt: null,
    ...overrides
  };
}

describe("TaskDetailPanel assignment surface", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("renders assignment actions and directory targets when ready", async () => {
    render(
      <TaskDetailPanel
        task={createTask({ assigneeName: "当前账号", assigneeId: "me" })}
        assignmentTargets={[
          createTarget({
            id: "me",
            name: "当前账号",
            kind: "self",
            clientType: "web-app",
            isCurrent: true,
            sortOrder: 0
          }),
          createTarget()
        ]}
        assignmentState="ready"
        assignmentMessage={null}
        taskDetailsMessage={null}
        assignmentDisabled={false}
        currentUserAssignmentDisabled={false}
        taskDetailsDisabled={false}
        onAssignToCurrentUser={vi.fn()}
        onAssignTask={vi.fn()}
        onClearTaskAssignee={vi.fn()}
        onRetryAssignmentDirectory={vi.fn()}
        onUpdateTaskDetails={vi.fn()}
        onDeleteTask={vi.fn()}
        onMoveTaskToTop={vi.fn()}
      />
    );

    expect(
      await screen.findByRole("button", { name: "分配给当前账号" })
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "取消分配" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Mina" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "当前账号" })).not.toBeInTheDocument();
  });

  it("renders loading and empty directory states", async () => {
    const { rerender } = render(
      <TaskDetailPanel
        task={createTask()}
        assignmentTargets={[]}
        assignmentState="loading"
        assignmentMessage={null}
        taskDetailsMessage={null}
        assignmentDisabled={false}
        currentUserAssignmentDisabled={false}
        taskDetailsDisabled={false}
        onAssignToCurrentUser={vi.fn()}
        onAssignTask={vi.fn()}
        onClearTaskAssignee={vi.fn()}
        onRetryAssignmentDirectory={vi.fn()}
        onUpdateTaskDetails={vi.fn()}
        onDeleteTask={vi.fn()}
        onMoveTaskToTop={vi.fn()}
      />
    );

    expect(await screen.findByText("正在加载可分配对象")).toBeInTheDocument();

    rerender(
      <TaskDetailPanel
        task={createTask()}
        assignmentTargets={[]}
        assignmentState="ready"
        assignmentMessage={null}
        taskDetailsMessage={null}
        assignmentDisabled={false}
        currentUserAssignmentDisabled={false}
        taskDetailsDisabled={false}
        onAssignToCurrentUser={vi.fn()}
        onAssignTask={vi.fn()}
        onClearTaskAssignee={vi.fn()}
        onRetryAssignmentDirectory={vi.fn()}
        onUpdateTaskDetails={vi.fn()}
        onDeleteTask={vi.fn()}
        onMoveTaskToTop={vi.fn()}
      />
    );

    expect(await screen.findByText("当前暂无可分配对象")).toBeInTheDocument();
  });

  it("renders error state copy with retry", async () => {
    const onRetry = vi.fn();

    render(
      <TaskDetailPanel
        task={createTask()}
        assignmentTargets={[]}
        assignmentState="error"
        assignmentMessage="分配更新失败，请重试"
        taskDetailsMessage={null}
        assignmentDisabled={false}
        currentUserAssignmentDisabled={false}
        taskDetailsDisabled={false}
        onAssignToCurrentUser={vi.fn()}
        onAssignTask={vi.fn()}
        onClearTaskAssignee={vi.fn()}
        onRetryAssignmentDirectory={onRetry}
        onUpdateTaskDetails={vi.fn()}
        onDeleteTask={vi.fn()}
        onMoveTaskToTop={vi.fn()}
      />
    );

    expect(await screen.findByText("分配目录暂不可用")).toBeInTheDocument();
    expect(screen.getByText("分配更新失败，请重试")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "重试" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("keeps preserved directory targets visible when refresh enters error state", async () => {
    render(
      <TaskDetailPanel
        task={createTask()}
        assignmentTargets={[createTarget()]}
        assignmentState="error"
        assignmentMessage={null}
        taskDetailsMessage={null}
        assignmentDisabled={false}
        currentUserAssignmentDisabled={false}
        taskDetailsDisabled={false}
        onAssignToCurrentUser={vi.fn()}
        onAssignTask={vi.fn()}
        onClearTaskAssignee={vi.fn()}
        onRetryAssignmentDirectory={vi.fn()}
        onUpdateTaskDetails={vi.fn()}
        onDeleteTask={vi.fn()}
        onMoveTaskToTop={vi.fn()}
      />
    );

    expect((await screen.findAllByText("分配目录暂不可用")).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("button", { name: "Mina" }).length).toBeGreaterThan(0);
  });

  it("renders quick state actions and sends partial detail updates", async () => {
    const onUpdateTaskDetails = vi.fn();

    render(
      <TaskDetailPanel
        task={createTask()}
        assignmentTargets={[]}
        assignmentState="ready"
        assignmentMessage={null}
        taskDetailsMessage={null}
        assignmentDisabled={false}
        currentUserAssignmentDisabled={false}
        taskDetailsDisabled={false}
        onAssignToCurrentUser={vi.fn()}
        onAssignTask={vi.fn()}
        onClearTaskAssignee={vi.fn()}
        onRetryAssignmentDirectory={vi.fn()}
        onUpdateTaskDetails={onUpdateTaskDetails}
        onDeleteTask={vi.fn()}
        onMoveTaskToTop={vi.fn()}
      />
    );

    fireEvent.click(await screen.findByRole("button", { name: "置顶任务" }));
    fireEvent.click(screen.getByRole("button", { name: "标记告警" }));
    fireEvent.click(screen.getByRole("button", { name: "标记完成" }));

    expect(onUpdateTaskDetails).toHaveBeenNthCalledWith(1, "task-1", {
      pinned: true
    });
    expect(onUpdateTaskDetails).toHaveBeenNthCalledWith(2, "task-1", {
      hasAlert: true
    });
    expect(onUpdateTaskDetails).toHaveBeenNthCalledWith(3, "task-1", {
      status: "done"
    });
  });

  it("renders task detail failure copy in the edit section", async () => {
    render(
      <TaskDetailPanel
        task={createTask()}
        assignmentTargets={[]}
        assignmentState="ready"
        assignmentMessage={null}
        taskDetailsMessage="详情更新失败，请重试"
        assignmentDisabled={false}
        currentUserAssignmentDisabled={false}
        taskDetailsDisabled={false}
        onAssignToCurrentUser={vi.fn()}
        onAssignTask={vi.fn()}
        onClearTaskAssignee={vi.fn()}
        onRetryAssignmentDirectory={vi.fn()}
        onUpdateTaskDetails={vi.fn()}
        onDeleteTask={vi.fn()}
        onMoveTaskToTop={vi.fn()}
      />
    );

    expect(await screen.findByText("详情更新失败，请重试")).toBeInTheDocument();
  });

  it("submits the latest title draft alongside priority and status changes", async () => {
    const onUpdateTaskDetails = vi.fn();

    render(
      <TaskDetailPanel
        task={createTask({ title: "待编辑任务" })}
        assignmentTargets={[]}
        assignmentState="ready"
        assignmentMessage={null}
        taskDetailsMessage={null}
        assignmentDisabled={false}
        currentUserAssignmentDisabled={false}
        taskDetailsDisabled={false}
        onAssignToCurrentUser={vi.fn()}
        onAssignTask={vi.fn()}
        onClearTaskAssignee={vi.fn()}
        onRetryAssignmentDirectory={vi.fn()}
        onUpdateTaskDetails={onUpdateTaskDetails}
        onDeleteTask={vi.fn()}
        onMoveTaskToTop={vi.fn()}
      />
    );

    fireEvent.change(await screen.findByLabelText("任务标题"), {
      target: {
        value: "已编辑任务"
      }
    });
    fireEvent.change(screen.getByRole("combobox", { name: "任务优先级" }), {
      target: {
        value: "S"
      }
    });
    fireEvent.change(screen.getByRole("combobox", { name: "任务状态" }), {
      target: {
        value: "doing"
      }
    });
    fireEvent.click(screen.getByRole("button", { name: "保存详情" }));

    expect(onUpdateTaskDetails).toHaveBeenCalledWith("task-1", {
      title: "已编辑任务",
      priority: "S",
      status: "doing"
    });
  });

  it("keeps an active title draft when the selected task refreshes in the background", async () => {
    const { rerender } = render(
      <TaskDetailPanel
        task={createTask({ title: "远端标题 A" })}
        assignmentTargets={[]}
        assignmentState="ready"
        assignmentMessage={null}
        taskDetailsMessage={null}
        assignmentDisabled={false}
        currentUserAssignmentDisabled={false}
        taskDetailsDisabled={false}
        onAssignToCurrentUser={vi.fn()}
        onAssignTask={vi.fn()}
        onClearTaskAssignee={vi.fn()}
        onRetryAssignmentDirectory={vi.fn()}
        onUpdateTaskDetails={vi.fn()}
        onDeleteTask={vi.fn()}
        onMoveTaskToTop={vi.fn()}
      />
    );

    const titleInput = await screen.findByLabelText("任务标题");
    fireEvent.change(titleInput, {
      target: {
        value: "我正在输入的标题"
      }
    });

    rerender(
      <TaskDetailPanel
        task={createTask({
          title: "远端标题 B",
          updatedAt: "2026-05-15T08:01:00.000Z"
        })}
        assignmentTargets={[]}
        assignmentState="ready"
        assignmentMessage={null}
        taskDetailsMessage={null}
        assignmentDisabled={false}
        currentUserAssignmentDisabled={false}
        taskDetailsDisabled={false}
        onAssignToCurrentUser={vi.fn()}
        onAssignTask={vi.fn()}
        onClearTaskAssignee={vi.fn()}
        onRetryAssignmentDirectory={vi.fn()}
        onUpdateTaskDetails={vi.fn()}
        onDeleteTask={vi.fn()}
        onMoveTaskToTop={vi.fn()}
      />
    );

    expect(screen.getByLabelText("任务标题")).toHaveValue("我正在输入的标题");
    expect(screen.getByText("这条任务有远端更新，保存前请留意。")).toBeInTheDocument();
  });

  it("confirms before deleting the selected task", async () => {
    const onDeleteTask = vi.fn();
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);

    render(
      <TaskDetailPanel
        task={createTask()}
        assignmentTargets={[]}
        assignmentState="ready"
        assignmentMessage={null}
        taskDetailsMessage={null}
        assignmentDisabled={false}
        currentUserAssignmentDisabled={false}
        taskDetailsDisabled={false}
        onAssignToCurrentUser={vi.fn()}
        onAssignTask={vi.fn()}
        onClearTaskAssignee={vi.fn()}
        onRetryAssignmentDirectory={vi.fn()}
        onUpdateTaskDetails={vi.fn()}
        onDeleteTask={onDeleteTask}
        onMoveTaskToTop={vi.fn()}
      />
    );

    fireEvent.click(await screen.findByRole("button", { name: "删除任务" }));

    expect(confirmSpy).toHaveBeenCalledWith("确认删除这条任务？");
    expect(onDeleteTask).toHaveBeenCalledWith("task-1");

    confirmSpy.mockRestore();
  });

  it("calls move-to-top from the quick action strip", async () => {
    const onMoveTaskToTop = vi.fn();

    render(
      <TaskDetailPanel
        task={createTask()}
        assignmentTargets={[]}
        assignmentState="ready"
        assignmentMessage={null}
        taskDetailsMessage={null}
        assignmentDisabled={false}
        currentUserAssignmentDisabled={false}
        taskDetailsDisabled={false}
        onAssignToCurrentUser={vi.fn()}
        onAssignTask={vi.fn()}
        onClearTaskAssignee={vi.fn()}
        onRetryAssignmentDirectory={vi.fn()}
        onUpdateTaskDetails={vi.fn()}
        onDeleteTask={vi.fn()}
        onMoveTaskToTop={onMoveTaskToTop}
      />
    );

    fireEvent.click(await screen.findByRole("button", { name: "移到顶部" }));

    expect(onMoveTaskToTop).toHaveBeenCalledWith("task-1");
  });

  it("adds a supported attachment to the task details", async () => {
    const onUpdateTaskDetails = vi.fn();

    render(
      <TaskDetailPanel
        task={createTask()}
        assignmentTargets={[]}
        assignmentState="ready"
        assignmentMessage={null}
        taskDetailsMessage={null}
        assignmentDisabled={false}
        currentUserAssignmentDisabled={false}
        taskDetailsDisabled={false}
        onAssignToCurrentUser={vi.fn()}
        onAssignTask={vi.fn()}
        onClearTaskAssignee={vi.fn()}
        onRetryAssignmentDirectory={vi.fn()}
        onUpdateTaskDetails={onUpdateTaskDetails}
        onDeleteTask={vi.fn()}
        onMoveTaskToTop={vi.fn()}
      />
    );

    const attachmentInput = await screen.findByLabelText("添加附件");
    const file = new File(["hello"], "需求说明.txt", { type: "text/plain" });

    fireEvent.change(attachmentInput, {
      target: {
        files: [file]
      }
    });

    expect(screen.getByText("附件已添加到任务")).toBeInTheDocument();
    expect(screen.getByText("已选择：需求说明.txt")).toBeInTheDocument();
    expect(onUpdateTaskDetails).toHaveBeenCalledWith("task-1", {
      attachmentCount: 1
    });
  });

  it("renders synced attachments and deletes an attachment record", async () => {
    const onDeleteTaskAttachment = vi.fn();

    render(
      <TaskDetailPanel
        task={createTask({ attachmentCount: 1 })}
        assignmentTargets={[]}
        assignmentState="ready"
        attachmentState="attachments-ready"
        attachmentMessage="附件已同步"
        selectedTaskAttachments={[createAttachment()]}
        assignmentMessage={null}
        taskDetailsMessage={null}
        assignmentDisabled={false}
        currentUserAssignmentDisabled={false}
        taskDetailsDisabled={false}
        onAssignToCurrentUser={vi.fn()}
        onAssignTask={vi.fn()}
        onClearTaskAssignee={vi.fn()}
        onRetryAssignmentDirectory={vi.fn()}
        onUpdateTaskDetails={vi.fn()}
        onDeleteTaskAttachment={onDeleteTaskAttachment}
        onDeleteTask={vi.fn()}
        onMoveTaskToTop={vi.fn()}
      />
    );

    expect(screen.getByText("需求说明.md")).toBeInTheDocument();
    expect(screen.getByText(/42 B/)).toBeInTheDocument();
    expect(screen.getByText("附件已同步")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "预览 需求说明.md" })).toHaveAttribute(
      "href",
      "/preview"
    );
    expect(screen.getByRole("link", { name: "下载 需求说明.md" })).toHaveAttribute(
      "href",
      "/download"
    );

    fireEvent.click(screen.getByRole("button", { name: "删除附件 需求说明.md" }));

    expect(onDeleteTaskAttachment).toHaveBeenCalledWith("task-1", "attachment-1");
  });

  it("renders inline previews for synced image and PDF attachments", async () => {
    render(
      <TaskDetailPanel
        task={createTask({ attachmentCount: 2 })}
        assignmentTargets={[]}
        assignmentState="ready"
        attachmentState="attachments-ready"
        selectedTaskAttachments={[
          createAttachment({
            id: "attachment-image",
            name: "截图.png",
            fileName: "截图.png",
            mimeType: "image/png",
            previewUrl: "/preview-image",
            downloadUrl: "/download-image"
          }),
          createAttachment({
            id: "attachment-pdf",
            name: "需求说明.pdf",
            fileName: "需求说明.pdf",
            mimeType: "application/pdf",
            previewUrl: "/preview-pdf",
            downloadUrl: "/download-pdf"
          })
        ]}
        assignmentMessage={null}
        taskDetailsMessage={null}
        assignmentDisabled={false}
        currentUserAssignmentDisabled={false}
        taskDetailsDisabled={false}
        onAssignToCurrentUser={vi.fn()}
        onAssignTask={vi.fn()}
        onClearTaskAssignee={vi.fn()}
        onRetryAssignmentDirectory={vi.fn()}
        onUpdateTaskDetails={vi.fn()}
        onDeleteTaskAttachment={vi.fn()}
        onDeleteTask={vi.fn()}
        onMoveTaskToTop={vi.fn()}
      />
    );

    expect(screen.getByRole("img", { name: "同步附件图片预览：截图.png" })).toHaveAttribute(
      "src",
      "/preview-image"
    );
    expect(screen.getByTitle("同步附件 PDF 预览：需求说明.pdf")).toHaveAttribute(
      "src",
      "/preview-pdf"
    );
  });

  it("loads a synced text attachment preview on demand", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      text: vi.fn().mockResolvedValue("# 需求说明\n第一步：确认同步范围")
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <TaskDetailPanel
        task={createTask({ attachmentCount: 1 })}
        assignmentTargets={[]}
        assignmentState="ready"
        attachmentState="attachments-ready"
        selectedTaskAttachments={[createAttachment()]}
        assignmentMessage={null}
        taskDetailsMessage={null}
        assignmentDisabled={false}
        currentUserAssignmentDisabled={false}
        taskDetailsDisabled={false}
        onAssignToCurrentUser={vi.fn()}
        onAssignTask={vi.fn()}
        onClearTaskAssignee={vi.fn()}
        onRetryAssignmentDirectory={vi.fn()}
        onUpdateTaskDetails={vi.fn()}
        onDeleteTaskAttachment={vi.fn()}
        onDeleteTask={vi.fn()}
        onMoveTaskToTop={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "查看文本预览 需求说明.md" }));

    expect(await screen.findByText("文本预览内容")).toBeInTheDocument();
    expect(screen.getByText(/第一步：确认同步范围/)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith("/preview");
  });

  it("shows an unsupported type message when adding an unsupported attachment", async () => {
    render(
      <TaskDetailPanel
        task={createTask()}
        assignmentTargets={[]}
        assignmentState="ready"
        assignmentMessage={null}
        taskDetailsMessage={null}
        assignmentDisabled={false}
        currentUserAssignmentDisabled={false}
        taskDetailsDisabled={false}
        onAssignToCurrentUser={vi.fn()}
        onAssignTask={vi.fn()}
        onClearTaskAssignee={vi.fn()}
        onRetryAssignmentDirectory={vi.fn()}
        onUpdateTaskDetails={vi.fn()}
        onDeleteTask={vi.fn()}
        onMoveTaskToTop={vi.fn()}
      />
    );

    const attachmentInput = await screen.findByLabelText("添加附件");
    const file = new File(["archive"], "归档包.zip", { type: "application/zip" });

    fireEvent.change(attachmentInput, {
      target: {
        files: [file]
      }
    });

    expect(screen.getByText("暂不支持该附件类型")).toBeInTheDocument();
    expect(screen.getByText("已选择：归档包.zip")).toBeInTheDocument();
    expect(screen.getByText("该类型暂不提供页内预览，请等待下载通道接入。")).toBeInTheDocument();
  });

  it("shows a local text preview when dropping a supported text attachment", async () => {
    render(
      <TaskDetailPanel
        task={createTask()}
        assignmentTargets={[]}
        assignmentState="ready"
        assignmentMessage={null}
        taskDetailsMessage={null}
        assignmentDisabled={false}
        currentUserAssignmentDisabled={false}
        taskDetailsDisabled={false}
        onAssignToCurrentUser={vi.fn()}
        onAssignTask={vi.fn()}
        onClearTaskAssignee={vi.fn()}
        onRetryAssignmentDirectory={vi.fn()}
        onUpdateTaskDetails={vi.fn()}
        onDeleteTask={vi.fn()}
        onMoveTaskToTop={vi.fn()}
      />
    );

    const attachmentDropzone = (await screen.findByText("添加附件")).closest("label");
    const file = new File(["# 同步计划\n第一步：确认任务状态"], "同步计划.md", {
      type: "text/markdown"
    });

    expect(attachmentDropzone).toBeInstanceOf(HTMLLabelElement);

    fireEvent.drop(attachmentDropzone as HTMLLabelElement, {
      dataTransfer: {
        files: [file]
      }
    });

    expect(screen.getByText("附件已添加到任务")).toBeInTheDocument();
    expect(screen.getByText("已选择：同步计划.md")).toBeInTheDocument();
    expect(screen.getByText("预览方式：文本预览")).toBeInTheDocument();
    expect(await screen.findByText("文本预览内容")).toBeInTheDocument();
    expect(screen.getByText(/第一步：确认任务状态/)).toBeInTheDocument();
  });

  it("shows a loading message while reading a local text preview", async () => {
    render(
      <TaskDetailPanel
        task={createTask()}
        assignmentTargets={[]}
        assignmentState="ready"
        assignmentMessage={null}
        taskDetailsMessage={null}
        assignmentDisabled={false}
        currentUserAssignmentDisabled={false}
        taskDetailsDisabled={false}
        onAssignToCurrentUser={vi.fn()}
        onAssignTask={vi.fn()}
        onClearTaskAssignee={vi.fn()}
        onRetryAssignmentDirectory={vi.fn()}
        onUpdateTaskDetails={vi.fn()}
        onDeleteTask={vi.fn()}
        onMoveTaskToTop={vi.fn()}
      />
    );

    const attachmentInput = await screen.findByLabelText("添加附件");
    const file = new File(["慢速内容"], "慢速记录.txt", { type: "text/plain" });
    Object.defineProperty(file, "text", {
      value: vi.fn(() => new Promise<string>(() => {}))
    });

    fireEvent.change(attachmentInput, {
      target: {
        files: [file]
      }
    });

    expect(screen.getByText("正在读取文本预览...")).toBeInTheDocument();
    expect(
      screen.queryByText("文本预览将在文件读取接入后显示。")
    ).not.toBeInTheDocument();
  });

  it("shows a truncation hint for long local text previews", async () => {
    render(
      <TaskDetailPanel
        task={createTask()}
        assignmentTargets={[]}
        assignmentState="ready"
        assignmentMessage={null}
        taskDetailsMessage={null}
        assignmentDisabled={false}
        currentUserAssignmentDisabled={false}
        taskDetailsDisabled={false}
        onAssignToCurrentUser={vi.fn()}
        onAssignTask={vi.fn()}
        onClearTaskAssignee={vi.fn()}
        onRetryAssignmentDirectory={vi.fn()}
        onUpdateTaskDetails={vi.fn()}
        onDeleteTask={vi.fn()}
        onMoveTaskToTop={vi.fn()}
      />
    );

    const attachmentInput = await screen.findByLabelText("添加附件");
    const file = new File([`${"甲".repeat(1000)}尾部内容`], "长记录.txt", {
      type: "text/plain"
    });

    fireEvent.change(attachmentInput, {
      target: {
        files: [file]
      }
    });

    expect(
      await screen.findByText("文本内容较长，已截断显示前 1000 个字符。")
    ).toBeInTheDocument();
    expect(screen.queryByText(/尾部内容/)).not.toBeInTheDocument();
  });

  it("shows the attachment status when pasting a supported file into the selected task", async () => {
    render(
      <TaskDetailPanel
        task={createTask()}
        assignmentTargets={[]}
        assignmentState="ready"
        assignmentMessage={null}
        taskDetailsMessage={null}
        assignmentDisabled={false}
        currentUserAssignmentDisabled={false}
        taskDetailsDisabled={false}
        onAssignToCurrentUser={vi.fn()}
        onAssignTask={vi.fn()}
        onClearTaskAssignee={vi.fn()}
        onRetryAssignmentDirectory={vi.fn()}
        onUpdateTaskDetails={vi.fn()}
        onDeleteTask={vi.fn()}
        onMoveTaskToTop={vi.fn()}
      />
    );

    const file = new File(["image"], "截图.webp", { type: "image/webp" });

    fireEvent.paste(window, {
      clipboardData: {
        files: [file]
      }
    });

    expect(screen.getByText("附件已添加到任务")).toBeInTheDocument();
    expect(screen.getByText("已选择：截图.webp")).toBeInTheDocument();
    expect(screen.getByText("预览方式：图片预览")).toBeInTheDocument();
    expect(screen.getByText("图片预览将在附件上传接入后显示。")).toBeInTheDocument();
  });

  it("shows a local image preview when adding a supported image attachment", async () => {
    const createObjectURL = vi.fn(() => "blob:local-image-preview");
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", {
      ...URL,
      createObjectURL,
      revokeObjectURL
    });

    render(
      <TaskDetailPanel
        task={createTask()}
        assignmentTargets={[]}
        assignmentState="ready"
        assignmentMessage={null}
        taskDetailsMessage={null}
        assignmentDisabled={false}
        currentUserAssignmentDisabled={false}
        taskDetailsDisabled={false}
        onAssignToCurrentUser={vi.fn()}
        onAssignTask={vi.fn()}
        onClearTaskAssignee={vi.fn()}
        onRetryAssignmentDirectory={vi.fn()}
        onUpdateTaskDetails={vi.fn()}
        onDeleteTask={vi.fn()}
        onMoveTaskToTop={vi.fn()}
      />
    );

    const attachmentInput = await screen.findByLabelText("添加附件");
    const file = new File(["image"], "截图.webp", { type: "image/webp" });

    fireEvent.change(attachmentInput, {
      target: {
        files: [file]
      }
    });

    expect(createObjectURL).toHaveBeenCalledWith(file);
    expect(screen.getByText("预览方式：图片预览")).toBeInTheDocument();
    const previewImage = screen.getByRole("img", {
      name: "附件图片预览：截图.webp"
    });
    expect(previewImage).toHaveAttribute("src", "blob:local-image-preview");
    expect(
      screen.queryByText("图片预览将在附件上传接入后显示。")
    ).not.toBeInTheDocument();
  });

  it("shows a local PDF preview when adding a supported PDF attachment", async () => {
    const createObjectURL = vi.fn(() => "blob:local-pdf-preview");
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", {
      ...URL,
      createObjectURL,
      revokeObjectURL
    });

    render(
      <TaskDetailPanel
        task={createTask()}
        assignmentTargets={[]}
        assignmentState="ready"
        assignmentMessage={null}
        taskDetailsMessage={null}
        assignmentDisabled={false}
        currentUserAssignmentDisabled={false}
        taskDetailsDisabled={false}
        onAssignToCurrentUser={vi.fn()}
        onAssignTask={vi.fn()}
        onClearTaskAssignee={vi.fn()}
        onRetryAssignmentDirectory={vi.fn()}
        onUpdateTaskDetails={vi.fn()}
        onDeleteTask={vi.fn()}
        onMoveTaskToTop={vi.fn()}
      />
    );

    const attachmentInput = await screen.findByLabelText("添加附件");
    const file = new File(["pdf"], "需求说明.pdf", { type: "application/pdf" });

    fireEvent.change(attachmentInput, {
      target: {
        files: [file]
      }
    });

    expect(createObjectURL).toHaveBeenCalledWith(file);
    expect(screen.getByText("预览方式：PDF 预览")).toBeInTheDocument();
    const previewFrame = screen.getByTitle("附件 PDF 预览：需求说明.pdf");
    expect(previewFrame).toHaveAttribute("src", "blob:local-pdf-preview");
    expect(
      screen.queryByText("PDF 预览将在附件上传接入后显示。")
    ).not.toBeInTheDocument();
  });

  it("clears the selected attachment preview from the detail panel", async () => {
    const createObjectURL = vi.fn(() => "blob:local-image-preview");
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", {
      ...URL,
      createObjectURL,
      revokeObjectURL
    });

    render(
      <TaskDetailPanel
        task={createTask()}
        assignmentTargets={[]}
        assignmentState="ready"
        assignmentMessage={null}
        taskDetailsMessage={null}
        assignmentDisabled={false}
        currentUserAssignmentDisabled={false}
        taskDetailsDisabled={false}
        onAssignToCurrentUser={vi.fn()}
        onAssignTask={vi.fn()}
        onClearTaskAssignee={vi.fn()}
        onRetryAssignmentDirectory={vi.fn()}
        onUpdateTaskDetails={vi.fn()}
        onDeleteTask={vi.fn()}
        onMoveTaskToTop={vi.fn()}
      />
    );

    const attachmentInput = await screen.findByLabelText("添加附件");
    const file = new File(["image"], "截图.webp", { type: "image/webp" });

    fireEvent.change(attachmentInput, {
      target: {
        files: [file]
      }
    });

    fireEvent.click(screen.getByRole("button", { name: "移除本次选择" }));

    expect(screen.queryByText("已选择：截图.webp")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("img", { name: "附件图片预览：截图.webp" })
    ).not.toBeInTheDocument();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:local-image-preview");
  });

  it("uses a readable fallback name when pasting an unnamed image file", async () => {
    render(
      <TaskDetailPanel
        task={createTask()}
        assignmentTargets={[]}
        assignmentState="ready"
        assignmentMessage={null}
        taskDetailsMessage={null}
        assignmentDisabled={false}
        currentUserAssignmentDisabled={false}
        taskDetailsDisabled={false}
        onAssignToCurrentUser={vi.fn()}
        onAssignTask={vi.fn()}
        onClearTaskAssignee={vi.fn()}
        onRetryAssignmentDirectory={vi.fn()}
        onUpdateTaskDetails={vi.fn()}
        onDeleteTask={vi.fn()}
        onMoveTaskToTop={vi.fn()}
      />
    );

    const file = new File(["image"], "", { type: "image/png" });

    fireEvent.paste(window, {
      clipboardData: {
        files: [file]
      }
    });

    expect(screen.getByText("附件已添加到任务")).toBeInTheDocument();
    expect(screen.getByText("已选择：粘贴图片.png")).toBeInTheDocument();
  });

  it("does not treat files pasted into editable fields as attachments", async () => {
    render(
      <TaskDetailPanel
        task={createTask()}
        assignmentTargets={[]}
        assignmentState="ready"
        assignmentMessage={null}
        taskDetailsMessage={null}
        assignmentDisabled={false}
        currentUserAssignmentDisabled={false}
        taskDetailsDisabled={false}
        onAssignToCurrentUser={vi.fn()}
        onAssignTask={vi.fn()}
        onClearTaskAssignee={vi.fn()}
        onRetryAssignmentDirectory={vi.fn()}
        onUpdateTaskDetails={vi.fn()}
        onDeleteTask={vi.fn()}
        onMoveTaskToTop={vi.fn()}
      />
    );

    const titleInput = await screen.findByDisplayValue("检查分配面板");
    const file = new File(["image"], "编辑区截图.webp", { type: "image/webp" });

    fireEvent.paste(titleInput, {
      clipboardData: {
        files: [file]
      }
    });

    expect(screen.queryByText("附件已添加到任务")).not.toBeInTheDocument();
    expect(screen.queryByText("已选择：编辑区截图.webp")).not.toBeInTheDocument();
  });
});
