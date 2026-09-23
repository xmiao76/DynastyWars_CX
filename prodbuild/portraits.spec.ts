import { readFile } from 'node:fs/promises'
import { PNG } from 'pngjs'
import { expect, test } from '@playwright/test'
import { CHARACTER_ORDER } from '../src/core/characters'

test('the production selection screen uses the five versioned painted identities', async ({ page }) => {
  const requests: string[] = []
  const errors: string[] = []
  page.on('request', r => requests.push(r.url()))
  page.on('pageerror', e => errors.push(e.message))
  await page.route('**/assets/manifest.json', route => route.fulfill({
    contentType: 'application/json', body: JSON.stringify({ portraits: [...CHARACTER_ORDER] }),
  }))
  await page.goto('http://localhost:4320/?renderer=canvas&autopilot=1')
  await expect.poll(() => page.evaluate(() => window.__DW__?.getSnapshot().scene)).toBe('title')
  await page.keyboard.press('Enter')
  await expect.poll(() => page.evaluate(() => window.__DW__?.getSnapshot().scene)).toBe('select')
  const faces = await page.evaluate(kinds => kinds.map(kind => {
    const source = window.__DW_GAME__?.textures.get(`portrait:${kind}`).getSourceImage() as HTMLImageElement
    const cv = document.createElement('canvas')
    cv.width = source.width; cv.height = source.height
    const c = cv.getContext('2d')!
    c.drawImage(source, 0, 0)
    const pixels = c.getImageData(0, 0, cv.width, cv.height).data
    // Sample the opaque face itself, not a transparent corner or costume.
    const samples: number[] = []
    for (let y = 180; y < 250; y += 10) for (let x = 195; x < 265; x += 10) {
      const i = (y * cv.width + x) * 4
      samples.push(pixels[i]!, pixels[i + 1]!, pixels[i + 2]!)
    }
    return { kind, image: source instanceof HTMLImageElement, width: cv.width, height: cv.height, samples }
  }), [...CHARACTER_ORDER])
  for (const face of faces) {
    expect(face.image, face.kind).toBe(true)
    expect([face.width, face.height]).toEqual([432, 480])
    const file = PNG.sync.read(await readFile(`src/game/art/portraits/${face.kind}.png`))
    const expected: number[] = []
    for (let y = 180; y < 250; y += 10) for (let x = 195; x < 265; x += 10) {
      const i = (y * file.width + x) * 4
      expected.push(file.data[i]!, file.data[i + 1]!, file.data[i + 2]!)
    }
    expect(face.samples, `${face.kind}: different painting in production`).toEqual(expected)
    expect(requests.some(url => new RegExp(`/assets/${face.kind}-[A-Za-z0-9_-]+\\.png$`).test(url))).toBe(true)
  }
  expect(requests.some(url => url.includes('assets/manifest.json'))).toBe(false)
  expect(errors).toEqual([])
})
