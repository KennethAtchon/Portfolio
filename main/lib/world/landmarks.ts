import * as THREE from "three"
import { brickMaterials, buildGrid, plastic } from "../bricks/build"
import { Grid } from "../bricks/grid"
import { PALETTE, type ColorName } from "../bricks/palette"
import { buildCrowd, outfit, type CrowdFig } from "../bricks/crowd"
import { ELEVATOR, elevatorAt, NEEDLE as NEEDLE_AT, rideProgress } from "./layout"
import { printedSign } from "../bricks/print"
import { chicagoFlag, pine, rng, roundTree, tower, waveFlag } from "./kit"

// Each landmark is built facing +z around its own origin, on a plate-high baseplate (top at y = 0.4).
// `update` runs every frame with the clock and the journey progress (chapter index as a float).

export type Frame = { t: number; dt: number; p: number; motion: boolean }
export type Piece = { group: THREE.Group; update?: (f: Frame) => void }

const PLATE = 0.4
const B = 1.2

export function add(group: THREE.Group, grid: Grid, y = PLATE, shadows = true) {
  const m = buildGrid(grid, { shadows })
  m.position.y = y
  group.add(m)
  return m
}

export function sign(group: THREE.Group, text: string, x: number, y: number, z: number, opts: Parameters<typeof printedSign>[1], ry = 0) {
  const s = printedSign(text, opts)
  s.position.set(x, y, z)
  s.rotation.y = ry
  group.add(s)
  return s
}

export function clockFace(r: number) {
  const c = document.createElement("canvas")
  c.width = c.height = 128
  const g = c.getContext("2d")!
  g.fillStyle = "#f4f4f4"
  g.beginPath()
  g.arc(64, 64, 62, 0, Math.PI * 2)
  g.fill()
  g.strokeStyle = "#1b2a34"
  g.lineWidth = 6
  g.stroke()
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6
    g.fillStyle = "#1b2a34"
    g.fillRect(64 + Math.cos(a) * 48 - 3, 64 + Math.sin(a) * 48 - 3, 6, 6)
  }
  g.lineWidth = 7
  g.lineCap = "round"
  g.beginPath()
  g.moveTo(64, 64)
  g.lineTo(64, 24)
  g.moveTo(64, 64)
  g.lineTo(92, 76)
  g.stroke()
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 24), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 }))
  return m
}

/** Brick-built baseplate with a hazard or kerb edge. */
export function baseplate(x: number, z: number, w: number, d: number, color: ColorName, edge?: ColorName) {
  const g = new Grid("plate")
  g.box(x, 0, z, w, 1, d, color)
  if (edge) {
    for (let i = 0; i < w; i++) {
      g.set(x + i, 0, z, edge, true)
      g.set(x + i, 0, z + d - 1, edge, true)
    }
    for (let k = 0; k < d; k++) {
      g.set(x, 0, z + k, edge, true)
      g.set(x + w - 1, 0, z + k, edge, true)
    }
  }
  return g
}

/** Scatter people over rectangular areas, facing about the given way. */
function people(group: THREE.Group, seed: number, areas: [number, number, number, number, number][], extra: Partial<CrowdFig> = {}) {
  const r = rng(seed)
  const figs: CrowdFig[] = []
  for (const [x, z, w, d, n] of areas) for (let i = 0; i < n; i++) figs.push({ x: x + r() * w, z: z + r() * d, yaw: (r() - 0.5) * 2.4, ...outfit(r), ...extra })
  group.add(buildCrowd(figs))
}

// ─── Space Needle ────────────────────────────────────────────────────────────────────────────────────

