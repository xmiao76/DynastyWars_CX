/** Capture actual portrait textures and gameplay faces with a privately owned server. */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import { createCanvas, loadImage } from '@napi-rs/canvas'
/* global window, document */

const tag = process.argv[2] ?? 'after'
if (!/^[a-z0-9-]+$/.test(tag)) throw new Error('Use a simple evidence tag')
const out = 'artifacts/face-review'
mkdirSync(out, { recursive: true })
const heroes = ['guanyu', 'zhangfei', 'zhaoyun', 'huangzhong', 'weiyan']
const server = await createServer({ server: { port: 5175, strictPort: true } })
await server.listen()
let browser
const errors = []
try {
  browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } })
  page.on('pageerror', err => errors.push(err.message))
  await page.goto('http://localhost:5175/?autopilot=1', { waitUntil: 'networkidle' })
  await page.waitForFunction(() => window.__DW__?.getSnapshot().scene === 'title')
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => window.__DW__?.getSnapshot().scene === 'select')
  await page.screenshot({ path: join(out, `desktop-select-${tag}.png`) })
  const shots = await page.evaluate(heroes => {
    const tex = window.__DW_GAME__.textures
    return heroes.map(kind => {
      const src = tex.get('portrait:' + kind).getSourceImage()
      const cv = document.createElement('canvas')
      cv.width = src.width; cv.height = src.height
      cv.getContext('2d').drawImage(src, 0, 0)
      const frame = tex.get('portrait:' + kind).get(tex.get('portrait:' + kind).has('face') ? 'face' : undefined)
      return { kind, image: cv.toDataURL('image/png'), crop: { x: frame.cutX, y: frame.cutY, w: frame.cutWidth, h: frame.cutHeight } }
    })
  }, heroes)
  const sheet = createCanvas(1200, 860)
  const c = sheet.getContext('2d')
  c.fillStyle = '#17202b'; c.fillRect(0, 0, sheet.width, sheet.height)
  c.fillStyle = '#f0d9a5'; c.font = '18px sans-serif'
  for (let i = 0; i < shots.length; i++) {
    const img = await loadImage(shots[i].image)
    c.fillText(shots[i].kind, i * 240 + 14, 25)
    for (const [w, h, y] of [[216, 240, 40], [136, 152, 300], [88, 96, 480], [54, 60, 600]]) {
      if (y >= 480) {
        const crop = shots[i].crop
        c.drawImage(img, crop.x, crop.y, crop.w, crop.h, i * 240 + (240 - w) / 2, y, w, h)
      } else c.drawImage(img, i * 240 + (240 - w) / 2, y, w, h)
    }
    // Anonymous grayscale face-only review, without clothing or headgear.
    const face = createCanvas(160, 160)
    const f = face.getContext('2d')
    f.drawImage(img, img.width * 0.24, img.height * 0.23, img.width * 0.52, img.height * 0.42, 0, 0, 160, 160)
    const d = f.getImageData(0, 0, 160, 160)
    for (let p = 0; p < d.data.length; p += 4) {
      const l = Math.round(d.data[p] * 0.299 + d.data[p + 1] * 0.587 + d.data[p + 2] * 0.114)
      d.data[p] = l; d.data[p + 1] = l; d.data[p + 2] = l
    }
    f.putImageData(d, 0, 0)
    c.drawImage(face, i * 240 + 40, 685)
  }
  writeFileSync(join(out, `portraits-${tag}.png`), sheet.toBuffer('image/png'))
  for (const device of [
    { name: 'desktop', viewport: { width: 960, height: 540 } },
    { name: 'phone-portrait', viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true },
    { name: 'phone-landscape', viewport: { width: 915, height: 412 }, isMobile: true, hasTouch: true },
  ]) {
    const game = await browser.newPage(device)
    game.on('pageerror', err => errors.push(err.message))
    await game.goto('http://localhost:5175/?autopilot=1', { waitUntil: 'networkidle' })
    await game.waitForFunction(() => window.__DW__?.getSnapshot().scene === 'title')
    await game.keyboard.press('Enter')
    await game.waitForFunction(() => window.__DW__?.getSnapshot().scene === 'select')
    await game.screenshot({ path: join(out, `${device.name}-select-${tag}.png`) })
    for (const kind of heroes) {
      await game.evaluate(kind => window.__DW__.startGame(kind, 42), kind)
      await game.waitForFunction(kind => window.__DW__?.getSnapshot().sim?.charId === kind && window.__DW__?.getSnapshot().scene === 'game', kind)
      await game.screenshot({ path: join(out, `${device.name}-${kind}-${tag}.png`) })
    }
    await game.close()
  }
  if (errors.length) throw new Error(errors.join('\n'))
  console.log(`Face evidence written: ${out} (${tag})`)
} finally {
  if (browser) await browser.close()
  await server.close()
}
