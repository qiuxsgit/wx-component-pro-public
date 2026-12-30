# wx-component-pro-public

微信服务商平台的公开站（面向客户的官网），纯静态多页站点。

中文 | [English](README.en.md)

本仓库是 [wx-component-pro](https://gitee.com/qiuxsgit/wx-component-pro-workspace) 的子模块，整体介绍与一键体验见工作区 README。

Astro 6 · TypeScript · Tailwind CSS 4

提供公众号运营、小程序管理、团队协作、开放能力和 AI 创作介绍，以及开发者中心、接口文档与在线测试、关于、联系和 404。站点读取官网配置及脱敏的工作台会话状态，登录由微信工作台处理。页面上只写服务端已经实现的能力，以工作区的 [`docs/capability-inventory.md`](https://gitee.com/qiuxsgit/wx-component-pro-workspace/blob/master/docs/capability-inventory.md) 为准，不放「即将上线」之类的占位。

## 目录结构

| 入口 | 职责 |
| --- | --- |
| [src/pages/](src/pages/) 与 [src/pages/docs/](src/pages/docs/) | Astro 页面路由、接口文档静态页面 |
| [src/layouts/](src/layouts/)、[src/components/](src/components/) 与 [src/styles/](src/styles/) | 页面布局、导航、公共组件与样式 |
| [src/config/](src/config/) | `site.ts` 读取站点资料，`products.ts` 定义四个产品页与 AI 创作，`services.ts` 保持旧服务锚点，`docs.json` 提供接口文档内容 |
| [src/scripts/](src/scripts/) | 品牌与登录入口、备案、客户案例、环形图集、文档搜索、Markdown 复制与令牌接口在线测试 |
| [public/](public/)、[scripts/](scripts/) 与 [docker/nginx.conf](docker/nginx.conf) | 静态资源、构建与部署脚本、容器路由 |

## 本地开发

```bash
nvm use          # Node 24，见 .nvmrc（Astro 6 要求 Node 22.12+）
npm install
npm run dev      # http://localhost:4321
```

`npm run dev` 用来开发页面结构。查看构建后的静态页面可运行以下命令。

```bash
npm run test
npm run build
npm run test:dist  # 核对 16 个静态页面及站内链接
npm run preview
```

## 站点资料

静态站名、运营主体、联系方式和首屏备案值由 `src/config/site.ts` 从环境变量读取。本地把变量写进 `.env.local`（模板为 [`.env.example`](.env.example)），`npm run build` 会读取它。已存在的进程环境变量优先。

| 变量 | 用在哪里 | 留空时 |
|------|----------|--------|
| `SITE_NAME` | 平台名称未配置或加载失败时的静态站名 | 显示「微信第三方平台」 |
| `SITE_OPERATOR` | 页脚版权行 | 使用当前显示的站名 |
| `SITE_PUBLIC_URL` | 严格构建时填写当前站点的 HTTPS 根地址，用于核对实际备案 | 严格构建失败，普通构建使用下列静态值 |
| `SITE_ICP` | 首屏 ICP 备案号，默认链接到工信部备案查询 `https://beian.miit.gov.cn/` | 使用已核对的接口值 |
| `SITE_POLICE` | 页脚，公安备案号 | 不渲染 |
| `SITE_EMAIL` | 联系页，邮箱卡片 | 不渲染 |
| `SITE_WECHAT` | 联系页，微信卡片 | 不渲染 |
| `SITE_QQ` | 联系页，QQ 卡片 | 不渲染 |
| `SITE_ASSET_DIR` | 联系页 QQ 按钮图标所在目录 | 用 `.site-assets/` |

未配置的联系渠道自动隐藏。已配置的微信公众号可在联系页和页脚展示。

在管理端「平台设置 → 官网设置」填写平台名称、上传 PNG 图标并设置微信工作台地址。官网在打开或刷新时通过同源 `/api/public/v1/site` 读取配置。保存后刷新页面即可应用最新品牌，工作台地址留空时隐藏入口。两站使用同一主域下的 HTTPS 子域时，在管理端「平台设置 → 系统设置 → 官网来源」填写官网根地址，允许官网查询工作台登录状态。开发服务器将官网设置接口代理到 `http://127.0.0.1:8080`。

### 客户案例与备案

1. 先由流水线执行服务端增量、发布新版服务和管理端。需要上传图片时，先在系统设置配置 GFS 和官网来源。管理员浏览器直传，访客从 GFS 读图。更换来源后需重新上传相关图片。
2. 在「官网设置 → 客户案例」录入名称、简介和至少一张截图。可选填标签和小程序码。图片不超过 512 KB，支持 PNG、JPEG，截图另支持 WebP。拖拽截图调整封面次序，拖拽列表行控制展示次序。新建后预览并上架。首页从 `/api/public/v1/site?include=cases` 加载可用图片，无案例时隐藏区块和导航入口。站点包不含客户数据。
3. 在「网站备案」保存当前域名的完整 ICP 号。公安备案号和官方图标成组设置。两个查询地址自动填入、可独立修改或恢复默认。新设置在公开站刷新后生效，无需重新构建。
4. 正式构建必须设置 `SITE_PUBLIC_URL`，例如 `https://www.example.com`。构建节点读取该域名同源的 `/api/public/v1/site`，校验 ICP、查询链接和可选的 `SITE_ICP` 一致性。失败即停止。成功后将已核对的编号及链接用于首屏和接口故障时的静态保障，图片签名地址不进入构建产物。
5. 本地或首次引导时，可用普通 `npm run build` 和静态 `SITE_ICP`、`SITE_POLICE` 查看页面。正式发布须先接通官网同源配置接口。发布前核对目标域名的公开接口、首页和文档页，分别点击编号确认跳转正确。若更换备案信息，下次发布前同步核对静态保障值。

未配置平台图标或图片加载失败时，品牌位置和浏览器标签使用仓库自带的 [`public/favicon.svg`](public/favicon.svg)。iOS 主屏使用同一图案的 [`public/open-source-touch-icon.png`](public/open-source-touch-icon.png)。

如需为联系页的 QQ 按钮配图标，将 `qq-icon.png` 放入 `SITE_ASSET_DIR` 指定的目录。构建时将它复制到 `dist/site-assets/`，缺省显示「打开 QQ」。构建素材清单只包含该文件，见 [`src/config/site-assets.json`](src/config/site-assets.json)。

## 构建与部署

产物是 `dist/` 下的 HTML 和带 hash 的 `_astro/` 资源，没有进程、不需要重启。三种方式任选其一。

**1. 自己构建并托管 `dist/`**

```bash
npm ci
npm run build    # 读取 .env.local，执行 astro check 与 astro build，产物在 dist/
```

把 `dist/` 的内容放到 Nginx 的 root 目录，按下面的片段配置。站点资料缺什么就不渲染什么，构建不会因此失败。

**2. 用 `scripts/deploy.sh` 构建并同步到目标机**

脚本依次执行 `npm ci` → `npm run build` → `npm run test:dist` → 写入 `dist/version.json` → 把 `dist/` rsync 到每台目标机的静态目录。需要 Node 24+、`rsync` 和到目标机的免密 ssh。

```bash
SITE_PUBLIC_URL=https://www.example.com \
wxc_public_host=root@nginx1 \
wxc_public_path=/web/deploy/wx-component-pro-public \
bash scripts/deploy.sh
```

| 变量 | 说明 |
|------|------|
| `wxc_public_host` | **必填**。ssh 目标，逗号分隔 |
| `wxc_public_path` | **必填**。目标机上的静态目录绝对路径，即 Nginx 的 root |
| `SSH_OPTS` | 可选。附加 ssh 参数，默认 `-o BatchMode=yes` |
| `BUILD_NUMBER` | 可选。写进 `version.json` 的构建号 |

这条路径要求 `SITE_NAME`、`SITE_OPERATOR`、`SITE_EMAIL`、`SITE_WECHAT`、`SITE_QQ` 和 `qq-icon.png`，并通过 `SITE_PUBLIC_URL` 获取有效 ICP。单独提供旧的 `SITE_ICP` 无法完成正式构建。构建缺少资料时会列出缺项。变量可通过 `.env.local` 或进程环境提供。

> **[重要] 同步带 `--delete`**：`wxc_public_path` 下除本站产物外不要放别的东西，会被清掉。管理端若在同一台机上，用另一个目录，两者互不覆盖。同步分两趟（先只上传、后才删旧），结束时会在目标机上校验 index.html 引用的每个 `_astro/` 资源都真的存在。
>
> 部署后访问 `/version.json` 可以确认线上是哪个提交。

**3. Docker**

```bash
docker build -t wx-component-pro-public \
  --build-arg SITE_NAME=花翠微信服务商 \
  --build-arg SITE_OPERATOR=花翠网络科技有限公司 \
  --build-arg SITE_ICP=京ICP备00000000号-1 \
  .
docker run -d --name wxcp-public -p 127.0.0.1:8082:80 wx-component-pro-public
```

镜像用 Nginx 托管 `dist/`，监听 80，未知路径返回 404 页，配置在 `docker/nginx.conf`。启动时通过 `API_UPSTREAM` 指定官网设置接口的服务端地址，默认 `http://server:8080`。

通过 `--build-arg` 传入 `SITE_NAME`、`SITE_OPERATOR`、`SITE_PUBLIC_URL`、`SITE_ICP`、`SITE_POLICE`、`SITE_EMAIL`、`SITE_WECHAT`、`SITE_QQ`、`SITE_REQUIRE_CONFIG`。`.dockerignore` 排除 `.env*`。这些变量在构建期生效，修改后需重建镜像。如需 QQ 按钮图标，将 `qq-icon.png` 放在构建上下文的 `.site-assets/`。使用默认构建参数时，静态站名为「微信第三方平台」，备案号和联系方式为空。正式上线的站点必须展示 ICP 备案号。工作区根目录的 `docker-compose.yml` 使用此镜像。

## Nginx

这是**多页静态站，不是 SPA**：`/about` 对应 `about/index.html`，找不到的路径返回 404 页，**不要**像管理端那样回落到 `/index.html`。

```nginx
server_name www.example.com;
root /web/deploy/wx-component-pro-public;   # 与部署时的静态目录一致

location = /api/public/v1/site {
    proxy_set_header Cookie "";
    proxy_pass http://wx_component_pro;    # 使用实际的服务端 upstream
}

# 仅在服务商接口地址与官网同源时需要。
location = /api/v1/integration/authorizer-access-token {
    proxy_set_header Cookie "";
    proxy_cache off;
    add_header Cache-Control "no-store" always;
    proxy_pass http://wx_component_pro;    # 使用实际的服务端 upstream
}

location / {
    try_files $uri $uri/ =404;
}
error_page 404 /404.html;

# HTML 不缓存：它引用带 hash 的资源文件名，缓存住旧 HTML 会去要已被 --delete 删掉的旧文件。
location ~ \.html$ {
    add_header Cache-Control "no-cache";
}

# 带 hash 的资源可以永久缓存，内容变了文件名就变了。
location /_astro/ {
    add_header Cache-Control "public, max-age=31536000, immutable";
}
```

完整的 server 块（证书、HTTPS）见工作区 [`docs/deployment.md`](https://gitee.com/qiuxsgit/wx-component-pro-workspace/blob/master/docs/deployment.md) 第 6.1 节。

## 接口文档

小程序登录换码文档位于 `/docs/api/code2session/`，提供签名验算、六种请求示例和响应示例。换码仅在业务服务端执行。

主导航的「接口文档」进入 `/docs/`，访问密钥、签名与鉴权、获取微信账号令牌分别位于 `/docs/access-keys/`、`/docs/signature/`、`/docs/api/authorizer-access-token/`。

在 `src/config/docs.json` 维护页面、段落、请求与响应示例、签名测试向量和 AI 接入要求。Astro 构建独立页面，浏览器读取带内容哈希的 JSON。修改后重新构建。复制 Markdown 会包含所选的请求示例，不读取表单或测试结果。

各接口文档页顶部均可复制服务商接口地址。复制 Markdown 时会一并带上当前地址。页面从 `/api/public/v1/site` 读取 `integration_origin`，供业务服务复制为 `WXCP_API_BASE`。在管理端「系统设置 → 服务商接口地址」配置该值。

请求示例、Markdown 和在线测试共用当前的服务商接口地址。在线测试需要 HTTPS 或 localhost，直接访问配置的 HTTPS 根地址。跨域时，开放接口需允许官网来源的 OPTIONS 预检和带签名请求头的 POST。该接口使用真实密钥和微信账号，建议使用短期测试密钥。签名在浏览器中完成，请求不带 Cookie 或 AccessSecret。

## 质量门控

提交前运行以下检查。

```bash
npm run typecheck && npm run lint && npm test && npm run build
```

`typecheck` 要求 0 errors、0 warnings、0 hints。单测覆盖签名、请求和文档复制。贡献流程见 [`CONTRIBUTING.md`](CONTRIBUTING.md)。

## 许可证

[AGPL-3.0-only](LICENSE)
