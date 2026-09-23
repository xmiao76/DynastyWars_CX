import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { basename } from 'node:path'
import { createCanvas } from '@napi-rs/canvas'
import { PNG } from 'pngjs'
import { describe, expect, it } from 'vitest'
import { CHARACTER_ORDER } from '../../src/core/characters'
import { HERO_PORTRAITS } from '../../src/game/art/hero-portraits'
import { HERO_FIGURES } from '../../src/game/art/figures'
import { spriteSkullPath } from '../../src/game/art/draw'

describe('painted hero identity assets', () => {
  function checkMapping(mapping: Record<string, string>): void {
    expect(Object.keys(mapping).sort()).toEqual([...CHARACTER_ORDER].sort())
    for (const kind of CHARACTER_ORDER) expect(basename(mapping[kind] ?? '')).toBe(`${kind}.png`)
    expect(new Set(Object.values(mapping)).size).toBe(5)
  }

  it('maps each hero to his own build-owned painting and rejects a duplicate mapping', () => {
    checkMapping(HERO_PORTRAITS)
    expect(() => checkMapping({ ...HERO_PORTRAITS, weiyan: HERO_PORTRAITS.guanyu })).toThrow()
  })

  it('ships distinct transparent portraits at sufficient resolution within the size budget', () => {
    let bytes = 0
    const hashes = new Set<string>()
    for (const kind of CHARACTER_ORDER) {
      const file = readFileSync(new URL(`../../src/game/art/portraits/${kind}.png`, import.meta.url))
      bytes += file.length
      hashes.add(createHash('sha256').update(file).digest('hex'))
      const png = PNG.sync.read(file)
      expect([png.width, png.height], kind).toEqual([432, 480])
      let clear = 0, opaque = 0
      for (let i = 3; i < png.data.length; i += 4) {
        if ((png.data[i] ?? 0) < 16) clear++
        if ((png.data[i] ?? 0) > 240) opaque++
      }
      expect(clear / (432 * 480), `${kind} has a baked backdrop`).toBeGreaterThan(0.1)
      expect(opaque / (432 * 480), `${kind} is mostly empty`).toBeGreaterThan(0.3)
      // The first rows must remain empty, even for tall headgear.
      for (let i = 3; i < 432 * 12 * 4; i += 4) expect(png.data[i], `${kind} clips at top`).toBe(0)
    }
    expect(hashes.size, 'two heroes share identical art').toBe(5)
    expect(bytes).toBeLessThanOrEqual(1.5 * 1024 * 1024)
  })

  function jawWidth(kind: string, identity = true): number {
    const plan = HERO_FIGURES[kind]
    if (!plan) throw new Error(kind)
    const cv = createCanvas(120, 120)
    const c = cv.getContext('2d')
    c.translate(60, 55)
    spriteSkullPath(c as unknown as CanvasRenderingContext2D, { ...plan, identity: identity ? plan.identity : undefined }, 40)
    c.fill()
    const row = c.getImageData(0, 85, 120, 1).data
    let width = 0
    for (let i = 3; i < row.length; i += 4) if ((row[i] ?? 0) > 127) width++
    return width
  }

  it('renders Zhao Yun and Zhang Fei with broader jaws than Guan Yu, unlike the shared ellipse', () => {
    expect(jawWidth('zhaoyun')).toBeGreaterThan(jawWidth('guanyu') + 3)
    expect(jawWidth('zhangfei')).toBeGreaterThan(jawWidth('guanyu') + 3)
    expect(jawWidth('zhaoyun', false)).toBe(jawWidth('guanyu', false))
  })
})
