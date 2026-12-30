import { integrationOrigin } from './site'
import { endpointFor, markdown, requestExample, type Docs, type Language } from './document'
import { tokenPath, tokenRequest } from './token'

const root = document.querySelector<HTMLElement>('.docs')!
const el = (id: string) => document.getElementById(id)!
const nav = el('directory')
const menu = el('menu')
const search = el('search') as HTMLInputElement
const links = [...nav.querySelectorAll('a')]
const sections = [...root.querySelectorAll('section')]

function toggleMenu(open: boolean) {
  nav.classList.toggle('open', open)
  menu.setAttribute('aria-expanded', String(open))
}

menu.onclick = () => toggleMenu(!nav.classList.contains('open'))
root.addEventListener('click', e => {
  if (e.target instanceof Element && !e.target.closest('#menu, #directory input, #directory label')) toggleMenu(false)
})
search.oninput = () => {
  const query = search.value.trim().toLowerCase()
  for (const a of links) {
    const content = a.hash ? el(a.hash.slice(1)).textContent : a.dataset.terms
    a.hidden = ![a.textContent, a.pathname, content].join(' ').toLowerCase().includes(query)
  }
  for (const group of nav.querySelectorAll<HTMLElement>('.group')) {
    group.hidden = !group.querySelector('a:not([hidden])')
  }
  el('nothing').hidden = links.some(link => !link.hidden)
}
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') toggleMenu(false)
  if (e.key === '/' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
    e.preventDefault()
    if (menu.offsetWidth) toggleMenu(true)
    search.focus()
  }
})
const anchors = root.querySelectorAll<HTMLAnchorElement>('.tree a')
function highlightSection() {
  let current = sections[0]
  for (const section of sections) {
    if (section.getBoundingClientRect().top <= 150) current = section
  }
  anchors.forEach(a => a.classList.toggle('here', a.hash === '#' + current.id))
}
window.addEventListener('scroll', highlightSection)
highlightSection()

let timer: number
async function copy(text: string, message: string) {
  try {
    await navigator.clipboard.writeText(text)
    const toast = el('toast')
    toast.textContent = message
    toast.hidden = false
    clearTimeout(timer)
    timer = window.setTimeout(() => { toast.hidden = true }, 2000)
  } catch {
    const dialog = el('fallback') as HTMLDialogElement
    const field = dialog.querySelector('textarea')!
    field.value = text
    field.rows = text.includes('\n') ? 12 : 2
    dialog.showModal()
    field.select()
  }
}

for (const button of root.querySelectorAll<HTMLButtonElement>('[data-share]')) {
  const id = button.dataset.share
  button.onclick = () => copy(location.origin + root.dataset.path + (id ? '#' + id : ''), id ? '章节链接已复制' : '页面链接已复制')
}
for (const button of root.querySelectorAll<HTMLButtonElement>('[data-copy]')) {
  button.append((el('copy-icon') as HTMLTemplateElement).content.cloneNode(true))
  const target = el(button.dataset.copy!)
  button.onclick = () => copy(target.dataset.code ?? target.textContent ?? '', '已复制')
}

// 以文本节点写入示例，保留原始换行供复制。
function paint(target: HTMLElement, source: string) {
  target.dataset.code = source
  target.replaceChildren()
  const tokens = /("(?:\\.|[^"\\])*"|'[^']*'|\b(?:curl|from|import|const|return|async|await|def|export|function|if|package|func|var|defer|nil|public|private|static|class|final|new|throws|throw|byte|String)\b|\b\d+\b|-[XHd])/g
  for (const line of source.split('\n')) {
    const span = document.createElement('span')
    const parts = line.split(tokens)
    parts.forEach((part, i) => {
      if (!(i % 2)) return span.append(part)
      const tag = parts[i + 1].startsWith(':') ? 'b' : /^["']/.test(part) ? 'em' : /^\d/.test(part) ? 'u' : 'i'
      const node = document.createElement(tag)
      node.textContent = part
      span.append(node)
    })
    target.append(span)
  }
  target.scrollTop = 0
}

