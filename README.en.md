# wx-component-pro-public

Public website (the customer-facing site) for the WeChat third-party platform service. A static multi-page site.

[中文](README.md) | English

This repository is a submodule of [wx-component-pro](https://gitee.com/qiuxsgit/wx-component-pro-workspace). See the workspace README for the overall introduction and the one-command demo. Detailed docs are in Chinese.

Astro 6 · TypeScript · Tailwind CSS 4

The site covers official accounts, mini programs, teams, integration and AI writing, with a developer center and API reference. The site reads public site settings and masked Workbench session data. The WeChat Workbench handles sign-in. The site only describes capabilities the server has already implemented, as listed in the workspace's [`docs/capability-inventory.md`](https://gitee.com/qiuxsgit/wx-component-pro-workspace/blob/master/docs/capability-inventory.md).

## Repository layout

| Entry point | Responsibility |
| --- | --- |
| [src/pages/](src/pages/) and [src/pages/docs/](src/pages/docs/) | Astro routes and static API reference pages |
| [src/layouts/](src/layouts/), [src/components/](src/components/) and [src/styles/](src/styles/) | Layouts, navigation, shared components and styles |
| [src/config/](src/config/) | Site information in `site.ts`, product descriptions in `products.ts` and legacy links in `services.ts` and API content in `docs.json` |
| [src/scripts/](src/scripts/) | Documentation search, Markdown export and live token tests |
| [public/](public/), [scripts/](scripts/) and [docker/nginx.conf](docker/nginx.conf) | Static assets, build and deployment scripts, and container routing |

## Local development

```bash
nvm use          # Node 24, see .nvmrc (Astro 6 needs Node 22.12+)
npm install
npm run dev      # http://localhost:4321
```

Use `npm run dev` to work on the pages. Use these commands to preview the static build.

```bash
npm run test
npm run build
npm run test:dist
npm run preview
```

## Site information

The static site name, operator, contact details and registration numbers come from environment variables through `src/config/site.ts`. For local builds, set them in `.env.local` using [`.env.example`](.env.example) as a template. Any variables already set in the process environment take precedence.

| Variable | Where it appears | When empty |
|----------|------------------|------------|
| `SITE_NAME` | static site name when the platform name is unavailable | shows "微信第三方平台" |
| `SITE_OPERATOR` | footer copyright line | uses the displayed site name |
| `SITE_PUBLIC_URL` | Public HTTPS origin for the mandatory registration check in strict builds | local builds use static values |
| `SITE_ICP` | footer, linked to the MIIT registration lookup `https://beian.miit.gov.cn/` | not rendered |
| `SITE_POLICE` | footer, public security registration number | not rendered |
| `SITE_EMAIL` | contact page, email card | not rendered |
| `SITE_WECHAT` | contact page, WeChat card | not rendered |
| `SITE_QQ` | contact page, QQ card | not rendered |
| `SITE_ASSET_DIR` | directory with the contact page's QQ button icon | `.site-assets/` |

When all three contact fields are empty, the contact page shows only its title, without the intro text or cards.

Set the platform name, PNG icon and WeChat Workbench URL under Platform Settings → Public Site Settings in the admin console. The public site reads the same-origin `/api/public/v1/site` endpoint on each visit or refresh. Refresh the site after saving to see the new branding. An empty Workbench URL hides the link.

Manage published mini program examples and site registrations in the admin Public Site settings. Uploads go directly to GFS. Screenshots support JPEG, PNG and WebP. Registration icons and mini program codes support JPEG and PNG. The size limit is 512 KB per image. New examples are hidden until published. The home page requests `/api/public/v1/site?include=cases`.

Both registration links are editable and have defaults. In strict builds, set `SITE_PUBLIC_URL` to the official HTTPS origin to check the live configuration before publishing and retain a snapshot for first paint. If supplied, `SITE_ICP` must match the live number. Without that origin, strict builds stop. For local previews, run a regular build with static values. Verify the displayed values and both destinations on the target domain. Runtime changes take effect on refresh.

When a platform icon is unavailable or fails to load, the site and browser tab use the built-in [`public/favicon.svg`](public/favicon.svg). The iOS home screen uses the PNG version of the same artwork, [`public/open-source-touch-icon.png`](public/open-source-touch-icon.png).

To add an icon to the QQ button on the contact page, place `qq-icon.png` in the directory named by `SITE_ASSET_DIR`. The build copies it to `dist/site-assets/` when present. The button displays "打开 QQ" when the icon is unavailable. See the build asset list in [`src/config/site-assets.json`](src/config/site-assets.json).

## Build and deploy

The output is HTML plus hashed `_astro/` assets under `dist/`: no process, no restart. Pick one of three ways.

**1. Build and host `dist/` yourself**

```bash
npm ci
npm run build    # reads .env.local, runs astro check and astro build, output in dist/
```

Put the contents of `dist/` in the Nginx root and configure it as shown below. Missing site information is simply not rendered; the build does not fail because of it.

**2. Build and sync to target hosts with `scripts/deploy.sh`**

The script runs `npm ci` → `npm run build` → writes `dist/version.json` → rsyncs `dist/` to the static directory on each target host. It needs Node 24+, `rsync` and passwordless ssh to the targets.

```bash
SITE_PUBLIC_URL=https://www.example.com \
wxc_public_host=root@nginx1 \
wxc_public_path=/web/deploy/wx-component-pro-public \
bash scripts/deploy.sh
```

| Variable | Notes |
|----------|-------|
| `wxc_public_host` | **Required**. ssh targets, comma-separated |
| `wxc_public_path` | **Required**. Absolute static directory on the targets, i.e. the Nginx root |
| `SSH_OPTS` | Optional. Extra ssh options, default `-o BatchMode=yes` |
| `BUILD_NUMBER` | Optional. Build number written to `version.json` |

This route requires `SITE_NAME`, `SITE_OPERATOR`, `SITE_EMAIL`, `SITE_WECHAT`, `SITE_QQ`, `qq-icon.png` and a valid ICP number from `SITE_PUBLIC_URL`. The build fails and lists any missing values or files. Provide the variables through `.env.local` or the process environment.

> **[Important] The sync uses `--delete`**: keep nothing but this site's output under `wxc_public_path`, or it will be removed. If the admin console is on the same host, give it a different directory so the two do not overwrite each other. The sync runs in two passes (upload first, delete old files second), and at the end it checks on the target that every `_astro/` asset referenced by index.html exists.
>
> After deploying, open `/version.json` to see which commit is live.

**3. Docker**

```bash
docker build -t wx-component-pro-public \
  --build-arg SITE_NAME="Your Site Name" \
  --build-arg SITE_OPERATOR="Your Company Ltd." \
  --build-arg SITE_ICP="京ICP备00000000号-1" \
  .
docker run -d --name wxcp-public -p 127.0.0.1:8082:80 wx-component-pro-public
```

The image serves `dist/` with Nginx on port 80 and returns the 404 page for unknown paths. The config is `docker/nginx.conf`. Set `API_UPSTREAM` when running the image to point the site settings proxy at the backend. It defaults to `http://server:8080`.

Pass `SITE_NAME`, `SITE_OPERATOR`, `SITE_PUBLIC_URL`, `SITE_ICP`, `SITE_POLICE`, `SITE_EMAIL`, `SITE_WECHAT`, `SITE_QQ` and `SITE_REQUIRE_CONFIG` with `--build-arg`. The `.dockerignore` excludes `.env*`. These variables take effect at build time and require an image rebuild to change. To include a QQ button icon, put `qq-icon.png` in the build context's `.site-assets/` directory. By default, the static name is "微信第三方平台" and the registration and contact fields are empty. A live site must show its ICP registration number. The workspace `docker-compose.yml` uses this image.

## Nginx

This is a **multi-page static site, not an SPA**: `/about` maps to `about/index.html`, and unknown paths return the 404 page. **Do not** fall back to `/index.html` the way the admin console does.

```nginx
server_name www.example.com;
root /web/deploy/wx-component-pro-public;   # same as the static directory you deploy to

location = /api/public/v1/site {
    proxy_set_header Cookie "";
    proxy_pass http://wx_component_pro;    # your backend upstream
}

# Only needed when the configured API shares the public site origin.
location = /api/v1/integration/authorizer-access-token {
    proxy_set_header Cookie "";
    proxy_cache off;
    add_header Cache-Control "no-store" always;
    proxy_pass http://wx_component_pro;
}

location / {
    try_files $uri $uri/ =404;
}
error_page 404 /404.html;

# Do not cache HTML: it references hashed asset names, and cached old HTML asks for files that --delete has removed.
location ~ \.html$ {
    add_header Cache-Control "no-cache";
}

# Hashed assets can be cached forever; new content means a new file name.
location /_astro/ {
    add_header Cache-Control "public, max-age=31536000, immutable";
}
```

The complete server block (certificates, HTTPS) is in section 6.1 of the workspace [`docs/deployment.md`](https://gitee.com/qiuxsgit/wx-component-pro-workspace/blob/master/docs/deployment.md).

## API documentation

Mini program login code exchange is documented at `/docs/api/code2session/`. It includes a signing test vector and request and response examples for server-side integration.

The `/docs/` section covers access keys, signatures and the token endpoint at `/docs/api/authorizer-access-token/`. Edit [src/config/docs.json](src/config/docs.json) and rebuild to update the reference and examples.

Live tests require HTTPS or localhost and use real WeChat accounts. Use a short-lived test key. The browser signs requests locally and sends neither cookies nor the AccessSecret. Examples, Markdown and live tests use the configured HTTPS integration origin. For cross-origin tests, allow the public site origin, OPTIONS preflight, POST and the signature headers on the API server.

## Quality gate

Run these checks before committing.

```bash
npm run typecheck && npm run lint && npm test && npm run build
```

`typecheck` must report 0 errors, 0 warnings and 0 hints. Tests cover request signing, API calls and copying documentation. The contribution process is in [`CONTRIBUTING.md`](CONTRIBUTING.md).

## License

[AGPL-3.0-only](LICENSE)
