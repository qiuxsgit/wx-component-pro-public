import { spawnSync } from 'node:child_process'
import { chmodSync, copyFileSync, mkdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import assetNames from '../src/config/site-assets.json' with { type: 'json' }

const input = process.env.SITE_ASSET_DIR?.trim() || '.site-assets'
const assets = assetNames.filter(name => statSync(join(input, name), { throwIfNoEntry: false })?.isFile())

if (process.env.SITE_REQUIRE_CONFIG === '1') {
  const required = ['SITE_NAME', 'SITE_OPERATOR', 'SITE_EMAIL', 'SITE_WECHAT', 'SITE_QQ', 'SITE_ICP']
  const missing = [
    ...required.filter(key => !process.env[key]?.trim()),
    ...assetNames.filter(name => !assets.includes(name)),
  ]
  if (missing.length) {
    console.error(`缺少公开站构建资料：${missing.join('、')}`)
    process.exit(1)
  }
}

const env = { ...process.env, SITE_AVAILABLE_ASSETS: JSON.stringify(assets) }
for (const command of ['check', 'build']) {
  const result = spawnSync(process.execPath, ['node_modules/astro/bin/astro.mjs', command], {
    env,
    stdio: 'inherit',
  })
  if (result.error) throw result.error
  if (result.status !== 0) process.exit(result.status ?? 1)
}

if (assets.length) {
  const output = 'dist/site-assets'
  mkdirSync(output, { recursive: true })
  for (const name of assets) {
    const target = join(output, name)
    copyFileSync(join(input, name), target)
    chmodSync(target, 0o644)
  }
}
