# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**wx-component-pro-public** —— 微信服务商平台的**公开站**（面向客户的官网），纯静态多页站点。
登录由独立的微信工作台提供。官网浏览器端查询管理员保存的工作台地址及工作台会话的脱敏状态。管理端另在 `wx-component-pro-admin` 仓库。

## Development Commands

**Node 24.22.1**（`.nvmrc` 钉死到补丁号，与 CI 的 Node 版本一致）。
**与管理端的 Node 20 不同**：Astro 6 要求 Node 22.12+。

```bash
nvm use                 # 读 .nvmrc
npm install
npm run dev             # http://localhost:4321
npm run typecheck       # astro check
npm run lint            # eslint .
npm run build           # 注入构建资料、Astro 检查与静态构建 → dist/
```

**Quality gate**：`typecheck`（0 errors / 0 warnings / 0 hints）+ `lint`（零 error）+ `build` 三项通过，方可提交/标记完成。
本仓当前没有需要单测的纯逻辑，所以没有 `test` 脚本；出现了（如表单校验）再按管理端的写法加 Vitest。

**部署**：任意 CI 调用 `scripts/deploy.sh`，用 `wxc_public_host` / `wxc_public_path` 指定目标机与静态目录
（示例值 `root@nginx1` / `/web/deploy/wx-component-pro-public`）。
**同步带 `--delete`**，那个目录下不要放别的东西。Nginx 片段见 `README.md`。

## Architecture

```
src/
├── pages/        路由即文件：首页、产品服务、关于、联系和 404
├── layouts/      BaseLayout（<head>、页头、页脚）
├── components/   页头、页脚、管理台示意图
├── config/       site.ts 读取构建资料，site-assets.json 列出可发布素材
└── styles/       global.css —— Tailwind 入口 + @theme 颜色变量
public/           原样拷贝到 dist/ 的静态文件（favicon、robots.txt）
```

## [重要] 规则

1. **只写服务端已经实现的能力**。公开站上的每一条都是对客户的承诺，能力以父工作区
   `docs/capability-inventory.md` 为准；不放「即将上线」「敬请期待」之类的占位。
2. **品牌与备案信息只从 `src/config/site.ts` 取**，由本地 `.env.local` 或发布环境提供实际值。留空的字段**整块不渲染**，不放占位文案。
   **ICP 备案号上线前必填**（境内网站页脚须展示并链到 `https://beian.miit.gov.cn/`）。
3. **颜色只走 `styles/global.css` 的 `@theme` 变量**（`bg-surface` / `text-muted` / `bg-accent` …）。
   禁止写死 `#rrggbb`，禁止 Tailwind 自带调色板（`bg-slate-*` 之类）。
4. **保持纯静态**：不加 SSR adapter。官网页头的浏览器脚本查询同源官网设置和工作台登录状态，其他页面内容在构建期生成。
5. **多页站点不是 SPA**：Nginx 对未知路径返回 404 页，不要回落到 `index.html`。
6. import 用 `@/` 别名（`tsconfig.json` 的 `paths`），不用 `../../..`。
7. **[重要] 停在 Astro 6，不要升 Astro 7**（2026-12-02）：Astro 7 的编译器换成了 Rust 原生 binding
   `@astrojs/compiler-rs`，它的 linux-x64 构建用了 AVX2 指令，而 CI 构建机是 Ivy Bridge 的
   i7-3740QM（只有 AVX、没有 AVX2）——`astro check` 一启动就 SIGILL，流水线报 `exit code 132`。
   Astro 6 用的是 WASM 版 `@astrojs/compiler`，与 CPU 无关。构建机换了 CPU 再考虑升级。
   同理 `vite` 在 devDependencies 里钉在 7：`@tailwindcss/vite` 的 peer 否则会解析到 vite 8，与 Astro 6 的类型对不上。

## UI 设计规范

- 桌面宽屏优先把空间留给内容。页头、正文和页脚使用一致的左右边距。宽屏上的服务卡片、列表和操作区应随容器扩展，避免两侧出现大块空白。说明长文可以单独限制行宽，避免因此压窄整个页面。窄屏保留 16–20 px 边距，内容随屏幕重排。
- 同一操作区突出一个主操作，次操作使用次按钮或文字链接。按钮复用站点令牌，统一高度、圆角和内边距。表单与表格中的按钮保持紧凑，并提供清晰的悬停、键盘聚焦和禁用状态。
- 预览和验收至少看一档宽屏（1440 px 或以上）及一档手机宽度，确认可用空间得到利用，页面没有横向溢出。

## 提交

- Conventional Commits 前缀
- 只 `git add` 本任务涉及的文件，**禁止** `git add -A` / `git add .`
- 结构性改动（新增/删除/重命名 页面、布局、组件、`config/` 模块）收尾时提示用户跑 `/code-map-update`