export const NEEDLE_TOP = 100
export function spaceNeedle(): Piece {
  const group = new THREE.Group()
  const g = new Grid("brick")
  const WAIST = 36
  const T = NEEDLE_TOP
  const smooth = (t: number) => t * t * (3 - 2 * t)
  const rAt = (y: number) => (y <= WAIST ? 19 - 13.5 * smooth(y / WAIST) : 5.5 + 6 * Math.pow((y - WAIST) / (T - WAIST), 1.8))

  for (let y = 0; y < T; y++) {
    const r = rAt(y)
    for (let k = 0; k < 3; k++)
      for (const s of [-1, 1]) {
        const a = (k * Math.PI * 2) / 3 + s * 0.21 + Math.PI / 2
        const x = Math.round(Math.cos(a) * r)
        const z = Math.round(Math.sin(a) * r)
        g.box(x - 1, y, z - 1, 2, 1, 2, "white")
      }
  }
  g.cylinder(0, 0, 0, 3.4, T, "lightGray", 2)
  g.cylinder(0, WAIST - 1, 0, 8, 2, "white", 5.5)
  g.cylinder(0, 17, 0, rAt(17) + 2, 2, "lightGray", rAt(17) - 2.5)
  // Top house: underside, deck, glass, the gold halo, then the stepped roof.
  g.disc(0, T, 0, 10, "lightGray")
  g.disc(0, T + 1, 0, 14, "lightGray", false, 9)
  g.disc(0, T + 2, 0, 18, "lightGray", false, 13)
  g.disc(0, T + 3, 0, 21.5, "white", false, 17)
  for (let j = 0; j < 3; j++)
    for (let x = -22; x <= 22; x++)
      for (let z = -22; z <= 22; z++) {
        const d = Math.hypot(x + 0.5, z + 0.5)
        if (d > 21 || d <= 19.6) continue
        const a = Math.atan2(z + 0.5, x + 0.5)
        const mullion = Math.abs(((a / (Math.PI * 2)) * 24) % 1) < 0.12
        g.set(x, T + 4 + j, z, mullion ? "white" : "window")
      }
  g.disc(0, T + 7, 0, 23.5, "orange", false, 18)
  g.disc(0, T + 8, 0, 21, "white", false, 15)
  g.disc(0, T + 9, 0, 16, "white", false, 11)
  g.disc(0, T + 10, 0, 12, "white", false, 7)
  g.disc(0, T + 11, 0, 8, "white", false, 3)
  g.disc(0, T + 12, 0, 4, "lightGray")
  // Cut a shaft through the rings and the saucer's underside for the glass elevator.
  {
    const { angle } = ELEVATOR
    const ox = Math.cos(angle)
    const oz = Math.sin(angle)
    for (let y = 0; y <= T + 3; y++)
      for (let x = -12; x <= 12; x++)
        for (let z = -12; z <= 12; z++) {
          const px = x + 0.5
          const pz = z + 0.5
          const out = px * ox + pz * oz
          const side = -px * oz + pz * ox
          if (Math.abs(side) <= 2.6 && out >= 3.6 && out <= 8) g.del(x, y, z)
        }
  }
  add(group, g, PLATE)

  const plaza = new Grid("plate")
  plaza.disc(0, 0, 0, 30, "lightGray")
  plaza.disc(0, 0, 0, 30, "tan", false, 27)
  add(group, plaza, 0)

  const topY = PLATE + (T + 13) * B
  const metal = new THREE.MeshStandardMaterial({ color: 0xd9dde0, metalness: 0.7, roughness: 0.25 })
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.9, 22, 10), metal)
  spire.position.y = topY + 11
  spire.castShadow = true
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.9, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff3b3b, toneMapped: false }))
  beacon.position.y = topY + 22.5
  // The glass elevator: gold frame, lit ceiling, glass on three sides, open toward the core.
  const car = new THREE.Group()
  const gold = plastic("gold", { metalness: 0.5, roughness: 0.3 })
  const W = 4.4
  const H = 5.8
  const D = 3.8
  const floor = new THREE.Mesh(new THREE.BoxGeometry(W, 0.4, D), gold)
  floor.position.y = 0.2
  const roof = new THREE.Mesh(new THREE.BoxGeometry(W, 0.4, D), gold)
  roof.position.y = H
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(W - 1, 0.08, D - 1), new THREE.MeshBasicMaterial({ color: 0xfff1c4, toneMapped: false }))
  lamp.position.y = H - 0.24
  const back = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.3), plastic("darkGray"))
  back.position.set(0, H / 2, -D / 2 + 0.15)
  car.add(floor, roof, lamp, back)
  for (const [x, z] of [
    [-W / 2 + 0.2, D / 2 - 0.2],
    [W / 2 - 0.2, D / 2 - 0.2],
    [-W / 2 + 0.2, -D / 2 + 0.2],
    [W / 2 - 0.2, -D / 2 + 0.2],
  ]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.36, H, 0.36), gold)
    post.position.set(x, H / 2, z)
    car.add(post)
  }
  const glassM = new THREE.MeshStandardMaterial({ color: 0xcdefff, transparent: true, opacity: 0.22, roughness: 0.04, metalness: 0.2, depthWrite: false, envMapIntensity: 1.4 })
  const front = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.4, H - 0.6), glassM)
  front.position.set(0, H / 2, D / 2 - 0.2)
  car.add(front)
  for (const sx of [-1, 1]) {
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(D - 0.4, H - 0.6), glassM)
    pane.rotation.y = Math.PI / 2
    pane.position.set(sx * (W / 2 - 0.2), H / 2, 0)
    car.add(pane)
  }
  car.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && (o as THREE.Mesh).material !== glassM) o.castShadow = true
  })
  car.rotation.y = Math.atan2(Math.cos(ELEVATOR.angle), Math.sin(ELEVATOR.angle))
  group.add(spire, beacon, car)

  return {
    group,
    update: ({ t, p }) => {
      const [ex, ey, ez] = elevatorAt(rideProgress(p))
      car.position.set(ex - NEEDLE_AT[0], ey, ez - NEEDLE_AT[2])
      beacon.visible = Math.sin(t * 3) > -0.4
    },
  }
}

// ─── Mount Rainier ───────────────────────────────────────────────────────────────────────────────────