async function loadDocs() {
  const response = await fetch(root.dataset.url!)
  if (!response.ok) throw new Error()
  const docs: Docs = await response.json()
  const endpoint = endpointFor(docs, root.dataset.path!)
  const { examples, responses } = endpoint
  const lang = document.querySelector<HTMLSelectElement>('#lang')
  const md = el('markdown') as HTMLButtonElement
  if (lang) {
    for (const name of Object.keys(examples)) lang.add(new Option(name, name))
    const showRequest = () => {
      const language = lang.value as Language
      paint(el('req'), requestExample(endpoint, language, integrationOrigin))
      root.querySelector<HTMLButtonElement>('[data-copy="req"]')!.disabled = !integrationOrigin && language !== 'JSON'
      md.title = '复制 AI 接入说明，包含 ' + lang.value + ' 示例'
    }
    document.addEventListener('integration-origin', showRequest)
    lang.onchange = showRequest
    showRequest()
    const status = el('status') as HTMLSelectElement
    for (const r of responses) status.add(new Option(r.label))
    const showResponse = () => {
      const { body } = responses[status.selectedIndex]
      status.classList.toggle('success', body.code === 200)
      paint(el('res'), JSON.stringify(body, null, 2))
    }
    status.onchange = showResponse
    showResponse()
  }
  md.disabled = false
  md.onclick = () => copy(markdown(docs, root.dataset.path!, lang?.value as Language | undefined, integrationOrigin),
    '已复制 Markdown' + (lang ? '，包含 ' + lang.value + ' 示例' : '，可直接粘贴给 AI'))
}
void loadDocs().catch(() => { el('load-error').hidden = false })

function enableTester() {
  const form = el('test-form') as HTMLFormElement
  const fieldset = form.querySelector('fieldset')!
  const output = el('output')
  const result = el('result')
  const reveal = el('reveal')
  const key = el('key') as HTMLInputElement
  const secret = el('secret') as HTMLInputElement
  const appid = el('appid') as HTMLInputElement
  const submit = form.querySelector<HTMLButtonElement>('button[type=submit]')!
  let controller: AbortController | undefined

  function showTarget() {
    el('test-url').textContent = integrationOrigin ? integrationOrigin + tokenPath : '服务商接口地址暂不可用'
    submit.disabled = !integrationOrigin
  }
  document.addEventListener('integration-origin', showTarget)
  showTarget()

  function mode(test: boolean) {
    el('samples').hidden = test
    el('test').hidden = !test
    el('show-samples').setAttribute('aria-pressed', String(!test))
    el('show-test').setAttribute('aria-pressed', String(test))
    el('rail').scrollTop = 0
  }
  el('show-samples').onclick = () => mode(false)
  el('show-test').onclick = () => mode(true)
  function openTestLink() {
    if (location.hash !== '#test') return
    mode(true)
    el('rail').scrollIntoView({ block: 'nearest' })
  }
  window.addEventListener('hashchange', openTestLink)
  openTestLink()
  el('try').onclick = () => {
    mode(true)
    el('rail').scrollIntoView({ block: 'nearest' })
    key.focus()
  }
  function clearResult() {
    result.hidden = reveal.hidden = true
    output.textContent = ''
    reveal.onclick = null
  }
  form.oninput = clearResult
  form.onreset = () => {
    controller?.abort()
    clearResult()
  }
  window.addEventListener('pagehide', () => form.reset())
  form.onsubmit = async event => {
    event.preventDefault()
    clearResult()
    result.hidden = false
    el('time').textContent = ''
    if (!integrationOrigin) {
      output.textContent = '暂时无法获取服务商接口地址，请刷新页面后重试。'
      return
    }
    if (!crypto.subtle) {
      output.textContent = '请使用 HTTPS 或 localhost 打开页面后重试。'
      return
    }
    fieldset.disabled = true
    submit.textContent = '请求中…'
    const start = performance.now()
    controller = new AbortController()
    const { signal } = controller
    const timeout = window.setTimeout(() => controller?.abort('timeout'), 20000)
    try {
      const request = await tokenRequest(integrationOrigin, key.value.trim(), secret.value, appid.value.trim())
      const response = await fetch(request, { signal })
      el('time').textContent = 'HTTP ' + response.status + ' · ' + Math.round(performance.now() - start) + ' ms'
      if (!response.ok || !response.headers.get('Content-Type')?.includes('application/json')) {
        output.textContent = '未收到有效响应，请检查服务商接口地址。'
        return
      }
      const body = await response.json()
      if (body.code !== 200) {
        output.textContent = JSON.stringify(body, null, 2)
        return
      }
      const token = body.data?.access_token
      if (typeof token !== 'string' || !token) {
        output.textContent = '响应中缺少令牌。'
        return
      }
      let visible = false
      const update = () => {
        output.textContent = JSON.stringify({ code: 200, data: { access_token: visible ? token : '••••••••' } }, null, 2)
        reveal.textContent = visible ? '隐藏令牌' : '显示令牌'
      }
      update()
      reveal.hidden = false
      reveal.onclick = () => { visible = !visible; update() }
    } catch {
      if (signal.reason === 'timeout') output.textContent = '请求超时，请稍后重试。'
      else if (!signal.aborted) output.textContent = '请求未完成，请检查网络和服务商接口的跨域配置。'
    } finally {
      clearTimeout(timeout)
      fieldset.disabled = false
      submit.textContent = '发送请求'
    }
  }
}
if (el('test-form')) enableTester()
