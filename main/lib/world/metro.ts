import * as THREE from "three"
import { brickMaterials } from "../bricks/build"
import { PALETTE, type ColorName } from "../bricks/palette"
import { inCity } from "./chicago"
import { FARMS, TOWNS } from "./extras"
import { rng } from "./kit"
import type { Frame, Piece } from "./landmarks"
import { PLACES, roadX } from "./layout"
import { isWater } from "./water"
import { streetDist } from "./street"

// The neighbourhoods round downtown Chicago: blocks of brick two-flats and bungalows on the street grid,
// tree-lined side streets, the arterials every half mile, and the Kennedy and Eisenhower expressways with
// traffic. Thousands of houses, so each is one instance of a box (and a roof), not a brick model.

/** Where the neighbourhoods are drawn: x0, x1, z0, z1. */
const AREAS: [number, number, number, number][] = [
  [-470, -192, -236, 470],
  [-190, -16, -240, -116],
  [-190, 26, 254, 470],
  [14, 96, -240, -150],
]
/** Is this point in one of the neighbourhoods? (They plant their own trees.) */
export const inMetro = (x: number, z: number) => AREAS.some(([x0, x1, z0, z1]) => x > x0 - 4 && x < x1 + 4 && z > z0 - 4 && z < z1 + 4)

const LOT = 10
const ARTERIAL = 40

/** The expressways, as polylines from downtown outward. */
const EXPRESSWAYS: [number, number][][] = [
  // The Kennedy, north-west to O'Hare.
  [
    [-186, 8],
    [-260, -40],
    [-340, -110],
    [-470, -210],
  ],
  // The Eisenhower, due west.
  [
    [-186, 116],
    [-470, 116],
  ],
]
const EXPRESS_W = 9

function distToLine(x: number, z: number, pts: [number, number][]) {
  let best = Infinity
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i]
    const [bx, bz] = pts[i + 1]
    const dx = bx - ax
    const dz = bz - az
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)))
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t))
  }
  return best
}

const PEAK_KEEP: [number, number, number][] = [
  [-92, -480, 36],
  [-300, -464, 42],
]

/** Is there room for a house (or a tree) here? */
function free(x: number, z: number, pad: number) {
  if (inCity(x, z, 6)) return false
  if (z < 175 && z > -940 && Math.abs(x - roadX(z)) < 12 + pad) return false
  for (const [ox, oz] of [
    [0, 0],
    [pad, pad],
    [-pad, pad],
    [pad, -pad],
    [-pad, -pad],
  ])
    if (isWater(x + ox, z + oz)) return false
  for (const p of Object.values(PLACES)) if (p !== PLACES.chicago && Math.hypot(x - p.at[0], z - p.at[2]) < 48) return false
  if (TOWNS.some(([tx, tz]) => Math.abs(x - tx) < 28 && Math.abs(z - tz) < 24)) return false
  if (FARMS.some(([fx, fz]) => x > fx - 34 && x < fx + 44 && z > fz - 40 && z < fz + 24)) return false
  if (PEAK_KEEP.some(([px, pz, r]) => Math.hypot(x - px, z - pz) < r)) return false
  if (EXPRESSWAYS.some((e) => distToLine(x, z, e) < EXPRESS_W / 2 + pad + 1)) return false
  if (streetDist(x, z) < 6 + pad) return false
  return true
}

/** A triangular prism one unit each way, ridge along x, sitting on y = 0. */
function prismGeometry() {
  const s = new THREE.Shape()
  s.moveTo(-0.5, 0)
  s.lineTo(0.5, 0)
  s.lineTo(0, 1)
  s.lineTo(-0.5, 0)
  const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false })
  g.translate(0, 0, -0.5)
  g.rotateY(Math.PI / 2)
  return g
}

const WALLS: ColorName[] = ["darkRed", "darkRed", "darkRed", "brown", "brown", "tan", "darkTan", "nougat", "lightGray", "limestone", "sandBlue", "red"]
const ROOFS: ColorName[] = ["darkGray", "black", "brown", "darkRed", "darkGray"]

