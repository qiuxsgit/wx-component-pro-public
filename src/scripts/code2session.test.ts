import { expect, it } from 'vitest'
import docs from '../config/docs.json'
import { markdown, requestExample, signingInput, type Language } from './document'

const path = '/docs/api/code2session/'
const endpoint = '/api/v1/integration/code2session'
const origin = 'https://api.example.com:8443'

it('换码文档按实际路径和两字段正文签名，明确服务端保管会话密钥', async () => {
  const page = docs.pages.find(p => p.path === path)
  expect(page?.title).toBe('小程序登录换码')
  const api = docs.code2session
  const s = api.sample
  expect(api.path).toBe(endpoint)
  expect(Object.keys(s.body)).toEqual(['appid', 'js_code'])
  const raw = ['POST', endpoint, s.key, s.timestamp, s.nonce, JSON.stringify(s.body)].join('\n')
  expect(signingInput(api)).toBe(raw)
  const utf8 = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', utf8.encode(s.secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const mac = await crypto.subtle.sign('HMAC', key, utf8.encode(raw))
  expect(Array.from(new Uint8Array(mac), n => n.toString(16).padStart(2, '0')).join('')).toBe(s.signature)
  const text = markdown(docs, path, undefined, origin)
  expect(text).toContain('mp:Code2Session')
  expect(text).toContain('目标小程序')
  expect(text).not.toContain('允许小程序登录换码')
  expect(text).toContain('session_key')
  expect(text).not.toContain('authorizer-access-token')
  expect(api.responses[0].body.data).toMatchObject({ openid: expect.any(String), unionid: '', session_key: expect.any(String) })
})

it.each(Object.keys(docs.token.examples) as Language[])('换码 %s 示例与 Markdown 一致，不混入取令牌接口', language => {
  const example = requestExample(docs.code2session, language, origin)
  const text = markdown(docs, path, language, origin)
  expect(text).toContain(example)
  expect(text).toContain('POST ' + origin + endpoint)
  expect(text).toContain(docs.code2session.sample.signature)
  expect(text).not.toContain('authorizer-access-token')
  expect(text).not.toContain('access_token')
  expect(text).toContain('X-Signature')
  expect(text).toContain('requestId')
  expect(example).toContain('js_code')
  if (language === 'JSON') expect(Object.keys(JSON.parse(example))).toEqual(['appid', 'js_code'])
  else {
    expect(example).toContain(origin)
    expect(example).toContain(endpoint)
    expect(example).toContain('X-Signature')
  }
})

it('复制访问密钥指南时按业务操作验收，区分用途开关与独立授权', () => {
  const text = markdown(docs, '/docs/access-keys/', undefined, origin)
  expect(text).toMatch(/「绑定策略」.*移除/)
  expect(text).not.toContain('仅追加新策略')
  const acceptance = text.split('## 验收')[1]
  expect(acceptance).toMatch(/换码.*openid.*session_key/)
  expect(acceptance).toMatch(/跳转.*目标小程序/)
  expect(acceptance).toMatch(/仅对.*wechat:GetAccessToken.*data\.access_token 非空/)
  expect(acceptance).toMatch(/未获.*取令牌.*拒绝/)
  expect(acceptance).not.toContain('使用 POST /api/v1/integration/authorizer-access-token 验证')
  for (const page of [text, markdown(docs, path, undefined, origin)]) {
    expect(page).toMatch(/用途开关.*所选账号.*可取令牌/)
    expect(page).toContain('启用策略后')
  }
})
