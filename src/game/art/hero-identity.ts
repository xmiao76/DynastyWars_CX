/** Novel traits and artistic anatomy choices shared by gameplay and fallback portraits.
 * Sources and the original painting briefs are recorded in docs/HERO_FACE_PLAN.md.
 * Widths are relative design ratios, not claims about historical measurements.
 */
export interface HeroIdentity {
  skin: number
  cheek: number
  jaw: number
  chin: number
  nose: number
  mouth: number
  age: number
  beardWidth: number
}

export const HERO_IDENTITIES = {
  guanyu: { skin: 0xa8442f, cheek: 0.97, jaw: 0.75, chin: 0.48, nose: 1.0, mouth: 1.0, age: 0.35, beardWidth: 0.9 },
  zhangfei: { skin: 0x8a5a3c, cheek: 1.06, jaw: 0.94, chin: 0.67, nose: 1.24, mouth: 1.15, age: 0.35, beardWidth: 1.2 },
  zhaoyun: { skin: 0xe5b58b, cheek: 1.04, jaw: 0.91, chin: 0.7, nose: 0.94, mouth: 1.08, age: 0.08, beardWidth: 1.0 },
  huangzhong: { skin: 0xc99a71, cheek: 0.98, jaw: 0.78, chin: 0.52, nose: 1.12, mouth: 0.95, age: 1.0, beardWidth: 0.95 },
  weiyan: { skin: 0xb3543b, cheek: 1.01, jaw: 0.93, chin: 0.64, nose: 1.15, mouth: 1.04, age: 0.3, beardWidth: 1.0 },
} as const satisfies Record<string, HeroIdentity>

export type HeroKind = keyof typeof HERO_IDENTITIES

/** Half-width at a skull landmark; the upper cranium remains under its gear. */
export function identityWidth(identity: HeroIdentity, y: number): number {
  if (y < -0.6) return 1
  if (y < 0.35) return identity.cheek
  if (y < 0.8) return identity.jaw / 0.68
  return identity.chin / 0.4
}
