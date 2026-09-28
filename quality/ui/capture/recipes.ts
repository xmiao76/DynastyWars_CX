import type { Browser, BrowserContext, CDPSession, Page } from '@playwright/test'
import type { Catalog } from '../types'
import { CHARACTER_ORDER } from '../../../src/core/characters'
import { ENEMIES } from '../../../src/core/enemies'
import { makeCombatant, makeProjectile } from '../../../src/core/entities'
import { STAGES } from '../../../src/core/stage'
import { neutralInput } from '../../../src/core/types'
import { installProbe, ready, rendered, still, type CaptureScene } from './browser'
import { EvidenceWriter } from './evidence'
import type { CaptureCase, CaptureResult, FrameState, InputEvent, MotionTrace } from './types'

class UnsupportedRecipe extends Error {}
const touchSessions = new WeakMap<Page, CDPSession>()
export function selectCases(catalog: Catalog, cases: CaptureCase[], scope: 'smoke' | 'full' | 'task', ids: string[]): CaptureCase[] {
  if (scope === 'full') return cases
  if (scope === 'task') {
    if (!ids.length || ids.some(id => !cases.some(c => c.id === id))) throw new Error('Task scope requires known --case IDs')
    return cases.filter(c => ids.includes(c.id))
  }
  return cases.filter(c =>
    (c.mode === 'gameplay-frame' && c.state === 'idle' && c.facing === 'right' && c.deviceId === 'desktop')
    || (c.group === 'heroes' && c.mode === 'gameplay-frame' && ['phone', 'phone-landscape'].includes(c.deviceId) && c.state === 'idle')
    || (c.group === 'heroes' && c.mode === 'gameplay-frame' && c.state === 'attack' && c.deviceId === 'desktop')
    || (c.group === 'heroes' && c.mode === 'gameplay-motion' && c.state === 'attack' && c.facing === 'right')
    || (c.group === 'scenes' && ['title', 'select', 'result', 'gameover', 'gamecomplete'].includes(c.subject))
    || (c.group === 'controls' && c.subject === 'attackPressed' && c.state === 'touch' && c.deviceId === 'phone')
    || (c.group === 'controls' && c.subject === 'jumpPressed' && c.state === 'gamepad' && c.deviceId === 'desktop')
    || (c.group === 'stages' && c.subject === 'stage1' && c.state === 'opening' && c.deviceId === 'phone-landscape'),
  )
}

