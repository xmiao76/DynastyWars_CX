/**
 * ART-18 joint evidence: per-link crops from live textures plus gameplay frames.
 * node scripts/joint-review.mjs before
 * node scripts/joint-review.mjs after
 * Owns port 5175 with a private server; run no suite concurrently.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import { createCanvas, loadImage } from '@napi-rs/canvas'
/* global window, document */
const root = dirname(dirname(fileURLToPath(import.meta.url)))
const tag = process.argv[2] ?? 'after'
if (!/^[a-z0-9-]+$/.test(tag)) throw new Error('Use a simple evidence tag')
const out = join(root, 'artifacts/joint-review')
mkdirSync(out, { recursive: true })
const heroes = ['guanyu', 'zhangfei', 'zhaoyun', 'huangzhong', 'weiyan']
const poses = ['idle', 'walk0', 'attack', 'down']
// Region half-sizes in figure units around each joint.
const regions = [
  ['shoulderN', 'shoulderN', 17], ['elbowN', 'elbowN', 15], ['gripN', 'handN', 19],
  ['neck', 'neck', 15], ['kneeN', 'kneeN', 15], ['footN', 'footN', 15],
  ['shoulderF', 'shoulderF', 17],
]
const server = await createServer({ root, server: { port: 5175, strictPort: true } })
await server.listen()
let browser
const errors = []
try {
  browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1500, height: 1080 } })
  page.on('pageerror', err => errors.push(err.message))
  await page.goto('http://localhost:5175/?autopilot=1', { waitUntil: 'networkidle' })
  await page.waitForFunction(() => window.__DW__?.getSnapshot().scene === 'title')
  const data = await page.evaluate(async ({ heroes, poses }) => {
    const { HERO_FIGURES } = await import('/src/game/art/figures.ts')
    const { POSE_TABLE } = await import('/src/game/art/poses.ts')
    const { applyBuild } = await import('/src/game/art/rig.ts')
    const { artBoxFor } = await import('/src/game/art/registry.ts')
    const manager = window.__DW_GAME__.textures
    return heroes.map(kind => {
      const plan = HERO_FIGURES[kind]
      return {
        kind,
        poses: poses.map(pose => {
          const box = artBoxFor(kind, pose)
          const img = manager.get('entity:' + kind + ':' + pose).getSourceImage()
          const cv = document.createElement('canvas')
          cv.width = img.width; cv.height = img.height
          cv.getContext('2d').drawImage(img, 0, 0)
          const skel = applyBuild(POSE_TABLE[pose], plan.build)
          const joints = {}
          for (const j of ['shoulderN', 'elbowN', 'handN', 'neck', 'kneeN', 'footN', 'shoulderF']) {
            joints[j] = skel[j]
          }
          return { pose, image: cv.toDataURL('image/png'), box, joints }
        }),
      }
    })
  }, { heroes, poses })
  for (const hero of data) {
    const cellW = 240, fullW = 150, labelH = 22, rowH = 250
    const sheet = createCanvas(fullW + regions.length * cellW + 20, poses.length * 2 * rowH + 40)
    const c = sheet.getContext('2d')
    c.fillStyle = '#18202a'; c.fillRect(0, 0, sheet.width, sheet.height)
    c.fillStyle = '#ffd76a'; c.font = 'bold 18px sans-serif'
    c.fillText(`${hero.kind} joints - ${tag} (4x nearest crops from live textures)`, 12, 24)
    let row = 0
    for (const p of hero.poses) {
      const img = await loadImage(p.image)
      const scale = img.width / p.box.width
      const margin = (p.box.width - 96) / 2
      const headroom = p.box.height - 92
      for (const facing of ['right', 'left']) {
        const y0 = 40 + row * rowH
        c.fillStyle = '#9ab0c0'; c.font = '15px sans-serif'
        c.fillText(`${p.pose} ${facing}`, 8, y0 + 18)
        const fw = fullW - 16, fh = Math.round(fw * img.height / img.width)
        c.save()
        c.imageSmoothingEnabled = false
        if (facing === 'left') {
          c.translate(16 + fw, y0 + labelH); c.scale(-1, 1)
          c.drawImage(img, 0, 0, fw, fh)
        } else c.drawImage(img, 16, y0 + labelH, fw, fh)
        c.restore()
        regions.forEach(([name, joint, half], ci) => {
          const j = p.joints[joint]
          // Sample the unmirrored texture at the joint, then flip the crop
          // for display: mirroring the sample point double-mirrors (ART-18).
          const cx = (j.x + margin) * scale
          const cy = (j.y + headroom) * scale
          const s = half * 2 * scale
          const dx = fullW + ci * cellW + 8
          c.fillStyle = '#9ab0c0'; c.font = '13px sans-serif'
          c.fillText(name, dx, y0 + 18)
          c.save()
          c.imageSmoothingEnabled = false
          if (facing === 'left') {
            c.translate(dx + cellW - 16, y0 + labelH); c.scale(-1, 1)
            c.drawImage(img, cx - s / 2, cy - s / 2, s, s, 0, 0, cellW - 16, cellW - 16)
          } else c.drawImage(img, cx - s / 2, cy - s / 2, s, s, dx, y0 + labelH, cellW - 16, cellW - 16)
          c.restore()
          c.strokeStyle = '#e04848'; c.lineWidth = 1
          c.strokeRect(dx + 0.5, y0 + labelH + 0.5, cellW - 17, cellW - 17)
          // Joint crosshair at the crop centre.
          const mx = dx + (cellW - 16) / 2, my = y0 + labelH + (cellW - 16) / 2
          c.strokeStyle = '#e04848'
          c.beginPath()
          c.moveTo(mx - 8, my); c.lineTo(mx + 8, my)
          c.moveTo(mx, my - 8); c.lineTo(mx, my + 8)
          c.stroke()
        })
        row += 1
      }
    }
    writeFileSync(join(out, `${hero.kind}-joints-${tag}.png`), sheet.toBuffer('image/png'))
  }
  await page.close()
  // Real gameplay frames: idle + strike per hero, right-facing, with actor crops.
  const game = await browser.newPage({ viewport: { width: 960, height: 540 } })
  game.on('pageerror', err => errors.push(err.message))
  await game.goto('http://localhost:5175/?autopilot=1', { waitUntil: 'networkidle' })
  await game.waitForFunction(() => window.__DW__?.getSnapshot().scene === 'title')
  async function advance(n, action = {}) {
    const target = await game.evaluate(({ n, action }) => {
      const bridge = window.__DW__
      const neutral = { up: false, down: false, left: false, right: false, attackPressed: false, jumpPressed: false, specialPressed: false }
      const target = bridge.getSnapshot().tick + n
      bridge.run(Array.from({ length: n }, () => ({ ...neutral, ...action })))
      return target
    }, { n, action })
    await game.waitForFunction(target => window.__DW__.getSnapshot().tick >= target, target)
  }
  for (const kind of heroes) {
    await game.evaluate(kind => window.__DW__.startGame(kind, 42), kind)
    await game.waitForFunction(kind => window.__DW__?.getSnapshot().sim?.charId === kind && window.__DW__?.getSnapshot().scene === 'game', kind)
    await advance(1, { right: true })
    await advance(1)
    await game.screenshot({ path: join(out, `play-${kind}-idle-${tag}.png`) })
    await advance(1, { attackPressed: true })
    const startup = await game.evaluate(async () => {
      const { attackById } = await import('/src/core/attacks.ts')
      const scene = window.__DW_GAME__.scene.getScene('game')
      const player = scene.sim.entities.find(e => e.id === scene.sim.playerId)
      return attackById(player.attackId).startup
    })
    await advance(startup)
    await game.screenshot({ path: join(out, `play-${kind}-strike-${tag}.png`) })
  }
  await game.close()
  if (errors.length) throw new Error('Browser errors: ' + errors.join('; '))
  console.log(`Joint evidence written: ${out} (${tag})`)
} finally {
  if (browser) await browser.close()
  await server.close()
}
