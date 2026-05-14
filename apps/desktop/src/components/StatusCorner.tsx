interface StatusCornerProps {
  workspaceName: string;
  channel: "LOCAL" | "LAN" | "CLOUD";
  health: "healthy" | "warning" | "error";
}

export function StatusCorner({
  workspaceName,
  channel,
  health
}: StatusCornerProps) {
  return (
    <button
      type="button"
      aria-label="Workspace context"
      className={`status-corner status-corner--${health}`}
    >
      <span className="status-corner__workspace">{workspaceName}</span>
      <span className="status-corner__meta">
        <span className="status-corner__channel">{channel}</span>
        <span className="status-corner__sync">
          <span aria-hidden="true" className="status-corner__dot" />
          Synced
        </span>
      </span>
    </button>
  );
}
