import { useEffect, useRef, useState } from "react";

interface VersionFilterPopoverProps {
  currentValue: string | null;
  onChange: (value: string | null) => void;
}

const options = ["v1.0", "v1.1", "待整理"];

export function VersionFilterPopover({
  currentValue,
  onChange
}: VersionFilterPopoverProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    function closeOnOutsideMouseDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", closeOnOutsideMouseDown);
    window.addEventListener("keydown", closeOnEscape);

    return () => {
      document.removeEventListener("mousedown", closeOnOutsideMouseDown);
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  function selectVersion(value: string | null) {
    onChange(value);
    setOpen(false);
  }

  return (
    <div className="version-filter" ref={rootRef}>
      <button
        aria-label="按版本筛选"
        aria-expanded={open}
        aria-haspopup="menu"
        className="toolbar-filters__button"
        onClick={() => setOpen((currentOpen) => !currentOpen)}
        type="button"
      >
        {currentValue ?? "全部版本"}
      </button>
      {open ? (
        <div className="version-filter__menu" role="menu" aria-label="版本筛选">
          <button type="button" role="menuitem" onClick={() => selectVersion(null)}>
            全部版本
          </button>
          {options.map((option) => (
            <button key={option} type="button" role="menuitem" onClick={() => selectVersion(option)}>
              {option}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
