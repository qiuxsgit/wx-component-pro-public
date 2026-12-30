import type data from '@/config/docs.json'

export type Docs = typeof data
export type Language = keyof Docs['token']['examples']
export type Section = {
  id: string
  title: string
  subtitle?: string
  text?: string
  note?: string
  list?: string[]
  columns?: string[]
  rows?: string[][]
  link?: { href: string; label: string }
  steps?: { title: string; text: string; href: string; label: string }[]
}

export function signingInput({ method, path, sample }: Docs['token']) {
  return [method, path, sample.key, sample.timestamp, sample.nonce, JSON.stringify(sample.body)].join('\n')
}

const tags = { cURL: 'bash', Python: 'python', 'Node.js': 'js', Go: 'go', Java: 'java', JSON: 'json' }

export function requestExample(token: Docs['token'], language: Language, origin?: string) {
  if (!origin && language !== 'JSON') return '请先确认页面顶部的服务商接口地址。'
  return token.examples[language].join('\n').replaceAll('{WXCP_API_BASE}', origin ?? '')
}

export function markdown({ pages, token, config }: Docs, path: string, language?: Language, origin?: string) {
  const page = pages.find(p => p.path === path)!
  const list = (items: string[]) => items.map(item => '- ' + item).join('\n')
  const code = (lang: string, value: string) => ['```' + lang, value, '```'].join('\n')
  const settings = config.map(line => origin && line.startsWith('WXCP_API_BASE = ') ? 'WXCP_API_BASE = ' + origin : line)
  const blocks = ['# ' + page.title, '## 任务\n' + page.task, '## 服务端配置\n' + list(settings)]
  const sections: Section[] = page.sections
  for (const s of sections) {
    blocks.push('## ' + s.title)
    if (s.text) blocks.push(s.text)
    if (s.list) blocks.push(list(s.list))
    if (s.steps) blocks.push(list(s.steps.map(step => step.title + '。' + step.text)))
    if (s.rows) blocks.push(list(s.rows.map(row => row.join(' | '))))
    if (s.note) blocks.push(s.note)
  }
  if (page.path !== '/docs/access-keys/') {
    blocks.push('## 请求与鉴权', token.method + ' ' + (origin || '{WXCP_API_BASE}') + token.path,
      token.requestNote + ' 禁止跟随重定向。')
    if (!language) {
      const params: Section[] = pages.find(p => p.path.startsWith('/docs/api/'))!.sections
      blocks.push(list(params.flatMap(s => ['headers', 'body'].includes(s.id)
        ? (s.rows ?? []).map(row => row.join(' | ')) : [])))
    }
    if (page.path !== '/docs/signature/') {
      const signing = pages.find(p => p.path === '/docs/signature/')!
      blocks.push(list(signing.sections.flatMap(s => s.id !== 'example' && s.text ? [s.text] : [])))
    }
    blocks.push('## 离线签名测试', '示例 AccessSecret = ' + token.sample.secret + '。最后一个字节为 }，固定时间戳仅供验算。',
      code('text', signingInput(token)), '预期 X-Signature = ' + token.sample.signature)
    if (language && (origin || language === 'JSON')) {
      blocks.push('## 响应示例', ...token.responses.map(r => code('json', JSON.stringify(r.body))),
        '## 请求示例（' + language + '）', code(tags[language], requestExample(token, language, origin)))
    }
  }
  blocks.push('## 验收', list(page.acceptance))
  return blocks.join('\n\n') + '\n'
}
