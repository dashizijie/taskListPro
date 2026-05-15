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
          aria-label="快速录入"
          className="quick-entry__input"
          placeholder="输入任务标题，按 Enter 创建"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      </form>
    );
  }
);
