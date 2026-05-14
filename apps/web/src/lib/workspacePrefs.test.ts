import { beforeEach, describe, expect, it } from "vitest";

import {
  loadWorkbenchPrefs,
  saveWorkbenchPrefs,
  type WorkbenchPrefs
} from "./workspacePrefs";

describe("workspacePrefs", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("round-trips workspace preferences through localStorage", () => {
    const prefs: WorkbenchPrefs = {
      onlyMine: true,
      search: "sync",
      versionId: "v2"
    };

    saveWorkbenchPrefs("ws-1", prefs);

    expect(loadWorkbenchPrefs("ws-1")).toEqual(prefs);
  });
});
