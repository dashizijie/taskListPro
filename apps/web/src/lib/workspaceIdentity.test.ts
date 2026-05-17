import { beforeEach, describe, expect, it } from "vitest";

import {
  DEFAULT_WORKSPACE_IDENTITY,
  addAdminWorkspaceId,
  loadWorkspaceIdentity,
  saveWorkspaceIdentity
} from "./workspaceIdentity";

describe("workspaceIdentity", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("returns an empty identity when localStorage has no workspace identity", () => {
    expect(loadWorkspaceIdentity()).toEqual(DEFAULT_WORKSPACE_IDENTITY);
  });

  it("round-trips the current workspace identity through localStorage", () => {
    saveWorkspaceIdentity({
      currentWorkspaceId: "ws-web",
      currentMemberName: "Alex",
      adminWorkspaceIds: ["ws-web"]
    });

    expect(loadWorkspaceIdentity()).toEqual({
      currentWorkspaceId: "ws-web",
      currentMemberName: "Alex",
      adminWorkspaceIds: ["ws-web"]
    });
  });

  it("adds admin workspace ids without duplicating them", () => {
    addAdminWorkspaceId("ws-web");
    addAdminWorkspaceId("ws-web");
    addAdminWorkspaceId("ws-next");

    expect(loadWorkspaceIdentity().adminWorkspaceIds).toEqual(["ws-web", "ws-next"]);
  });

  it("falls back safely when localStorage contains malformed data", () => {
    localStorage.setItem("tasklist.web.workspaceIdentity", "{broken");

    expect(loadWorkspaceIdentity()).toEqual(DEFAULT_WORKSPACE_IDENTITY);
  });
});
