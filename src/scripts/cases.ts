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

function caseCard(item: PublicCase, index: number, show: () => void) {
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
    view.onclick = () => openGallery(loaded, index, view)
    scan.hidden = !loaded.qrcode_url
    scan.onclick = () => openGallery(loaded, index, scan, true)
    card.hidden = false
    show()
  })
  return card
}

export function renderCases(section: HTMLElement, items: PublicCase[]) {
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
  section.querySelector('.case-grid')!.replaceChildren(...items.map((item, index) => caseCard(item, index, show)))
}
