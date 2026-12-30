import { parseSiteURL } from '../config/site-url'
import type { PublicCase } from './cases'

interface SiteSettings {
  platform_name?: string
  icon_url?: string | null
  wechat_name?: string
  wechat_guide?: string
  wechat_qrcode_url?: string | null
  console_url?: string
  integration_origin?: string
  icp_number?: string
  icp_url?: string
  police_number?: string
  police_url?: string
  police_icon_url?: string | null
  has_cases?: boolean
  cases?: PublicCase[]
}

interface Session {
  phone_masked?: string
  nickname?: string
}

export const icpURL = 'https://beian.miit.gov.cn/'
export const policeURL = 'https://beian.mps.gov.cn/#/query/webSearch'

function queryLink(value: string | undefined, fallback: string) {
  const url = parseSiteURL(value?.trim() || fallback)
  return url?.protocol === 'https:' ? url.href : null
}

export function filings(settings: SiteSettings) {
  const icp = settings.icp_number?.trim()
  if (!icp) return null
  const police = settings.police_number?.trim()
  return {
    icp: { text: icp, href: queryLink(settings.icp_url, icpURL) },
    police: police ? {
      text: police,
      href: queryLink(settings.police_url, policeURL),
      icon: parseSiteURL(settings.police_icon_url)?.href ?? null,
    } : null,
  }
}

export function accountLinks(value?: string, session?: Session | null) {
  const base = parseSiteURL(value)
  if (!base) return null
  const phone = session?.phone_masked
  const account = typeof phone === 'string' && /^1\d{2}\*{4}\d{4}$/.test(phone) ? {
    href: new URL('/settings/profile', base).href,
    phone,
    nickname: typeof session?.nickname === 'string' ? session.nickname.trim() : '',
  } : null
  return {
    primary: account
      ? { label: '进入工作台', href: base.href }
      : { label: '立即注册', href: new URL('/register', base).href },
    login: account ? null : new URL('/login', base).href,
    account,
  }
}

export async function loadImage(value?: string | null) {
  const url = parseSiteURL(value)
  if (!url) return null
  const image = new Image()
  image.src = url.href
  try {
    await image.decode()
    return url.href
  } catch {
    return null
  }
}

function setAccount(links: ReturnType<typeof accountLinks>) {
  document.querySelectorAll<HTMLAnchorElement>('[data-register]').forEach(link => {
    link.hidden = !links
    if (!links) return
    link.href = links.primary.href
    const label = link.querySelector('[data-register-label]') ?? link
    label.textContent = links.primary.label
  })
  const login = document.querySelector<HTMLAnchorElement>('[data-login]')!
  login.hidden = !links?.login
  if (links?.login) login.href = links.login
  const account = document.querySelector<HTMLAnchorElement>('[data-account]')!
  account.hidden = !links?.account
  if (!links?.account) return
  const { href, nickname, phone } = links.account
  account.href = href
  account.title = '账号与安全 ' + nickname + ' ' + phone
  account.setAttribute('aria-label', account.title)
  account.querySelector('.site-nickname')!.textContent = nickname
  account.querySelector('.site-phone')!.textContent = phone
}

async function setBrand(settings: SiteSettings, signal: AbortSignal) {
  const name = settings.platform_name?.trim() || document.body.dataset.defaultSiteName || ''
  document.querySelectorAll('[data-site-name]').forEach(element => { element.textContent = name })
  document.querySelectorAll<HTMLElement>('[data-brand-description]').forEach(element => {
    element.hidden = element.textContent === name
  })
  const pageTitle = document.querySelector('title')!.dataset.pageTitle
  document.title = pageTitle ? pageTitle + ' · ' + name : name

  const favicon = document.querySelector<HTMLLinkElement>('link[rel=icon]')!
  const touchIcon = document.querySelector<HTMLLinkElement>('link[rel=apple-touch-icon]')!
  if (favicon.href === settings.icon_url) return
  const icon = await loadImage(settings.icon_url)
  if (signal.aborted) return
  favicon.type = icon ? 'image/png' : 'image/svg+xml'
  favicon.href = icon ?? '/favicon.svg'
  touchIcon.href = icon ?? '/open-source-touch-icon.png'
  document.querySelectorAll<HTMLImageElement>('[data-site-icon]').forEach(image => {
    image.src = favicon.href
  })
}

