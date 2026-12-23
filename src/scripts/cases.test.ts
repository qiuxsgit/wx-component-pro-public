import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadCase } from './cases'

describe('案例图片', () => {
  const first = 'https://example.org/a.png'
  const last = 'https://example.org/b.webp'
  const broken = 'https://example.org/broken.jpg'
  const code = 'https://example.org/code.png'
  const item = { name: '示例', label: '', description: '内容', screenshots: [first, broken, last], qrcode_url: code }

  beforeEach(() => {
    vi.stubGlobal('Image', class {
      src = ''
      async decode() {
        if (this.src === broken) throw new Error('图片失效')
      }
    })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('单张慢图与小程序码不会阻塞其余截图，之后按后台顺序补齐', async () => {
    const slow = Promise.withResolvers<void>()
    vi.stubGlobal('Image', class {
      src = ''
      decode() { return this.src === last ? Promise.resolve() : slow.promise }
    })
    const update = vi.fn()
    const finished = loadCase({ ...item, screenshots: [first, last] }, update)
    await vi.waitFor(() => {
      expect(update).toHaveBeenCalledWith(expect.objectContaining({ screenshots: [last], qrcode_url: null }))
    })
    slow.resolve()
    await finished
    expect(update).toHaveBeenLastCalledWith(expect.objectContaining({ screenshots: [first, last], qrcode_url: code }))
  })

  it('失效截图不占位置，保留原顺序，小程序码单独展示', async () => {
    const result = await loadCase(item)
    expect(result?.screenshots).toEqual([first, last])
    expect(result?.qrcode_url).toBe(code)
  })

  it('小程序码失效不影响截图', async () => {
    const result = await loadCase({ ...item, qrcode_url: broken })
    expect(result?.screenshots).toEqual([first, last])
    expect(result?.qrcode_url).toBeNull()
  })

  it('截图都不可用时隐藏整个案例', async () => {
    expect(await loadCase({ ...item, screenshots: [broken, 'javascript:alert(1)'] })).toBeNull()
  })
})