export function metro(shadows: boolean): Piece[] {
  const r = rng(808)
  type House = { x: number; z: number; w: number; d: number; h: number; wall: ColorName; roof: ColorName | null; yaw: number }
  const houses: House[] = []
  const trees: [number, number, number][] = []
  const streets: [number, number, number, number][] = []

  for (const [x0, x1, z0, z1] of AREAS) {
    // Arterials every half mile, both ways.
    for (let x = Math.ceil(x0 / ARTERIAL) * ARTERIAL; x < x1; x += ARTERIAL) streets.push([x, (z0 + z1) / 2, 3.2, z1 - z0])
    for (let z = Math.ceil(z0 / ARTERIAL) * ARTERIAL; z < z1; z += ARTERIAL) streets.push([(x0 + x1) / 2, z, x1 - x0, 3.2])
    for (let x = Math.floor(x0 / LOT) * LOT + LOT / 2; x < x1; x += LOT)
      for (let z = Math.floor(z0 / LOT) * LOT + LOT / 2; z < z1; z += LOT) {
        // A park now and then.
        const park = Math.floor(x / 80) * 31 + Math.floor(z / 80) * 17
        if (park % 11 === 0) {
          if (r() < 0.5 && free(x, z, 2)) trees.push([x + (r() - 0.5) * 6, z + (r() - 0.5) * 6, 1.4 + r() * 0.8])
          continue
        }
        if (!free(x, z, 4)) continue
        const flat = r() < 0.62
        const w = 5 + Math.floor(r() * 2)
        const d = 6 + Math.floor(r() * 3)
        houses.push({
          x,
          z,
          w,
          d,
          h: (flat ? 2 + Math.floor(r() * 2) : 2) * 1.2,
          wall: WALLS[Math.floor(r() * WALLS.length)],
          roof: flat ? null : ROOFS[Math.floor(r() * ROOFS.length)],
          yaw: r() < 0.5 ? 0 : Math.PI / 2,
        })
        // Parkway trees along the side streets.
        if (r() < 0.55) trees.push([x + LOT / 2 - 0.5, z + (r() - 0.5) * 4, 1.1 + r() * 0.7])
      }
  }

  const group = new THREE.Group()
  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const p = new THREE.Vector3()
  const s = new THREE.Vector3()
  const c = new THREE.Color()
  const up = new THREE.Vector3(0, 1, 0)

  // Houses: one box each, and a gable roof on the bungalows.
  const bodyGeo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)
  const bodies = new THREE.InstancedMesh(bodyGeo, brickMaterials().solid, houses.length)
  const gables = houses.filter((h) => h.roof)
  const roofs = new THREE.InstancedMesh(prismGeometry(), new THREE.MeshStandardMaterial({ roughness: 0.45, envMapIntensity: 0.5 }), gables.length)
  // Windows: a strip of glass on the front and back of each floor, dark by day and lit at night.
  const floors = houses.reduce((n, h) => n + Math.round(h.h / 1.2), 0)
  const windows = new THREE.InstancedMesh(bodyGeo, brickMaterials().light, floors)
  let wi = 0
  let gi = 0
  const glow = new THREE.Color(PALETTE.window.hex)
  houses.forEach((h, i) => {
    q.setFromAxisAngle(up, h.yaw)
    m.compose(p.set(h.x, 0.02, h.z), q, s.set(h.w, h.h, h.d))
    bodies.setMatrixAt(i, m)
    bodies.setColorAt(i, c.setHex(PALETTE[h.wall].hex))
    for (let f = 0; f < Math.round(h.h / 1.2); f++) {
      m.compose(p.set(h.x, 0.45 + f * 1.2, h.z), q, s.set(h.w - 1.6, 0.5, h.d + 0.06))
      windows.setMatrixAt(wi, m)
      windows.setColorAt(wi++, glow)
    }
    if (h.roof) {
      m.compose(p.set(h.x, h.h + 0.02, h.z), q, s.set(h.w + 0.5, 1.5, h.d + 0.5))
      roofs.setMatrixAt(gi, m)
      roofs.setColorAt(gi++, c.setHex(PALETTE[h.roof].hex))
    }
  })
  for (const mesh of [bodies, roofs, windows]) {
    mesh.castShadow = shadows && mesh !== windows
    mesh.receiveShadow = shadows
    mesh.computeBoundingSphere()
    group.add(mesh)
  }

  // Trees: a trunk and a round crown.
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.28, 1, 5).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: PALETTE.brown.hex, roughness: 0.6 }), trees.length)
  const crowns = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 0.55, envMapIntensity: 0.4, flatShading: true }), trees.length)
  const leaf = [PALETTE.green.hex, PALETTE.brightGreen.hex, PALETTE.darkGreen.hex, PALETTE.green.hex]
  trees.forEach(([x, z, rad], i) => {
    m.compose(p.set(x, 0, z), q.identity(), s.set(1, rad * 1.6, 1))
    trunks.setMatrixAt(i, m)
    m.compose(p.set(x, rad * 1.6 + rad * 0.7, z), q.identity(), s.setScalar(rad))
    crowns.setMatrixAt(i, m)
    crowns.setColorAt(i, c.setHex(leaf[i % leaf.length]))
  })
  for (const mesh of [trunks, crowns]) {
    mesh.castShadow = shadows
    mesh.computeBoundingSphere()
    group.add(mesh)
  }

  // Streets: the arterials, and the expressways with a median.
  const asphalt = new THREE.MeshStandardMaterial({ color: 0x55585a, roughness: 0.8 })
  const flatBox = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)
  const art = new THREE.InstancedMesh(flatBox, asphalt, streets.length)
  streets.forEach(([x, z, w, d], i) => {
    m.compose(p.set(x, 0, z), q.identity(), s.set(w, 0.06, d))
    art.setMatrixAt(i, m)
  })
  art.receiveShadow = true
  group.add(art)
  const segs: [number, number, number, number][] = []
  for (const e of EXPRESSWAYS) for (let i = 0; i < e.length - 1; i++) segs.push([...e[i], ...e[i + 1]])
  const lanes = new THREE.InstancedMesh(flatBox, new THREE.MeshStandardMaterial({ color: 0x3d4042, roughness: 0.75 }), segs.length)
  const median = new THREE.InstancedMesh(flatBox, new THREE.MeshStandardMaterial({ color: 0xc9cdd0, roughness: 0.6 }), segs.length)
  segs.forEach(([ax, az, bx, bz], i) => {
    const len = Math.hypot(bx - ax, bz - az) + EXPRESS_W
    q.setFromAxisAngle(up, Math.atan2(bx - ax, bz - az))
    m.compose(p.set((ax + bx) / 2, 0, (az + bz) / 2), q, s.set(EXPRESS_W, 0.12, len))
    lanes.setMatrixAt(i, m)
    m.compose(p.set((ax + bx) / 2, 0, (az + bz) / 2), q, s.set(0.5, 0.5, len))
    median.setMatrixAt(i, m)
  })
  lanes.receiveShadow = true
  group.add(lanes, median)

  return [{ group }, expresswayTraffic()]
}