export function rainier(): Piece {
  const group = new THREE.Group()
  const g = new Grid("brick")
  const r = rng(7)
  const H = 54
  for (let y = 0; y < H; y++) {
    const t = y / H
    const rad = Math.max(1, 72 * Math.pow(1 - t, 0.9) + (r() - 0.5) * 1.5)
    const color: ColorName = t < 0.16 ? "darkGreen" : t < 0.34 ? (r() < 0.5 ? "darkGray" : "sandBlue") : r() < 0.08 ? "lightGray" : "snow"
    g.disc(0, y, 0, rad, color, true, rad - 3.2)
  }
  const m = add(group, g, 0, false)
  m.scale.setScalar(5)
  return { group }
}

// ─── Chicago ─────────────────────────────────────────────────────────────────────────────────────────

export function chicago(): Piece {
  const group = new THREE.Group()
  const base = baseplate(-30, -24, 60, 50, "lightGray")
  base.box(-28, 0, 4, 26, 1, 18, "green")
  base.box(-30, 0, -2, 60, 1, 5, "darkGray", true)
  base.box(-1, 0, -24, 4, 1, 50, "darkGray", true)
  add(group, base, 0)

  const g = new Grid("brick")
  // Willis Tower: nine bundled tubes that stop at different heights, plus the two antennas.
  const H = [
    [30, 50, 40],
    [40, 52, 44],
    [24, 36, 30],
  ]
  for (let rr = 0; rr < 3; rr++) for (let cc = 0; cc < 3; cc++) tower(g, -26 + cc * 4, 0, -22 + rr * 4, 4, H[rr][cc], 4, "black", { every: 2, roof: "black" })
  // John Hancock: tapered.
  const HH = 44
  for (let y = 0; y < HH; y++) {
    const hw = Math.round(5 - (y / HH) * 2)
    const hd = Math.round(4 - (y / HH) * 1.5)
    for (let x = -hw; x < hw; x++)
      for (let z = -hd; z < hd; z++) {
        const edge = x === -hw || x === hw - 1 || z === -hd || z === hd - 1
        if (!edge && y < HH - 1) continue
        const corner = (x === -hw || x === hw - 1) && (z === -hd || z === hd - 1)
        const win = edge && !corner && (x + z) % 2 === 0 && y % 4 !== 3
        g.set(-6 + x, y, -15 + z, win ? "window" : "black")
      }
  }
  tower(g, 1, 0, -22, 8, 40, 8, "white", { win: "windowBlue", every: 2 })
  tower(g, 11, 0, -20, 6, 26, 6, "tan", { every: 2, band: { color: "darkTan", every: 6 } })
  tower(g, 19, 0, -22, 7, 32, 7, "sandBlue", { win: "windowBlue", every: 2 })
  tower(g, -26, 0, -8, 8, 9, 5, "darkRed", { every: 2, band: { color: "tan", every: 3 } })
  tower(g, -16, 0, -8, 8, 13, 5, "darkTan", { every: 2 })
  tower(g, 12, 0, -9, 9, 11, 6, "sandGreen", { every: 3 })
  // Inside the L loop: a pizza place and a few low buildings.
  tower(g, 6, 0, 6, 8, 4, 6, "red", { every: 3, roof: "darkRed" })
  tower(g, 16, 0, 6, 6, 6, 8, "lightOrange", { every: 2 })
  tower(g, 6, 0, 14, 5, 3, 4, "azure", { every: 2 })
  // Elevated L: pillars and a track bed around a loop.
  const loop: [number, number][] = [
    [3, 3],
    [27, 3],
    [27, 22],
    [3, 22],
  ]
  for (let s = 0; s < 4; s++) {
    const [ax, az] = loop[s]
    const [bx, bz] = loop[(s + 1) % 4]
    const len = Math.abs(bx - ax) + Math.abs(bz - az)
    for (let i = 0; i <= len; i++) {
      const x = ax + Math.sign(bx - ax) * i
      const z = az + Math.sign(bz - az) * i
      g.box(x - 1, 5, z - 1, 2, 1, 2, "darkGray")
      if (i % 6 === 0) g.box(x - 1, 0, z - 1, 1, 5, 1, "darkGray")
    }
  }
  add(group, g)

  // Antennas.
  const ant = new THREE.MeshStandardMaterial({ color: 0xe6e6e6, metalness: 0.5, roughness: 0.3 })
  for (const [x, z, h, y] of [
    [-20.5, -16.5, 12, 52],
    [-17.5, -16.5, 10, 52],
    [-7.5, -15, 12, 44],
    [-4.5, -15, 12, 44],
  ]) {
    const a = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.35, h, 6), ant)
    a.position.set(x, PLATE + y * B + h / 2, z)
    a.castShadow = true
    group.add(a)
  }

  // Cloud Gate.
  const bean = new THREE.Mesh(
    new THREE.SphereGeometry(1, 40, 24),
    new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.06, envMapIntensity: 1.4 }),
  )
  bean.scale.set(4.6, 2.3, 3)
  bean.position.set(-15, PLATE + 1.9, 13)
  bean.castShadow = true
  group.add(bean)

  const trees = new Grid("brick")
  for (const [x, z] of [
    [-26, 6],
    [-26, 19],
    [-6, 19],
    [-6, 7],
  ])
    roundTree(trees, x, 0, z, 2.2)
  add(group, trees)

  // The Chicago Theatre sign, the flag, and a deep-dish stand.
  sign(group, "", -22, PLATE + 9 * B + 0.2, -2.2, { w: 2.6, h: 12, bg: "#c91a09", fg: "#fff6d5", lines: ["C", "H", "I", "C", "A", "G", "O"] })
  sign(group, "DEEP DISH", 10, PLATE + 5 * B + 1.1, 12.3, { w: 7, h: 1.8, bg: "#1b2a34", fg: "#f2cd37" })
  const flag = chicagoFlag()
  flag.position.set(28, PLATE, 25)
  group.add(flag)
  const flagMesh = flag.getObjectByName("flag") as THREE.Mesh

  // The L train: three cars running the loop.
  const train = new THREE.Group()
  const cars: THREE.Group[] = []
  const carBody = plastic("silver", { metalness: 0.4, roughness: 0.3 })
  const carStripe = plastic("red")
  const carWin = new THREE.MeshStandardMaterial({ color: 0x1b2a34, roughness: 0.1 })
  for (let i = 0; i < 3; i++) {
    const car = new THREE.Group()
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.0, 5), carBody)
    body.position.y = 1
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.3, 5.02), carStripe)
    stripe.position.y = 0.6
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.6, 4.2), carWin)
    win.position.y = 1.35
    body.castShadow = true
    car.add(body, stripe, win)
    cars.push(car)
    train.add(car)
  }
  train.position.y = PLATE + 6 * B
  group.add(train)
  const perim = (s: number) => {
    const L = [24, 19, 24, 19]
    const total = 86
    let d = ((s % total) + total) % total
    for (let i = 0; i < 4; i++) {
      if (d <= L[i]) {
        const [ax, az] = loop[i]
        const [bx, bz] = loop[(i + 1) % 4]
        const t = d / L[i]
        return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, a: Math.atan2(bx - ax, bz - az) }
      }
      d -= L[i]
    }
    return { x: 3, z: 3, a: 0 }
  }

  people(group, 3, [
    [-27, 5, 20, 16, 9],
    [-28, -1, 56, 2, 4],
    [4, 23, 20, 2, 4],
  ])
  return {
    group,
    update: ({ t, motion }) => {
      const s0 = motion ? t * 7 : 10
      cars.forEach((car, i) => {
        const q = perim(s0 - i * 5.4)
        car.position.set(q.x, 0, q.z)
        car.rotation.y = q.a
      })
      if (motion) waveFlag(flagMesh, t)
    },
  }
}