async function setWechat(settings: SiteSettings, signal: AbortSignal) {
  const url = await loadImage(settings.wechat_qrcode_url)
  if (signal.aborted) return
  const name = settings.wechat_name || '微信公众号'
  document.querySelectorAll<HTMLElement>('[data-wechat]').forEach(block => {
    block.hidden = !url
    if (!url) return
    const qr = block.querySelector('img')!
    qr.alt = name + '的公众号二维码'
    qr.onerror = () => { block.hidden = true }
    qr.src = url
    block.querySelector('[data-wechat-name]')!.textContent = name
    block.querySelector('[data-wechat-guide]')!.textContent = settings.wechat_guide || '微信扫码关注公众号'
  })
}

function setFilings(settings: SiteSettings) {
  const record = filings(settings)
  if (!record) return
  for (const key of ['icp', 'police'] as const) {
    const link = document.querySelector<HTMLAnchorElement>('[data-' + key + ']')!
    const entry = record[key]
    link.hidden = !entry
    link.querySelector('span')!.textContent = entry?.text ?? ''
    if (entry?.href) link.href = entry.href
    else link.removeAttribute('href')
  }
  const icon = document.querySelector<HTMLImageElement>('[data-police] img')!
  icon.hidden = true
  icon.onload = () => { icon.hidden = false }
  icon.onerror = () => { icon.hidden = true }
  if (record.police?.icon) icon.src = record.police.icon
  else icon.removeAttribute('src')
}

async function read<T>(url: URL | string, credentials: RequestCredentials, signal: AbortSignal): Promise<T | null> {
  const response = await fetch(url, { credentials, cache: 'no-store', signal })
  if (!response.ok) return null
  const body = await response.json()
  return body?.code === 200 ? body.data : null
}

export let integrationOrigin = ''

export function initSite() {
  const section = document.getElementById('cases')
  const endpoint = '/api/public/v1/site' + (section ? '?include=cases' : '')
  let current: AbortController | undefined
  let consoleURL: URL | null = null
  let sessionRequest: AbortController | undefined

  async function refreshSession() {
    if (!consoleURL) return
    sessionRequest?.abort()
    sessionRequest = new AbortController()
    const { signal } = sessionRequest
    const url = new URL('/api/v1/auth/site-session', consoleURL)
    const session = await read<Session>(url, 'include', signal).catch(() => null)
    if (!signal.aborted) setAccount(accountLinks(consoleURL.href, session))
  }

  async function refreshSite() {
    current?.abort()
    current = new AbortController()
    const { signal } = current
    const settings = await read<SiteSettings>(endpoint, 'omit', signal).catch(() => null)
    if (signal.aborted) return
    sessionRequest?.abort()
    consoleURL = parseSiteURL(settings?.console_url)
    const address = document.querySelector<HTMLElement>('[data-integration-address]')
    if (address) {
      const url = parseSiteURL(settings?.integration_origin)
      const origin = url?.protocol === 'https:' ? url.origin : ''
      integrationOrigin = origin
      const value = address.querySelector('code')!
      const status = address.querySelector<HTMLElement>('[role="status"]')!
      value.textContent = origin
      value.hidden = !origin
      address.querySelector('button')!.hidden = !origin
      status.hidden = !!origin
      status.textContent = settings ? '暂未配置，请联系平台管理员。' : '地址加载失败，请刷新页面重试。'
      document.dispatchEvent(new Event('integration-origin'))
    }
    setAccount(accountLinks(consoleURL?.href))
    void refreshSession()
    if (!settings) return
    void setBrand(settings, signal)
    void setWechat(settings, signal)
    setFilings(settings)
    if (section) {
      const { renderCases } = await import('./cases')
      if (!signal.aborted) renderCases(section, settings.cases ?? [], async () =>
        (await read<SiteSettings>(endpoint, 'omit', AbortSignal.timeout(10_000)).catch(() => null))?.cases)
    } else {
      document.querySelectorAll<HTMLElement>('[data-case-link]').forEach(link => {
        link.hidden = !settings.has_cases
      })
    }
  }

  void refreshSite()
  window.addEventListener('focus', refreshSession)
  window.addEventListener('pageshow', event => { if (event.persisted) void refreshSite() })
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void refreshSession() })
}
