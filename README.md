# taskListPro
TaskList 是一个以任务卡片为中心的跨端任务管理工具，支持桌面端 App、Web 端和 Cloud 服务协同工作。其核心目标不是构建复杂项目管理系统，而是提供一个能够快速记录、快速编辑、快速分配、快速同步的轻量任务工作台。

## 本地启动

建议先启动 Cloud 服务，再分别启动 Web 端和 Desktop 端。

```bash
corepack pnpm dev:cloud
```

Cloud 服务默认监听 `http://localhost:3000`。

```bash
corepack pnpm dev:web
```

Web 端会连接 `http://localhost:3000`，页面地址以 Vite 终端输出为准，通常是 `http://localhost:5173/`。

```bash
corepack pnpm dev:desktop
```

Desktop 端通过 Tauri 启动窗口，默认 Cloud 同步地址同样是 `http://localhost:3000`。
