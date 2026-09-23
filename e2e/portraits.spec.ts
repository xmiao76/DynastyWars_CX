import { expect, test, type Page } from '@playwright/test'
import { CHARACTER_ORDER } from '../src/core/characters'

async function openSelection(page: Page): Promise<void> {
  await page.goto('/?renderer=canvas&autopilot=1')
  await expect.poll(() => page.evaluate(() => window.__DW__?.getSnapshot().scene)).toBe('title')
  await page.keyboard.press('Enter')
  await expect.poll(() => page.evaluate(() => window.__DW__?.getSnapshot().scene)).toBe('select')
}

async function portraitSources(page: Page) {
  return page.evaluate(kinds => kinds.map(kind => {
    const source = window.__DW_GAME__?.textures.get(`portrait:${kind}`).getSourceImage() as HTMLImageElement | HTMLCanvasElement
    return { kind, image: source instanceof HTMLImageElement, width: source.width, height: source.height,
      url: source instanceof HTMLImageElement ? source.src : '' }
  }), [...CHARACTER_ORDER])
}

test('the five paintings render in selection and HUD without stretched faces', async ({ page }) => {
  const errors: string[] = []
  const requests: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('request', r => requests.push(r.url()))
  await openSelection(page)
  for (const source of await portraitSources(page)) {
    expect(source.image, source.kind).toBe(true)
    expect([source.width, source.height]).toEqual([432, 480])
    // Phaser decodes an XHR blob URL; verify the originating request instead.
    expect(requests.some(url => url.endsWith(`/portraits/${source.kind}.png`))).toBe(true)
  }
  for (const kind of CHARACTER_ORDER) {
    const portraits = await page.evaluate(() => {
      const scene = window.__DW_GAME__?.scene.getScene('select')
      return scene?.children.list.filter(c => 'texture' in c && String((c as import('phaser').GameObjects.Image).texture.key).startsWith('portrait:'))
        .map(c => { const img = c as import('phaser').GameObjects.Image
          return { key: img.texture.key, width: img.displayWidth, height: img.displayHeight }
        }) ?? []
    })
    expect(portraits).toHaveLength(6)
    expect(portraits[0]?.key).toBe(`portrait:${kind}`)
    for (const p of portraits) expect(p.width / p.height).toBeCloseTo(0.9, 4)
    await page.keyboard.press('ArrowRight', { delay: 40 })
    await page.waitForTimeout(90)
  }
  await page.evaluate(() => window.__DW__?.startGame('weiyan', 42))
  await expect.poll(() => page.evaluate(() => window.__DW__?.getSnapshot().scene)).toBe('game')
  expect(await page.evaluate(() => window.__DW_GAME__?.scene.getScene('hud').children.list.some(c =>
    'texture' in c && (c as import('phaser').GameObjects.Image).texture.key === 'portrait:weiyan'))).toBe(true)
  expect(errors).toEqual([])
})

for (const failure of ['missing', 'corrupt'] as const) {
  test(`a ${failure} painting falls back for that hero and still enters combat`, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', e => errors.push(e.message))
    await page.route('**/portraits/guanyu.png', route => failure === 'missing'
      ? route.fulfill({ status: 404, body: '' })
      : route.fulfill({ contentType: 'image/png', body: 'not a PNG' }))
    await openSelection(page)
    const sources = await portraitSources(page)
    expect(sources[0]).toMatchObject({ kind: 'guanyu', image: false, width: 216, height: 240 })
    expect(sources.slice(1).every(s => s.image)).toBe(true)
    await page.keyboard.press('Enter')
    await expect.poll(() => page.evaluate(() => window.__DW__?.getSnapshot().scene)).toBe('game')
    expect(errors).toEqual([])
  })
}

test('a legacy manifest cannot replace a build-owned hero portrait', async ({ page }) => {
  const legacy: string[] = []
  page.on('request', r => { if (r.url().includes('/assets/portraits/')) legacy.push(r.url()) })
  await page.route('**/assets/manifest.json', route => route.fulfill({
    contentType: 'application/json', body: JSON.stringify({ portraits: [...CHARACTER_ORDER] }),
  }))
  await page.goto('/?renderer=canvas&autopilot=1&bakedart=1')
  await expect.poll(() => page.evaluate(() => window.__DW__?.getSnapshot().scene)).toBe('title')
  expect(legacy).toEqual([])
  expect((await portraitSources(page)).every(s => s.image && s.width === 432)).toBe(true)
})
