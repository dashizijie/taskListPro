import { useId } from "react";

import {
  type QuickFilterId,
  type QuickFilterOption,
  type VersionOption
} from "../state/useWebWorkbenchController";
import { SidebarFilterGroup } from "./SidebarFilterGroup";
import { SidebarVersionList } from "./SidebarVersionList";

interface WorkbenchSidebarProps {
  onlyMine: boolean;
  search: string;
  quickFilter: QuickFilterId;
  quickFilters: QuickFilterOption[];
  versionId: string | null;
  versionOptions: VersionOption[];
  onOnlyMineChange: (value: boolean) => void;
  onSearchChange: (value: string) => void;
  onQuickFilterChange: (filterId: QuickFilterId) => void;
  onVersionChange: (versionId: string | null) => void;
}

export function WorkbenchSidebar({
  onlyMine,
  search,
  quickFilter,
  quickFilters,
  versionId,
  versionOptions,
  onOnlyMineChange,
  onSearchChange,
  onQuickFilterChange,
  onVersionChange
}: WorkbenchSidebarProps) {
  const searchId = useId();

  return (
    <aside
      className="workbench__sidebar workbench__sidebar--left"
      aria-label="任务筛选"
    >
      <div className="sidebar-section">
        <p className="panel__kicker">筛选条件</p>
        <label className="switch-field" htmlFor="only-my-tasks">
          <span>只看我的任务</span>
          <input
            id="only-my-tasks"
            type="checkbox"
            checked={onlyMine}
            onChange={(event) => onOnlyMineChange(event.target.checked)}
          />
        </label>
      </div>

      <div className="sidebar-section">
        <label className="search-field" htmlFor={searchId}>
          <span className="sidebar-section__heading">搜索任务</span>
          <input
            id={searchId}
            type="search"
            value={search}
            placeholder="搜索任务"
            onChange={(event) => onSearchChange(event.target.value)}
          />
        </label>
      </div>

      <SidebarFilterGroup
        activeFilter={quickFilter}
        filters={quickFilters}
        onChange={onQuickFilterChange}
      />

      <SidebarVersionList
        options={versionOptions}
        selectedVersionId={versionId}
        onChange={onVersionChange}
      />
    </aside>
  );
}
