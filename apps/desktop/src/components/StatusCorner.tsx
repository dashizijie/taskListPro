import { useState } from "react";

import type { WorkbenchSyncDetails, LanHostStatus } from "../domain/types";

interface StatusCornerProps {
  workspaceName: string;
  channel: "LOCAL" | "LAN" | "CLOUD";
  health: "healthy" | "warning" | "error";
  syncLabel: string;
  syncDetails: WorkbenchSyncDetails;
  lanHostStatus: LanHostStatus;
}

const channelLabels = {
  LOCAL: "本地",
  LAN: "局域网",
  CLOUD: "云端"
} as const;

function formatSyncTime(value: string | null) {
  if (!value) {
    return "从未";
  }

  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(value));
}

export function StatusCorner({
  workspaceName,
  channel,
  health,
  syncLabel,
  syncDetails,
  lanHostStatus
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
        aria-label="工作区上下文"
        className={`status-corner status-corner--${health}`}
      >
        <span className="status-corner__workspace">{workspaceName}</span>
        <span className="status-corner__meta">
          <span className="status-corner__channel">{channelLabels[channel]}</span>
          <span className="status-corner__sync">
            <span aria-hidden="true" className="status-corner__dot" />
            {syncLabel}
          </span>
          {lanHostStatus.running && (
            <span className="status-corner__lan-host">
              🌐 LAN:{lanHostStatus.port ?? "未知"}
            </span>
          )}
        </span>
      </button>
      {open ? (
        <section className="status-hover-card">
          <div className="status-hover-card__row">
            <span>上次同步</span>
            <strong>{formatSyncTime(syncDetails.lastSyncAt)}</strong>
          </div>
          <div className="status-hover-card__row">
            <span>待同步变更</span>
            <strong>{syncDetails.pendingMutations}</strong>
          </div>
          <div className="status-hover-card__row">
            <span>当前通道</span>
            <strong>{channelLabels[channel]}</strong>
          </div>
          <div className="status-hover-card__row">
            <span>LAN服务器</span>
            <strong>
              {lanHostStatus.running 
                ? `运行中 (端口: ${lanHostStatus.port ?? "未知"})` 
                : "已停止"}
            </strong>
          </div>
        </section>
      ) : null}
    </div>
  );
}