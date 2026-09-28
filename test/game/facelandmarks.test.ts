import { describe, expect, it } from 'vitest'
import { FACES, type FaceShape } from '../../src/game/art/faces'
import { ENEMY_FIGURES, HERO_FIGURES } from '../../src/game/art/figures'
import { faceLayout, spriteFaceGeometry, type SpriteFaceGeometry } from '../../src/game/art/draw'

/**
 * ART-19: landmark coherence, not pixel counts. A nose tip on the silhouette
 * with a micro-dot far eye elsewhere is exactly the "isolated marks" the
 * owner rejected; these relations require the bridge to sit between the eyes
 * and the far eye to hold its share of the pair.
 */
function checkCoherence(g: SpriteFaceGeometry): string[] {
  const problems: string[] = []
  if (g.nose.tipX > 0.78) problems.push(`nose tip ${g.nose.tipX} reaches the silhouette instead of sitting inside the face`)
  if (!(g.farEye.x < g.nose.topX && g.nose.topX < g.nearEye.x)) {
    problems.push(`nose bridge ${g.nose.topX} is not between the eyes (${g.farEye.x}, ${g.nearEye.x})`)
  }
  const area = (rx: number, ry: number): number => rx * ry
  if (area(g.farEye.rx, g.farEye.ry) / area(g.nearEye.rx, g.nearEye.ry) < 0.7) {
    problems.push('far eye is a speck next to the near eye rather than its pair')
  }
  if (Math.abs(g.farEye.y - g.nearEye.y) > 0.05) problems.push('eyes are not on a shared eye line')
  if (g.mouth.y0 <= g.nose.tipY) problems.push('mouth is not below the nose tip')
  if (g.mouth.x0 < 0.3 || g.mouth.x1 > 0.8) problems.push('mouth strays outside the face')
  if (g.nearEye.irisDx <= 0) problems.push('near iris has no forward gaze offset')
  return problems
}

describe('in-play face landmarks cohere (ART-19)', () => {
  it('every cast face keeps nose, eyes and mouth in a human arrangement', () => {
    const plans = { ...HERO_FIGURES, ...ENEMY_FIGURES }
    let checked = 0
    for (const [kind, plan] of Object.entries(plans)) {
      const face: FaceShape = FACES[plan.face ?? 'plain']
      const { drop } = faceLayout(plan)
      const g = spriteFaceGeometry(face, drop, {
        mouthScale: plan.identity?.mouth ?? 1,
        noseScale: plan.identity?.nose ?? 1,
        mouthY: 0.66,
      })
      expect(checkCoherence(g), kind).toEqual([])
      checked += 1
    }
    expect(checked).toBeGreaterThan(15)
  })

  it('negative control: the legacy scattered layout fails coherence', () => {
    const legacy: SpriteFaceGeometry = {
      farEye: { x: 0.16, y: 0.22, rx: 0.12, ry: 0.085 },
      nearEye: { x: 0.52, y: 0.2, rx: 0.17, ry: 0.098, irisDx: 0.12 },
      nose: { topX: 0.72, topY: 0.06, tipX: 0.95, tipY: 0.3, wTop: 0.15, wTip: 0.13 },
      mouth: { x0: 0.42, y0: 0.56, x1: 0.72, y1: 0.52, w: 0.14 },
    }
    const problems = checkCoherence(legacy)
    expect(problems.join(';')).toMatch(/silhouette/)
    expect(problems.join(';')).toMatch(/between the eyes/)
    expect(problems.join(';')).toMatch(/speck/)
  })
})
