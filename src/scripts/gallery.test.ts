import { describe, expect, it } from 'vitest'
import { advance, pose, ringSlots, wrap } from './gallery'

describe('单张图集', () => {
  it('首尾双向回绕', () => {
    expect(wrap(-1, 4)).toBe(3)
    expect(wrap(4, 4)).toBe(0)
  })

  it.each([1, 2, 3, 4, 9])('%i 张截图的可见位置按环形排列', count => {
    for (const cursor of [-1, 0, count - 1, count, 2 * count + 1]) {
      const slots = ringSlots(cursor, count)
      expect(slots).toHaveLength(count === 1 ? 1 : 5)
      expect(new Set(slots.map(item => item.element)).size).toBe(slots.length)
      const visible = slots.filter(item => pose(item.slot - cursor).opacity > 0)
      expect(visible.map(item => item.index)).toEqual(count === 1 ? [0] :
        [cursor - 1, cursor, cursor + 1].map(index => wrap(index, count)))
    }
  })

  it('经过回绕点时，只复用已完全透明的位置', () => {
    for (const cursor of [-1.5, 0.5, 3.5]) {
      const before = ringSlots(cursor - 0.001, 4)
      for (const item of ringSlots(cursor + 0.001, 4)) {
        const last = before.find(other => other.element === item.element)!
        if (item.slot !== last.slot) {
          expect(pose(item.slot - cursor).opacity).toBe(0)
          expect(pose(last.slot - cursor).opacity).toBe(0)
        } else {
          expect(item.index).toBe(last.index)
        }
      }
    }
  })

  it('沿弧线移向两边时缩小、淡出并隐去说明', () => {
    expect(pose(0)).toEqual({ x: 0, depth: 1, opacity: 1, caption: 1 })
    expect(pose(-1).x).toBeCloseTo(-1)
    expect(pose(1).depth).toBeCloseTo(0.5)
    expect(pose(1).opacity).toBeCloseTo(0.5)
    expect(pose(1).caption).toBeCloseTo(0)
    expect(pose(2).opacity).toBe(0)
  })

  it('连点和中途反向沿当前位置继续，最终停在新目标', () => {
    let cursor = 0
    let speed = 0
    for (let frame = 0; frame < 160; frame++) {
      const target = frame < 20 ? 6 : -2
      const [next, velocity] = advance(cursor, speed, target, 1 / 60)
      expect(Math.abs(next - cursor)).toBeLessThan(0.2)
      if (frame === 20) expect(next).toBeGreaterThan(cursor)
      cursor = next
      speed = velocity
    }
    expect(cursor).toBeCloseTo(-2, 4)
    expect(speed).toBeCloseTo(0, 4)
  })
})
