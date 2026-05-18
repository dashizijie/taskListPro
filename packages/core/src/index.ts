export const TASK_PRIORITIES = ["S", "A", "B", "C"] as const;

export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export const TASK_STATUSES = ["todo", "doing", "done", "accepted"] as const;

export type TaskStatus = (typeof TASK_STATUSES)[number];

export const ASSIGNMENT_TARGET_KINDS = ["self", "member", "device"] as const;

export type AssignmentTargetKind = (typeof ASSIGNMENT_TARGET_KINDS)[number];

export const ASSIGNMENT_TARGET_SOURCES = ["cloud", "lan"] as const;

export type AssignmentTargetSource = (typeof ASSIGNMENT_TARGET_SOURCES)[number];

export const WORKSPACE_ROLES = ["admin", "member", "viewer"] as const;

export type WorkspaceRole = (typeof WORKSPACE_ROLES)[number];

export const TASK_ATTACHMENT_SOURCES = ["local", "upload", "cloud"] as const;

export type TaskAttachmentSource = (typeof TASK_ATTACHMENT_SOURCES)[number];

export const workspaceRoleLabels: Record<WorkspaceRole, string> = {
  admin: "管理员",
  member: "成员",
  viewer: "只读"
};

export function isWorkspaceRole(value: unknown): value is WorkspaceRole {
  return typeof value === "string" && WORKSPACE_ROLES.includes(value as WorkspaceRole);
}

export interface WorkspaceSummary {
  id: string;
  name: string;
  createdByName: string;
  adminSecretHash: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceVersion {
  id: string;
  workspaceId: string;
  name: string;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TaskAttachment {
  id: string;
  workspaceId: string;
  taskId: string;
  name: string;
  fileName: string;
  mimeType: string;
  size: number;
  available: boolean;
  sourceType: TaskAttachmentSource;
  storageId: string;
  previewUrl: string | null;
  downloadUrl: string | null;
  checksum: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export function isWorkspaceSummary(value: unknown): value is WorkspaceSummary {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    typeof value.createdByName === "string" &&
    (typeof value.adminSecretHash === "string" || value.adminSecretHash === null) &&
    typeof value.createdAt === "string" &&
    typeof value.updatedAt === "string"
  );
}

export function isWorkspaceVersion(value: unknown): value is WorkspaceVersion {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.id === "string" &&
    typeof value.workspaceId === "string" &&
    typeof value.name === "string" &&
    (typeof value.archivedAt === "string" || value.archivedAt === null) &&
    typeof value.createdAt === "string" &&
    typeof value.updatedAt === "string"
  );
}

export function isTaskAttachment(value: unknown): value is TaskAttachment {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.id === "string" &&
    typeof value.workspaceId === "string" &&
    typeof value.taskId === "string" &&
    typeof value.name === "string" &&
    typeof value.fileName === "string" &&
    typeof value.mimeType === "string" &&
    typeof value.size === "number" &&
    Number.isInteger(value.size) &&
    value.size >= 0 &&
    typeof value.available === "boolean" &&
    typeof value.sourceType === "string" &&
    TASK_ATTACHMENT_SOURCES.includes(value.sourceType as TaskAttachmentSource) &&
    typeof value.storageId === "string" &&
    (typeof value.previewUrl === "string" || value.previewUrl === null) &&
    (typeof value.downloadUrl === "string" || value.downloadUrl === null) &&
    (typeof value.checksum === "string" || value.checksum === null) &&
    typeof value.createdAt === "string" &&
    typeof value.updatedAt === "string" &&
    (typeof value.deletedAt === "string" || value.deletedAt === null)
  );
}

export interface AssignmentTarget {
  id: string;
  workspaceId: string;
  name: string;
  kind: AssignmentTargetKind;
  source: AssignmentTargetSource;
  clientType: string | null;
  online: boolean;
  lastSeenAt: string | null;
  isCurrent: boolean;
  sortOrder: number;
}

export interface TaskRecord {
  id: string;
  workspaceId: string;
  title: string;
  priority: TaskPriority;
  status: TaskStatus;
  pinned: boolean;
  sortIndex: number;
  assigneeId: string | null;
  assigneeName: string | null;
  versionId: string | null;
  versionName: string | null;
  attachmentCount: number;
  hasAlert: boolean;
  updatedAt: string;
}

export type TaskRecordUpsert = TaskRecord;

export interface TaskFilter {
  onlyMine: boolean;
  search: string;
  versionId: string | null;
  currentAssigneeId: string | null;
}

export const CURRENT_ACCOUNT_DISPLAY_NAME = "当前账号";

export function formatAssigneeName(value: string | null): string {
  if (!value) {
    return "未分配";
  }

  // Historical/compat display values that should not stand out as "self".
  if (value === "Me" || value === "You" || value === "我") {
    return CURRENT_ACCOUNT_DISPLAY_NAME;
  }

  return value;
}

export function filterTasks(tasks: TaskRecord[], filter: TaskFilter): TaskRecord[] {
  const normalizedSearch = filter.search.trim().toLocaleLowerCase();

  return tasks.filter((task) => {
    if (filter.versionId !== null && task.versionId !== filter.versionId) {
      return false;
    }

    if (filter.onlyMine) {
      if (!filter.currentAssigneeId) {
        return false;
      }

      if (task.assigneeId !== filter.currentAssigneeId) {
        return false;
      }
    }

    if (!normalizedSearch) {
      return true;
    }

    return task.title.toLocaleLowerCase().includes(normalizedSearch);
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
