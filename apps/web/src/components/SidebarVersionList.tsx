import type { VersionOption } from "../state/useWebWorkbenchController";

interface SidebarVersionListProps {
  options: VersionOption[];
  selectedVersionId: string | null;
  onChange: (versionId: string | null) => void;
}

export function SidebarVersionList({
  options,
  selectedVersionId,
  onChange
}: SidebarVersionListProps) {
  return (
    <section className="sidebar-section" aria-labelledby="version-list-heading">
      <div className="sidebar-section__heading-row">
        <h2 id="version-list-heading" className="sidebar-section__heading">
          Versions
        </h2>
      </div>

      <ul className="version-list">
        {options.map((option) => {
          const isActive = option.id === selectedVersionId;

          return (
            <li key={option.id ?? "all-versions"}>
              <button
                type="button"
                aria-pressed={isActive}
                className={`version-list__item ${
                  isActive ? "version-list__item--active" : ""
                }`}
                onClick={() => onChange(option.id)}
              >
                <span>{option.label}</span>
                <span className="version-list__count">{option.count}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
