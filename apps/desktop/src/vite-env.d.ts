/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_DESKTOP_SYNC_TRANSPORT?: "cloud" | "lan";
  readonly VITE_DESKTOP_CLOUD_BASE_URL?: string;
  readonly VITE_DESKTOP_LAN_BASE_URL?: string;
}
