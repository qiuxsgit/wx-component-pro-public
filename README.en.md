# wx-component-pro-public

Public website (the customer-facing site) for the WeChat third-party platform service. A static multi-page site.

[中文](README.md) | English

This repository is a submodule of [wx-component-pro](https://gitee.com/qiuxsgit/wx-component-pro-workspace). See the workspace README for the overall introduction and the one-command demo. Detailed docs are in Chinese.

Astro 6 · TypeScript · Tailwind CSS 4

The pages are home, services, about, contact and 404. The site has no login, calls no backend API and holds no credentials. It only describes capabilities the server has already implemented, as listed in the workspace's [`docs/capability-inventory.md`](https://gitee.com/qiuxsgit/wx-component-pro-workspace/blob/master/docs/capability-inventory.md), with no "coming soon" placeholders.

## Local development

```bash
nvm use          # Node 24, see .nvmrc (Astro 6 needs Node 22.12+)
npm install
npm run dev      # http://localhost:4321
```

Use `npm run dev` for working on page structure. Brand assets are copied into the output only by `npm run build`; to see the configured result, run:

```bash
npm run build
npm run preview
```

## Site information

Brand name, operator, contact details and registration numbers come from environment variables and reach the pages through `src/config/site.ts`; nothing is hard-coded. Locally, put the variables in `.env.local` (template: [`.env.example`](.env.example); `.env.local` is ignored by git). `npm run build` reads it, and variables already set in the process environment win.

| Variable | Where it appears | When empty |
|----------|------------------|------------|
| `SITE_NAME` | header, footer, page titles | shows "微信第三方平台" |
| `SITE_OPERATOR` | footer copyright line | falls back to `SITE_NAME` |
| `SITE_ICP` | footer, linked to the MIIT registration lookup `https://beian.miit.gov.cn/` | not rendered |
| `SITE_POLICE` | footer, public security registration number | not rendered |
| `SITE_EMAIL` | contact page, email card | not rendered |
| `SITE_WECHAT` | contact page, WeChat card | not rendered |
| `SITE_QQ` | contact page, QQ card | not rendered |
| `SITE_ASSET_DIR` | directory with brand assets | `.site-assets/` |

When all three contact fields are empty, the contact page shows only its title, without the intro text or cards.

**Websites in mainland China must show their ICP registration number in the footer.** Fill in `SITE_ICP` before going live; the number must match the domain the site is served on.

Brand assets go in the directory named by `SITE_ASSET_DIR`, which may be outside the repository. File names are fixed and listed in [`src/config/site-assets.json`](src/config/site-assets.json):

| File | Used for | When missing |
|------|----------|--------------|
| `brand-mark.png` | brand mark in header and footer | no icon |
| `favicon.png` | browser tab icon | `public/favicon.svg` is used |
| `apple-touch-icon.png` | iOS home screen icon | not emitted |
| `qq-icon.png` | button icon on the contact page's QQ card | the button shows the text "打开 QQ" |

The build copies only the listed files that exist, into `dist/site-assets/`. `.site-assets/` is ignored by git. `public/` holds public static files shipped with the source (`favicon.svg`, `robots.txt`).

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

This route is stricter than route 1: if any of `SITE_NAME`, `SITE_OPERATOR`, `SITE_EMAIL`, `SITE_WECHAT`, `SITE_QQ`, `SITE_ICP` or any of the four listed assets is missing, the build fails and lists what is missing. Provide the site information in the environment that runs the script (`.env.local` or environment variables).

> **[Important] The sync uses `--delete`**: keep nothing but this site's output under `wxc_public_path`, or it will be removed. If the admin console is on the same host, give it a different directory so the two do not overwrite each other. The sync runs in two passes (upload first, delete old files second), and at the end it checks on the target that every `_astro/` asset referenced by index.html exists.
>
> After deploying, open `/version.json` to see which commit is live.

**3. Docker**

```bash
docker build -t wx-component-pro-public \
  --build-arg SITE_NAME="Your Site Name" \
  --build-arg SITE_OPERATOR="Your Company Ltd." \
  --build-arg SITE_ICP="京ICP备00000000号-1" \
  --build-arg SITE_REQUIRE_CONFIG=1 \
  .
docker run -d --name wxcp-public -p 127.0.0.1:8082:80 wx-component-pro-public
```

The image serves `dist/` with Nginx on port 80 and returns the 404 page for unknown paths. The config is `docker/nginx.conf`.

The build stage accepts `--build-arg` for `SITE_NAME`, `SITE_OPERATOR`, `SITE_ICP`, `SITE_POLICE`, `SITE_EMAIL`, `SITE_WECHAT`, `SITE_QQ` and `SITE_REQUIRE_CONFIG`. `.env.local` never enters the build context (`.dockerignore` excludes `.env*`), so these values can only be passed via `--build-arg`. They are baked into the static HTML at build time; changing them means rebuilding the image, not setting a runtime environment variable. Put brand assets (`brand-mark.png`, etc.) in `.site-assets/` before building — it is not excluded by `.dockerignore`, so it is included in the build context if present. With no `--build-arg` at all, site information takes its defaults: the name shows as "微信第三方平台", with no registration number and no contact details — fine for trying things out locally, but a live site must show its ICP registration number. The workspace `docker-compose.yml` uses this image.

## Nginx

This is a **multi-page static site, not an SPA**: `/about` maps to `about/index.html`, and unknown paths return the 404 page. **Do not** fall back to `/index.html` the way the admin console does.

```nginx
server_name www.example.com;
root /web/deploy/wx-component-pro-public;   # same as the static directory you deploy to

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

## Quality gate

All three checks must pass before committing:

```bash
npm run typecheck && npm run lint && npm run build
```

`typecheck` must report 0 errors, 0 warnings and 0 hints. There is no pure logic that needs unit tests yet, so there is no `test` script. The contribution process is in [`CONTRIBUTING.md`](CONTRIBUTING.md).

## License

[GPL-3.0](LICENSE)
