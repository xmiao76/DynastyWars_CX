import { createCanvas } from '@napi-rs/canvas'
import { describe, expect, it } from 'vitest'
import { chainPath, limbPath, type Pt } from '../../src/game/art/rig'

type Pair = [number, number]
const pairs = (pts: Pair[]): Pair[] => pts

/** Fill the traced path in solid black and read one pixel's alpha. */
function alphaAt(trace: (c: CanvasRenderingContext2D) => void, x: number, y: number): number {
  const cv = createCanvas(220, 120)
  const c = cv.getContext('2d')
  trace(c as unknown as CanvasRenderingContext2D)
  c.fillStyle = '#000'
  c.fill()
  return c.getImageData(x, y, 1, 1).data[3] ?? 0
}

// Negative controls: the pre-ART-17 implementations, kept verbatim. Each ends
// its start cap on one side and leaves for the other, so the path crosses
// itself and the middle cancels out of the fill. If these ever fill, the
// gate below has gone vacuous.
function limbPathBroken(
  ctx: CanvasRenderingContext2D,
  a: Pt,
  b: Pt,
  wA: number,
  wB: number,
): void {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len = Math.hypot(dx, dy) || 1
  const nx = -dy / len
  const ny = dx / len
  const angle = Math.atan2(dy, dx)
  ctx.beginPath()
  ctx.arc(a.x, a.y, wA / 2, angle + Math.PI / 2, angle - Math.PI / 2)
  ctx.lineTo(b.x + nx * (wB / 2), b.y + ny * (wB / 2))
  ctx.arc(b.x, b.y, wB / 2, angle - Math.PI / 2, angle + Math.PI / 2)
  ctx.lineTo(a.x - nx * (wA / 2), a.y - ny * (wA / 2))
  ctx.closePath()
}

function chainPathBroken(
  ctx: CanvasRenderingContext2D,
  pts: readonly [Pt, Pt, Pt],
  widths: readonly [number, number, number],
): void {
  const norm = (a: Pt, b: Pt): Pt => {
    const dx = b.x - a.x
    const dy = b.y - a.y
    const len = Math.hypot(dx, dy) || 1
    return { x: -dy / len, y: dx / len }
  }
  const n01 = norm(pts[0], pts[1])
  const n12 = norm(pts[1], pts[2])
  const bis = (() => {
    const x = n01.x + n12.x
    const y = n01.y + n12.y
    const len = Math.hypot(x, y) || 1
    return { x: x / len, y: y / len }
  })()
  const off = (p: Pt, n: Pt, w: number, sign: number): Pt => ({
    x: p.x + n.x * (w / 2) * sign,
    y: p.y + n.y * (w / 2) * sign,
  })
  const startAngle = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x)
  const endAngle = Math.atan2(pts[2].y - pts[1].y, pts[2].x - pts[1].x)
  ctx.beginPath()
  ctx.arc(pts[0].x, pts[0].y, widths[0] / 2, startAngle + Math.PI / 2, startAngle - Math.PI / 2)
  ctx.lineTo(off(pts[1], bis, widths[1], 1).x, off(pts[1], bis, widths[1], 1).y)
  ctx.lineTo(off(pts[2], n12, widths[2], 1).x, off(pts[2], n12, widths[2], 1).y)
  ctx.arc(pts[2].x, pts[2].y, widths[2] / 2, endAngle - Math.PI / 2, endAngle + Math.PI / 2)
  ctx.lineTo(off(pts[1], bis, widths[1], -1).x, off(pts[1], bis, widths[1], -1).y)
  ctx.lineTo(off(pts[0], n01, widths[0], -1).x, off(pts[0], n01, widths[0], -1).y)
  ctx.closePath()
}

describe('limb primitives fill their middles (ART-17)', () => {
  const A = { x: 30, y: 40 }
  const B = { x: 190, y: 40 }

  it('limbPath fills the diagnostic span', () => {
    for (const [x, y] of pairs([[70, 40], [110, 40], [150, 40], [110, 35]])) {
      expect(alphaAt(c => limbPath(c, A, B, 20, 20), x, y), `${x},${y}`).toBe(255)
    }
  })

  it('limbPath fills vertical, diagonal and tapered spans', () => {
    for (const [x, y] of pairs([[50, 30], [50, 50], [50, 70]])) {
      expect(alphaAt(c => limbPath(c, { x: 50, y: 10 }, { x: 50, y: 90 }, 20, 20), x, y)).toBe(255)
    }
    expect(alphaAt(c => limbPath(c, { x: 30, y: 70 }, { x: 150, y: 10 }, 20, 20), 90, 40)).toBe(255)
    for (const [x, y] of pairs([[70, 40], [110, 40], [150, 40]])) {
      expect(alphaAt(c => limbPath(c, A, B, 24, 12), x, y), `${x},${y}`).toBe(255)
    }
  })

  it('chainPath fills a straight limb', () => {
    const pts: [Pt, Pt, Pt] = [A, { x: 110, y: 40 }, B]
    for (const [x, y] of pairs([[70, 40], [110, 40], [150, 40]])) {
      expect(alphaAt(c => chainPath(c, pts, [20, 20, 20]), x, y), `${x},${y}`).toBe(255)
    }
  })

  it('chainPath fills a bent limb through the elbow', () => {
    const pts: [Pt, Pt, Pt] = [{ x: 30, y: 70 }, { x: 110, y: 70 }, { x: 110, y: 10 }]
    for (const [x, y] of pairs([[70, 70], [110, 70], [110, 40]])) {
      expect(alphaAt(c => chainPath(c, pts, [20, 16, 12]), x, y), `${x},${y}`).toBe(255)
    }
  })

  it('negative controls: the old paths leave the middle unfilled', () => {
    for (const [x, y] of pairs([[70, 40], [110, 40], [150, 40], [110, 35]])) {
      expect(alphaAt(c => limbPathBroken(c, A, B, 20, 20), x, y), `limb ${x},${y}`).toBe(0)
    }
    const pts: [Pt, Pt, Pt] = [A, { x: 110, y: 40 }, B]
    // Pinched, not filled: the planning probe measured alpha 32 here.
    expect(alphaAt(c => chainPathBroken(c, pts, [20, 20, 20]), 70, 40)).toBeLessThan(128)
  })
})