// ─── Lane Tech ───────────────────────────────────────────────────────────────────────────────────────

export function laneTech(): Piece {
  const group = new THREE.Group()
  const base = baseplate(-28, -12, 56, 46, "green")
  base.box(-3, 0, 6, 6, 1, 8, "lightGray", true)
  base.box(-24, 0, 14, 48, 1, 17, "brightGreen", true)
  for (let x = -24; x < 24; x += 6) base.box(x, 0, 14, 1, 1, 17, "white", true)
  add(group, base, 0)

  const g = new Grid("brick")
  const brick: ColorName = "darkRed"
  const trim = { color: "tan" as ColorName, every: 4 }
  tower(g, -24, 0, -9, 48, 9, 11, brick, { every: 2, band: trim, roof: "darkGray" })
  tower(g, -24, 0, 1, 9, 9, 6, brick, { every: 2, band: trim, roof: "darkGray" })
  tower(g, 15, 0, 1, 9, 9, 6, brick, { every: 2, band: trim, roof: "darkGray" })
  // The tower over the main entrance.
  tower(g, -4, 0, -3, 8, 22, 8, brick, { every: 3, rows: 2, band: { color: "tan", every: 5 }, roof: "tan" })
  g.box(-3, 23, -2, 6, 2, 6, "tan")
  g.box(-2, 25, -1, 4, 2, 4, brick)
  g.box(-1, 27, 0, 2, 2, 2, "tan")
  g.clearBox(-1, 0, 4, 2, 3, 1)
  // Steps.
  const steps = new Grid("plate")
  for (let i = 0; i < 3; i++) steps.box(-3, i, 5 + i, 6, 3 - i, 1, "tan")
  add(group, steps)
  // Goal posts and bleachers.
  for (const x of [-23, 23]) {
    g.box(x, 0, 22, 1, 3, 1, "yellow")
    g.box(x, 3, 20, 1, 1, 5, "yellow")
  }
  for (let i = 0; i < 3; i++) g.box(-20 + 0, i, 31 + i, 40, 1, 1, "lightGray")
  add(group, g)

  const clock = clockFace(2.1)
  clock.position.set(0, PLATE + 18 * B, 5.03)
  group.add(clock)
  sign(group, "LANE TECH", 0, PLATE + 5.2 * B, 5.25, { w: 11, h: 2.2, bg: "#f4f4f4", fg: "#0a3463", border: "#0a3463" })
  sign(group, "CLASS OF 2020", 10, PLATE + 2.2, 32.5, { w: 12, h: 2.4, bg: "#0a3463", fg: "#f2cd37" })

  const trees = new Grid("brick")
  for (const [x, z] of [
    [-12, 9],
    [12, 9],
    [-26, -11],
    [26, -11],
  ])
    roundTree(trees, x, 0, z, 2.4)
  add(group, trees)
  people(group, 4, [
    [-20, 16, 40, 12, 10],
    [-6, 9, 12, 4, 4],
  ])
  return { group }
}

