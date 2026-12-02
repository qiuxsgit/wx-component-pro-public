# wx-component-pro-public

微信服务商平台的公开站（面向客户的官网）。纯静态多页站点。

Astro 6 · TypeScript · Tailwind CSS 4

## 本地开发

```bash
nvm use          # Node 24，见 .nvmrc（Astro 6 要求 Node 22.12+）
npm install
npm run dev      # http://localhost:4321
```

## 构建与部署

日常发布走 Jenkins（`Jenkinsfile`，**纯手动、无参数**，进 job 点「Build Now」即可），
它做的事就是 `npm ci` → `npm run build` → 把 `dist/` rsync 到目标机的静态目录。

目标机与静态目录**写死在 `Jenkinsfile` 的 `environment` 里**：`root@nginx1` +
`/web/deploy/wx-component-pro-public`（即 Nginx 的 root）。管理端在同一台机上，目录是
`/web/deploy/wx-component-pro-admin`，两者互不覆盖。

Node 用 Jenkins 全局工具 `node-v24.22.1`（Manage Jenkins → Tools → NodeJS，已配好），
与本仓 `.nvmrc` 一致。管理端用的 `node-v20.19.4` 跑不了 Astro 6。

也可以在本机直接跑同一个脚本：

```bash
npm run build    # 只构建，产物在 dist/

# 构建 + 同步（等价于 Jenkins 那条流水线做的事）
wxc_public_host=root@nginx1 \
wxc_public_path=/web/deploy/wx-component-pro-public \
bash scripts/deploy.sh
```

> **[重要] 同步带 `--delete`**：`wxc_public_path` 下除本站产物外不要放别的东西，会被清掉。
> 同步分两趟（先只上传、后才删旧），结束时会在目标机上校验 index.html 引用的每个
> `_astro/` 资源都真的存在。部署后访问 `/version.json` 可确认线上跑的是哪个 commit。

Nginx 关键片段。这是**多页静态站，不是 SPA**：`/about` 对应 `about/index.html`，
找不到的路径返回 404 页，**不要**像管理端那样回落到 `/index.html`：

```nginx
root /web/deploy/wx-component-pro-public;   # 与 Jenkinsfile 里的 wxc_public_path 一致

location / {
    try_files $uri $uri/ =404;
}
error_page 404 /404.html;

# HTML 不缓存：它引用的是带 hash 的资源文件名，缓存住旧 HTML 会去要已被 --delete 的旧文件。
location ~ \.html$ {
    add_header Cache-Control "no-cache";
}

# 带 hash 的资源可以永久缓存——内容变了文件名就变了。
location /_astro/ {
    add_header Cache-Control "public, max-age=31536000, immutable";
}
```

## 站点资料

通过构建环境或本地 `.env.local` 填写 [`.env.example`](.env.example) 中的变量。已有进程环境优先。品牌原标、图标和案例截图放在 `SITE_ASSET_DIR` 指定的目录，默认使用 `.site-assets/`，也可使用仓库外的目录。`public/` 用于随源码发布的公开静态文件。构建按 [素材清单](src/config/site-assets.json) 复制已有文件。

`npm run dev` 用于开发页面结构，配置素材的完整效果通过以下命令预览。

```bash
npm run build
npm run preview
```

通用构建按可用资料渲染。部署脚本要求工作室名称、运营主体、三个联系方式、ICP 备案号和全部清单素材。发布流程应在同步前提供这些输入。备案号应与正式访问的域名匹配，页脚链接指向工信部备案查询。

Jenkins 从 `wx-component-pro-public-build-input` 文件凭据读取 gzip 压缩包。包内的 `site.env` 提供站点变量，`assets/` 放置素材清单中的文件。更新站点资料时替换这份凭据并重新构建。
