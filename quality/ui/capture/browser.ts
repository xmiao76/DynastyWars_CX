import type { Page } from '@playwright/test'
import type Phaser from 'phaser'
import type { Sim } from '../../../src/core/sim'
import type { BridgeState } from '../../../src/game/debug/bridge'
import type { CapturedMotionFrame, FrameState, InputEvent, Rect } from './types'
import { HERO_FIGURES, ENEMY_FIGURES } from '../../../src/game/art/figures'
import { POSE_TABLE } from '../../../src/game/art/poses'
import { applyBuild } from '../../../src/game/art/rig'
import { headRadius } from '../../../src/game/art/draw'
import { artBoxFor } from '../../../src/game/art/registry'
import { CHARACTER_ORDER } from '../../../src/core/characters'

/** Existing debug objects, read through the same seam used by repository e2e tests. */
export interface CaptureScene extends Phaser.Scene {
  sim: Sim
  bridge: BridgeState
  sprites: Map<number, Phaser.GameObjects.Sprite>
  syncSprites(): void
}
interface Probe {
  read(): FrameState
  begin(captureFrames?: boolean): void
  end(): Promise<{ frameStates: FrameState[]; inputs: InputEvent[]; motionFrames: CapturedMotionFrame[] }>
  input(adapter: InputEvent['adapter'], action: string, pressed: boolean): void
}
declare global { interface Window { __UI_CAPTURE__?: Probe; __UI_PAD__?: { buttons: number[]; axes: number[] } } }

export function faceMap(): Record<string, Rect> {
  const result: Record<string, Rect> = {}
  for (const [kind, plan] of Object.entries({ ...HERO_FIGURES, ...ENEMY_FIGURES })) {
    for (const [pose, skeleton] of Object.entries(POSE_TABLE)) {
      const box = artBoxFor(kind, pose as keyof typeof POSE_TABLE)!
      const head = applyBuild(skeleton, plan.build).head
      const r = headRadius(plan)
      // Normalized texture coordinates, before sprite flipping and camera transform.
      result[`entity:${kind}:${pose}`] = {
        x: ((box.width - 96) / 2 + head.x + 2 - r * 1.6) / box.width,
        y: (box.height - 92 + head.y - r * 1.7) / box.height,
        width: r * 3.2 / box.width, height: r * 3.1 / box.height,
      }
    }
  }
  return result
}

