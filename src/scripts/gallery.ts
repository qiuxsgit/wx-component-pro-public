import type { PublicCase, caseImageResolver } from './cases'

export function wrap(n: number, count: number) {
  return ((n % count) + count) % count
}

// 位置连续累加，只有取图片和取 DOM 元素时回绕。最外侧的元素完全淡出后才会被复用。
export function ringSlots(cursor: number, count: number) {
  const center = Math.round(cursor)
  const radius = count === 1 ? 0 : 2
  const length = 2 * radius + 1
  return Array.from({ length }, (_, i) => {
    const slot = center - radius + i
    return { slot, element: wrap(slot, length), index: wrap(slot, count), offset: slot - center }
  })
}

export function pose(distance: number) {
  const angle = Math.max(-2, Math.min(2, distance)) * Math.PI / 4
  const depth = Math.cos(angle) ** 2
  return {
    x: Math.sin(angle) * Math.SQRT2,
    depth,
    opacity: Math.abs(distance) >= 1.96 ? 0 : depth * depth * (3 - 2 * depth),
    caption: Math.max(0, 2 * depth - 1) ** 2,
  }
}

export function advance(cursor: number, speed: number, goal: number, dt: number) {
  const displacement = Math.max(-1.15, Math.min(1.15, goal - cursor))
  const rate = 14
  const fall = Math.exp(-rate * dt)
  const k = speed - rate * displacement
  return [cursor + displacement + (k * dt - displacement) * fall, (speed - rate * k * dt) * fall]
}

