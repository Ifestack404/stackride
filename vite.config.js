import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import zlib from 'node:zlib'
import fs from 'node:fs'
import path from 'node:path'

// Generates PWA PNG icons (192/512, any + maskable) into dist at build time,
// so the repo stays text-only and no binary push is needed.
function crc32(buf) {
  let table = crc32.t
  if (!table) { table = crc32.t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; table[n] = c } }
  let c = 0xffffffff
  for (const b of buf) c = table[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type), data])
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}
function segDist(x, y, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1
  const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)))
  return Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy))
}
function iconPng(size) {
  const bg = [11, 14, 19], yellow = [255, 214, 10], teal = [45, 212, 191], white = [255, 255, 255]
  const u = size / 512
  const raw = Buffer.alloc(size * (size * 3 + 1))
  for (let y = 0; y < size; y++) {
    const o = y * (size * 3 + 1), py = y / u
    for (let x = 0; x < size; x++) {
      const px = x / u
      let col = bg
      // Car roof outline (yellow, thick stroke) — inside maskable safe zone
      if (segDist(px, py, 118, 322, 192, 208) < 17 || segDist(px, py, 192, 208, 318, 208) < 17 || segDist(px, py, 318, 208, 394, 322) < 17) col = yellow
      // Body bar
      if (px > 92 && px < 420 && py > 308 && py < 340) col = white
      // Wheels
      if (Math.hypot(px - 168, py - 362) < 40) col = yellow
      if (Math.hypot(px - 348, py - 362) < 40) col = teal
      if (Math.hypot(px - 168, py - 362) < 16 || Math.hypot(px - 348, py - 362) < 16) col = bg
      raw[o + 1 + x * 3] = col[0]; raw[o + 2 + x * 3] = col[1]; raw[o + 3 + x * 3] = col[2]
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 2
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ])
}
const pwaIcons = {
  name: 'stackride-pwa-icons',
  closeBundle() {
    const dist = path.resolve('dist')
    for (const s of [192, 512]) {
      fs.writeFileSync(path.join(dist, `icon-${s}.png`), iconPng(s))
      fs.writeFileSync(path.join(dist, `icon-maskable-${s}.png`), iconPng(s))
    }
  },
}
export default defineConfig({
  plugins: [react(), pwaIcons],
  build: {
    chunkSizeWarningLimit: 600,
    rollupOptions: { output: { manualChunks: {
      'vendor-react': ['react', 'react-dom', 'react-router-dom'],
      'vendor-icons': ['lucide-react'],
    } } },
  },
})
