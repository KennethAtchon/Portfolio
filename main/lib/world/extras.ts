import * as THREE from "three"
import { brickMaterials, buildGrid, plastic } from "../bricks/build"
import { buildCrowd, outfit, type CrowdFig } from "../bricks/crowd"
import { Grid } from "../bricks/grid"
import { PALETTE, type ColorName } from "../bricks/palette"
import { rng, roundTree, tower } from "./kit"
import type { Frame, Piece } from "./landmarks"
import { COFFEE, ELEVATOR, NEEDLE, PLACES, roadX } from "./layout"
import { inCity } from "./chicago"
import { WATER_Y } from "./water"
import { nearOverpass, streetDist } from "./street"

// Everything between the landmarks: traffic, streetlights, flower beds, sailboats, farms and small towns.

/** Where farms and towns sit, so trees can keep out of them. */
export const FARMS: [number, number, number][] = [
  [-150, -232, 1],
  [120, -215, 2],
  [-118, -330, 3],
  [178, -175, 4],
]
export const TOWNS: [number, number][] = [
  [-225, 70],
  [110, -165],
  [-82, -160],
  [-140, -290],
  [140, -300],
  [-78, -540],
  [84, -640],
  [80, -830],
]

const Z_START = 165
const Z_END = -925
const LANE = 2.2

/** Cars on both lanes of the road, driving the whole way and wrapping around. */
export function traffic(count = 26): Piece {
  const group = new THREE.Group()
  const r = rng(31)
  const colors: ColorName[] = ["red", "blue", "yellow", "white", "green", "orange", "azure", "black", "lime", "darkRed", "sandBlue"]
  const cars = Array.from({ length: count }, (_, i) => ({
    lane: i % 2 ? 1 : -1,
    z: Z_START - r() * (Z_START - Z_END),
    speed: 9 + r() * 7,
    color: colors[Math.floor(r() * colors.length)],
  }))
  const body = new THREE.InstancedMesh(new THREE.BoxGeometry(2, 0.9, 4), brickMaterials().solid, count)
  const cabin = new THREE.InstancedMesh(new THREE.BoxGeometry(1.84, 0.8, 2.1), new THREE.MeshStandardMaterial({ color: 0x1d2a38, roughness: 0.1, metalness: 0.3 }), count)
  const roof = new THREE.InstancedMesh(new THREE.BoxGeometry(1.9, 0.16, 2), brickMaterials().solid, count)
  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.34, 12).rotateZ(Math.PI / 2)
  const wheels = new THREE.InstancedMesh(wheelGeo, plastic("black"), count * 4)
  const c = new THREE.Color()
  cars.forEach((car, i) => {
    body.setColorAt(i, c.setHex(PALETTE[car.color].hex))
    roof.setColorAt(i, c.setHex(PALETTE[car.color].hex))
  })
  for (const m of [body, cabin, roof, wheels]) {
    m.castShadow = true
    m.frustumCulled = false
    group.add(m)
  }
  const m4 = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const p = new THREE.Vector3()
  const one = new THREE.Vector3(1, 1, 1)
  const up = new THREE.Vector3(0, 1, 0)
  const off = new THREE.Vector3()
  const at = new THREE.Vector3()
  const place = (mesh: THREE.InstancedMesh, i: number, x: number, y: number, z: number) => {
    off.set(x, y, z).applyQuaternion(q)
    m4.compose(at.copy(p).add(off), q, one)
    mesh.setMatrixAt(i, m4)
  }
  return {
    group,
    update: ({ dt, motion }: Frame) => {
      cars.forEach((car, i) => {
        if (motion) car.z -= car.lane * car.speed * dt
        if (car.z < Z_END) car.z = Z_START
        if (car.z > Z_START) car.z = Z_END
        const slope = (7 * Math.cos(car.z / 55)) / 55
        p.set(roadX(car.z) + car.lane * LANE, 0.4, car.z)
        q.setFromAxisAngle(up, Math.atan2(-car.lane * slope, -car.lane))
        place(body, i, 0, 0.87, 0)
        place(cabin, i, 0, 1.7, -0.2)
        place(roof, i, 0, 2.18, -0.2)
        for (let k = 0; k < 4; k++) place(wheels, i * 4 + k, k % 2 ? 1.02 : -1.02, 0.42, k < 2 ? 1.25 : -1.25)
      })
      for (const mesh of [body, cabin, roof, wheels]) mesh.instanceMatrix.needsUpdate = true
    },
  }
}

