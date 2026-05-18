import "@testing-library/jest-dom/vitest";
import { vi } from "vitest";

// Mock Tauri SQL plugin
vi.mock("@tauri-apps/plugin-sql", () => ({
  load: vi.fn().mockResolvedValue({
    execute: vi.fn().mockResolvedValue({ rows: [] }),
    select: vi.fn().mockResolvedValue([]),
  }),
}));

// Mock Tauri app APIs
vi.mock("@tauri-apps/api/app", () => ({
  getName: vi.fn().mockResolvedValue("tasklist-desktop"),
  getVersion: vi.fn().mockResolvedValue("0.0.0"),
}));

// Mock lanHostCommands
vi.mock("../lib/lanHostCommands", () => ({
  startLanHost: vi.fn(),
  stopLanHost: vi.fn(),
  getLanHostStatus: vi.fn().mockResolvedValue({ running: false }),
}));

// Mock environment variable for tests
const originalProcessEnv = process.env;
beforeEach(() => {
  vi.resetModules();
  process.env = {
    ...originalProcessEnv,
    NODE_ENV: "test",
  };
  vi.stubGlobal("import", {
    meta: {
      env: {
        VITE_DESKTOP_SYNC_TRANSPORT: "cloud",
        VITE_DESKTOP_CLOUD_BASE_URL: "http://localhost:3000",
        VITE_DESKTOP_LAN_BASE_URL: "http://127.0.0.1:4010",
      },
    },
  });
});

afterEach(() => {
  process.env = originalProcessEnv;
  vi.unstubAllGlobals();
  vi.resetModules();
});
