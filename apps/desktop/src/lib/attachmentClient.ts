import { isTaskAttachment, type TaskAttachment } from "@tasklist/core";

const DEFAULT_CLOUD_BASE_URL =
  import.meta.env.VITE_DESKTOP_CLOUD_BASE_URL ?? "http://localhost:3000";

export async function fetchTaskAttachments(
  workspaceId: string,
  taskId: string,
  options?: {
    baseUrl?: string;
    fetchImpl?: typeof fetch;
  }
): Promise<TaskAttachment[]> {
  const baseUrl = options?.baseUrl ?? DEFAULT_CLOUD_BASE_URL;
  const fetchImpl = options?.fetchImpl ?? fetch;
  const response = await fetchImpl(buildAttachmentUrl(baseUrl, workspaceId, taskId), {
    headers: {
      accept: "application/json"
    }
  });

  if (!response.ok) {
    throw new Error(`Attachment list request failed: ${response.status}`);
  }

  const payload = (await response.json()) as {
    attachments?: unknown;
    taskId?: unknown;
    workspaceId?: unknown;
  };

  if (
    payload.workspaceId !== workspaceId ||
    payload.taskId !== taskId ||
    !Array.isArray(payload.attachments) ||
    !payload.attachments.every(isTaskAttachment)
  ) {
    throw new Error("Invalid attachment list response");
  }

  return payload.attachments;
}

export async function createTaskAttachment(
  workspaceId: string,
  taskId: string,
  file: File,
  options?: {
    baseUrl?: string;
    fetchImpl?: typeof fetch;
  }
): Promise<TaskAttachment> {
  const baseUrl = options?.baseUrl ?? DEFAULT_CLOUD_BASE_URL;
  const contentBase64 = await fileToBase64(file);

  return requestAttachment(buildAttachmentUrl(baseUrl, workspaceId, taskId), {
    ...(options?.fetchImpl === undefined ? {} : { fetchImpl: options.fetchImpl }),
    init: {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json"
      },
      body: JSON.stringify({
        name: file.name,
        fileName: file.name,
        mimeType: file.type || "application/octet-stream",
        size: file.size,
        checksum: null,
        contentBase64
      })
    }
  });
}

function buildAttachmentUrl(baseUrl: string, workspaceId: string, taskId: string) {
  return `${baseUrl}/api/v1/workspaces/${encodeURIComponent(
    workspaceId
  )}/tasks/${encodeURIComponent(taskId)}/attachments`;
}

async function requestAttachment(
  url: string,
  options: {
    fetchImpl?: typeof fetch;
    init: RequestInit;
  }
): Promise<TaskAttachment> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const response = await fetchImpl(url, options.init);

  if (!response.ok) {
    throw new Error(`Attachment request failed: ${response.status}`);
  }

  const payload = (await response.json()) as { attachment?: unknown };

  if (!isTaskAttachment(payload.attachment)) {
    throw new Error("Invalid attachment response");
  }

  return payload.attachment;
}

async function fileToBase64(file: File): Promise<string> {
  if (typeof file.arrayBuffer === "function") {
    const bytes = new Uint8Array(await file.arrayBuffer());
    let binary = "";

    for (const byte of bytes) {
      binary += String.fromCharCode(byte);
    }

    return btoa(binary);
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.addEventListener("load", () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      resolve(result.split(",", 2)[1] ?? "");
    });
    reader.addEventListener("error", () => reject(reader.error));
    reader.readAsDataURL(file);
  });
}
