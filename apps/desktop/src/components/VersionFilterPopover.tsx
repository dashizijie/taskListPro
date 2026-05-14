interface VersionFilterPopoverProps {
  currentValue: string | null;
  onChange: (value: string | null) => void;
}

const options = ["v1.0", "v1.1", "Backlog"];

export function VersionFilterPopover({
  currentValue,
  onChange
}: VersionFilterPopoverProps) {
  return (
    <div className="version-filter">
      <button
        aria-label="Filter by version"
        className="toolbar-filters__button"
        type="button"
      >
        {currentValue ?? "All versions"}
      </button>
      <div className="version-filter__menu">
        <button type="button" onClick={() => onChange(null)}>
          All versions
        </button>
        {options.map((option) => (
          <button key={option} type="button" onClick={() => onChange(option)}>
            {option}
          </button>
        ))}
      </div>
    </div>
  );
}
