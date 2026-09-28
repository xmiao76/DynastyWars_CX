import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { PNG } from 'pngjs'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { safePath, sha256 } from './files'
import { intersect } from './manifest'
import type { CaptureArtifact, CaptureCase, CaptureManifest, FrameState } from './types'

export class EvidenceWriter {
  constructor(readonly root: string, readonly manifest: CaptureManifest) {}
  add(bytes: Buffer, fields: Omit<CaptureArtifact, 'id' | 'path' | 'bytes' | 'sha256'>, extension = 'png'): CaptureArtifact {
    const id = `${this.manifest.runId}-${String(this.manifest.artifacts.length + 1).padStart(5, '0')}`
    const path = `artifacts/ui-review/${this.manifest.runId}/${id}-${fields.kind}-${fields.region}.${extension}`
    const destination = safePath(this.root, path)
    mkdirSync(dirname(destination), { recursive: true })
    writeFileSync(destination, bytes, { flag: 'wx' })
    const artifact = { id, path, sha256: sha256(bytes), bytes: bytes.length, ...fields }
    this.manifest.artifacts.push(artifact)
    return artifact
  }
  frame(pngBytes: Buffer, state: FrameState, c: CaptureCase, timestamp = state.timeMs, crops = true): CaptureArtifact[] {
    const png = PNG.sync.read(pngBytes)
    const fields = { caseId: c.id, region: 'full' as const, width: png.width, height: png.height,
      parentId: null, crop: null, scale: 1, state, timestampsMs: [timestamp] }
    const full = this.add(pngBytes, { ...fields, kind: 'full-frame' })
    const artifacts = [full]
    const actor = state.actors.find(a => a.kind === c.subject && a.visible)
      ?? (c.group === 'stages' ? state.actors.find(a => a.visible && ['guanyu', 'zhangfei', 'zhaoyun', 'huangzhong', 'weiyan'].includes(a.kind)) : undefined)
    if (!actor || !crops) return artifacts
    const overlay = PNG.sync.read(pngBytes)
    for (const [bounds, color] of [[actor.bounds, [60, 255, 120, 255]], [actor.face, [255, 225, 50, 255]]] as const) {
      if (!bounds) continue
      const box = intersect(bounds, { x: 0, y: 0, width: png.width, height: png.height })
      if (!box) continue
      for (let y = box.y; y < box.y + box.height; y++) for (let x = box.x; x < box.x + box.width; x++) {
        if (x !== box.x && x !== box.x + box.width - 1 && y !== box.y && y !== box.y + box.height - 1) continue
        for (let channel = 0; channel < 4; channel++) overlay.data[(y * png.width + x) * 4 + channel] = color[channel]!
      }
    }
    artifacts.push(this.add(PNG.sync.write(overlay), { ...fields, kind: 'annotated', parentId: full.id }))
    for (const region of ['face', 'body'] as const) {
      const bounds = region === 'face' ? actor.face : actor.bounds
      if (!bounds) continue
      const crop = intersect(bounds, { x: 0, y: 0, width: png.width, height: png.height })
      if (!crop) continue
      for (const scale of region === 'face' ? [1, 4] : [1]) {
        const detail = new PNG({ width: crop.width * scale, height: crop.height * scale })
        for (let y = 0; y < detail.height; y++) for (let x = 0; x < detail.width; x++) {
          const source = ((crop.y + Math.floor(y / scale)) * png.width + crop.x + Math.floor(x / scale)) * 4
          png.data.copy(detail.data, (y * detail.width + x) * 4, source, source + 4)
        }
        artifacts.push(this.add(PNG.sync.write(detail), { ...fields, kind: 'crop', region, width: detail.width,
          height: detail.height, parentId: full.id, crop, scale }))
      }
    }
    return artifacts
  }
}
const escapeHtml = (value: string): string => value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