/** Cars on the expressways, both ways. */
function expresswayTraffic(): Piece {
  const r = rng(99)
  const curves = EXPRESSWAYS.map((e) => new THREE.CurvePath<THREE.Vector3>())
  EXPRESSWAYS.forEach((e, k) => {
    for (let i = 0; i < e.length - 1; i++) curves[k].add(new THREE.LineCurve3(new THREE.Vector3(e[i][0], 0, e[i][1]), new THREE.Vector3(e[i + 1][0], 0, e[i + 1][1])))
  })
  const lengths = curves.map((cv) => cv.getLength())
  const N = 40
  const cars = Array.from({ length: N }, (_, i) => ({ k: i % curves.length, dir: i % 4 < 2 ? 1 : -1, u: r(), speed: 14 + r() * 8 }))
  const colors: ColorName[] = ["red", "white", "black", "silver", "blue", "darkGray", "yellow", "darkRed", "sandBlue", "green"]
  const body = new THREE.InstancedMesh(new THREE.BoxGeometry(1.8, 1.2, 3.6).translate(0, 0.75, 0), brickMaterials().solid, N)
  const c = new THREE.Color()
  cars.forEach((_, i) => body.setColorAt(i, c.setHex(PALETTE[colors[Math.floor(r() * colors.length)]].hex)))
  body.castShadow = true
  const group = new THREE.Group().add(body) as THREE.Group
  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const p = new THREE.Vector3()
  const tan = new THREE.Vector3()
  const one = new THREE.Vector3(1, 1, 1)
  const up = new THREE.Vector3(0, 1, 0)
  return {
    group,
    update: ({ dt, motion }: Frame) => {
      cars.forEach((car, i) => {
        if (motion) car.u = (car.u + (car.dir * car.speed * dt) / lengths[car.k] + 1) % 1
        const cv = curves[car.k]
        cv.getPointAt(car.u, p)
        cv.getTangentAt(car.u, tan)
        // Drive on the right of the median.
        p.x += tan.z * car.dir * 2.2
        p.z -= tan.x * car.dir * 2.2
        q.setFromAxisAngle(up, Math.atan2(tan.x * car.dir, tan.z * car.dir))
        m.compose(p.setY(0.12), q, one)
        body.setMatrixAt(i, m)
      })
      body.instanceMatrix.needsUpdate = true
    },
  }
}
