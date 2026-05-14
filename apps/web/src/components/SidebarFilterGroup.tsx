import type {
  QuickFilterId,
  QuickFilterOption
} from "../state/useWebWorkbenchController";

interface SidebarFilterGroupProps {
  activeFilter: QuickFilterId;
  filters: QuickFilterOption[];
  onChange: (filterId: QuickFilterId) => void;
}

export function SidebarFilterGroup({
  activeFilter,
  filters,
  onChange
}: SidebarFilterGroupProps) {
  return (
    <section className="sidebar-section" aria-labelledby="quick-filters-heading">
      <div className="sidebar-section__heading-row">
        <h2 id="quick-filters-heading" className="sidebar-section__heading">
          Quick filters
        </h2>
      </div>

      <div className="filter-group" role="radiogroup" aria-label="Quick filters">
        {filters.map((filter) => (
          <button
            key={filter.id}
            type="button"
            role="radio"
            aria-checked={filter.id === activeFilter}
            className={`filter-chip ${
              filter.id === activeFilter ? "filter-chip--active" : ""
            }`}
            onClick={() => onChange(filter.id)}
          >
            <span>{filter.label}</span>
            <span className="filter-chip__count">{filter.count}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

