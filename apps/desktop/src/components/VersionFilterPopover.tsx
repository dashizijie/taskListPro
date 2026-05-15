interface VersionFilterPopoverProps {
  currentValue: string | null;
  onChange: (value: string | null) => void;
}

const options = ["v1.0", "v1.1", "待整理"];

export function VersionFilterPopover({
  currentValue,
  onChange
}: VersionFilterPopoverProps) {
  return (
    <div className="version-filter">
      <button
        aria-label="按版本筛选"
        className="toolbar-filters__button"
        type="button"
      >
        {currentValue ?? "全部版本"}
      </button>
      <div className="version-filter__menu">
        <button type="button" onClick={() => onChange(null)}>
          全部版本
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