// ─── Crown Point: the Lake County Courthouse on the square ─────────────────────────────────────────────

export function crownPoint(): Piece {
  const group = new THREE.Group()
  const base = baseplate(-28, -26, 56, 54, "lightGray")
  base.box(-21, 0, -16, 42, 1, 36, "green")
  base.box(-28, 0, -22, 56, 1, 4, "darkGray", true)
  base.box(-28, 0, 22, 56, 1, 4, "darkGray", true)
  base.box(-2, 0, 9, 4, 1, 11, "tan", true)
  add(group, base, 0)

  const g = new Grid("brick")
  const red: ColorName = "red"
  const trim = { color: "white" as ColorName, every: 4 }
  tower(g, -12, 0, -8, 24, 10, 16, red, { every: 2, rows: 2, band: trim, roof: "darkGray" })
  // Hipped roof.
  g.hipRoof(-13, 10, -9, 26, 18, "darkGray", 3)
  // Clock tower.
  tower(g, -3, 11, -3, 6, 12, 6, red, { every: 6, band: trim, roof: "white" })
  for (let i = 0; i < 3; i++) g.box(-2 + i, 24 + i, -2 + i, 4 - i * 2, 1, 4 - i * 2, "darkGray")
  // Corner turrets with pointed roofs.
  for (const [x, z] of [
    [-13, -9],
    [10, -9],
    [-13, 6],
    [10, 6],
  ]) {
    tower(g, x, 0, z, 3, 13, 3, red, { every: 2, rows: 3, band: trim, roof: "darkGray" })
    g.set(x + 1, 14, z + 1, "darkGray")
  }
  // Portico: white columns and a stepped pediment.
  for (const x of [-5, -3, 2, 4]) g.box(x, 0, 8, 1, 5, 1, "white")
  g.box(-6, 5, 7, 12, 1, 3, "white")
  g.box(-4, 6, 7, 8, 1, 3, "white")
  g.box(-2, 7, 7, 4, 1, 3, "white")
  // Shops around the square.
  const shop: ColorName[] = ["yellow", "azure", "lightOrange", "lime", "pink", "sandGreen"]
  shop.forEach((c, i) => {
    tower(g, -27 + i * 9, 0, -26, 8, 4 + (i % 3), 4, c, { every: 2, roof: "white" })
  })
  add(group, g)

  for (let i = 0; i < 4; i++) {
    const clock = clockFace(1.9)
    const a = (i * Math.PI) / 2
    clock.position.set(Math.sin(a) * 3.03, PLATE + 18.5 * B, Math.cos(a) * 3.03)
    clock.rotation.y = a
    group.add(clock)
  }

  const trees = new Grid("brick")
  for (const [x, z] of [
    [-18, -13],
    [18, -13],
    [-18, 16],
    [18, 16],
    [-18, 2],
    [18, 2],
  ])
    roundTree(trees, x, 0, z, 2.6, "green")
  // A bench to work from.
  trees.box(5, 0, 15, 5, 1, 1, "brown")
  add(group, trees)

  sign(group, "CROWN POINT, IN", 0, PLATE + 1.6, 26.6, { w: 13, h: 2.2, bg: "#237841", fg: "#ffffff", border: "#ffffff" })
  people(group, 5, [
    [-19, -14, 38, 6, 5],
    [-19, 10, 38, 8, 6],
    [-27, 19, 54, 2, 4],
  ])
  return { group }
}

// ─── Seattle, Day 1: towers and the Spheres ────────────────────────────────────────────────────────

