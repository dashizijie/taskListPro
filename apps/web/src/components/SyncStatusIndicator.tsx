import type { SyncStatus } from "../state/useWebWorkbenchController";

interface SyncStatusIndicatorProps {
  status: SyncStatus;
  message: string;
}

export function SyncStatusIndicator({
  status,
  message
}: SyncStatusIndicatorProps) {
  return (
    <div
      className={`sync-indicator sync-indicator--${status}`}
      aria-live="polite"
    >
      <span className="sync-indicator__dot" aria-hidden="true" />
      <span className="sync-indicator__label">{message}</span>
    </div>
  );
}

