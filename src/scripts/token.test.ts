import { describe, expect, it } from 'vitest'
import docs from '../config/docs.json'
import { markdown, requestExample, signingInput, type Language } from './document'
import { sign, tokenPath, tokenRequest } from './token'

describe('获取微信账号令牌', () => {
  it('匹配接入文档的固定签名', async () => {
    const signature = await sign('ak_example', 'example-secret', '1700000000',
      '000102030405060708090a0b0c0d0e0f', '{"appid":"wx1"}')
    expect(signature).toBe('0c402e794592faf8da8bb16283b8c547d33fe3a38df190973787988921e2f323')
  })

  it('签名与实际发送的正文一致，每次使用新的 nonce，不发送密钥原文或 Cookie', async () => {
    const origin = 'https://api.example.com:8443'
    const make = () => tokenRequest(origin, 'ak_test', 'secret-123', 'wx_123')
    const request = await make()
    expect(request.url).toBe(origin + tokenPath)
    expect(request.method).toBe('POST')
    expect(request.credentials).toBe('omit')
    expect(request.redirect).toBe('error')
    const body = await request.text()
    expect(body).toBe('{"appid":"wx_123"}')
    expect(JSON.stringify([...request.headers])).not.toContain('secret-123')
    const nonce = request.headers.get('X-Nonce')!
    const timestamp = request.headers.get('X-Timestamp')!
    expect(nonce).toMatch(/^[a-f0-9]{32}$/)
    expect(nonce).not.toBe((await make()).headers.get('X-Nonce'))
    expect(timestamp).toMatch(/^\d{10}$/)
    expect(request.headers.get('X-Signature')).toBe(await sign('ak_test', 'secret-123', timestamp, nonce, body))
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
    const origin = 'https://api.example.com:8443'
    const example = requestExample(docs.token, language, origin)
    const text = markdown(docs, path, language, origin)
    expect(text).toContain(example)
    expect(example).not.toContain('WXCP_API_BASE')
    if (language === 'JSON') expect(JSON.parse(example)).toEqual({ appid: 'wx1234567890abcdef' })
    else expect(example).toContain(origin)
    if (language === 'cURL') expect(example).toContain('"' + origin + tokenPath + '"')
    expect(text.match(/## 请求示例/g)).toHaveLength(1)
    expect(text).toContain('POST ' + origin + tokenPath)
    expect(text).toContain('X-Signature')
    expect(text).toContain(docs.token.sample.signature)
  })

  it('未获取接口地址时不生成带占位符的请求示例', () => {
    expect(requestExample(docs.token, 'cURL')).not.toContain('curl')
    expect(markdown(docs, path, 'cURL')).not.toContain('## 请求示例')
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