export function openGallery(item: PublicCase, index: number, opener: HTMLButtonElement,
  resolve: ReturnType<typeof caseImageResolver>, showCode = false) {
  const gallery = document.querySelector<HTMLDialogElement>('.case-gallery')!
  const code = document.querySelector<HTMLDialogElement>('.case-code')!
  const title = gallery.querySelector('h2')!
  const label = gallery.querySelector<HTMLElement>('.gallery-meta span')!
  const scan = gallery.querySelector<HTMLButtonElement>('.gallery-scan')!
  const modes = gallery.querySelector<HTMLElement>('.gallery-modes')!
  const overview = modes.querySelector<HTMLButtonElement>('[data-mode=all]')!
  const single = modes.querySelector<HTMLButtonElement>('[data-mode=single]')!
  const prev = gallery.querySelector<HTMLButtonElement>('.gallery-prev')!
  const next = gallery.querySelector<HTMLButtonElement>('.gallery-next')!
  const rail = gallery.querySelector<HTMLElement>('.gallery-rail')!
  const status = gallery.querySelector('[aria-live]')!
  const template = document.querySelector<HTMLTemplateElement>('#gallery-shot')!
  const narrow = matchMedia('(max-width: 720px)')
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)')
  const count = item.screenshots.length
  let cursor = 0, goal = 0, speed = 0, frame = 0, lastTime = 0
  let touch: Touch | undefined

  gallery.dataset.tone = String(index % 2)
  gallery.style.setProperty('--cols', String(Math.min(4, Math.max(3, count))))
  title.textContent = item.name
  label.textContent = item.label
  label.hidden = !item.label
  gallery.querySelector('p')!.textContent = item.description.replaceAll('\n', '')
  scan.hidden = !item.qrcode_url
  modes.hidden = count === 1

  function stop() {
    cancelAnimationFrame(frame)
    speed = frame = 0
  }

  // 滑动时环形槽位可能在请求结束前被复用。
  async function setImage(image: HTMLImageElement, source: string) {
    if (image.dataset.source !== source) image.removeAttribute('src')
    image.dataset.source = source
    const url = await resolve(index, source)
    if (image.dataset.source !== source || !image.isConnected) return
    if (!url) {
      image.removeAttribute('src')
      image.alt = '图片已更新，请刷新页面'
    } else if (image.src !== url) image.src = url
  }

  function assignImage(button: HTMLButtonElement, number: number, inRing: boolean) {
    const numberText = String(number + 1).padStart(2, '0')
    const image = button.querySelector('img')!
    image.alt = ''
    void setImage(image, item.screenshots[number])
    button.querySelector('.gallery-caption span')!.textContent = inRing
      ? numberText + ' / ' + String(count).padStart(2, '0') : numberText
    button.setAttribute('aria-label', '第 ' + (number + 1) + ' 张截图')
  }

  function drawRing() {
    for (const { slot, element, index, offset } of ringSlots(cursor, count)) {
      const button = rail.children[element] as HTMLButtonElement
      if (button.dataset.slot !== String(slot)) {
        button.dataset.slot = String(slot)
        assignImage(button, index, true)
        button.onclick = () => {
          title.focus({ preventScroll: true })
          move(slot)
        }
      }
      if (button.dataset.offset !== String(offset)) {
        button.dataset.offset = String(offset)
        button.disabled = offset === 0
        button.tabIndex = Math.abs(offset) === 1 ? 0 : -1
        button.setAttribute('aria-hidden', String(Math.abs(offset) > 1))
        if (!offset) status.textContent = '第 ' + (index + 1) + ' 张，共 ' + count + ' 张'
      }
      const { x, depth, opacity, caption } = pose(slot - cursor)
      button.style.setProperty('--x', String(x))
      button.style.setProperty('--depth', String(depth))
      button.style.setProperty('--caption', String(caption))
      button.style.zIndex = String(1 + Math.round(3 * depth))
      button.style.opacity = String(opacity)
    }
  }

  function tick(now: number) {
    const dt = Math.min(.035, Math.max(0, (now - lastTime) / 1000))
    lastTime = now
    ;[cursor, speed] = advance(cursor, speed, goal, dt)
    if (Math.abs(cursor - goal) < .0008 && Math.abs(speed) < .015) {
      cursor = goal
      stop()
    } else {
      frame = requestAnimationFrame(tick)
    }
    drawRing()
  }

  function move(target: number) {
    goal = target
    if (reduceMotion.matches) {
      stop()
      cursor = goal
      drawRing()
    } else if (!frame) {
      lastTime = performance.now()
      frame = requestAnimationFrame(tick)
    }
  }

  function layout(inRing: boolean, position = goal) {
    stop()
    cursor = goal = wrap(position, count)
    const many = !inRing && count > 4 && !narrow.matches
    rail.dataset.mode = inRing ? 'single' : 'all'
    rail.dataset.many = String(many)
    rail.replaceChildren()
    rail.scrollTop = rail.scrollLeft = 0
    status.textContent = ''
    overview.setAttribute('aria-pressed', String(!inRing))
    single.setAttribute('aria-pressed', String(inRing))
    prev.hidden = next.hidden = !many && (!inRing || count === 1)
    const slots = inRing && count > 1 ? 5 : count
    for (let i = 0; i < slots; i++) {
      const button = template.content.firstElementChild!.cloneNode(true) as HTMLButtonElement
      if (!inRing) {
        assignImage(button, i, false)
        button.onclick = () => {
          title.focus({ preventScroll: true })
          layout(true, i)
        }
      }
      rail.append(button)
    }
    if (inRing) drawRing()
  }

  function step(delta: number) {
    if (count === 1 || code.open) return
    if (rail.dataset.many === 'true') {
      const width = (rail.children[0] as HTMLElement).offsetWidth
      rail.scrollBy({ left: delta * (width + 34), behavior: reduceMotion.matches ? 'instant' : 'smooth' })
    } else if (rail.dataset.mode === 'single') move(goal + delta)
    else layout(true, goal + delta)
  }

  overview.onclick = () => layout(false)
  single.onclick = () => { if (rail.dataset.mode !== 'single') layout(true) }
  prev.onclick = () => step(-1)
  next.onclick = () => step(1)
  gallery.onkeydown = event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault()
      step(event.key === 'ArrowRight' ? 1 : -1)
    }
  }
  rail.ontouchstart = event => { touch = event.touches.length === 1 ? event.touches[0] : undefined }
  rail.ontouchend = event => {
    if (!touch || rail.dataset.mode !== 'single') return
    const end = event.changedTouches[0]
    const dx = end.clientX - touch.clientX
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(end.clientY - touch.clientY)) step(dx < 0 ? 1 : -1)
  }
  narrow.onchange = () => layout(narrow.matches || rail.dataset.mode === 'single')
  for (const dialog of [gallery, code]) {
    dialog.querySelector<HTMLButtonElement>('.gallery-close')!.onclick = () => dialog.close()
    dialog.onclick = event => { if (event.target === dialog) dialog.close() }
  }
  code.onclose = () => scan.focus({ preventScroll: true })
  gallery.onclose = () => {
    stop()
    narrow.onchange = null
    rail.replaceChildren()
    opener.focus({ preventScroll: true })
  }

  function openCode() {
    if (!item.qrcode_url) return
    const qr = code.querySelector('img')!
    qr.alt = item.name + '小程序码'
    void setImage(qr, item.qrcode_url)
    code.showModal()
  }

  scan.onclick = openCode
  layout(narrow.matches || count === 1)
  gallery.showModal()
  title.focus({ preventScroll: true })
  if (showCode) openCode()
}
