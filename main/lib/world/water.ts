import * as THREE from "three"
import { buildChunked } from "../bricks/build"
import { Grid } from "../bricks/grid"
import { roadX } from "./layout"

// Lake Michigan and the Chicago River, cut into the ground. Near Chicago the ground is drawn one stud cell
// at a time, so water can be a hole with the surface a little below street level, walled with stone and
// stepped with sand at the beaches. North is -z, the lake is east (+x).

export const WATER_Y = -2.4
export const BED_Y = -3.2

/** The area drawn cell by cell; the plain ground plane covers the rest of the world. */
export const REGION = { x0: -480, x1: 2000, z0: -620, z1: 480 }

/** The river: the main stem (east to the lake), the South Branch and the North Branch, meeting at Wolf Point. */
export const RIVERS: { pts: [number, number][]; w: number }[] = [
  { pts: [[-100, 28], [48, 28]], w: 8 },
  { pts: [[-100, 28], [-100, 120], [-97, 200], [-104, 262], [-92, 330], [-96, 480]], w: 7 },
  { pts: [[-100, 28], [-104, -20], [-122, -62], [-162, -96], [-240, -126], [-330, -150], [-480, -172]], w: 6 },
]

/** The lake's western shore at a given z: straight along Grant Park, bulging out for the Museum Campus. */
export function shoreX(z: number) {
  if (z < -30) return 40 + (-30 - z) * 0.75
  if (z > 128 && z < 240) return 40 + 40 * Math.pow(Math.sin(((z - 128) / 112) * Math.PI), 0.7)
  return 40
}
const lakeNorth = (x: number) => -100 - Math.max(0, x - 92) * 0.25

/** Northerly Island's arm, with the Adler Planetarium at its tip. */
export const ADLER = { x0: 60, x1: 106, z0: 150, z1: 160 }

export function isLake(x: number, z: number) {
  if (z < lakeNorth(x) || z > REGION.z1) return false
  if (x > ADLER.x0 && x < ADLER.x1 && z > ADLER.z0 && z < ADLER.z1) return false
  return x > shoreX(z)
}

function segDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax
  const dz = bz - az
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)))
  return Math.hypot(px - ax - dx * t, pz - az - dz * t)
}

export function isRiver(x: number, z: number) {
  if (x > 50) return false
  for (const { pts, w } of RIVERS)
    for (let i = 0; i < pts.length - 1; i++) if (segDist(x, z, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]) < w) return true
  return false
}

export const isWater = (x: number, z: number) => isLake(x, z) || isRiver(x, z)

/** Streets that bridge the main stem (x ranges), besides Michigan Avenue itself. */
export const BRIDGES: [number, number][] = [
  [-78, -74],
  [-60, -56],
  [-42, -38],
  [-24, -20],
  [32, 39],
]
export const MAIN = { z0: 20, z1: 36 }
/** Is this cell under a bridge over the main stem? Those get no seawall: the bridge stands on it. */
export const underBridge = (x: number, z: number) =>
  z >= MAIN.z0 && z < MAIN.z1 && (BRIDGES.some(([a, b]) => x >= a && x < b) || Math.abs(x + 0.5 - roadX(z + 0.5)) < 7.6)

/** Sandy beaches instead of a seawall: Oak Street and North Avenue on the diagonal shore, and 31st Street. */
const isBeach = (z: number) => (z > -98 && z < -36) || (z > 250 && z < 320)

function quadGeometry(rects: [number, number, number, number][]) {
  const pos: number[] = []
  const uv: number[] = []
  const nrm: number[] = []
  const idx: number[] = []
  for (const [xa, za, xb, zb] of rects) {
    const b = pos.length / 3
    pos.push(xa, 0, za, xb, 0, za, xb, 0, zb, xa, 0, zb)
    uv.push(xa, -za, xb, -za, xb, -zb, xa, -zb)
    nrm.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0)
    idx.push(b, b + 3, b + 2, b, b + 2, b + 1)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2))
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3))
  g.setIndex(idx)
  return g
}

