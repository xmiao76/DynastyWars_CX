import guanyu from './portraits/guanyu.png'
import zhangfei from './portraits/zhangfei.png'
import zhaoyun from './portraits/zhaoyun.png'
import huangzhong from './portraits/huangzhong.png'
import weiyan from './portraits/weiyan.png'
import type { HeroKind } from './hero-identity'

/** Imported assets belong to this build; CDN leftovers cannot select the art. */
export const HERO_PORTRAITS = { guanyu, zhangfei, zhaoyun, huangzhong, weiyan } satisfies Record<HeroKind, string>

export const PAINTED_PORTRAIT_SIZE = { width: 432, height: 480 } as const

export function isPaintedHero(kind: string): kind is HeroKind {
  return Object.hasOwn(HERO_PORTRAITS, kind)
}
