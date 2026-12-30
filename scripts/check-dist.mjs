// 验收 Astro 输出的静态路由和深链，不访问运行时服务。
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const pages = [
  '/', '/products/official-account/', '/products/mini-program/',
  '/products/team/', '/products/open-platform/', '/ai/', '/developers/',
  '/services/', '/about/', '/contact/', '/404.html', '/docs/',
  '/docs/access-keys/', '/docs/signature/', '/docs/api/authorizer-access-token/', '/docs/api/code2session/',
]
const read = path => readFileSync(join('dist', path, path.endsWith('/') ? 'index.html' : ''), 'utf8')
const site = new Map(pages.map(path => [path, read(path)]))
for (const [path, html] of site) {
  assert.match(html, /<h1[\s>]/, path)
  assert.match(html, /<footer[\s>]/, path)
  if (path.startsWith('/docs/')) {
    const intro = html.split('<section')[0]
    assert.match(intro, /id="integration-origin"/, path)
    assert.match(intro, /data-copy="integration-origin"/, path)
  }
  assert.match(html, /data-register\b/, path)
  for (const [, link] of html.matchAll(/<a\b[^>]*\bhref="((?:\/|#)[^"]*)"/g)) {
    const { pathname, hash } = new URL(link, 'https://example.org' + path)
    assert.ok(site.has(pathname), path + ' → ' + link)
    if (hash) assert.ok(site.get(pathname).includes('id="' + hash.slice(1) + '"'), path + ' → ' + link)
  }
}
for (const section of ['authorization', 'release', 'events']) {
  assert.ok(site.get('/services/').includes('id="' + section + '"'), section)
}
assert.match(site.get('/'), /管好公众号和小程序/)
const loginPath = '/docs/api/code2session/'
for (const path of ['/developers/', '/docs/', '/docs/access-keys/', '/docs/signature/', '/docs/api/authorizer-access-token/']) {
  assert.ok(site.get(path).includes('href="' + loginPath + '"'), path)
}
for (const path of ['/docs/access-keys/', loginPath]) {
  const html = site.get(path)
  for (const text of ['权限策略', '密钥管理', 'mp:Code2Session', '目标小程序']) {
    assert.ok(html.includes(text), path + ' 缺少 ' + text)
  }
  assert.doesNotMatch(html, /允许小程序登录换码/, path)
}
for (const path of ['/docs/access-keys/', '/docs/api/authorizer-access-token/']) {
  assert.ok(site.get(path).includes('wechat:GetAccessToken'), path)
}
const loginDoc = site.get(loginPath)
assert.ok(loginDoc.includes('id="path">/api/v1/integration/code2session</code>'))
for (const field of ['js_code', 'data.openid', 'data.unionid', 'data.session_key', 'id="errors"', 'id="lang"', 'id="markdown"']) {
  assert.ok(loginDoc.includes(field), field)
}
assert.doesNotMatch(loginDoc, /id="(?:test-form|try)"|data\.access_token/)
const apiDoc = site.get('/docs/api/authorizer-access-token/')
assert.match(apiDoc, /id="test-url"/)
assert.match(apiDoc, /type="submit" disabled/)
assert.match(site.get('/developers/'), /\/docs\/api\/authorizer-access-token\/#test/)
console.log('已核对 %d 个页面的静态入口和链接', site.size)