function geodesic(r: number, detail: number) {
  const group = new THREE.Group()
  const ico = new THREE.IcosahedronGeometry(r, detail)
  const glass = new THREE.Mesh(
    ico,
    new THREE.MeshStandardMaterial({ color: 0xd8f3ff, transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.2, depthWrite: false, envMapIntensity: 1.5 }),
  )
  group.add(glass)
  const edges = new THREE.EdgesGeometry(ico, 1)
  const p = edges.attributes.position
  const n = p.count / 2
  const strut = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.16, 1, 5), plastic("lightGray", { metalness: 0.5, roughness: 0.3 }), n)
  const a = new THREE.Vector3()
  const b = new THREE.Vector3()
  const up = new THREE.Vector3(0, 1, 0)
  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  for (let i = 0; i < n; i++) {
    a.fromBufferAttribute(p, i * 2)
    b.fromBufferAttribute(p, i * 2 + 1)
    const dir = b.clone().sub(a)
    const len = dir.length()
    q.setFromUnitVectors(up, dir.normalize())
    m.compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, len, 1))
    strut.setMatrixAt(i, m)
  }
  strut.castShadow = true
  group.add(strut)
  return group
}

export function seattle(): Piece {
  const group = new THREE.Group()
  const base = baseplate(-28, -24, 56, 50, "lightGray")
  base.box(-20, 0, -4, 30, 1, 22, "tan", true)
  add(group, base, 0)

  const g = new Grid("brick")
  tower(g, -26, 0, -22, 11, 34, 10, "silver", { win: "windowBlue", every: 2, roof: "darkGray" })
  tower(g, 14, 0, -22, 12, 26, 10, "darkBlue", { win: "windowBlue", every: 2, band: { color: "silver", every: 6 }, roof: "silver" })
  tower(g, 16, 0, 0, 9, 10, 9, "sandBlue", { win: "windowBlue", every: 2 })
  // Plants inside the spheres.
  for (const [x, z, r] of [
    [-6, 4, 8],
    [6, 2, 6.5],
    [0, -7, 5.5],
  ])
    for (let y = 0; y < 4; y++) g.disc(x, y, z, r - y * 1.4, y % 2 ? "green" : "brightGreen")
  roundTree(g, -6, 3, 4, 3.4, "lime")
  roundTree(g, 6, 3, 2, 2.6, "brightGreen")
  for (const [x, z] of [
    [-26, 10],
    [-26, 20],
    [-16, 22],
    [26, -4],
  ])
    pine(g, x, 0, z, 2)
  add(group, g)

  for (const [x, z, r] of [
    [-6, 4, 10.5],
    [6.5, 2, 8.5],
    [0, -7.5, 7.5],
  ]) {
    const s = geodesic(r, 1)
    s.position.set(x, PLATE + r * 0.35, z)
    group.add(s)
  }
  sign(group, "DAY 1", 20.5, PLATE + 5 * B + 1.2, 9.2, { w: 7, h: 2.4, bg: "#f4f4f4", fg: "#1b2a34", border: "#1b2a34" })
  people(group, 6, [
    [-19, -3, 28, 20, 10],
    [10, 14, 14, 8, 4],
  ])
  return { group }
}

// ─── Brazil: the brick factory where every package gets built ─────────────────────────────────────────