/** Streetlights along both sides of the road; their lamps light up at night. */
export function streetlights(): Piece {
  const group = new THREE.Group()
  const spots: [number, number][] = []
  for (let z = Z_START - 10; z > Z_END + 10; z -= 26) for (const s of [-1, 1]) if (!nearOverpass(z, 20) && Math.abs(z - COFFEE[2]) > 12 && Math.abs(z - PLACES.seattle.at[2]) > 38) spots.push([roadX(z) + s * 5.6, z])
  const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.18, 6.2, 6).translate(0, 3.1, 0), plastic("darkGray"), spots.length)
  const head = new THREE.InstancedMesh(new THREE.BoxGeometry(1.2, 0.35, 0.9).translate(0, 6.3, 0), brickMaterials().light, spots.length)
  const m = new THREE.Matrix4()
  const c = new THREE.Color(PALETTE.window.hex)
  spots.forEach(([x, z], i) => {
    m.makeTranslation(x, 0.4, z)
    pole.setMatrixAt(i, m)
    head.setMatrixAt(i, m)
    head.setColorAt(i, c)
  })
  pole.castShadow = true
  group.add(pole, head)
  return { group }
}

/** 1×1 round plates as flowers, in beds along the road and around each landmark. */
export function flowers(): Piece {
  const r = rng(77)
  const cols: ColorName[] = ["red", "yellow", "white", "pink", "orange", "purple", "yellow", "red"]
  const pts: [number, number, ColorName][] = []
  const bed = (cx: number, cz: number, n: number, spread: number) => {
    const col = cols[Math.floor(r() * cols.length)]
    if ((cz < -352 && cz > -368 && cx > 0) || streetDist(cx, cz) < 8 || Math.abs(cz - COFFEE[2]) < 12 || Math.abs(cz - PLACES.seattle.at[2]) < 40) return
    for (let i = 0; i < n; i++) pts.push([Math.round(cx + (r() - 0.5) * spread) + 0.5, Math.round(cz + (r() - 0.5) * spread * 0.6) + 0.5, r() < 0.8 ? col : cols[Math.floor(r() * cols.length)]])
  }
  for (let z = Z_START - 4; z > Z_END + 20; z -= 9) for (const s of [-1, 1]) if (r() < 0.55 && !inCity(roadX(z), z)) bed(roadX(z) + s * (7.5 + r() * 3), z, 5 + Math.floor(r() * 6), 4)
  for (const { at } of Object.values(PLACES).filter((p) => p !== PLACES.chicago)) for (let k = 0; k < 6; k++) bed(at[0] + (r() - 0.5) * 70, at[2] + 30 + r() * 8, 8, 6)
  const mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.4, 0.4, 0.4, 10), brickMaterials().solid, pts.length)
  const m = new THREE.Matrix4()
  const c = new THREE.Color()
  pts.forEach(([x, z, col], i) => {
    m.makeTranslation(x, 0.6, z)
    mesh.setMatrixAt(i, m)
    mesh.setColorAt(i, c.setHex(PALETTE[col].hex))
  })
  mesh.receiveShadow = true
  return { group: new THREE.Group().add(mesh) as THREE.Group }
}

function boat(seed: number) {
  const r = rng(seed)
  const g = new Grid("brick")
  const hull: ColorName = r() < 0.5 ? "white" : "red"
  g.box(0, 0, 1, 3, 1, 5, hull)
  g.box(1, 0, 0, 1, 1, 1, hull)
  g.box(0, 1, 2, 3, 1, 3, "brown")
  const grp = new THREE.Group()
  const hullMesh = buildGrid(g, { studs: true })
  hullMesh.position.set(-1.5, 0, -3)
  grp.add(hullMesh)
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 9, 6), plastic("lightGray"))
  mast.position.set(0, 5.5, 0)
  const shape = new THREE.Shape()
  shape.moveTo(0, 0)
  shape.lineTo(0, 7.5)
  shape.lineTo(3.6, 0)
  const sail = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshStandardMaterial({ color: r() < 0.5 ? 0xffffff : 0xffcd03, side: THREE.DoubleSide, roughness: 0.6 }))
  sail.rotation.y = -Math.PI / 2
  sail.position.set(0, 1.8, -0.3)
  grp.add(mast, sail)
  grp.traverse((o) => (o.castShadow = true))
  return grp
}

/** Sailboats on Lake Michigan and Elliott Bay, bobbing. */
export function boats(): Piece {
  const group = new THREE.Group()
  // Lake Michigan's water sits below street level; Elliott Bay's lies on the ground.
  const lake = WATER_Y + 0.1
  const spots: [number, number, number, number?][] = [
    [125, 40, 0.4, lake],
    [175, -40, 2.2, lake],
    [180, 90, 1.1, lake],
    [140, 150, 4, lake],
    [230, -10, 3, lake],
    [-120, -700, 0.8],
    [-160, -820, 2.6],
    [-140, -980, 5],
    [-230, -760, 1.6],
  ]
  const list = spots.map(([x, z, yaw, y = 0.2], i) => {
    const b = boat(i + 3)
    b.position.set(x, y, z)
    b.userData.y = y
    b.rotation.y = yaw
    group.add(b)
    return b
  })
  return {
    group,
    update: ({ t, motion }: Frame) => {
      if (!motion) return
      list.forEach((b, i) => {
        b.position.y = b.userData.y + Math.sin(t * 1.3 + i) * 0.15
        b.rotation.z = Math.sin(t * 0.9 + i * 2) * 0.05
      })
    },
  }
}

