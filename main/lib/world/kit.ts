import * as THREE from "three"
import { Grid } from "../bricks/grid"
import type { ColorName } from "../bricks/palette"

// Reusable build steps: towers with lit windows, trees, clouds, terraced mountains, roads and flags.

export function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export type TowerOptions = {
  win?: ColorName
  /** Window every `every` columns, on every `rows`-th layer. */
  every?: number
  rows?: number
  from?: number
  roof?: ColorName | null
  band?: { color: ColorName; every: number }
}

/** Hollow tower with a window grid on all four faces and a roof. */
export function tower(g: Grid, x: number, y: number, z: number, w: number, h: number, d: number, wall: ColorName, o: TowerOptions = {}) {
  const { win = "window", every = 2, rows = 1, from = 1, roof = wall, band } = o
  for (let j = 0; j < h; j++) {
    const yy = y + j
    const isBand = band && j % band.every === band.every - 1
    const row = j >= from && (j - from) % rows === 0 && j < h - 1
    const put = (cx: number, cz: number, idx: number, len: number) => {
      const corner = idx === 0 || idx === len - 1
      if (isBand) g.set(cx, yy, cz, band!.color)
      else if (row && !corner && idx % every === 1 % every) g.set(cx, yy, cz, win)
      else g.set(cx, yy, cz, wall)
    }
    for (let i = 0; i < w; i++) {
      put(x + i, z, i, w)
      put(x + i, z + d - 1, i, w)
    }
    for (let k = 1; k < d - 1; k++) {
      put(x, z + k, k, d)
      put(x + w - 1, z + k, k, d)
    }
  }
  if (roof) g.box(x, y + h, z, w, 1, d, roof)
}

export function pine(g: Grid, x: number, y: number, z: number, size = 1) {
  g.box(x, y, z, 1, 2, 1, "brown")
  const layers = size > 1 ? [7, 5, 5, 3, 3, 1, 1] : [5, 5, 3, 3, 1]
  layers.forEach((s, i) => {
    const o = Math.floor(s / 2)
    g.box(x - o, y + 2 + i, z - o, s, 1, s, i % 2 ? "darkGreen" : "green")
  })
}

export function roundTree(g: Grid, x: number, y: number, z: number, r = 2.6, leaf: ColorName = "brightGreen") {
  g.box(x, y, z, 1, 3, 1, "brown")
  const R = Math.ceil(r)
  for (let i = -R; i <= R; i++)
    for (let j = 0; j <= 2 * R; j++)
      for (let k = -R; k <= R; k++) {
        const dy = (j - R) * 1.2
        if (i * i + dy * dy + k * k <= r * r * 1.15) g.set(x + i, y + 3 + j, z + k, (i + j + k) % 5 === 0 ? "green" : leaf)
      }
}

export function cloud(seed: number): Grid {
  const r = rng(seed)
  const g = new Grid("brick")
  const n = 3 + Math.floor(r() * 3)
  for (let i = 0; i < n; i++) {
    const w = 6 + Math.floor(r() * 8)
    const d = 4 + Math.floor(r() * 5)
    const h = 1 + Math.floor(r() * 2)
    g.box(Math.floor(r() * 12) - 6, i === 0 ? 0 : Math.floor(r() * 2), Math.floor(r() * 6) - 3, w, h, d, "snow")
  }
  return g
}

/** Terraced mountain: concentric rings that shrink with height, snow above `snow` (0–1). */
export function mountain(g: Grid, cx: number, cz: number, r0: number, h: number, snow = 0.55, seed = 1) {
  const r = rng(seed)
  for (let y = 0; y < h; y++) {
    const t = y / h
    const rad = Math.max(0.8, r0 * Math.pow(1 - t, 0.95))
    const color: ColorName = t < 0.18 ? "darkGreen" : t < snow ? (r() < 0.5 ? "darkGray" : "lightGray") : r() < 0.12 ? "lightGray" : "snow"
    g.disc(cx, y, cz, rad, color, true, Math.max(-1, rad - 3))
  }
}

/**
 * Rasterise a polyline into a yellow brick road: 1×2 tiles in running bond, two shades of yellow so the
 * bricks read, the odd orange one, and a darker kerb along both edges.
 */
export function yellowBrickRoad(g: Grid, pts: [number, number][], width = 8) {
  const half = width / 2
  const r = rng(1939)
  const seen = new Set<string>()
  for (let s = 0; s < pts.length - 1; s++) {
    const [ax, az] = pts[s]
    const [bx, bz] = pts[s + 1]
    const steps = Math.ceil(Math.hypot(bx - ax, bz - az) * 2)
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      const x = ax + (bx - ax) * t
      const z = az + (bz - az) * t
      for (let cx = Math.floor(x - half - 1); cx <= Math.ceil(x + half + 1); cx++) {
        const cz = Math.floor(z)
        const d = Math.abs(cx + 0.5 - x)
        if (d > half) continue
        const k = `${cx},${cz}`
        if (seen.has(k)) continue
        seen.add(k)
        const brick = Math.floor((cx + (cz & 1)) / 2)
        let c: ColorName = (brick + cz) % 2 ? "yellow" : "lightOrange"
        if (r() < 0.05) c = "orange"
        if (d > half - 1) c = "gold"
        g.set(cx, 0, cz, c, true)
      }
    }
  }
}

/** The Chicago flag: two blue stripes and four red six-pointed stars. */
export function chicagoFlag(): THREE.Group {
  const c = document.createElement("canvas")
  c.width = 300
  c.height = 200
  const g = c.getContext("2d")!
  g.fillStyle = "#ffffff"
  g.fillRect(0, 0, 300, 200)
  g.fillStyle = "#41b6e6"
  g.fillRect(0, 30, 300, 28)
  g.fillRect(0, 142, 300, 28)
  g.fillStyle = "#e4002b"
  for (let i = 0; i < 4; i++) {
    const cx = 60 + i * 60
    const cy = 100
    g.beginPath()
    for (let k = 0; k < 12; k++) {
      const a = (k * Math.PI) / 6 - Math.PI / 2
      const rr = k % 2 ? 9 : 22
      g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr)
    }
    g.fill()
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  const grp = new THREE.Group()
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 14, 8), new THREE.MeshStandardMaterial({ color: 0xcfd3d6, metalness: 0.6, roughness: 0.3 }))
  pole.position.y = 7
  pole.castShadow = true
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(6, 4, 12, 1), new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.6 }))
  flag.position.set(3.1, 11.8, 0)
  flag.castShadow = true
  flag.name = "flag"
  grp.add(pole, flag)
  return grp
}

/** Wave a flag mesh made with `chicagoFlag`. */
export function waveFlag(flag: THREE.Mesh, t: number) {
  const p = flag.geometry.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + 3
    p.setZ(i, Math.sin(x * 1.2 - t * 4) * 0.25 * (x / 6))
  }
  p.needsUpdate = true
}
