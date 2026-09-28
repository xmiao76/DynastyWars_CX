/**
 * ART-19 face evidence: head crops from live textures plus gameplay frames.
 * node scripts/gameface-review.mjs before
 * node scripts/gameface-review.mjs after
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
const out = join(root, 'artifacts/gameface-review')
mkdirSync(out, { recursive: true })
const kinds = ['guanyu', 'zhangfei', 'zhaoyun', 'huangzhong', 'weiyan', 'soldier', 'spearman', 'archer', 'lidian', 'xiahoudun', 'xuchu', 'caoren', 'zhangliao', 'xuhuang', 'zhanghe', 'caocao', 'lubu']
const poses = ['idle', 'attack']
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
  const data = await page.evaluate(async ({ kinds, poses }) => {
    const { HERO_FIGURES, ENEMY_FIGURES } = await import('/src/game/art/figures.ts')
    const { POSE_TABLE } = await import('/src/game/art/poses.ts')
    const { applyBuild } = await import('/src/game/art/rig.ts')
    const { artBoxFor } = await import('/src/game/art/registry.ts')
    const { headRadius } = await import('/src/game/art/draw.ts')
    const { drawKindPose } = await import('/src/game/art/registry.ts')
    return kinds.map(kind => {
      const plan = HERO_FIGURES[kind] ?? ENEMY_FIGURES[kind]
      return {
        kind,
        poses: poses.map(pose => {
          const box = artBoxFor(kind, pose)
          // Render source art directly: enemy textures only exist once spawned.
          const cv = document.createElement('canvas')
          cv.width = box.width * 2; cv.height = box.height * 2
          drawKindPose(cv.getContext('2d'), kind, pose, 2)
          const skel = applyBuild(POSE_TABLE[pose], plan.build)
          return { pose, image: cv.toDataURL('image/png'), box, head: skel.head, headR: headRadius(plan) }
        }),
      }
    })
  }, { kinds, poses })
  const cols = kinds.length
  const cellW = 200, labelH = 20, rowH = 300
  const sheet = createCanvas(cols * cellW + 20, poses.length * 2 * rowH + 40)
  const c = sheet.getContext('2d')
  c.fillStyle = '#18202a'; c.fillRect(0, 0, sheet.width, sheet.height)
  c.fillStyle = '#ffd76a'; c.font = 'bold 18px sans-serif'
  c.fillText(`gameplay faces - ${tag} (native head crop + 4x nearest, both facings)`, 12, 24)
  let row = 0
  for (const pose of poses) for (const facing of ['right', 'left']) {
    const y0 = 40 + row * rowH
    c.fillStyle = '#9ab0c0'; c.font = '15px sans-serif'
    c.fillText(`${pose} ${facing}`, 8, y0 + 16)
    for (let ki = 0; ki < kinds.length; ki += 1) {
      const p = data[ki].poses.find(q => q.pose === pose)
      const img = await loadImage(p.image)
      const scale = img.width / p.box.width
      const margin = (p.box.width - 96) / 2
      const headroom = p.box.height - 92
      const cx = (p.head.x + 2 + margin) * scale
      const cy = (p.head.y + headroom) * scale
      const s = 34 * scale
      const dx = ki * cellW + 10
      c.fillStyle = '#9ab0c0'; c.font = '13px sans-serif'
      if (row === 0) c.fillText(data[ki].kind, dx, y0 - 4)
      c.save()
      c.imageSmoothingEnabled = false
      if (facing === 'left') { c.translate(dx + cellW - 20, y0 + labelH); c.scale(-1, 1) }
      else c.translate(dx, y0 + labelH)
      // Native-size crop at top-left of the cell, 4x enlargement below it.
      c.drawImage(img, cx - s / 2, cy - s / 2, s, s, 0, 0, s, s)
      c.drawImage(img, cx - s / 2, cy - s / 2, s, s, 0, s + 6, (cellW - 20), (cellW - 20))
      c.restore()
      c.strokeStyle = '#e04848'; c.lineWidth = 1
      c.strokeRect(dx + 0.5, y0 + labelH + s + 6.5, cellW - 21, cellW - 21)
    }
    row += 1
  }
  writeFileSync(join(out, `gamefaces-${tag}.png`), sheet.toBuffer('image/png'))
  await page.close()
  if (errors.length) throw new Error('Browser errors: ' + errors.join('; '))
  console.log(`Face evidence written: ${out} (${tag})`)
} finally {
  if (browser) await browser.close()
  await server.close()
}
