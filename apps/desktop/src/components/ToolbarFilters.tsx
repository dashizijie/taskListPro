import { VersionFilterPopover } from "./VersionFilterPopover";

interface ToolbarFiltersProps {
  onlyMine: boolean;
  search: string;
  versionFilter: string | null;
  onOnlyMineChange: (value: boolean) => void;
  onSearchChange: (value: string) => void;
  onVersionFilterChange: (value: string | null) => void;
}

export function ToolbarFilters({
  onlyMine,
  search,
  versionFilter,
  onOnlyMineChange,
  onSearchChange,
  onVersionFilterChange
}: ToolbarFiltersProps) {
  return (
    <div className="toolbar-filters">
      <label className="toolbar-filters__switch">
        <input
          type="checkbox"
          role="switch"
          aria-label="只看我的任务"
          checked={onlyMine}
          onChange={(event) => onOnlyMineChange(event.target.checked)}
        />
        <span>只看我的</span>
      </label>

      <VersionFilterPopover
        currentValue={versionFilter}
        onChange={onVersionFilterChange}
      />

      <input
        type="search"
        role="searchbox"
        aria-label="搜索任务"
        className="toolbar-filters__search"
        placeholder="搜索任务"
        value={search}
        onChange={(event) => onSearchChange(event.target.value)}
      />
    </div>
  );
}
