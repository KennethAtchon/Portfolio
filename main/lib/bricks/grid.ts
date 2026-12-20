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
const SLOPE = 1 << 9
const DIR_SHIFT = 10

export type Brick = { x: number; y: number; z: number; w: number; d: number; color: ColorName; tile: boolean }
export type Stud = { x: number; y: number; z: number; color: ColorName }
/** A 45° slope in one cell. `dir` is the way the slope faces: 0 = +z, 1 = +x, 2 = -z, 3 = -x. */
export type Slope = { x: number; y: number; z: number; color: ColorName; dir: number }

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
  /** A slope brick: high at the back, low on the side it faces. */
  slope(x: number, y: number, z: number, c: ColorName, dir: number) {
    this.cells.set(key(x, y, z), COLOR_ID[c] | SLOPE | ((dir & 3) << DIR_SHIFT))
    return this
  }
  /**
   * A gable roof over a w × d footprint, stepping in one stud per layer with slopes on both eaves.
   * `along` is the ridge direction. The gable ends are filled with `end`.
   */
  roof(x: number, y: number, z: number, w: number, d: number, c: ColorName, along: "x" | "z" = "x", end: ColorName = c) {
    const span = along === "x" ? d : w
    const len = along === "x" ? w : d
    for (let k = 0; k * 2 < span; k++) {
      const a = k
      const b = span - 1 - k
      for (let i = 0; i < len; i++) {
        const at = (s: number) => (along === "x" ? [x + i, z + s] : [x + s, z + i])
        const gable = i === 0 || i === len - 1
        if (a === b) {
          const [cx, cz] = at(a)
          this.set(cx, y + k, cz, c, true)
          continue
        }
        const [ax, az] = at(a)
        const [bx, bz] = at(b)
        this.slope(ax, y + k, az, c, along === "x" ? 2 : 3)
        this.slope(bx, y + k, bz, c, along === "x" ? 0 : 1)
        for (let s = a + 1; s < b; s++) {
          const [cx, cz] = at(s)
          this.set(cx, y + k, cz, gable ? end : c)
        }
      }
    }
    return this
  }
  /** A low hip roof: `layers` rings of slopes stepping in on all four sides, then a flat tiled top. */
  hipRoof(x: number, y: number, z: number, w: number, d: number, c: ColorName, layers = 3) {
    for (let k = 0; k < layers; k++) {
      const x0 = x + k
      const z0 = z + k
      const ww = w - 2 * k
      const dd = d - 2 * k
      if (ww < 2 || dd < 2) break
      this.box(x0 + 1, y + k, z0 + 1, ww - 2, 1, dd - 2, c)
      for (let i = 0; i < ww; i++) {
        this.slope(x0 + i, y + k, z0, c, 2)
        this.slope(x0 + i, y + k, z0 + dd - 1, c, 0)
      }
      for (let j = 1; j < dd - 1; j++) {
        this.slope(x0, y + k, z0 + j, c, 3)
        this.slope(x0 + ww - 1, y + k, z0 + j, c, 1)
      }
    }
    const k = layers
    if (w - 2 * k > 0 && d - 2 * k > 0) this.box(x + k, y + k, z + k, w - 2 * k, 1, d - 2 * k, c, true)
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

  /** Split into square chunks of `size` cells, so far chunks can be culled and drop their studs. */
  chunks(size: number): Grid[] {
    const out = new Map<string, Grid>()
    for (const [k, v] of this.cells) {
      const [x, , z] = unkey(k)
      const id = `${Math.floor(x / size)},${Math.floor(z / size)}`
      let g = out.get(id)
      if (!g) out.set(id, (g = new Grid(this.layer === 1.2 ? "brick" : "plate")))
      g.cells.set(k, v)
    }
    return [...out.values()]
  }

  /** Pack the voxels into bricks, and list the studs that are not covered by the layer above. */
  bricks(): { bricks: Brick[]; studs: Stud[]; slopes: Slope[] } {
    const layers = new Map<number, number[]>()
    for (const k of this.cells.keys()) {
      const y = unkey(k)[1]
      let list = layers.get(y)
      if (!list) layers.set(y, (list = []))
      list.push(k)
    }
    const bricks: Brick[] = []
    const studs: Stud[] = []
    const slopes: Slope[] = []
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
        if (v & SLOPE) {
          slopes.push({ x, y, z, color: COLOR_NAMES[v & 0xff], dir: (v >> DIR_SHIFT) & 3 })
          used.add(k0)
          continue
        }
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
    return { bricks, studs, slopes }
  }
}
