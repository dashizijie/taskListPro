import { forwardRef } from "react";

interface QuickEntryBarProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
}

export const QuickEntryBar = forwardRef<HTMLInputElement, QuickEntryBarProps>(
  function QuickEntryBar({ value, onChange, onSubmit }, ref) {
    return (
      <form
        className="quick-entry"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        <input
          ref={ref}
          aria-label="Quick entry"
          className="quick-entry__input"
          placeholder="Add a task and press Enter"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      </form>
    );
  }
);
