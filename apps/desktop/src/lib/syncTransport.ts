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
  const transportOptions: {
    baseUrl: string;
    fetchImpl?: typeof fetch;
  } = {
    baseUrl: (config.channel ?? "cloud") === "lan" ? config.lanBaseUrl : config.cloudBaseUrl
  };

  if (config.fetchImpl !== undefined) {
    transportOptions.fetchImpl = config.fetchImpl;
  }

  return (config.channel ?? "cloud") === "lan"
    ? createLanTransport(transportOptions)
    : createCloudTransport(transportOptions);
}

function createTransport(
  channel: DesktopSyncChannel,
  options?: {
    baseUrl?: string;
    fetchImpl?: typeof fetch;
  }
): DesktopSyncTransport {
  const requestOptions: {
    baseUrl?: string;
    fetchImpl?: typeof fetch;
  } = {};

  if (options?.baseUrl !== undefined) {
    requestOptions.baseUrl = options.baseUrl;
  }

  if (options?.fetchImpl !== undefined) {
    requestOptions.fetchImpl = options.fetchImpl;
  }

  return {
    channel,
    fetchSnapshot: (workspaceId) => fetchSnapshot(workspaceId, requestOptions),
    pushDirtyTasks: (request) => pushDirtyTasks(request, requestOptions)
  };
}