function waterMesh(x0: number, x1: number, z0: number, z1: number, color: number, studs: THREE.Texture) {
  const w = x1 - x0
  const d = z1 - z0
  const t = studs.clone()
  t.repeat.set(w / 2, d / 2)
  t.needsUpdate = true
  const geo = new THREE.PlaneGeometry(w, d)
  geo.rotateX(-Math.PI / 2)
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.08, metalness: 0.15, transparent: true, opacity: 0.9, envMapIntensity: 1.1, bumpMap: t, bumpScale: 0.6 })
  const mesh = new THREE.Mesh(geo, mat)
  mesh.position.set((x0 + x1) / 2, WATER_Y, (z0 + z1) / 2)
  mesh.receiveShadow = true
  return mesh
}

/**
 * The ground with the lake and the river cut out, the water, the stone walls along every bank and the
 * stepped beaches. `ground` is the ground's material (green, with the stud texture at one stud per unit).
 */
export function buildWaterfront(ground: THREE.Material, studs: THREE.Texture, shadows: boolean): THREE.Group {
  const group = new THREE.Group()
  const { x0, x1, z0, z1 } = REGION
  const W = x1 - x0
  const D = z1 - z0
  const wet = new Uint8Array(W * D)
  for (let k = 0; k < D; k++) for (let i = 0; i < W; i++) wet[k * W + i] = isWater(x0 + i + 0.5, z0 + k + 0.5) ? 1 : 0
  const at = (i: number, k: number) => (i < 0 || k < 0 || i >= W || k >= D ? 0 : wet[k * W + i])

  // Land: runs of dry cells per row, merged down the rows while they line up.
  const rects: [number, number, number, number][] = []
  let open = new Map<string, [number, number, number, number]>()
  for (let k = 0; k <= D; k++) {
    const next = new Map<string, [number, number, number, number]>()
    if (k < D) {
      let i = 0
      while (i < W) {
        if (wet[k * W + i]) {
          i++
          continue
        }
        const s = i
        while (i < W && !wet[k * W + i]) i++
        const key = `${s},${i}`
        const prev = open.get(key)
        if (prev) {
          prev[3] = z0 + k + 1
          next.set(key, prev)
          open.delete(key)
        } else next.set(key, [x0 + s, z0 + k, x0 + i, z0 + k + 1])
      }
    }
    for (const r of open.values()) rects.push(r)
    open = next
  }
  // The plain ground around the detailed area.
  const E = 2000
  rects.push([-E, -E, x0, E], [x1, -E, E, E], [x0, -E, x1, z0], [x0, z1, x1, E])
  const land = new THREE.Mesh(quadGeometry(rects), ground)
  land.receiveShadow = true
  group.add(land)

  // Water: blue for the lake, green for the river, over a dark bed.
  group.add(waterMesh(40, x1, z0, z1, 0x2f8cc4, studs), waterMesh(x0, 40, z0, z1, 0x3a8576, studs))
  const bedGeo = new THREE.PlaneGeometry(W, D)
  bedGeo.rotateX(-Math.PI / 2)
  const bed = new THREE.Mesh(bedGeo, new THREE.MeshStandardMaterial({ color: 0x1b3640, roughness: 1 }))
  bed.position.set((x0 + x1) / 2, BED_Y, (z0 + z1) / 2)
  group.add(bed)

  // Seawalls: three bricks of stone in every water cell that touches land, flush with the baseplates on top.
  const walls = new Grid("brick")
  const sand = new Grid("plate")
  for (let k = 0; k < D; k++)
    for (let i = 0; i < W; i++) {
      if (!wet[k * W + i]) continue
      const x = x0 + i
      const z = z0 + k
      const shore = !at(i - 1, k) || !at(i + 1, k) || !at(i, k - 1) || !at(i, k + 1)
      const lake = isLake(x + 0.5, z + 0.5)
      if (lake && isBeach(z)) {
        // Sand that steps down into the water, five cells out from the land.
        let d = 0
        while (d < 6 && at(i - d - 1, k)) d++
        const h = [8, 6, 5, 4, 3, 2][d] ?? 0
        for (let y = 0; y < h; y++) sand.set(x, y, z, y === h - 1 && h <= 3 ? "darkTan" : "tan")
        continue
      }
      if (!shore || underBridge(x, z)) continue
      const col = lake ? "limestone" : "darkGray"
      walls.set(x, 0, z, col).set(x, 1, z, col).set(x, 2, z, col)
    }
  const wm = buildChunked(walls, 80, { shadows })
  wm.position.y = BED_Y
  const sm = buildChunked(sand, 80, { shadows })
  sm.position.y = BED_Y
  group.add(wm, sm)
  return group
}
