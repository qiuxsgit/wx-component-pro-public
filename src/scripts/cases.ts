import { parseSiteURL } from '../config/site-url'
import { loadImage } from './site'
import { openGallery } from './gallery'

export interface PublicCase {
  name: string
  label: string
  description: string
  screenshots: string[]
  qrcode_url: string | null
}

// 按原位填充图片，先解码成功的截图可以立即展示，不必等待整组或小程序码。
export async function loadCase(item: PublicCase, update?: (value: PublicCase) => void): Promise<PublicCase | null> {
  const images: string[] = []
  let code: string | null = null
  let result: PublicCase | null = null
  await Promise.all([...item.screenshots, item.qrcode_url].map(async (source, i) => {
    const url = await loadImage(source)
    if (!url) return
    if (i === item.screenshots.length) code = url
    else images[i] = url
    if (!images.length) return
    result = { ...item, screenshots: images.filter(Boolean), qrcode_url: code }
    update?.(result)
  }))
  return result
}

// 链接有效期 300 秒。仅在图集再次用图时刷新配置，保留当前卡片和滚动位置。
export function caseImageResolver(items: PublicCase[], load: () => Promise<PublicCase[] | undefined>) {
  let latest = items
  let issued = Date.now()
  let pending: Promise<void> | undefined
  return async (index: number, source: string) => {
    if (Date.now() - issued >= 240_000) {
      pending ??= load().then(fresh => {
        if (fresh) {
          latest = fresh
          issued = Date.now()
        }
      }).finally(() => { pending = undefined })
      await pending
      if (Date.now() - issued >= 300_000) return null
    }
    const item = items[index]
    const fresh = latest[index]
    if (!fresh || item.name !== fresh.name || item.description !== fresh.description) return null
    if (fresh === item) return source
    // loadCase 去除了不可用图片，需按最初的下标找回同一张截图。
    const position = item.screenshots.findIndex(url => parseSiteURL(url)?.href === source)
    const value = parseSiteURL(item.qrcode_url)?.href === source ? fresh.qrcode_url : fresh.screenshots[position]
    return parseSiteURL(value)?.href ?? null
  }
}

function caseCard(item: PublicCase, index: number, show: () => void, resolve: ReturnType<typeof caseImageResolver>) {
  const template = document.querySelector<HTMLTemplateElement>('#case-card')!
  const card = template.content.firstElementChild!.cloneNode(true) as HTMLElement
  card.hidden = true
  const label = card.querySelector('small')!
  label.hidden = !item.label
  label.textContent = item.label
  card.querySelector('h3')!.textContent = item.name
  card.querySelector('p')!.textContent = item.description
  const front = card.querySelector<HTMLImageElement>('.case-front')!
  const rear = card.querySelector<HTMLImageElement>('.case-back')!
  const view = card.querySelector<HTMLButtonElement>('.case-view')!
  const scan = card.querySelector<HTMLButtonElement>('.case-scan')!
  scan.setAttribute('aria-label', '扫码体验' + item.name)
  void loadCase(item, loaded => {
    if (!card.isConnected) return
    const [first, second] = loaded.screenshots
    if (front.src !== first) front.src = first
    rear.hidden = !second
    if (second && rear.src !== second) rear.src = second
    const count = loaded.screenshots.length + ' 张截图'
    view.setAttribute('aria-label', '查看' + item.name + '的 ' + count)
    view.querySelector('span')!.textContent = '查看 ' + count
    view.onclick = () => openGallery(loaded, index, view, resolve)
    scan.hidden = !loaded.qrcode_url
    scan.onclick = () => openGallery(loaded, index, scan, resolve, true)
    card.hidden = false
    show()
  })
  return card
}

export function renderCases(section: HTMLElement, items: PublicCase[], load: () => Promise<PublicCase[] | undefined>) {
  const resolve = caseImageResolver(items, load)
  if (document.querySelector('.case-gallery[open]')) return
  const links = document.querySelectorAll<HTMLElement>('[data-case-link]')
  section.hidden = true
  links.forEach(link => { link.hidden = true })
  function show() {
    if (!section.hidden) return
    section.hidden = false
    links.forEach(link => { link.hidden = false })
    requestAnimationFrame(() => {
      if (location.hash === '#cases') section.scrollIntoView()
      if (location.hash === '#foot') document.getElementById('foot')?.scrollIntoView()
    })
  }
  section.querySelector('.case-grid')!.replaceChildren(...items.map((item, index) => caseCard(item, index, show, resolve)))
}