export function brazil(): Piece {
  const group = new THREE.Group()
  const base = baseplate(-26, -18, 52, 44, "lightGray")
  for (let i = -26; i < 26; i++) {
    base.set(i, 0, 25, Math.floor((i + 26) / 2) % 2 ? "yellow" : "black", true)
    base.set(i, 0, -18, Math.floor((i + 26) / 2) % 2 ? "yellow" : "black", true)
  }
  base.box(-26, 0, 2, 52, 1, 6, "darkGray", true)
  add(group, base, 0)

  const g = new Grid("brick")
  tower(g, -22, 0, -15, 28, 8, 14, "darkGray", { every: 3, rows: 2, from: 2, band: { color: "orange", every: 8 }, roof: null })
  g.box(-22, 8, -15, 28, 1, 14, "lightGray")
  for (let i = 0; i < 4; i++)
    for (let c = 0; c < 7; c++) {
      const h = 1 + Math.floor((c * 4) / 7)
      g.box(-22 + i * 7 + c, 9, -15, 1, h, 14, c === 6 ? "windowBlue" : "lightGray")
    }
  g.clearBox(-2, 0, -2, 6, 4, 1)
  // Smokestack with stripes.
  for (let y = 0; y < 24; y++) g.disc(12, y, -10, 2.2, Math.floor(y / 3) % 2 ? "white" : "red", false, 1.2)
  // Conveyor frame.
  for (let x = 4; x < 25; x += 4) g.box(x, 0, 2, 1, 2, 1, "darkGray")
  for (let x = 4; x < 25; x += 4) g.box(x, 0, 5, 1, 2, 1, "darkGray")
  g.box(4, 2, 2, 21, 1, 4, "black", true)
  // The stamping press over the belt.
  g.box(13, 0, 1, 1, 9, 1, "yellow")
  g.box(13, 0, 6, 1, 9, 1, "yellow")
  g.box(13, 9, 1, 1, 1, 6, "yellow")
  // Crates of packages.
  for (const [x, y, z] of [
    [-24, 0, 10],
    [-20, 0, 10],
    [-16, 0, 10],
    [-22, 3, 10],
    [-18, 3, 10],
    [-20, 6, 10],
    [-24, 0, 14],
    [-20, 0, 14],
  ])
    g.box(x, y, z, 3, 3, 3, (x + y) % 2 ? "nougat" : "tan")
  // Build status light.
  g.box(20, 0, 12, 1, 6, 1, "darkGray")
  g.set(20, 6, 12, "darkRed")
  g.set(20, 7, 12, "olive")
  g.set(20, 8, 12, "neonGreen")
  add(group, g)

  sign(group, "BRAZIL", -8, PLATE + 6.2 * B, -0.8, { w: 16, h: 3, bg: "#1b2a34", fg: "#f2cd37", border: "#f2cd37" })
  sign(group, "BUILD SUCCEEDED", 20.5, PLATE + 3 * B, 14.3, { w: 10, h: 1.6, bg: "#00852b", fg: "#ffffff" })
  sign(group, "46 PACKAGES", -20, PLATE + 1.6, 17.3, { w: 10, h: 1.7, bg: "#f4f4f4", fg: "#1b2a34", border: "#1b2a34" })

  // Bricks riding the belt, a press that stamps them and smoke from the stack.
  const beltBricks: THREE.InstancedMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1.9, 1.1, 0.9), brickMaterials().solid, 10)
  const cols: ColorName[] = ["red", "blue", "yellow", "green", "orange", "white", "azure", "lime", "red", "blue"]
  const cc = new THREE.Color()
  cols.forEach((c, i) => beltBricks.setColorAt(i, cc.setHex(PALETTE[c].hex)))
  beltBricks.castShadow = true
  group.add(beltBricks)
  const piston = new THREE.Mesh(new THREE.BoxGeometry(1.6, 3, 3), plastic("darkGray"))
  piston.castShadow = true
  group.add(piston)
  const smoke = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), plastic("white"), 16)
  group.add(smoke)
  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const v = new THREE.Vector3()
  const s = new THREE.Vector3()
  const beltY = PLATE + 3 * B + 0.55

  people(group, 7, [
    [-24, 4, 18, 14, 5],
    [6, 8, 16, 10, 4],
  ], { hair: "yellow" })
  return {
    group,
    update: ({ t, motion }) => {
      const tt = motion ? t : 1.3
      for (let i = 0; i < 10; i++) {
        const x = 4 + ((tt * 2.2 + i * 2.2) % 21)
        m.compose(v.set(x, beltY, 3.9), q.identity(), s.set(1, 1, 1))
        beltBricks.setMatrixAt(i, m)
      }
      beltBricks.instanceMatrix.needsUpdate = true
      piston.position.set(13.5, PLATE + 9 * B - 1.6 - Math.max(0, Math.sin(tt * 3)) * 3.2, 4)
      for (let i = 0; i < 16; i++) {
        const life = (tt * 0.35 + i / 16) % 1
        const sc = 0.6 + life * 2.2
        m.compose(v.set(12 + life * 6 + Math.sin(i) * 1.5, PLATE + 24 * B + life * 18, -10 + Math.cos(i * 1.3) * 1.5), q.identity(), s.setScalar(sc * (1 - life * 0.7)))
        smoke.setMatrixAt(i, m)
      }
      smoke.instanceMatrix.needsUpdate = true
    },
  }
}

// ─── Apollo: the launch pad that deploys to production ───────────────────────────────────────────────

