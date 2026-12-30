import { describe, expect, it } from 'vitest'
import docs from '../config/docs.json'
import { markdown, signingInput, type Language } from './document'
import { sign, tokenPath, tokenRequest } from './token'

describe('获取微信账号令牌', () => {
  it('匹配接入文档的固定签名', async () => {
    const signature = await sign('ak_example', 'example-secret', '1700000000',
      '000102030405060708090a0b0c0d0e0f', '{"appid":"wx1"}')
    expect(signature).toBe('0c402e794592faf8da8bb16283b8c547d33fe3a38df190973787988921e2f323')
  })

  it('签名与实际发送的正文一致，每次使用新的 nonce，不发送密钥原文或 Cookie', async () => {
    const make = () => tokenRequest('ak_test', 'secret-123', 'wx_123')
    const request = await make()
    expect(request.credentials).toBe('omit')
    expect(request.redirect).toBe('error')
    expect(request.body).toBe('{"appid":"wx_123"}')
    expect(JSON.stringify(request)).not.toContain('secret-123')
    const headers = request.headers
    expect(headers['X-Nonce']).toMatch(/^[a-f0-9]{32}$/)
    expect(headers['X-Nonce']).not.toBe((await make()).headers['X-Nonce'])
    expect(headers['X-Timestamp']).toMatch(/^\d{10}$/)
    expect(headers['X-Signature']).toBe(await sign('ak_test', 'secret-123',
      headers['X-Timestamp'], headers['X-Nonce'], request.body))
  })
})

describe('接口文档', () => {
  const path = '/docs/api/authorizer-access-token/'
  it('展示的请求路径和固定签名原文与在线测试一致', async () => {
    const { sample } = docs.token
    expect(docs.token.path).toBe(tokenPath)
    expect(signingInput(docs.token)).toBe([
      'POST', tokenPath, sample.key, sample.timestamp, sample.nonce, JSON.stringify(sample.body),
    ].join('\n'))
    expect(await sign(sample.key, sample.secret, sample.timestamp, sample.nonce, JSON.stringify(sample.body)))
      .toBe(sample.signature)
  })

  it.each(Object.keys(docs.token.examples) as Language[])('Markdown 包含当前 %s 示例', language => {
    const text = markdown(docs, path, language)
    expect(text).toContain(docs.token.examples[language].join('\n'))
    expect(text.match(/## 请求示例/g)).toHaveLength(1)
    expect(text).toContain('POST {WXCP_API_BASE}' + tokenPath)
    if (language !== 'JSON') expect(docs.token.examples[language].join('\n')).toContain('WXCP_API_BASE')
    expect(text).toContain('X-Signature')
    expect(text).toContain(docs.token.sample.signature)
  })

  it('每篇文档都带上当前环境的根地址，签名仍只使用路径', () => {
    const origin = 'https://api.example.com:8443'
    for (const page of docs.pages) {
      const text = markdown(docs, page.path, undefined, origin)
      expect(text).toContain('WXCP_API_BASE = ' + origin)
      expect(text).not.toContain('{WXCP_API_BASE}')
    }
    const api = markdown(docs, path, 'Python', origin)
    expect(api).toContain('POST ' + origin + tokenPath)
    expect(api).toContain('POST\n' + tokenPath + '\n')
  })

  it('每篇指南可独立分享，Markdown 以各自接入任务为准', () => {
    expect(new Set(docs.pages.map(page => page.path)).size).toBe(docs.pages.length)
    for (const page of docs.pages) {
      const text = markdown(docs, page.path)
      expect(text).toContain(page.task)
      expect(text).toContain(page.acceptance[0])
    }
  })
})