async function input(page: Page, adapter: InputEvent['adapter'], action: string, pressed: boolean): Promise<void> {
  await page.evaluate(({ adapter, action, pressed }) => window.__UI_CAPTURE__!.input(adapter, action, pressed), { adapter, action, pressed })
  const key = ({ up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', attackPressed: 'z', jumpPressed: 'x', specialPressed: 'c', confirm: 'Enter' } as Record<string, string>)[action]
  if (!key) throw new Error(`Unknown input ${action}`)
  if (adapter === 'keyboard') { if (pressed) await page.keyboard.down(key); else await page.keyboard.up(key); return }
  if (adapter === 'gamepad') {
    const index = ({ up: 12, down: 13, left: 14, right: 15, attackPressed: 0, jumpPressed: 1, specialPressed: 2, confirm: 9 } as Record<string, number>)[action]!
    await page.evaluate(({ index, pressed }) => { window.__UI_PAD__!.buttons[index] = pressed ? 1 : 0 }, { index, pressed })
    return
  }
  const points: Record<string, [number, number]> = { up: [43, 204], down: [43, 244], left: [23, 224], right: [63, 224], attackPressed: [440, 230], jumpPressed: [402, 234], specialPressed: [424, 196], confirm: [240, 230] }
  const point = points[action]!
  const canvas = await page.evaluate(() => window.__UI_CAPTURE__!.read().canvas)
  let session = touchSessions.get(page)
  if (!session) { session = await page.context().newCDPSession(page); touchSessions.set(page, session) }
  await session.send('Input.dispatchTouchEvent', pressed ? { type: 'touchStart', touchPoints: [{ x: canvas.x + point[0] * canvas.width / 480, y: canvas.y + point[1] * canvas.height / 270 }] }
    : { type: 'touchEnd', touchPoints: [] })
}
async function press(page: Page, adapter: InputEvent['adapter'], action: string, ms = 110): Promise<void> {
  await input(page, adapter, action, true)
  await page.waitForTimeout(ms) // Deliberate player-intent hold duration, not readiness polling.
  await input(page, adapter, action, false)
}
async function start(page: Page, charId: string, seed: number, stageId: string): Promise<void> {
  const matches = await page.evaluate(({ charId, seed, stageId }) => {
    const snapshot = window.__DW__!.getSnapshot()
    return snapshot.scene === 'game' && snapshot.sim?.charId === charId && snapshot.sim.stageId === stageId
      && (window.__DW_GAME__!.registry.get('bridge') as { sim: { seed: number } }).sim.seed === seed
  }, { charId, seed, stageId })
  if (matches) return
  await page.evaluate(({ charId, seed, stageId }) => window.__DW__!.startGame(charId, seed, stageId), { charId, seed, stageId })
  await rendered(page) // Consume pendingStart even when restarting the same scene/hero.
  await ready(page, 'game')
}

async function prepare(page: Page, c: CaptureCase, seed: number): Promise<string[]> {
  const setup: string[] = []
  if (c.group === 'scenes' && c.subject === 'boot') return ['Portrait responses held before loader completion to capture the actual boot/loading scene']
  if (c.group === 'scenes' && c.subject === 'title') return ['Normal boot to title']
  if ((c.group === 'scenes' && c.subject === 'select') || (c.group === 'heroes' && c.mode === 'screen')) {
    await page.keyboard.press('Enter'); await ready(page, 'select')
    if (c.group === 'heroes') {
      const index = CHARACTER_ORDER.findIndex(id => id === c.subject)
      const chosen = c.state === 'unfocused' ? (index + 1) % CHARACTER_ORDER.length : index
      for (let i = 0; i < chosen; i++) await page.keyboard.press('ArrowRight')
      await rendered(page)
      setup.push(`Select cursor moved with keyboard to ${CHARACTER_ORDER[chosen]}; target card ${c.subject}`)
      if (c.state === 'confirmed') { await page.keyboard.press('Enter'); await ready(page, 'game') }
      if (c.state === 'portrait-fallback') setup.push('Portrait PNG requests intentionally failed before boot; procedural fallback is the subject')
    }
    return setup
  }
  const hero = c.group === 'heroes' ? c.subject : 'zhaoyun'
  const stage = c.group === 'stages' ? c.subject : c.group === 'bosses'
    ? Object.values(STAGES).find(s => s.bossKind === c.subject)!.id : 'stage1'
  await start(page, hero, seed, stage)
  if (c.group === 'scenes') {
    if (c.subject === 'result') { await page.evaluate(() => window.__DW__!.forceResult()); await ready(page, 'result'); setup.push('Debug result transition with current payload') }
    if (c.subject === 'gameover') { await page.evaluate(() => window.__DW__!.forceGameOver()); await ready(page, 'gameover'); setup.push('Debug game-over transition with current score') }
    if (c.subject === 'gamecomplete') {
      await page.evaluate(() => window.__DW_GAME__!.scene.getScene('game').scene.start('gamecomplete', { score: 12345, totalTicks: 18000, charId: 'zhaoyun' }))
      await ready(page, 'gamecomplete'); setup.push('Explicit final-screen fixture, not a claimed completed campaign')
    }
    return setup
  }
  if (['heroes', 'troops', 'bosses', 'props', 'mounts'].includes(c.group)) await page.evaluate(kind => {
    const textures = window.__DW_GAME__!.textures
    if (!textures.exists(`entity:${kind}:idle`) && !textures.exists(`entity:${kind}`)) window.__DW__!.registerAllArt()
  }, c.subject)
  const facing: 'left' | 'right' = c.facing === 'left' ? 'left' : 'right'
  const enemyKind = c.group === 'troops' || c.group === 'bosses' ? c.subject
    : c.group === 'stages' && ['exit', 'result-transition'].includes(c.state) ? STAGES[stage]!.bossKind : 'soldier'
  const def = ENEMIES[enemyKind]!
  const sign = facing === 'left' ? -1 : 1
  const targetEnemy = makeCombatant(9001, enemyKind, 'enemy', 230 + sign * 26, 238, def.maxHp, def.speed, facing === 'left' ? 'right' : 'left')
  const actor = makeCombatant(9002, c.subject, c.group === 'heroes' ? 'hero' : 'enemy', 230, 238, 100, 1, facing)
  await page.evaluate(({ c, actor, targetEnemy, facing, sign }) => {
    const scene = window.__DW_GAME__!.scene.getScene('game') as unknown as CaptureScene
    const sim = scene.sim
    const player = sim.entities.find(e => e.id === sim.playerId)!
    scene.bridge.autopilot = true
    player.x = 230; player.y = Math.min(238, sim.stage.walkBandBottom - 4); player.facing = facing
    player.invulnerableTicks = 0; player.state = 'idle'; player.stateTick = 0; player.attackId = null
    sim.scrollX = 0; scene.cameras.main.scrollX = 0
    if (c.mode === 'gameplay-frame') {
      const subject = c.group === 'heroes' ? player : actor
      subject.y = player.y
      sim.entities = [subject]
      if (c.group !== 'heroes') sim.entities.push({ ...player, x: -500 })
      const poses: Record<string, { state: typeof subject.state; stateTick: number; attackId: string | null }> = {
        idle: { state: 'idle', stateTick: 0, attackId: null }, walk0: { state: 'walk', stateTick: 0, attackId: null },
        walk1: { state: 'walk', stateTick: 10, attackId: null }, attack: { state: 'attack', stateTick: 6, attackId: null },
        attack2: { state: 'attack', stateTick: 6, attackId: 'zy.jab2' }, windup: { state: 'attack', stateTick: 0, attackId: 'zy.jab1' },
        recover: { state: 'attack', stateTick: 10, attackId: 'zy.jab1' }, jump: { state: 'jump', stateTick: 0, attackId: null },
        down: { state: 'knockdown', stateTick: 0, attackId: null }, hurt: { state: 'hitstun', stateTick: 0, attackId: null },
        special: { state: 'special', stateTick: 6, attackId: null },
      }
      Object.assign(subject, poses[c.state])
    } else if (['heroes', 'troops', 'bosses', 'controls'].includes(c.group) || (c.group === 'stages' && ['exit', 'result-transition', 'continue-retry'].includes(c.state))) {
      targetEnemy.y = player.y
      if (c.group === 'troops' || c.group === 'bosses') { targetEnemy.x = 230; targetEnemy.facing = facing; player.x = 230 + sign * 26; player.facing = facing === 'left' ? 'right' : 'left' }
      if (c.state === 'grab' || c.state === 'grabbed' || c.state === 'thrown') targetEnemy.x = player.x + (player.facing === 'right' ? 12 : -12)
      if (['dying', 'dead'].includes(c.state)) {
        if (c.group === 'heroes') player.hp = 1
        else targetEnemy.hp = 1
      }
      sim.entities = [player, targetEnemy]
      sim.waveIndex = sim.stage.waves.length
      if (c.group === 'stages' && ['exit', 'result-transition'].includes(c.state)) { targetEnemy.hp = 1; sim.bossSpawned = true }
      if (c.group === 'stages' && c.state === 'continue-retry') player.hp = 1
    }
    scene.syncSprites()
  }, { c, actor, targetEnemy, facing, sign })
  setup.push(c.mode === 'gameplay-frame'
    ? 'Deterministic posed actor rendered by GameScene at its existing display scale; diagnostic setup, not evidence of a reachable live move'
    : 'Seeded stage with declared actor placement before recording; normal simulation and player input after setup')
  if (c.group === 'stages' && c.state === 'boss') {
    await page.evaluate(() => {
      window.__DW__!.forceBoss()
      const scene = window.__DW_GAME__!.scene.getScene('game') as unknown as CaptureScene
      const boss = scene.sim.entities.find(e => e.kind === scene.sim.stage.bossKind)!
      const player = scene.sim.entities.find(e => e.id === scene.sim.playerId)!
      boss.x = player.x + 70; boss.y = player.y; scene.syncSprites()
    })
    setup.push('Stage boss spawned through debug bridge and placed in the visible encounter')
  }
  if (c.group === 'stages' && c.state === 'coop-join') { await page.evaluate(() => window.__DW__!.joinP2()); setup.push('P2 joined through existing bridge') }
  if (c.group === 'stages' && c.state === 'low-health') { await page.evaluate(() => { const s = (window.__DW_GAME__!.scene.getScene('game') as unknown as CaptureScene).sim; s.entities.find(e => e.id === s.playerId)!.hp = 10 }); setup.push('Low-health fixture') }
  if (c.group === 'stages' && ['exit', 'result-transition', 'continue-retry'].includes(c.state)) setup.push('One-HP precondition to exercise a real KO/continue or boss-exit transition through simulation and input')
  if (c.group === 'props' || c.group === 'mounts') {
    const prop = c.subject === 'arrow' ? makeProjectile(9003, 'arrow', 'enemy', 280, 220, 24, -3, 'left')
      : makeCombatant(9003, c.subject, 'neutral', 250, 238, c.subject === 'horse' ? 60 : 6, 0, facing)
    await page.evaluate(prop => { const s = window.__DW_GAME__!.scene.getScene('game') as unknown as CaptureScene; s.sim.entities.push(prop); s.syncSprites() }, prop)
    setup.push('Object fixture spawned at gameplay scale for interaction capture')
  }
  await rendered(page)
  return setup
}

async function performIntent(page: Page, c: CaptureCase): Promise<void> {
  const adapter: InputEvent['adapter'] = c.group === 'controls' ? c.state as InputEvent['adapter'] : 'keyboard'
  const direction = c.facing === 'left' ? 'left' : 'right'
  if (c.group === 'controls') { await press(page, adapter, c.subject, 550); await page.waitForTimeout(700); return }
  if (c.group === 'stages' && c.state === 'continue-retry') {
    await page.waitForFunction(() => window.__DW__!.getSnapshot().sim?.phase === 'gameover', undefined, { timeout: 10_000 })
    await press(page, adapter, 'confirm'); await page.waitForTimeout(600); return
  }
  if (c.group === 'props' && ['meat', 'sword'].includes(c.subject)) { await press(page, adapter, 'right', 700); await page.waitForTimeout(500); return }
  if (c.group === 'mounts') {
    await press(page, adapter, 'right', 350)
    if (c.state === 'jump') await press(page, adapter, 'jumpPressed')
    if (c.state === 'attack') await press(page, adapter, 'attackPressed')
    await page.waitForTimeout(800); return
  }
  if (c.state === 'jump' || c.state === 'jumpattack') {
    await press(page, adapter, 'jumpPressed'); if (c.state === 'jumpattack') await press(page, adapter, 'attackPressed')
  } else if (c.state === 'special') await press(page, adapter, 'specialPressed')
  else if (['grab', 'grabbed', 'thrown'].includes(c.state)) {
    const toward = c.group === 'heroes' ? direction : direction === 'left' ? 'right' : 'left'
    await press(page, adapter, toward, 180)
    if (c.state === 'thrown') await press(page, adapter, 'attackPressed')
  } else if (c.state === 'walk' || c.state === 'opening') await press(page, adapter, direction, 650)
  else {
    // Attack/reaction/encounter: genuine key events, never __DW__.run in the recording.
    await press(page, adapter, 'attackPressed')
    await page.waitForTimeout(160)
    await press(page, adapter, 'attackPressed')
    await page.waitForTimeout(140)
    await press(page, adapter, 'attackPressed')
  }
  if (c.group === 'stages' && ['exit', 'result-transition'].includes(c.state)) {
    await page.waitForFunction(() => window.__DW__!.getSnapshot().scene === 'result', undefined, { timeout: 20_000 })
    await rendered(page)
  } else await page.waitForTimeout(['dying', 'dead', 'knockdown', 'getup', 'hitstun'].includes(c.state) ? 2600 : 900)
}

async function tickSequence(page: Page, writer: EvidenceWriter, c: CaptureCase): Promise<void> {
  await page.evaluate(() => {
    const scene = window.__DW_GAME__!.scene.getScene('game') as unknown as CaptureScene
    const player = scene.sim.entities.find(e => e.id === scene.sim.playerId)!
    Object.assign(player, { state: 'idle', stateTick: 0, attackId: null, bufferedAttack: false, struck: [] })
    scene.sim.entities = [player]; scene.sim.waveIndex = scene.sim.stage.waves.length; scene.sim.freezeTicks = 0
    scene.bridge.autopilot = true; scene.syncSprites()
  })
  const states: FrameState[] = [], inputs: InputEvent[] = []
  for (let i = 0; i < 24; i++) {
    const before = await page.evaluate(() => window.__DW__!.getSnapshot().tick)
    const action = { ...neutralInput(), attackPressed: i === 0 }
    await page.evaluate(action => window.__DW__!.run([action]), action)
    await page.waitForFunction(tick => window.__DW__!.getSnapshot().tick === tick + 1, before, { timeout: 5000 })
    const shot = await still(page)
    writer.frame(shot.png, shot.state, c)
    states.push(shot.state)
    inputs.push({ timeMs: shot.state.timeMs, tick: shot.state.tick, adapter: 'debug-step', action: i === 0 ? 'attackPressed' : 'neutral', pressed: i === 0 })
  }
  const timestamps = states.map(s => s.timeMs)
  const gap = Math.max(...timestamps.slice(1).map((t, i) => t - timestamps[i]!))
  const trace: MotionTrace = { frameStates: states, inputs, screenshotTimesMs: timestamps, maxScreenshotGapMs: gap, timingReviewReady: false }
  writer.add(Buffer.from(JSON.stringify(trace)), { caseId: c.id, kind: 'trace', region: 'full', width: 0, height: 0, parentId: null, crop: null, scale: 1,
    state: null, timestampsMs: timestamps }, 'json')
}

export type CaptureSessions = Map<string, { context: BrowserContext; page: Page }>
export async function captureCase(browser: Browser, writer: EvidenceWriter, c: CaptureCase, catalog: Catalog, url: string, sessions: CaptureSessions = new Map()): Promise<CaptureResult> {
  const device = catalog.devices.find(d => d.id === c.deviceId)!
  const normal = c.mode === 'gameplay-motion'
  const record: CaptureResult = { caseId: c.id, status: 'failed', purpose: normal ? 'normal-play' : c.mode === 'screen' ? 'screen' : 'pose-probe',
    reason: null, artifactIds: [], setup: [], limitations: ['Phone is browser emulation, not a physical device.', 'Actor visibility metadata establishes presence and bounds, not freedom from occlusion; a reviewer must inspect the pixels.'] }
  const videoDir = `${writer.root}/artifacts/ui-review/${writer.manifest.runId}/video-work`
  const reusable = !normal && c.mode === 'gameplay-frame'
  const sessionKey = `${device.id}-${c.renderer}`
  const cached = reusable ? sessions.get(sessionKey) : undefined
  const context = cached?.context ?? await browser.newContext({ viewport: { width: device.width, height: device.height }, deviceScaleFactor: 1,
    hasTouch: device.touch, isMobile: device.touch, ...(normal ? { recordVideo: { dir: videoDir, size: { width: device.width, height: device.height } } } : {}) })
  const page = cached?.page ?? await context.newPage()
  // tsx/esbuild preserves function names with this helper inside serialized
  // Playwright callbacks. Supply it in the test page, never in the game bundle.
  await page.addInitScript('globalThis.__name = function (value) { return value }')
  const pageErrors: string[] = []
  const onPageError = (error: Error): void => { pageErrors.push(error.message) }
  page.on('pageerror', onPageError)
  const firstArtifact = writer.manifest.artifacts.length
  let releaseBoot: (() => void) | undefined
  try {
    if (c.group === 'controls' && c.state === 'touch' && !device.touch) throw new UnsupportedRecipe('Touch is intentionally absent on this non-touch device; catalog needs an explicit absence case rather than pretending an action ran.')
    if (c.group === 'controls' && c.state === 'gamepad') await page.addInitScript(() => {
      const pad = { buttons: new Array<number>(17).fill(0), axes: [0, 0, 0, 0] }
      window.__UI_PAD__ = pad
      navigator.getGamepads = () => [{ id: 'Capture synthetic standard pad', index: 0, connected: true, mapping: 'standard', timestamp: performance.now(),
        axes: pad.axes, buttons: pad.buttons.map(v => ({ pressed: v > 0, touched: v > 0, value: v })), vibrationActuator: null } as unknown as Gamepad]
    })
    if (c.state === 'portrait-fallback') await page.route('**/*.png', route => route.abort())
    if (c.group === 'scenes' && c.subject === 'boot') {
      const held = new Promise<void>(resolve => { releaseBoot = resolve })
      await page.route('**/*.png', async route => { await held; await route.continue().catch(() => {}) })
    }
    if (cached) await page.evaluate(() => window.__DW_GAME__!.loop.wake())
    else {
      await page.goto(`${url}/?autopilot=1${c.renderer === 'canvas' ? '&renderer=canvas' : ''}`, { waitUntil: 'domcontentloaded' })
      await ready(page, c.group === 'scenes' && c.subject === 'boot' ? 'boot' : 'title')
      await installProbe(page)
      if (reusable) sessions.set(sessionKey, { context, page })
    }
    record.setup = await prepare(page, c, writer.manifest.config.seed)
    if (!normal) {
      const shot = await still(page)
      writer.frame(shot.png, shot.state, c)
      if (c.group === 'heroes' && c.mode === 'gameplay-frame' && c.state === 'attack' && c.facing === 'right' && c.deviceId === 'desktop') {
        await tickSequence(page, writer, c)
        record.setup.push('Supplemental attack sequence: one actual simulation tick per frame, from idle through startup/strike/recovery')
        record.limitations.push('Debug-step sequence is diagnostic only; screenshot wall-clock spacing is not normal-play timing.')
      }
    } else {
      const frames: { png: Buffer; timeMs: number }[] = []
      const session = await context.newCDPSession(page)
      const origin = await page.evaluate(() => performance.timeOrigin)
      session.on('Page.screencastFrame', event => {
        if (event.metadata.timestamp && frames.length < 600) frames.push({ png: Buffer.from(event.data, 'base64'), timeMs: event.metadata.timestamp * 1000 - origin })
        void session.send('Page.screencastFrameAck', { sessionId: event.sessionId }).catch(() => {})
      })
      await session.send('Page.startScreencast', { format: 'png', maxWidth: device.width, maxHeight: device.height, everyNthFrame: 1 })
      await page.evaluate(() => {
        const scene = window.__DW_GAME__!.scene.getScene('game') as unknown as CaptureScene
        scene.bridge.autopilot = false
        window.__UI_CAPTURE__!.begin()
      })
      await performIntent(page, c)
      const traceData = await page.evaluate(() => window.__UI_CAPTURE__!.end())
      await session.send('Page.stopScreencast'); await session.detach()
      const trace: MotionTrace = { ...traceData, screenshotTimesMs: [], maxScreenshotGapMs: 0, timingReviewReady: false }
      const ordered = frames.sort((a, b) => a.timeMs - b.timeMs).filter((frame, i, all) => i === 0 || frame.timeMs > all[i - 1]!.timeMs)
      const matched = ordered.flatMap(frame => {
        const state = trace.frameStates.reduce<FrameState | null>((best, candidate) => !best || Math.abs(candidate.timeMs - frame.timeMs) < Math.abs(best.timeMs - frame.timeMs) ? candidate : best, null)
        return state && Math.abs(state.timeMs - frame.timeMs) <= 80 ? [{ ...frame, state }] : []
      })
      for (const [i, frame] of matched.entries()) {
        writer.frame(frame.png, frame.state, c, frame.timeMs, i % 6 === 0)
        trace.screenshotTimesMs.push(frame.timeMs)
      }
      trace.maxScreenshotGapMs = Math.max(0, ...trace.screenshotTimesMs.slice(1).map((t, i) => t - trace.screenshotTimesMs[i]!))
      trace.timingReviewReady = trace.screenshotTimesMs.length >= 20 && trace.maxScreenshotGapMs <= 80
      record.limitations.push(`Screencast metadata is matched to the nearest post-render trace within 80 ms. Maximum captured-frame gap: ${trace.maxScreenshotGapMs.toFixed(1)} ms.`)
      if (!trace.timingReviewReady) record.limitations.push('Still sequence is too sparse for smoothness approval; inspect the continuous video and obtain denser evidence for any uncertain interval.')
      writer.add(Buffer.from(JSON.stringify(trace)), { caseId: c.id, kind: 'trace', region: 'full', width: 0, height: 0, parentId: null, crop: null, scale: 1, state: null,
        timestampsMs: trace.frameStates.map(s => s.timeMs) }, 'json')
      const video = page.video()!
      await context.close()
      const { readFileSync } = await import('node:fs')
      writer.add(readFileSync(await video.path()), { caseId: c.id, kind: 'motion', region: 'full', width: device.width, height: device.height, parentId: null, crop: null, scale: 1,
        state: trace.frameStates[0] ?? null, timestampsMs: trace.screenshotTimesMs }, 'webm')
      if (matched.length < 3) throw new Error('Fewer than three aligned normal-play frames')
      if (['heroes', 'troops', 'bosses'].includes(c.group) && !trace.frameStates.some(s => s.actors.some(a => a.kind === c.subject && a.state === c.state && a.facing === c.facing && a.visible))) {
        throw new Error(`Requested action ${c.subject}/${c.state}/${c.facing} was not observed; capture remains incomplete`)
      }
    }
    if (pageErrors.length) throw new Error(`Page errors: ${pageErrors.join('; ')}`)
    record.status = 'captured'
  } catch (error) {
    record.status = error instanceof UnsupportedRecipe ? 'unsupported' : 'failed'
    record.reason = error instanceof Error ? error.message : String(error)
  } finally {
    releaseBoot?.()
    record.artifactIds = writer.manifest.artifacts.slice(firstArtifact).map(a => a.id)
    page.off('pageerror', onPageError)
    if (reusable && sessions.has(sessionKey)) await page.evaluate(() => window.__DW_GAME__!.loop.sleep())
    else await context.close()
  }
  return record
}