export function apollo(): Piece {
  const group = new THREE.Group()
  const base = baseplate(-26, -22, 52, 48, "lightGray")
  for (let i = -26; i < 26; i++) base.set(i, 0, 25, Math.floor((i + 26) / 2) % 2 ? "yellow" : "black", true)
  base.disc(0, 0, 0, 7, "darkGray", true)
  add(group, base, 0)

  const g = new Grid("brick")
  // Launch tower lattice.
  for (let y = 0; y < 40; y++) {
    for (const [x, z] of [
      [6, -3],
      [10, -3],
      [6, 1],
      [10, 1],
    ])
      g.set(x, y, z, "red")
    if (y % 4 === 3) {
      g.box(6, y, -3, 5, 1, 1, "red")
      g.box(6, y, 1, 5, 1, 1, "red")
      g.box(6, y, -3, 1, 1, 5, "red")
      g.box(10, y, -3, 1, 1, 5, "red")
    }
  }
  g.box(3, 18, -1, 3, 1, 1, "darkGray")
  g.box(3, 30, -1, 3, 1, 1, "darkGray")
  g.box(5, 40, -4, 7, 1, 7, "darkGray")
  // Launch mount.
  for (const [x, z] of [
    [-4, -4],
    [3, -4],
    [-4, 3],
    [3, 3],
  ])
    g.box(x, 0, z, 1, 2, 1, "darkGray")
  // Mission control.
  tower(g, -24, 0, -18, 14, 6, 9, "white", { win: "windowBlue", every: 2, roof: "lightGray" })
  g.box(-19, 7, -14, 1, 3, 1, "lightGray")
  add(group, g)

  const dish = new THREE.Mesh(new THREE.SphereGeometry(3, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.32), plastic("white", { side: THREE.DoubleSide }))
  dish.position.set(-18.5, PLATE + 10 * B + 1.6, -13.5)
  dish.rotation.set(-0.7, 0.4, 0)
  group.add(dish)
  sign(group, "APOLLO", -17, PLATE + 3.5 * B, -8.6, { w: 12, h: 3, bg: "#f4f4f4", fg: "#0055bf", border: "#0055bf" })
  sign(group, "", 17, PLATE + 5.5, 13, { w: 10, h: 4.4, bg: "#05131d", fg: "#3dff7a", lines: ["DEPLOY TO PROD", "T-0 · GO"], border: "#3dff7a" }, -0.45)

  // The rocket is its own build so it can leave.
  const rocket = new THREE.Group()
  const rg = new Grid("brick")
  for (let y = 0; y < 30; y++) {
    const r = y < 22 ? 3.1 : 2.4
    let c: ColorName = "white"
    if (y < 3 || y === 21) c = "black"
    if (y >= 12 && y < 14) c = "black"
    if (y === 15) c = "red"
    rg.disc(0, y, 0, r, c, false, r - 1.4)
  }
  rg.disc(0, 30, 0, 2, "white")
  rg.disc(0, 31, 0, 1.5, "white")
  rg.disc(0, 32, 0, 1, "black")
  rg.box(0, 33, 0, 1, 3, 1, "lightGray")
  rg.set(0, 36, 0, "red")
  for (const [x, z, w, d] of [
    [-5, -1, 2, 2],
    [3, -1, 2, 2],
    [-1, -5, 2, 2],
    [-1, 3, 2, 2],
  ])
    rg.box(x, 0, z, w, 3, d, "darkGray")
  const rocketBody = buildGrid(rg)
  rocket.add(rocketBody)
  const nozzle = plastic("darkGray", { metalness: 0.6, roughness: 0.3 })
  for (const [x, z] of [
    [-1.2, -1.2],
    [1.2, -1.2],
    [-1.2, 1.2],
    [1.2, 1.2],
  ]) {
    const n = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.6, 12, 1, true), nozzle)
    n.position.set(x, -0.6, z)
    rocket.add(n)
  }
  const flameOuter = new THREE.Mesh(
    new THREE.ConeGeometry(2.8, 14, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
  )
  flameOuter.rotation.x = Math.PI
  flameOuter.position.y = -8
  const flameInner = new THREE.Mesh(
    new THREE.ConeGeometry(1.4, 9, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffeaa0, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
  )
  flameInner.rotation.x = Math.PI
  flameInner.position.y = -5.5
  const glow = new THREE.PointLight(0xff8a2a, 0, 80, 1.6)
  glow.position.y = -4
  rocket.add(flameOuter, flameInner, glow)
  const rocketBaseY = PLATE + 2 * B + 1.4
  rocket.position.set(0, rocketBaseY, 0)
  group.add(rocket)

  const smoke = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), plastic("white"), 40)
  smoke.visible = false
  group.add(smoke)
  const rnd = rng(42)
  const dirs = Array.from({ length: 40 }, () => [rnd() * Math.PI * 2, 0.5 + rnd() * 0.5, rnd()] as const)
  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const v = new THREE.Vector3()
  const s = new THREE.Vector3()

  people(group, 8, [
    [-24, -6, 16, 8, 5],
    [-12, 8, 20, 12, 3],
  ], { torso: "white" })
  return {
    group,
    update: ({ t, p }) => {
      // Ignition as you arrive at Apollo (stop 7), liftoff while you're still there, gone as you leave.
      const ign = THREE.MathUtils.clamp((p - 6.72) / 0.14, 0, 1)
      const u = THREE.MathUtils.clamp((p - 6.88) / 0.55, 0, 1)
      const fl = ign > 0 ? 0.75 + Math.sin(t * 40) * 0.12 + Math.sin(t * 23) * 0.1 : 0
      flameOuter.visible = flameInner.visible = ign > 0
      flameOuter.scale.set(ign, ign * fl * (1 + u * 0.6), ign)
      flameInner.scale.set(ign, ign * fl, ign)
      glow.intensity = ign * 600
      rocket.position.y = rocketBaseY + Math.pow(u, 2.1) * 520
      rocket.position.x = Math.sin(t * 50) * 0.08 * ign * (1 - u)
      rocket.visible = u < 1
      smoke.visible = ign > 0 && u < 0.9
      if (smoke.visible) {
        dirs.forEach(([a, sp, ph], i) => {
          const life = (t * 0.6 * sp + ph) % 1
          const r = 3 + life * 18 * ign
          m.compose(v.set(Math.cos(a) * r, PLATE + 1 + life * 4, Math.sin(a) * r), q.identity(), s.setScalar((1 + life * 4) * ign * (1 - u)))
          smoke.setMatrixAt(i, m)
        })
        smoke.instanceMatrix.needsUpdate = true
      }
    },
  }
}
