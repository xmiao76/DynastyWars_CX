import { createCanvas } from '@napi-rs/canvas'
import { describe, expect, it } from 'vitest'
import { CHARACTER_ORDER } from '../../src/core/characters'
import { HERO_FIGURES, WEAPONS, type FigurePlan } from '../../src/game/art/figures'
import { artBoxFor, drawKindPose } from '../../src/game/art/registry'
import { POSE_TABLE, type PoseName } from '../../src/game/art/poses'
import { FIG_W, FIG_H, applyBuild } from '../../src/game/art/rig'
import { weaponPose } from '../../src/game/art/weapons'
import { SKIN, shade } from '../../src/game/art/palette'

/**
 * ART-18: fingers wrap the held shaft. Four probes sit where the finger
 * bands cross the shaft (two bands flanking the grip, both sides of the
 * haft); at least two must be skin. The belt occludes the upper band at
 * idle for some kinds (observed zhaoyun:idle), so the floor is 2 rather
 * than 4. Before the fix the population max was 1 (a forearm cap can only
 * touch one lateral point), so this gate fails without hands.
 */
describe('grasp wraps the weapon (ART-18)', () => {
  const tones = (skin: number): number[][] => {
    const bands: Array<[number[], number]> = [[[22, 14, 30], 0.34], [[255, 246, 228], 0.17]]
    const out: number[][] = []
    for (const step of [skin, shade(skin, 0.22), shade(skin, 0.45)]) {
      const c = [(step >> 16) & 255, (step >> 8) & 255, step & 255]
      out.push(c)
      for (const [o, a] of bands) out.push(c.map((v, i) => Math.round(a * (o[i] ?? 0) + (1 - a) * v)))
    }
    return out
  }
  const isSkin = (palette: number[][], r: number, g: number, b: number): boolean =>
    palette.some(t => Math.hypot(r - (t[0] ?? 0), g - (t[1] ?? 0), b - (t[2] ?? 0)) < 26)
  it('shows finger skin on both sides of the shaft at the grip', () => {
    for (const kind of CHARACTER_ORDER) {
      const plan = HERO_FIGURES[kind] as FigurePlan
      const palette = tones(plan.skin ?? SKIN)
      for (const pose of ['idle', 'attack'] as PoseName[]) {
        const box = artBoxFor(kind, pose)
        if (!box) throw new Error(`no box for ${kind}`)
        const S = 2
        const cv = createCanvas(box.width * S, box.height * S)
        const c = cv.getContext('2d')
        drawKindPose(c as unknown as CanvasRenderingContext2D, kind, pose, S)
        const img = c.getImageData(0, 0, cv.width, cv.height)
        const skel = weaponPose(plan, applyBuild(POSE_TABLE[pose] as never, plan.build))
        const haftHalf = (WEAPONS[plan.weapon]?.haft ?? 4) / 2
        const dx = Math.cos(skel.weaponRot), dy = Math.sin(skel.weaponRot)
        const px = (x: number): number => Math.round(((box.width - FIG_W) / 2 + x) * S)
        const py = (y: number): number => Math.round((box.height - FIG_H + y) * S)
        let wrap = 0
        for (const s of [-2.4, 2.4]) for (const q of [-1, 1]) {
          const x = px(skel.handN.x + dx * s - dy * q * (haftHalf + 1.5))
          const y = py(skel.handN.y + dy * s + dx * q * (haftHalf + 1.5))
          if (x < 0 || y < 0 || x >= img.width || y >= img.height) continue
          const i = (y * img.width + x) * 4
          if ((img.data[i + 3] ?? 0) < 128) continue
          if (isSkin(palette, img.data[i] ?? 0, img.data[i + 1] ?? 0, img.data[i + 2] ?? 0)) wrap += 1
        }
        expect(wrap, `${kind}:${pose}: no fingers wrap the shaft`).toBeGreaterThanOrEqual(2)
      }
    }
  })
})
