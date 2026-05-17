# Lightweight Workspace Admin Design

日期：2026-05-18

## 1. 背景

当前 Web 工作台已经有任务列表、详情、分配、版本筛选、附件与基础角色感知。现有 `工作区管理` 入口仍偏占位，无法完成用户实际需要的工作区进入、工作区创建与版本维护。

本设计将管理员功能收敛为轻量工作区抽屉：所有成员都可以打开抽屉选择工作区并填写自己的姓名；创建工作区的人自动成为该工作区管理员；管理员只负责工作区和版本管理，不负责成员治理。

## 2. 设计目标

- 所有人都能通过抽屉选择工作区、填写姓名并进入工作台。
- 管理员可以新增工作区、重命名工作区。
- 管理员可以管理当前工作区版本：新增、重命名、归档。
- 普通成员可以进入工作区并参与任务分配，但不能管理工作区或版本。
- 不引入账号登录、成员审批、邀请链接或复杂 RBAC。

## 3. 非目标

- 不做成员列表、成员移除、成员角色切换。
- 不做管理员转让或多管理员管理。
- 不启用管理口令校验；只预留字段或扩展点。
- 不做审计日志、回收站、付费权限或生产级安全 enforcement。
- 不做工作区删除。第一版避免危险操作。
- 不做跨设备身份绑定。姓名和管理员本机凭据只保存在当前浏览器。

## 4. 核心概念

### 4.1 轻身份模型

第一版没有账号系统。用户身份由当前浏览器本地保存：

- `currentWorkspaceId`
- `currentMemberName`
- `adminWorkspaceIds`

Cloud 保存工作区、版本和任务数据。浏览器本地保存“我是谁”和“我当前在哪个工作区”。

### 4.2 管理员判定

创建工作区的人自动成为该工作区管理员。第一版暂不支持管理员变更。

管理员判定同时满足：

- 当前工作区的 `createdByName` 等于本地 `currentMemberName`。
- 本地 `adminWorkspaceIds` 包含当前工作区 ID。

这样避免其他人只输入同名就获得管理员权限。后续如果启用管理口令，可以用口令验证替换或增强 `adminWorkspaceIds`。

### 4.3 工作区版本

版本属于工作区。版本用于任务归类和筛选。

归档版本不删除任务，也不清空任务上的 `versionId` 或 `versionName`。归档后，该版本从常用版本列表和新增归类候选中隐藏；已有任务仍保留历史版本标记。

## 5. 用户体验

### 5.1 抽屉入口

顶栏 `工作区管理` 改为 `工作区` 或保留现文案但实际打开工作区抽屉。所有用户都能打开该抽屉。

抽屉应包含两个层级：

- `进入工作区`：所有用户可用。
- `管理当前工作区`：仅管理员可操作。

### 5.2 首次进入工作区

用户打开抽屉后看到：

- 工作区列表。
- 姓名输入框。
- `进入工作区` 按钮。
- 如果需要创建新工作区，则填写工作区名称和自己的姓名。

保存后：

- `currentWorkspaceId` 和 `currentMemberName` 写入本地。
- 工作台加载该工作区任务、版本和分配上下文。
- 当前姓名作为“当前成员”参与任务指派。

### 5.3 创建工作区

任意用户可以创建新工作区。

创建时需要：

- 工作区名称。
- 创建者姓名。

创建成功后：

- Cloud 生成工作区 ID。
- Cloud 保存 `createdByName`。
- 浏览器本地将该工作区 ID 加入 `adminWorkspaceIds`。
- 用户自动进入新工作区，并拥有管理员能力。

### 5.4 普通成员视图

普通成员打开抽屉时可以：

- 查看并选择工作区。
- 修改本地姓名并重新进入工作区。
- 看到当前工作区名称和自己姓名。

普通成员不能：

- 重命名工作区。
- 新增、重命名或归档版本。
- 查看成员列表或管理成员。

普通成员看到管理区时，应显示清晰说明：`只有创建该工作区的管理员可以管理工作区和版本。`

### 5.5 管理员视图

管理员打开抽屉时可以：

- 查看当前工作区名称、ID 和创建者。
- 重命名当前工作区。
- 创建新工作区。
- 查看当前工作区版本列表。
- 新增版本。
- 重命名版本。
- 归档版本。

管理员不能：

- 删除工作区。
- 删除任务。
- 转让管理员。
- 管理成员。

## 6. 数据模型

### 6.1 Workspace

```ts
interface WorkspaceSummary {
  id: string;
  name: string;
  createdByName: string;
  adminSecretHash?: string | null;
  createdAt: string;
  updatedAt: string;
}
```

`adminSecretHash` 第一版仅预留，不参与 UI 和权限判断。

### 6.2 WorkspaceVersion

```ts
interface WorkspaceVersion {
  id: string;
  workspaceId: string;
  name: string;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}
```

### 6.3 Local Workspace Identity

