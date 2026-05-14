import { beforeEach, describe, expect, it } from "vitest";

import {
  readWorkspacePrefs,
  writeWorkspacePrefs,
  type WorkspacePrefs
} from "./workspacePrefs";

describe("workspacePrefs", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("round-trips workspace preferences through localStorage", () => {
    const prefs: WorkspacePrefs = {
      onlyMine: true,
      search: "sync",
      versionId: "v2"
    };

    writeWorkspacePrefs("ws-1", prefs);

    expect(readWorkspacePrefs("ws-1")).toEqual(prefs);
  });
});
