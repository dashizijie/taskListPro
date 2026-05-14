interface QuickEntryBarProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
}

export function QuickEntryBar({
  value,
  onChange,
  onSubmit
}: QuickEntryBarProps) {
  return (
    <form
      className="quick-entry"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <input
        aria-label="Quick entry"
        className="quick-entry__input"
        placeholder="Add a task and press Enter"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </form>
  );
}