/** Indiana farmland: striped fields, a red barn with a sloped roof, a silo and a tractor-red fence. */
export function farms(): Piece {
  const group = new THREE.Group()
  const spots = FARMS
  for (const [x, z, seed] of spots) {
    const r = rng(seed * 13)
    const fields = new Grid("plate")
    const rows: ColorName[][] = [
      ["lime", "brightGreen"],
      ["tan", "darkTan"],
      ["olive", "lime"],
      ["yellow", "lightOrange"],
    ]
    for (let f = 0; f < 3; f++) {
      const [a, b] = rows[Math.floor(r() * rows.length)]
      const fx = -24 + f * 17
      for (let k = 0; k < 16; k++) fields.box(fx, 0, -14 + k * 2, 15, 1, 1, k % 2 ? a : b)
    }
    const fm = buildGrid(fields)
    fm.position.set(x, 0, z)
    group.add(fm)
    const g = new Grid("brick")
    tower(g, 0, 0, 0, 9, 4, 7, "red", { win: "white", every: 4, rows: 2, roof: null })
    g.clearBox(3, 0, 6, 3, 3, 1)
    g.roof(0, 4, 0, 9, 7, "darkRed", "x", "red")
    g.cylinder(13, 0, 3, 2.2, 8, "lightGray", 1)
    g.disc(13, 8, 3, 1.6, "white")
    g.set(12, 9, 2, "white")
    for (let i = -2; i < 22; i += 2) g.set(i, 0, 12, "white")
    roundTree(g, -6, 0, 2, 2.4)
    const gm = buildGrid(g)
    gm.position.set(x + 10, 0.4, z - 22)
    group.add(gm)
  }
  return { group }
}

/** Little towns along the way: houses with real slope-brick roofs, plus people on the sidewalks. */
export function towns(): Piece {
  const group = new THREE.Group()
  const r = rng(91)
  const walls: ColorName[] = ["white", "tan", "sandBlue", "lightOrange", "sandGreen", "lightGray", "nougat"]
  const roofs: ColorName[] = ["darkGray", "darkRed", "darkBlue", "black", "brown"]
  const clusters = TOWNS
  const g = new Grid("brick")
  const figs: CrowdFig[] = []
  for (const [cx, cz] of clusters) {
    for (let h = 0; h < 5; h++) {
      const x = Math.round(cx + (h % 3) * 12 - 12 + (r() - 0.5) * 3)
      const z = Math.round(cz + Math.floor(h / 3) * 13 - 6 + (r() - 0.5) * 3)
      const w = 6 + Math.floor(r() * 2) * 2
      const d = 5 + Math.floor(r() * 2) * 2
      const wall = walls[Math.floor(r() * walls.length)]
      tower(g, x, 0, z, w, 3, d, wall, { every: 2, roof: null })
      g.set(x + 2, 0, z + d - 1, "brown")
      g.set(x + 2, 1, z + d - 1, "brown")
      g.roof(x - 1, 3, z - 1, w + 2, d + 2, roofs[Math.floor(r() * roofs.length)], "x", wall)
      if (r() < 0.6) figs.push({ x: x + w / 2 + 0.5, z: z + d + 2, yaw: r() * 6, ...outfit(r) })
    }
    if (cz < -430) for (let k = 0; k < 3; k++) g.set(cx + Math.round((r() - 0.5) * 30), 0, cz + 20, "darkGreen")
  }
  const gm = buildGrid(g)
  gm.position.y = 0.4
  group.add(gm, buildCrowd(figs))
  return { group }
}

/** Tourists on the Space Needle plaza. */
export function plazaCrowd(): Piece {
  const r = rng(5)
  const figs: CrowdFig[] = []
  for (let i = 0; i < 18; i++) {
    let a = r() * Math.PI * 2
    // Keep the elevator door and the camera's view of it clear.
    if (a > ELEVATOR.angle - 0.3 && a < ELEVATOR.angle + 1.1) a += 1.6
    const d = 21 + r() * 6
    figs.push({ x: NEEDLE[0] + Math.cos(a) * d, z: NEEDLE[2] + Math.sin(a) * d, yaw: a + Math.PI / 2 + (r() - 0.5), ...outfit(r) })
  }
  return { group: buildCrowd(figs) }
}