export async function installProbe(page: Page): Promise<void> {
  await page.evaluate(({ faces, heroOrder }) => {
    const game = window.__DW_GAME__!
    let states: FrameState[] = [], inputs: InputEvent[] = []
    let motionCaptures: Promise<{ bitmap: ImageBitmap; state: FrameState }>[] = []
    let tracing = false, captureFrames = false, captureRaf = 0
    const motionCanvas = document.createElement('canvas')
    const motionContext = motionCanvas.getContext('2d')
    const read = (): FrameState => {
      const bridge = game.registry.get('bridge') as BridgeState
      const scene = game.scene.getScene('game') as unknown as CaptureScene
      const sim = bridge.sim
      const rect = game.canvas.getBoundingClientRect()
      const canvas = { x: rect.x, y: rect.y, width: rect.width, height: rect.height }
      const activeScenes = game.scene.getScenes(true).map(s => s.sys.settings.key)
      const cam = scene.cameras?.main as Phaser.Cameras.Scene2D.Camera & { matrix: Phaser.GameObjects.Components.TransformMatrix }
      const toScreen = (x: number, y: number): { x: number; y: number } => {
        const point = cam.matrix.transformPoint(x - cam.scrollX, y - cam.scrollY)
        return { x: rect.x + point.x * rect.width / game.canvas.width, y: rect.y + point.y * rect.height / game.canvas.height }
      }
      const actors = activeScenes.includes('game') && sim ? sim.entities.flatMap(entity => {
        const sprite = scene.sprites.get(entity.id)
        if (!sprite) return []
        const bounds = sprite.getBounds()
        const top = toScreen(bounds.x, bounds.y), bottom = toScreen(bounds.right, bounds.bottom)
        const box = { x: top.x, y: top.y, width: bottom.x - top.x, height: bottom.y - top.y }
        const f = faces[sprite.texture.key]
        const face = f ? {
          x: box.x + (sprite.flipX ? 1 - f.x - f.width : f.x) * box.width,
          y: box.y + f.y * box.height, width: f.width * box.width, height: f.height * box.height,
        } : null
        return [{ id: entity.id, kind: entity.kind, state: entity.state, pose: sprite.texture.key.split(':')[2] ?? 'static',
          facing: entity.facing, bounds: box, face, alpha: sprite.alpha,
          visible: sprite.visible && sprite.active && sprite.alpha > 0 && box.width > 0 && box.height > 0
            && box.x < rect.right && box.x + box.width > rect.left && box.y < rect.bottom && box.y + box.height > rect.top,
        }]
      }) : []
      const particles = activeScenes.includes('game') ? scene.children.list.filter(c => c.type === 'ParticleEmitter')
        .reduce((sum, c) => sum + (c as Phaser.GameObjects.Particles.ParticleEmitter).getAliveParticleCount(), 0) : 0
      return { scene: bridge.scene, activeScenes, renderer: game.renderer.type === 1 ? 'canvas' : 'webgl',
        selection: activeScenes.includes('select') ? heroOrder[(game.scene.getScene('select') as unknown as { cursor: number }).cursor] ?? null : null,
        stage: sim?.stage.id ?? null, seed: sim?.seed ?? null, tick: sim?.tick ?? bridge.tick, timeMs: performance.now(),
        autopilot: bridge.autopilot, effectsEnabled: !bridge.autopilot, canvas, actors, particles,
        cameraShake: activeScenes.includes('game') && cam.shakeEffect.isRunning }
    }
    const onRender = (): void => {
      if (!tracing || states.length >= 3600) return
      const state = read()
      states.push(state)
    }
    game.events.on('postrender', onRender)
    window.__UI_CAPTURE__ = {
      read,
      begin: capture => {
        states = []; inputs = []; motionCaptures = []; tracing = true; captureFrames = capture ?? false
        if (captureFrames) {
          const sample = (): void => {
            if (!captureFrames) return
            if (motionCaptures.length >= 240) return
            const state = read()
            const width = Math.round(state.canvas.width), height = Math.round(state.canvas.height)
            motionCaptures.push(createImageBitmap(game.canvas, { resizeWidth: width, resizeHeight: height, resizeQuality: 'high' })
              .then(bitmap => ({ bitmap, state })))
            captureRaf = requestAnimationFrame(sample)
          }
          captureRaf = requestAnimationFrame(sample)
        }
      },
      end: async () => {
        tracing = false; captureFrames = false
        if (captureRaf) { cancelAnimationFrame(captureRaf); captureRaf = 0 }
        const captured = (await Promise.all(motionCaptures)).sort((a, b) => a.state.timeMs - b.state.timeMs)
        const motionFrames: CapturedMotionFrame[] = []
        for (const { bitmap, state } of captured) {
          const width = Math.round(state.canvas.width), height = Math.round(state.canvas.height)
          if (!motionContext) continue
          if (motionCanvas.width !== width || motionCanvas.height !== height) { motionCanvas.width = width; motionCanvas.height = height }
          motionContext.drawImage(bitmap, 0, 0, width, height)
          motionFrames.push({ pngBase64: motionCanvas.toDataURL('image/png').split(',')[1]!, state })
          bitmap.close()
        }
        return { frameStates: states, inputs, motionFrames }
      },
      input: (adapter, action, pressed) => { const state = read(); inputs.push({ adapter, action, pressed, timeMs: state.timeMs, tick: state.tick }) },
    }
  }, { faces: faceMap(), heroOrder: [...CHARACTER_ORDER] })
}

export async function rendered(page: Page): Promise<void> {
  await page.evaluate(() => new Promise<void>(resolve => {
    const game = window.__DW_GAME__!
    game.events.once('postrender', () => game.events.once('postrender', () => resolve()))
  }))
}
export async function ready(page: Page, scene: string): Promise<void> {
  await page.waitForFunction(expected => {
    const game = window.__DW_GAME__
    return window.__DW__?.getSnapshot().scene === expected && game?.scene.isActive(expected) && game.canvas.width > 0
  }, scene, { timeout: 20_000 })
  await rendered(page)
}

/** Synchronous pose screenshots: freeze only after a completed render, then restore immediately. */
export async function still(page: Page): Promise<{ png: Buffer; state: FrameState }> {
  await rendered(page)
  const state = await page.evaluate(() => new Promise<FrameState>(resolve => {
    const game = window.__DW_GAME__!
    game.events.once('postrender', () => { const state = window.__UI_CAPTURE__!.read(); game.loop.sleep(); resolve(state) })
  }))
  try { return { png: await page.screenshot({ type: 'png', scale: 'css' }), state } }
  finally { await page.evaluate(() => window.__DW_GAME__!.loop.wake()) }
}
