import { useState } from "react";

import type { WorkbenchSyncDetails } from "../domain/types";

interface StatusCornerProps {
  workspaceName: string;
  channel: "LOCAL" | "LAN" | "CLOUD";
  health: "healthy" | "warning" | "error";
  syncLabel: string;
  syncDetails: WorkbenchSyncDetails;
}

export function StatusCorner({
  workspaceName,
  channel,
  health,
  syncLabel,
  syncDetails
}: StatusCornerProps) {
  const [open, setOpen] = useState(false);

  return (
    <div
      className={`status-corner-wrap status-corner-wrap--${health}`}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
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
            {syncLabel}
          </span>
        </span>
      </button>
      {open ? (
        <section className="status-hover-card">
          <div className="status-hover-card__row">
            <span>Last sync</span>
            <strong>{syncDetails.lastSyncAt ?? "Never"}</strong>
          </div>
          <div className="status-hover-card__row">
            <span>Pending mutations</span>
            <strong>{syncDetails.pendingMutations}</strong>
          </div>
          <div className="status-hover-card__row">
            <span>Connection</span>
            <strong>{channel}</strong>
          </div>
        </section>
      ) : null}
    </div>
  );
}
