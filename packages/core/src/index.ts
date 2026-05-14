export type TaskStatus = "todo" | "in_progress" | "done";

export type TaskPriority = "low" | "medium" | "high";

export interface Task {
  id: string;
  workspaceId: string;
  title: string;
  description?: string;
  status: TaskStatus;
  priority: TaskPriority;
  tags: string[];
  updatedAt: string;
  completedAt?: string;
}

export type TaskUpsert = Task;

export interface TaskFilter {
  workspaceId?: string;
  statuses?: TaskStatus[];
  priorities?: TaskPriority[];
  tags?: string[];
  searchText?: string;
  includeCompleted?: boolean;
}

export function filterTasks(tasks: Task[], filter: TaskFilter): Task[] {
  const normalizedSearch = filter.searchText?.trim().toLocaleLowerCase();

  return tasks.filter((task) => {
    if (filter.workspaceId && task.workspaceId !== filter.workspaceId) {
      return false;
    }

    if (filter.statuses?.length && !filter.statuses.includes(task.status)) {
      return false;
    }

    if (filter.priorities?.length && !filter.priorities.includes(task.priority)) {
      return false;
    }

    if (filter.tags?.length && !filter.tags.every((tag) => task.tags.includes(tag))) {
      return false;
    }

    if (filter.includeCompleted === false && task.status === "done") {
      return false;
    }

    if (!normalizedSearch) {
      return true;
    }

    const searchableFields = [task.title, task.description ?? "", ...task.tags]
      .join(" ")
      .toLocaleLowerCase();

    return searchableFields.includes(normalizedSearch);
  });
}