```ts
interface LocalWorkspaceIdentity {
  currentWorkspaceId: string | null;
  currentMemberName: string | null;
  adminWorkspaceIds: string[];
}
```

## 7. API 设计

Cloud 第一版使用内存数据或现有 mock 存储即可，接口保持轻量。

- `GET /api/v1/workspaces`
  返回工作区列表。
- `POST /api/v1/workspaces`
  创建工作区，body 包含 `name` 和 `createdByName`。
- `PATCH /api/v1/workspaces/:workspaceId`
  重命名工作区，body 包含 `name`。
- `GET /api/v1/workspaces/:workspaceId/versions`
  返回当前工作区未归档和已归档版本，前端默认展示未归档。
- `POST /api/v1/workspaces/:workspaceId/versions`
  新增版本，body 包含 `name`。
- `PATCH /api/v1/workspaces/:workspaceId/versions/:versionId`
  重命名版本，body 包含 `name`。
- `POST /api/v1/workspaces/:workspaceId/versions/:versionId/archive`
  归档版本。

第一版服务端可以根据请求中的工作区 ID 更新数据，但不把本地管理员判定当作生产安全边界。真正安全校验留给后续账号或管理口令方案。

## 8. Web 组件设计

### 8.1 WorkbenchTopbar

顶栏展示：

- 当前工作区名称。
- 当前成员姓名。
- `工作区` 按钮。
- 同步状态。

如果还没有进入工作区，顶栏显示 `未选择工作区`，并强调打开抽屉完成进入。

### 8.2 WorkspaceDrawer

新增 `WorkspaceDrawer` 组件，职责是：

- 加载工作区列表。
- 管理本地姓名输入。
- 进入选中的工作区。
- 创建工作区。
- 按管理员状态展示管理表单。
- 承载版本管理。

组件不直接操作任务列表。它通过 controller 回调切换当前工作区，工作台再重新加载任务和版本。

### 8.3 Version Management Section

版本管理区只在管理员状态下可操作。

交互规则：

- 新增版本名称不能为空。
- 重命名版本名称不能为空。
- 归档版本需要二次确认。
- 归档后版本从常用列表隐藏。
- 已归档版本的已有任务仍显示原版本名。

## 9. 状态与数据流

启动流程：

1. Web 从 localStorage 读取 `currentWorkspaceId`、`currentMemberName`、`adminWorkspaceIds`。
2. 拉取工作区列表。
3. 如果本地有当前工作区，则加载该工作区任务、版本和分配上下文。
4. 根据 `createdByName + adminWorkspaceIds` 计算 `canManageWorkspace`。

进入工作区：

1. 用户选择工作区并填写姓名。
2. 本地保存当前工作区和姓名。
3. controller 切换工作区。
4. 重新加载任务、版本、分配上下文。

创建工作区：

1. 用户填写工作区名称和姓名。
2. Cloud 创建工作区。
3. 本地保存当前工作区、姓名，并把新工作区 ID 加入 `adminWorkspaceIds`。
4. controller 切换到新工作区。

管理员操作：

1. UI 先禁用当前操作按钮并显示保存中。
2. Cloud 请求成功后更新本地状态。
3. 请求失败时保持旧状态并显示错误。

## 10. 错误与边界

- 工作区列表加载失败：抽屉显示错误和重试按钮，工作台保留当前可用状态。
- 姓名为空：禁止进入或创建工作区。
- 工作区名称为空：禁止创建或重命名。
- 版本名称为空：禁止新增或重命名。
- 归档版本失败：版本保留未归档状态，并显示错误。
- 本地管理员凭据丢失：用户仍可作为普通成员进入，不能管理；后续可通过管理口令恢复，第一版不实现恢复。
- 同名成员：允许存在，因为第一版不做成员身份唯一性。

## 11. 测试关注点

- 所有人都能打开工作区抽屉。
- 用户能选择工作区、填写姓名并进入。
- 进入后顶栏显示当前工作区和姓名。
- 用户能创建工作区，创建者自动成为管理员。
- 本地 `adminWorkspaceIds` 缺失时，同名用户不会成为管理员。
- 管理员能重命名工作区，顶栏同步更新。
- 普通成员不能重命名工作区或管理版本。
- 管理员能新增版本。
- 管理员能重命名版本。
- 管理员能归档版本。
- 归档版本不删除任务，不清空任务版本标记。
- 版本操作失败时显示错误且状态不被错误覆盖。

## 12. 实施顺序建议

1. 增加工作区和版本的共享类型、Cloud mock 接口与测试。
2. 增加 Web workspace admin client 与 local identity 存取。
3. 扩展 Web controller 支持当前工作区切换、工作区列表和管理员判定。
4. 实现 `WorkspaceDrawer`，先完成进入/创建工作区。
5. 实现管理员工作区重命名和版本管理。
6. 将任务、版本筛选、分配上下文切到当前工作区。
7. 跑 Web、Cloud、Core 相关测试和 build。

