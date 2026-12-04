# wx-component-pro-public

微信服务商平台的公开站（面向客户的官网），纯静态多页站点。

中文 | [English](README.en.md)

本仓库是 [wx-component-pro](https://gitee.com/qiuxsgit/wx-component-pro-workspace) 的子模块，整体介绍与一键体验见工作区 README。

Astro 6 · TypeScript · Tailwind CSS 4

页面有首页、产品服务、关于、联系和 404。站点不登录、不调后端接口、不持有任何凭据。页面上只写服务端已经实现的能力，以工作区的 [`docs/capability-inventory.md`](https://gitee.com/qiuxsgit/wx-component-pro-workspace/blob/master/docs/capability-inventory.md) 为准，不放「即将上线」之类的占位。

## 本地开发

```bash
nvm use          # Node 24，见 .nvmrc（Astro 6 要求 Node 22.12+）
npm install
npm run dev      # http://localhost:4321
```

`npm run dev` 用来开发页面结构。品牌素材只在 `npm run build` 时复制进产物，要看配置后的完整效果，用：

```bash
npm run build
npm run preview
```

## 站点资料

品牌名、运营主体、联系方式、备案号都从环境变量读取，由 `src/config/site.ts` 统一提供给页面，代码里不写死。本地把变量写进 `.env.local`（模板是 [`.env.example`](.env.example)，`.env.local` 已被 git 忽略），`npm run build` 会读取它；已经存在的进程环境变量优先。

| 变量 | 用在哪里 | 留空时 |
|------|----------|--------|
| `SITE_NAME` | 页头、页脚、页面标题 | 显示「微信第三方平台」 |
| `SITE_OPERATOR` | 页脚版权行 | 用 `SITE_NAME` |
| `SITE_ICP` | 页脚，链接到工信部备案查询 `https://beian.miit.gov.cn/` | 不渲染 |
| `SITE_POLICE` | 页脚，公安备案号 | 不渲染 |
| `SITE_EMAIL` | 联系页，邮箱卡片 | 不渲染 |
| `SITE_WECHAT` | 联系页，微信卡片 | 不渲染 |
| `SITE_QQ` | 联系页，QQ 卡片 | 不渲染 |
| `SITE_ASSET_DIR` | 品牌素材所在目录 | 用 `.site-assets/` |

三个联系方式都为空时，联系页只剩标题，不显示引导语和卡片。

在管理端「平台 → 官网设置」填写微信工作台地址。官网浏览器通过同源 `/api/public/v1/site` 读取配置。配置留空时隐藏入口。两站使用同一主域下的 HTTPS 子域时，服务端通过 `USER_AUTH_PUBLIC_ORIGINS` 允许官网查询工作台登录状态。开发服务器将官网设置接口代理到 `http://127.0.0.1:8080`。

**境内网站必须在页脚展示 ICP 备案号**，上线前一定要填 `SITE_ICP`，备案号要与正式访问的域名匹配。

品牌素材放在 `SITE_ASSET_DIR` 指定的目录，可以是仓库外的路径。文件名固定，清单在 [`src/config/site-assets.json`](src/config/site-assets.json)：

| 文件 | 用途 | 缺失时 |
|------|------|--------|
| `brand-mark.png` | 页头与页脚的品牌标 | 页头使用 `public/favicon.svg`，页脚只显示站名 |
| `favicon.png` | 浏览器标签图标 | 用 `public/favicon.svg` |
| `apple-touch-icon.png` | iOS 主屏图标 | 不输出 |
| `qq-icon.png` | 联系页 QQ 卡片的按钮图标 | 按钮显示文字「打开 QQ」 |

构建时只复制清单里存在的文件，输出到 `dist/site-assets/`。`.site-assets/` 已被 git 忽略。`public/` 放随源码发布的公开静态文件（`favicon.svg`、`robots.txt`）。

## 构建与部署

产物是 `dist/` 下的 HTML 和带 hash 的 `_astro/` 资源，没有进程、不需要重启。三种方式任选其一。

**1. 自己构建并托管 `dist/`**

```bash
npm ci
npm run build    # 读取 .env.local，执行 astro check 与 astro build，产物在 dist/
```

把 `dist/` 的内容放到 Nginx 的 root 目录，按下面的片段配置。站点资料缺什么就不渲染什么，构建不会因此失败。

**2. 用 `scripts/deploy.sh` 构建并同步到目标机**

脚本依次执行 `npm ci` → `npm run build` → 写入 `dist/version.json` → 把 `dist/` rsync 到每台目标机的静态目录。需要 Node 24+、`rsync` 和到目标机的免密 ssh。

```bash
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

这条路径比方式 1 严格：`SITE_NAME`、`SITE_OPERATOR`、`SITE_EMAIL`、`SITE_WECHAT`、`SITE_QQ`、`SITE_ICP` 六个变量与清单里的四个素材缺一个，构建就失败并列出缺了什么。站点资料要在运行脚本的环境里提供（`.env.local` 或环境变量）。

> **[重要] 同步带 `--delete`**：`wxc_public_path` 下除本站产物外不要放别的东西，会被清掉。管理端若在同一台机上，用另一个目录，两者互不覆盖。同步分两趟（先只上传、后才删旧），结束时会在目标机上校验 index.html 引用的每个 `_astro/` 资源都真的存在。
>
> 部署后访问 `/version.json` 可以确认线上是哪个提交。

**3. Docker**

```bash
docker build -t wx-component-pro-public \
  --build-arg SITE_NAME=花翠微信服务商 \
  --build-arg SITE_OPERATOR=花翠网络科技有限公司 \
  --build-arg SITE_ICP=京ICP备00000000号-1 \
  --build-arg SITE_REQUIRE_CONFIG=1 \
  .
docker run -d --name wxcp-public -p 127.0.0.1:8082:80 wx-component-pro-public
```

镜像用 Nginx 托管 `dist/`，监听 80，未知路径返回 404 页，配置在 `docker/nginx.conf`。启动时通过 `API_UPSTREAM` 指定官网设置接口的服务端地址，默认 `http://server:8080`。

构建阶段支持 `SITE_NAME`、`SITE_OPERATOR`、`SITE_ICP`、`SITE_POLICE`、`SITE_EMAIL`、`SITE_WECHAT`、`SITE_QQ`、`SITE_REQUIRE_CONFIG` 对应的 `--build-arg`，`.env.local` 不会进入构建上下文（`.dockerignore` 排除了 `.env*`），只能靠 `--build-arg` 传。这些值在构建时就写进静态 HTML，改了要重新 `docker build`。品牌素材（`brand-mark.png` 等）要提前放进 `.site-assets/`，它没被 `.dockerignore` 排除，存在的话会随构建上下文一起带入镜像。不传任何 `--build-arg` 时站点名为「微信第三方平台」，没有备案号和联系方式，仅适合本地体验。正式上线的站点必须展示 ICP 备案号。工作区根目录的 `docker-compose.yml` 用的就是这个镜像。

## Nginx

这是**多页静态站，不是 SPA**：`/about` 对应 `about/index.html`，找不到的路径返回 404 页，**不要**像管理端那样回落到 `/index.html`。

```nginx
server_name www.example.com;
root /web/deploy/wx-component-pro-public;   # 与部署时的静态目录一致

location = /api/public/v1/site {
    proxy_set_header Cookie "";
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

## 质量门控

提交前三项必须全部通过：

```bash
npm run typecheck && npm run lint && npm run build
```

`typecheck` 要求 0 errors、0 warnings、0 hints。本仓目前没有需要单测的纯逻辑，所以没有 `test` 脚本。贡献流程见 [`CONTRIBUTING.md`](CONTRIBUTING.md)。

## 许可证

[GPL-3.0](LICENSE)
