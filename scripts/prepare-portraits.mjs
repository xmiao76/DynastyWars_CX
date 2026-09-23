/** Normalize original transparent masters into shipped portraits, without keying skin/hair. */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { PNG } from 'pngjs'

const heroes = ['guanyu', 'zhangfei', 'zhaoyun', 'huangzhong', 'weiyan']
const output = 'src/game/art/portraits'
mkdirSync(output, { recursive: true })
const provenance = {}
let bytes = 0
for (const hero of heroes) {
  const raw = readFileSync(`art/raw/portraits/${hero}.png`)
  const img = await loadImage(raw)
  const cv = createCanvas(432, 480)
  const c = cv.getContext('2d')
  // Contain, never stretch. Reserve 6% above the complete source artwork.
  const scale = Math.min(432 / img.width, (480 * 0.94) / img.height)
  const w = img.width * scale, h = img.height * scale
  c.drawImage(img, (432 - w) / 2, 480 - h, w, h)
  const pixels = c.getImageData(0, 0, 432, 480).data
  let transparent = 0
  for (let i = 3; i < pixels.length; i += 4) if (pixels[i] < 16) transparent++
  if (transparent / (432 * 480) < 0.1) throw new Error(`${hero}: expected an alpha cutout`)
  const png = PNG.sync.write(PNG.sync.read(cv.toBuffer('image/png')), { deflateLevel: 9, deflateStrategy: 0 })
  bytes += png.length
  writeFileSync(`${output}/${hero}.png`, png)
  provenance[hero] = {
    sourceSha256: createHash('sha256').update(raw).digest('hex'),
    shippedSha256: createHash('sha256').update(png).digest('hex'),
    sourceSize: [img.width, img.height], bytes: png.length,
  }
}
if (bytes > 1.5 * 1024 * 1024) throw new Error(`Portrait budget exceeded: ${bytes} bytes`)
writeFileSync(`${output}/provenance.json`, JSON.stringify({ tool: 'built-in imagegen', size: [432, 480], portraits: provenance }, null, 2) + '\n')
console.log(`Prepared five transparent portraits: ${bytes} bytes`)