/** Navigation only; annotations and resized sheets never replace native evidence. */
export async function writeIndex(writer: EvidenceWriter, buildSheets = true): Promise<void> {
  const { manifest, root } = writer
  const groups = new Map<string, CaptureArtifact[]>()
  for (const record of manifest.results) {
    if (!buildSheets) break
    const crops = manifest.artifacts.filter(a => a.caseId === record.caseId && a.kind === 'crop' && a.region === 'body')
    if (record.purpose !== 'pose-probe' || !crops[0]) continue
    const subject = record.caseId.split('/')[1]!
    groups.set(subject, [...(groups.get(subject) ?? []), crops[0]])
  }
  for (const [subject, items] of groups) {
    const cols = 4, cellW = 330, cellH = 235
    const canvas = createCanvas(cols * cellW, Math.ceil(items.length / cols) * cellH)
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#121822'; ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.imageSmoothingEnabled = false
    for (const [i, artifact] of items.entries()) {
      const img = await loadImage(readFileSync(safePath(root, artifact.path)))
      const x = i % cols * cellW, y = Math.floor(i / cols) * cellH
      const scale = Math.min(1, (cellW - 12) / img.width, (cellH - 42) / img.height)
      ctx.drawImage(img, x + 6, y + 36, img.width * scale, img.height * scale)
      ctx.fillStyle = '#eee'; ctx.font = '12px sans-serif'
      ctx.fillText(`${subject}: ${artifact.caseId!.split('/').slice(2, 5).join(' / ')}`, x + 6, y + 14)
      ctx.fillText(`parent ${artifact.parentId?.split('-').at(-1)}; view original for judgment`, x + 6, y + 29)
    }
    writer.add(canvas.toBuffer('image/png'), { caseId: null, kind: 'sheet', region: 'detail', width: canvas.width, height: canvas.height,
      parentId: null, crop: null, scale: 1, state: null, timestampsMs: [] })
  }
  const local = (a: CaptureArtifact) => escapeHtml(a.path.split('/').at(-1)!)
  const cards = manifest.results.map(record => {
    const artifacts = manifest.artifacts.filter(a => a.caseId === record.caseId)
    const frame = artifacts.find(a => a.kind === 'full-frame')
    const motion = artifacts.find(a => a.kind === 'motion')
    const frames = artifacts.filter(a => a.kind === 'full-frame')
    const details = artifacts.filter(a => a.kind === 'crop' && a.region === 'face').slice(0, 4)
    const overlay = artifacts.find(a => a.kind === 'annotated')
    return `<article><h2>${escapeHtml(record.caseId)}</h2><p>${record.status} · ${record.purpose} · UNREVIEWED</p>
      <p>${escapeHtml(record.reason ?? '')}</p><p>Setup: ${escapeHtml(record.setup.join('; '))}</p>
      <p>Limits: ${escapeHtml(record.limitations.join('; '))}</p>
      ${frame ? `<a href="${local(frame)}"><img class="frame" loading="lazy" src="${local(frame)}" alt="Full viewport; open at native size"></a>` : ''}
      ${motion ? `<video controls preload="none" src="${local(motion)}"></video>` : ''}
      ${overlay ? `<p><a href="${local(overlay)}">Diagnostic bounds overlay (green: body, yellow: face)</a> — inspect the unmodified frame first.</p>` : ''}
      <div>${details.map(a => `<a href="${local(a)}"><img loading="lazy" src="${local(a)}" alt="${a.region} ${a.scale}x; parent ${a.parentId}"></a>`).join('')}</div>
      <details><summary>${frames.length} timed full frames — open individual frames at native size</summary><div class="strip">${frames.map(a => `<a href="${local(a)}"><img loading="lazy" src="${local(a)}" alt="tick ${a.state?.tick}"><span>${a.timestampsMs[0]?.toFixed(1)} ms; tick ${a.state?.tick}</span></a>`).join('')}</div></details></article>`
  }).join('\n')
  const html = `<!doctype html><html lang="en"><meta charset="utf-8"><title>UI evidence ${manifest.runId}</title>
    <style>body{background:#10151d;color:#e3e9ef;font:15px system-ui;margin:24px}a{color:#8dc6ff}article{border-top:1px solid #64748b;padding:18px 0}h2{font-size:16px;overflow-wrap:anywhere}.frame,video{max-width:640px;max-height:480px}img{image-rendering:pixelated}article>div img{max-width:300px}.strip{display:flex;flex-wrap:wrap;gap:10px}.strip img{width:220px}.strip span{display:block}p{max-width:1000px}</style>
    <h1>Capture ${manifest.runId}</h1><p>${manifest.status}; ${manifest.results.length}/${manifest.config.caseIds.length} requested cases recorded. All evidence remains UNREVIEWED.</p>
    <p><a href="manifest.json">Manifest</a> · <a href="review-draft.json">Blank review draft</a> · <a href="validation.json">Freshness validation</a></p>
    <p>Phone views are emulated. Open full frames and native crops; thumbnail/contact-sheet scale is only for navigation. Video includes setup before input tracing begins; trace timestamps are page-monotonic, not video seek offsets.</p>${cards}</html>`
  writeFileSync(safePath(root, `artifacts/ui-review/${manifest.runId}/index.html`), html)
}
