import type { SnapshotResponse, UpsertRequest, UpsertResponse } from "@tasklist/sync";

import { fetchSnapshot, pushDirtyTasks } from "./cloudSyncClient";

export type DesktopSyncChannel = "cloud" | "lan";

export interface DesktopSyncTransport {
  channel: DesktopSyncChannel;
  fetchSnapshot(workspaceId: string): Promise<SnapshotResponse>;
  pushDirtyTasks(request: UpsertRequest): Promise<UpsertResponse>;
}

export function createCloudTransport(options?: {
  baseUrl?: string;
  fetchImpl?: typeof fetch;
}): DesktopSyncTransport {
  return createTransport("cloud", options);
}

export function createLanTransport(options?: {
  baseUrl?: string;
  fetchImpl?: typeof fetch;
}): DesktopSyncTransport {
  return createTransport("lan", options);
}

export function resolveDesktopTransport(config: {
  channel?: DesktopSyncChannel;
  cloudBaseUrl: string;
  lanBaseUrl: string;
  fetchImpl?: typeof fetch;
}): DesktopSyncTransport {
  return (config.channel ?? "cloud") === "lan"
    ? createLanTransport({
        baseUrl: config.lanBaseUrl,
        fetchImpl: config.fetchImpl
      })
    : createCloudTransport({
        baseUrl: config.cloudBaseUrl,
        fetchImpl: config.fetchImpl
      });
}

function createTransport(
  channel: DesktopSyncChannel,
  options?: {
    baseUrl?: string;
    fetchImpl?: typeof fetch;
  }
): DesktopSyncTransport {
  return {
    channel,
    fetchSnapshot: (workspaceId) =>
      fetchSnapshot(workspaceId, {
        baseUrl: options?.baseUrl,
        fetchImpl: options?.fetchImpl
      }),
    pushDirtyTasks: (request) =>
      pushDirtyTasks(request, {
        baseUrl: options?.baseUrl,
        fetchImpl: options?.fetchImpl
      })
  };
}
