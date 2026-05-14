export type TaskStatus = "todo" | "in_progress" | "done";

export type TaskPriority = "low" | "medium" | "high";

export interface TaskRecord {
  id: string;
  workspaceId: string;
  title: string;
  priority: TaskPriority;
  status: TaskStatus;
  pinned: boolean;
  sortIndex: number;
  assigneeId: string;
  assigneeName: string;
  versionId: string;
  versionName: string;
  attachmentCount: number;
  hasAlert: boolean;
  updatedAt: string;
}

export type TaskRecordUpsert = TaskRecord;

export interface TaskFilter {
  workspaceId?: string;
  onlyMine?: boolean;
  search?: string;
  versionId?: string;
  currentAssigneeId?: string;
}

export function filterTasks(tasks: TaskRecord[], filter: TaskFilter): TaskRecord[] {
  const normalizedSearch = filter.search?.trim().toLocaleLowerCase();

  return tasks.filter((task) => {
    if (filter.workspaceId && task.workspaceId !== filter.workspaceId) {
      return false;
    }

    if (filter.versionId && task.versionId !== filter.versionId) {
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

    const searchableFields = [task.title, task.assigneeName, task.versionName]
      .join(" ")
      .toLocaleLowerCase();

    if (!searchableFields.includes(normalizedSearch)) {
      return false;
    }

    return true;
  });
}
