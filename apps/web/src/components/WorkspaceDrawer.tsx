import type { WorkspaceSummary, WorkspaceVersion } from "@tasklist/core";
import { useEffect, useState } from "react";

interface WorkspaceDrawerProps {
  canManageWorkspace: boolean;
  createWorkspaceError?: string | null;
  createWorkspacePending?: boolean;
  currentMemberName: string | null;
  currentWorkspace: WorkspaceSummary | null;
  enterWorkspaceError?: string | null;
  enterWorkspacePending?: boolean;
  open: boolean;
  workspaceAdminError?: string | null;
  workspaceAdminPending?: boolean;
  workspaceVersions: WorkspaceVersion[];
  workspaces: WorkspaceSummary[];
  onArchiveVersion: (versionId: string) => void;
  onClose: () => void;
  onCreateVersion: (name: string) => void;
  onCreateWorkspace: (input: { createdByName: string; name: string }) => void;
  onEnterWorkspace: (input: { memberName: string; workspaceId: string }) => void;
  onRenameVersion: (versionId: string, name: string) => void;
  onRenameWorkspace: (name: string) => void;
}

export function WorkspaceDrawer({
  canManageWorkspace,
  createWorkspaceError = null,
  createWorkspacePending = false,
  currentMemberName,
  currentWorkspace,
  enterWorkspaceError = null,
  enterWorkspacePending = false,
  open,
  workspaceAdminError = null,
  workspaceAdminPending = false,
  workspaceVersions,
  workspaces,
  onArchiveVersion,
  onClose,
  onCreateVersion,
  onCreateWorkspace,
  onEnterWorkspace,
  onRenameVersion,
  onRenameWorkspace
}: WorkspaceDrawerProps) {
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState(
    currentWorkspace?.id ?? workspaces[0]?.id ?? ""
  );
  const [memberName, setMemberName] = useState(currentMemberName ?? "");
  const [newWorkspaceName, setNewWorkspaceName] = useState("");
  const [creatorName, setCreatorName] = useState(currentMemberName ?? "");
  const [workspaceName, setWorkspaceName] = useState(currentWorkspace?.name ?? "");
  const [newVersionName, setNewVersionName] = useState("");
  const [versionDrafts, setVersionDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    setSelectedWorkspaceId(currentWorkspace?.id ?? workspaces[0]?.id ?? "");
  }, [currentWorkspace?.id, workspaces]);

  useEffect(() => {
    setMemberName(currentMemberName ?? "");
    setCreatorName(currentMemberName ?? "");
  }, [currentMemberName]);

  useEffect(() => {
    setWorkspaceName(currentWorkspace?.name ?? "");
  }, [currentWorkspace?.name]);

  useEffect(() => {
    setVersionDrafts(
      Object.fromEntries(workspaceVersions.map((version) => [version.id, version.name]))
    );
  }, [workspaceVersions]);

  if (!open) {
    return null;
  }

  function submitEnterWorkspace(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onEnterWorkspace({
      workspaceId: selectedWorkspaceId,
      memberName: memberName.trim()
    });
  }

  function submitCreateWorkspace(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onCreateWorkspace({
      name: newWorkspaceName.trim(),
      createdByName: creatorName.trim()
    });
  }

  function submitRenameWorkspace(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onRenameWorkspace(workspaceName.trim());
  }

  function submitCreateVersion(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onCreateVersion(newVersionName.trim());
    setNewVersionName("");
  }

  return (
    <div className="workspace-drawer" role="dialog" aria-label="工作区">
      <button
        type="button"
        className="workspace-drawer__backdrop"
        aria-label="关闭工作区抽屉"
        onClick={onClose}
      />
      <aside className="workspace-drawer__panel">
        <div className="workspace-drawer__header">
          <div>
            <p className="panel__kicker">工作区</p>
            <h2>进入与管理</h2>
          </div>
          <button type="button" className="workspace-drawer__ghost" onClick={onClose}>
            关闭
          </button>
        </div>

        <section className="workspace-drawer__section">
          <div className="workspace-drawer__section-heading">
            <p className="panel__kicker">进入工作区</p>
            <h3>选择工作区并填写姓名</h3>
          </div>
          <form className="workspace-drawer__form" onSubmit={submitEnterWorkspace}>
            <label className="workspace-drawer__field">
              <span>选择工作区</span>
              <select
                aria-label="选择工作区"
                value={selectedWorkspaceId}
                onChange={(event) => setSelectedWorkspaceId(event.target.value)}
              >
                {workspaces.map((workspace) => (
                  <option key={workspace.id} value={workspace.id}>
                    {workspace.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="workspace-drawer__field">
              <span>我的姓名</span>
              <input
                aria-label="我的姓名"
                type="text"
                value={memberName}
                onChange={(event) => setMemberName(event.target.value)}
                placeholder="用于任务指派"
              />
            </label>
            <button
              type="submit"
              className="workspace-drawer__primary"
              disabled={enterWorkspacePending || !selectedWorkspaceId || !memberName.trim()}
            >
              {enterWorkspacePending ? "进入中..." : "进入工作区"}
            </button>
            {enterWorkspaceError ? (
              <p className="workspace-drawer__notice workspace-drawer__notice--error">
                {enterWorkspaceError}
              </p>
            ) : null}
          </form>
        </section>

        <section className="workspace-drawer__section workspace-drawer__section--quiet">
          <div className="workspace-drawer__section-heading">
            <p className="panel__kicker">新工作区</p>
            <h3>创建后自动成为管理员</h3>
          </div>
          <form className="workspace-drawer__form" onSubmit={submitCreateWorkspace}>
            <label className="workspace-drawer__field">
              <span>新工作区名称</span>
              <input
                aria-label="新工作区名称"
                type="text"
                value={newWorkspaceName}
                onChange={(event) => setNewWorkspaceName(event.target.value)}
              />
            </label>
            <label className="workspace-drawer__field">
              <span>创建者姓名</span>
              <input
                aria-label="创建者姓名"
                type="text"
                value={creatorName}
                onChange={(event) => setCreatorName(event.target.value)}
              />
            </label>
            <button
              type="submit"
              className="workspace-drawer__primary"
              disabled={
                createWorkspacePending ||
                !newWorkspaceName.trim() ||
                !creatorName.trim()
              }
            >
              {createWorkspacePending ? "创建中..." : "创建并进入"}
            </button>
            {createWorkspaceError ? (
              <p className="workspace-drawer__notice workspace-drawer__notice--error">
                {createWorkspaceError}
              </p>
            ) : null}
          </form>
        </section>

        <section className="workspace-drawer__section">
          <div className="workspace-drawer__section-heading">
            <p className="panel__kicker">管理当前工作区</p>
            <h3>{currentWorkspace?.name ?? "未选择工作区"}</h3>
          </div>

          {canManageWorkspace ? (
            <div className="workspace-drawer__admin">
              <form className="workspace-drawer__form" onSubmit={submitRenameWorkspace}>
                <label className="workspace-drawer__field">
                  <span>工作区名称</span>
                  <input
                    aria-label="工作区名称"
                    type="text"
                    value={workspaceName}
                    onChange={(event) => setWorkspaceName(event.target.value)}
                  />
                </label>
                <button
                  type="submit"
                  className="workspace-drawer__primary"
                  disabled={workspaceAdminPending || !workspaceName.trim()}
                >
                  {workspaceAdminPending ? "保存中..." : "保存工作区名称"}
                </button>
              </form>

              <form className="workspace-drawer__inline-form" onSubmit={submitCreateVersion}>
                <label className="workspace-drawer__field">
                  <span>新增版本名称</span>
                  <input
                    aria-label="新增版本名称"
                    type="text"
                    value={newVersionName}
                    onChange={(event) => setNewVersionName(event.target.value)}
                  />
                </label>
                <button
                  type="submit"
                  className="workspace-drawer__secondary"
                  disabled={workspaceAdminPending || !newVersionName.trim()}
                >
                  {workspaceAdminPending ? "处理中..." : "新增版本"}
                </button>
              </form>

              {workspaceAdminError ? (
                <p className="workspace-drawer__notice workspace-drawer__notice--error">
                  {workspaceAdminError}
                </p>
              ) : null}

              <div className="workspace-drawer__versions">
                {workspaceVersions
                  .filter((version) => version.archivedAt === null)
                  .map((version) => (
                    <div
                      key={version.id}
                      className="workspace-drawer__version-row"
                      role="group"
                      aria-label={`${version.name} 版本管理`}
                    >
                      <input
                        aria-label="版本名称"
                        type="text"
                        value={versionDrafts[version.id] ?? version.name}
                        onChange={(event) =>
                          setVersionDrafts((currentDrafts) => ({
                            ...currentDrafts,
                            [version.id]: event.target.value
                          }))
                        }
                      />
                      <button
                        type="button"
                        className="workspace-drawer__secondary"
                        disabled={workspaceAdminPending}
                        onClick={() =>
                          onRenameVersion(
                            version.id,
                            (versionDrafts[version.id] ?? version.name).trim()
                          )
                        }
                      >
                        重命名
                      </button>
                      <button
                        type="button"
                        className="workspace-drawer__danger"
                        disabled={workspaceAdminPending}
                        onClick={() => onArchiveVersion(version.id)}
                      >
                        归档
                      </button>
                    </div>
                  ))}
              </div>
            </div>
          ) : (
            <p className="workspace-drawer__notice">
              只有创建该工作区的管理员可以管理工作区和版本。
            </p>
          )}
        </section>
      </aside>
    </div>
  );
}
