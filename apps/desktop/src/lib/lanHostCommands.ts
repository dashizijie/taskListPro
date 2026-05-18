import { invoke } from "@tauri-apps/api/core";

export async function startLanHost(options?: { port?: number }) {
  return invoke("start_lan_host", { options });
}

export async function stopLanHost() {
  return invoke("stop_lan_host");
}

export async function getLanHostStatus() {
  return invoke("get_lan_host_status");
}