import { COLOR_ID, COLOR_NAMES, type ColorName } from "./palette"

// A voxel model in stud units. One cell is 1 × 1 stud across and one brick (or one plate) tall.
// Models are drawn as voxels, then `bricks()` packs runs of the same colour into real brick sizes
// (2×4, 1×3, 2×2 …), alternating orientation by layer so the seams stagger like a real build.

const OFF = 1024
const SPAN = 2048
const key = (x: number, y: number, z: number) => ((x + OFF) * SPAN + (y + OFF)) * SPAN + (z + OFF)
const unkey = (k: number): [number, number, number] => {
  const z = (k % SPAN) - OFF
  const r = Math.floor(k / SPAN)
  return [Math.floor(r / SPAN) - OFF, (r % SPAN) - OFF, z]
}

const TILE = 1 << 8

export type Brick = { x: number; y: number; z: number; w: number; d: number; color: ColorName; tile: boolean }
export type Stud = { x: number; y: number; z: number; color: ColorName }

export class Grid {
  readonly cells = new Map<number, number>()
  /** Height of one layer in world units: a brick is 1.2 studs tall, a plate 0.4. */
  readonly layer: number

  constructor(unit: "brick" | "plate" = "brick") {
    this.layer = unit === "brick" ? 1.2 : 0.4
  }

  set(x: number, y: number, z: number, c: ColorName, tile = false) {
    this.cells.set(key(x, y, z), COLOR_ID[c] | (tile ? TILE : 0))
    return this
  }
  del(x: number, y: number, z: number) {
    this.cells.delete(key(x, y, z))
    return this
  }
  has(x: number, y: number, z: number) {
    return this.cells.has(key(x, y, z))
  }
  get(x: number, y: number, z: number): ColorName | undefined {
    const v = this.cells.get(key(x, y, z))
    return v === undefined ? undefined : COLOR_NAMES[v & 0xff]
  }

  /** Solid box with its min corner at (x, y, z) and size w × h × d. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, c: ColorName, tile = false) {
    for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) for (let k = 0; k < d; k++) this.set(x + i, y + j, z + k, c, tile)
    return this
  }
  /** Four walls, no floor or roof. */
  walls(x: number, y: number, z: number, w: number, h: number, d: number, c: ColorName) {
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        this.set(x + i, y + j, z, c)
        this.set(x + i, y + j, z + d - 1, c)
      }
      for (let k = 0; k < d; k++) {
        this.set(x, y + j, z + k, c)
        this.set(x + w - 1, y + j, z + k, c)
      }
    }
    return this
  }
  clearBox(x: number, y: number, z: number, w: number, h: number, d: number) {
    for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) for (let k = 0; k < d; k++) this.del(x + i, y + j, z + k)
    return this
  }
  /** Repaint cells that exist inside the box. */
  paint(x: number, y: number, z: number, w: number, h: number, d: number, c: ColorName) {
    for (let i = 0; i < w; i++)
      for (let j = 0; j < h; j++)
        for (let k = 0; k < d; k++) if (this.has(x + i, y + j, z + k)) this.set(x + i, y + j, z + k, c)
    return this
  }
  /** Filled disc of radius r centred on the grid point (cx, cz). */
  disc(cx: number, y: number, cz: number, r: number, c: ColorName, tile = false, inner = -1) {
    const R = Math.ceil(r)
    for (let x = Math.floor(cx - R); x <= cx + R; x++)
      for (let z = Math.floor(cz - R); z <= cz + R; z++) {
        const d2 = (x + 0.5 - cx) ** 2 + (z + 0.5 - cz) ** 2
        if (d2 <= r * r && d2 > inner * inner) this.set(x, y, z, c, tile)
      }
    return this
  }
  cylinder(cx: number, y: number, cz: number, r: number, h: number, c: ColorName, inner = -1, tile = false) {
    for (let j = 0; j < h; j++) this.disc(cx, y + j, cz, r, c, tile, inner)
    return this
  }
  /** Copy another grid in, offset by (ox, oy, oz). */
  merge(g: Grid, ox = 0, oy = 0, oz = 0) {
    for (const [k, v] of g.cells) {
      const [x, y, z] = unkey(k)
      this.cells.set(key(x + ox, y + oy, z + oz), v)
    }
    return this
  }

  /** Pack the voxels into bricks, and list the studs that are not covered by the layer above. */
  bricks(): { bricks: Brick[]; studs: Stud[] } {
    const layers = new Map<number, number[]>()
    for (const k of this.cells.keys()) {
      const y = unkey(k)[1]
      let list = layers.get(y)
      if (!list) layers.set(y, (list = []))
      list.push(k)
    }
    const bricks: Brick[] = []
    const studs: Stud[] = []
    const used = new Set<number>()
    const A: [number, number][] = [[4, 2], [2, 4], [3, 2], [2, 3], [2, 2], [4, 1], [1, 4], [3, 1], [1, 3], [2, 1], [1, 2], [1, 1]]
    const B: [number, number][] = [[2, 4], [4, 2], [2, 3], [3, 2], [2, 2], [1, 4], [4, 1], [1, 3], [3, 1], [1, 2], [2, 1], [1, 1]]

    for (const [y, list] of layers) {
      const odd = ((y % 2) + 2) % 2 === 1
      const sizes = odd ? B : A
      const dir = odd ? -1 : 1
      const cells = list.map(unkey).sort((a, b) => dir * (a[2] - b[2] || a[0] - b[0]))
      for (const [x, , z] of cells) {
        const k0 = key(x, y, z)
        if (used.has(k0)) continue
        const v = this.cells.get(k0)!
        let placed = false
        for (const [w, d] of sizes) {
          // Odd layers grow toward -x/-z from the anchor, which offsets their seams from the layer below.
          const x0 = dir > 0 ? x : x - w + 1
          const z0 = dir > 0 ? z : z - d + 1
          let ok = true
          for (let i = 0; i < w && ok; i++)
            for (let k = 0; k < d && ok; k++) {
              const kk = key(x0 + i, y, z0 + k)
              if (used.has(kk) || this.cells.get(kk) !== v) ok = false
            }
          if (!ok) continue
          for (let i = 0; i < w; i++) for (let k = 0; k < d; k++) used.add(key(x0 + i, y, z0 + k))
          const color = COLOR_NAMES[v & 0xff]
          const tile = (v & TILE) !== 0
          bricks.push({ x: x0, y, z: z0, w, d, color, tile })
          if (!tile)
            for (let i = 0; i < w; i++)
              for (let k = 0; k < d; k++) if (!this.cells.has(key(x0 + i, y + 1, z0 + k))) studs.push({ x: x0 + i, y, z: z0 + k, color })
          placed = true
          break
        }
        if (!placed) used.add(k0)
      }
    }
    return { bricks, studs }
  }
}
