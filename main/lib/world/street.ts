import * as THREE from "three"
import { brickMaterials } from "../bricks/build"
import { PALETTE, type ColorName } from "../bricks/palette"
import { lsdX } from "./chicago"
import { rng } from "./kit"
import type { Frame, Piece } from "./landmarks"
import { roadX } from "./layout"

// The street for cars and trucks, kept apart from Kenneth's yellow brick road. Through Chicago it is Lake
// Shore Drive; then it weaves behind Lane Tech, Crown Point and Purdue Northwest. There is no street on the
// flight west; it picks up again behind Seattle and runs past Brazil and Apollo to the Space Needle.
// Wherever it crosses the yellow brick road it climbs onto a bridge, so the bricks pass underneath.

const W = 8
const LANE = 2.1
const BASE = 0.42
/** Clearance over the yellow brick road, ramp lengths, and the flat deck either side of a crossing. */
const H = 8
const FLAT = 15
const RAMP = 34
/** Above this the deck stands on pillars instead of an embankment. */
const DECK = 2.2

const lsd: [number, number][] = []
for (let z = 470; z > -104; z -= 18) lsd.push([lsdX(z), z])

/** The two legs of the street, as control points (x, z). */
const LEGS: [number, number][][] = [
  [
    ...lsd,
    [lsdX(-104), -104],
    [93, -122],
    [90, -150],
    [44, -180],
    [-40, -216],
    [-83, -240],
    [-87, -262],
    [-78, -284],
    [-30, -302],
    [30, -314],
    [70, -326],
    [86, -350],
    [88, -378],
    [85, -402],
  ],
  [
    [-79, -572],
    [-82, -600],
    [-83, -630],
    [-74, -660],
    [-30, -670],
    [30, -682],
    [72, -702],
    [84, -730],
    [83, -760],
    [74, -786],
    [20, -806],
    [-40, -824],
    [-78, -842],
    [-83, -862],
    [-82, -884],
    [-70, -912],
    [-56, -934],
  ],
]

type Leg = {
  pts: THREE.Vector3[]
  tan: THREE.Vector3[]
  s: number[]
  h: number[]
  /** Half the length of the open span under each crossing, by sample. */
  open: boolean[]
  crossings: { i: number; s: number; z: number; open: number }[]
}

function smooth(t: number) {
  return t * t * (3 - 2 * t)
}

function buildLeg(ctrl: [number, number][]): Leg {
  const curve = new THREE.CatmullRomCurve3(
    ctrl.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    false,
    "centripetal",
  )
  const N = Math.ceil(curve.getLength())
  const pts = curve.getSpacedPoints(N)
  const tan = pts.map((_, i) => pts[Math.min(N, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).setY(0).normalize())
  const s = pts.map((_, i) => (i * curve.getLength()) / N)
  // Where the street crosses the yellow brick road.
  const crossings: Leg["crossings"] = []
  for (let i = 0; i < N; i++) {
    const a = pts[i]
    const b = pts[i + 1]
    if (a.z > 170 || a.z < -932) continue
    const fa = a.x - roadX(a.z)
    const fb = b.x - roadX(b.z)
    if (fa === 0 || Math.sign(fa) !== Math.sign(fb)) {
      const t = fa / (fa - fb)
      const z = a.z + (b.z - a.z) * t
      // Steeper crossings need a shorter open span.
      const road = new THREE.Vector3(roadX(z - 1) - roadX(z + 1), 0, -2).normalize()
      const sin = Math.abs(tan[i].x * road.z - tan[i].z * road.x)
      crossings.push({ i, s: s[i] + (s[i + 1] - s[i]) * t, z, open: Math.min(FLAT - 2, 6.5 / Math.max(0.3, sin) + 1) })
    }
  }
  const h = s.map((si) => {
    let best = 0
    for (const c of crossings) {
      const d = Math.abs(si - c.s)
      best = Math.max(best, d < FLAT ? 1 : d > FLAT + RAMP ? 0 : smooth(1 - (d - FLAT) / RAMP))
    }
    return best * H
  })
  const open = s.map((si) => crossings.some((c) => Math.abs(si - c.s) < c.open))
  return { pts, tan, s, h, open, crossings }
}

export const STREET: Leg[] = LEGS.map(buildLeg)

/** Distance from a point to the street's centre line (coarse, for keeping things off it). */
export function streetDist(x: number, z: number) {
  let best = Infinity
  for (const leg of STREET)
    for (let i = 0; i < leg.pts.length; i += 3) {
      const p = leg.pts[i]
      const d = (p.x - x) ** 2 + (p.z - z) ** 2
      if (d < best) best = d
    }
  return Math.sqrt(best)
}

/** Is this point near a bridge over the yellow brick road? */
export const nearOverpass = (z: number, r = 16) => STREET.some((l) => l.crossings.some((c) => Math.abs(c.z - z) < r))

function asphaltTexture() {
  const c = document.createElement("canvas")
  c.width = 64
  c.height = 128
  const g = c.getContext("2d")!
  g.fillStyle = "#3b3e41"
  g.fillRect(0, 0, 64, 128)
  const r = rng(5)
  for (let i = 0; i < 500; i++) {
    g.fillStyle = r() < 0.5 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.12)"
    g.fillRect(r() * 64, r() * 128, 1.5, 1.5)
  }
  g.fillStyle = "#e9e9e4"
  g.fillRect(3, 0, 2, 128)
  g.fillRect(59, 0, 2, 128)
  g.fillStyle = "#f2cd37"
  g.fillRect(29, 0, 2, 128)
  g.fillRect(33, 0, 2, 128)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 8
  return t
}

function legGeometry(leg: Leg) {
  const top: number[] = []
  const topUv: number[] = []
  const side: number[] = []
  const n = new THREE.Vector3()
  const up = new THREE.Vector3(0, 1, 0)
  const edge = (i: number, sgn: number, y: number) => {
    n.crossVectors(leg.tan[i], up).multiplyScalar(sgn * (W / 2))
    return [leg.pts[i].x + n.x, y, leg.pts[i].z + n.z]
  }
  const quad = (out: number[], a: number[], b: number[], c: number[], d: number[]) => out.push(...a, ...b, ...c, ...a, ...c, ...d)
  for (let i = 0; i < leg.pts.length - 1; i++) {
    const y0 = BASE + leg.h[i]
    const y1 = BASE + leg.h[i + 1]
    const L0 = edge(i, -1, y0)
    const R0 = edge(i, 1, y0)
    const L1 = edge(i + 1, -1, y1)
    const R1 = edge(i + 1, 1, y1)
    quad(top, L0, R0, R1, L1)
    const v0 = leg.s[i] / 12
    const v1 = leg.s[i + 1] / 12
    topUv.push(0, v0, 1, v0, 1, v1, 0, v0, 1, v1, 0, v1)
    // Side walls: a low curb on the ground, concrete barriers on the ramps and bridges. Once the deck is
    // high enough it stands on pillars, open underneath.
    const raised = leg.h[i] > 0.4 || leg.h[i + 1] > 0.4
    const lip = raised ? 0.85 : 0.12
    const deck = (k: number) => leg.h[k] > DECK
    const open = deck(i) && deck(i + 1)
    for (const sgn of [-1, 1]) {
      const a0 = edge(i, sgn, y0 + lip)
      const a1 = edge(i + 1, sgn, y1 + lip)
      const b0 = edge(i, sgn, open ? y0 - 1.2 : 0)
      const b1 = edge(i + 1, sgn, open ? y1 - 1.2 : 0)
      quad(side, a0, a1, b1, b0)
    }
    if (open) quad(side, edge(i, -1, y0 - 1.2), edge(i, 1, y0 - 1.2), edge(i + 1, 1, y1 - 1.2), edge(i + 1, -1, y1 - 1.2))
    // Where the embankment ends and the deck begins.
    if (deck(i) !== deck(i + 1)) {
      const k = deck(i) ? i : i + 1
      const y = BASE + leg.h[k] - 1.2
      quad(side, edge(k, -1, y), edge(k, 1, y), edge(k, 1, 0), edge(k, -1, 0))
    }
  }
  const tg = new THREE.BufferGeometry()
  tg.setAttribute("position", new THREE.Float32BufferAttribute(top, 3))
  tg.setAttribute("uv", new THREE.Float32BufferAttribute(topUv, 2))
  tg.computeVertexNormals()
  const sg = new THREE.BufferGeometry()
  sg.setAttribute("position", new THREE.Float32BufferAttribute(side, 3))
  sg.computeVertexNormals()
  return { tg, sg }
}

/** The street's surface, barriers and bridges, and turnarounds at each end. */
export function street(shadows: boolean): Piece[] {
  const group = new THREE.Group()
  const asphalt = new THREE.MeshStandardMaterial({ map: asphaltTexture(), roughness: 0.85, envMapIntensity: 0.3 })
  const concrete = new THREE.MeshStandardMaterial({ color: 0x9d9992, roughness: 0.8, side: THREE.DoubleSide, envMapIntensity: 0.4 })
  const plain = new THREE.MeshStandardMaterial({ color: 0x3b3e41, roughness: 0.85 })
  for (const leg of STREET) {
    const { tg, sg } = legGeometry(leg)
    const t = new THREE.Mesh(tg, asphalt)
    const s = new THREE.Mesh(sg, concrete)
    t.receiveShadow = s.receiveShadow = true
    s.castShadow = shadows
    group.add(t, s)
    // Turnarounds.
    for (const [i, dir] of [
      [0, -1],
      [leg.pts.length - 1, 1],
    ] as const) {
      const c = leg.pts[i].clone().addScaledVector(leg.tan[i], dir * 4)
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 7.5, BASE + 0.01, 28), plain)
      pad.position.set(c.x, (BASE + 0.01) / 2, c.z)
      pad.receiveShadow = true
      const curb = new THREE.Mesh(new THREE.CylinderGeometry(7.6, 7.6, BASE + 0.12, 28, 1, true), concrete)
      curb.position.set(c.x, (BASE + 0.12) / 2, c.z)
      group.add(pad, curb)
    }
    // Pillars under the raised deck, in pairs, clear of the yellow brick road.
    const cols: THREE.Matrix4[] = []
    const up = new THREE.Vector3(0, 1, 0)
    const n = new THREE.Vector3()
    for (let i = 0; i < leg.pts.length; i += 9) {
      if (leg.h[i] <= DECK + 0.5 || leg.crossings.some((c) => Math.abs(leg.s[i] - c.s) < c.open + 1.5)) continue
      const hgt = BASE + leg.h[i] - 1.2
      n.crossVectors(leg.tan[i], up)
      for (const sgn of [-1, 1])
        cols.push(new THREE.Matrix4().compose(new THREE.Vector3(leg.pts[i].x + n.x * sgn * 2.4, hgt / 2, leg.pts[i].z + n.z * sgn * 2.4), new THREE.Quaternion(), new THREE.Vector3(1.1, hgt, 1.1)))
    }
    if (cols.length) {
      const pillars = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), concrete, cols.length)
      cols.forEach((m, k) => pillars.setMatrixAt(k, m))
      pillars.castShadow = shadows
      group.add(pillars)
    }
    // Piers under each bridge, either side of the yellow brick road.
    for (const cr of leg.crossings)
      for (const sgn of [-1, 1]) {
        const k = Math.max(0, Math.min(leg.pts.length - 1, cr.i + Math.round(sgn * (cr.open - 0.5))))
        const p = leg.pts[k]
        const pier = new THREE.Mesh(new THREE.BoxGeometry(W - 1, BASE + H - 1.2, 1.2), concrete)
        pier.position.set(p.x, (BASE + H - 1.2) / 2, p.z)
        pier.rotation.y = Math.atan2(leg.tan[k].x, leg.tan[k].z)
        pier.castShadow = shadows
        group.add(pier)
      }
  }
  return [{ group }, vehicles()]
}

// ─── Traffic ─────────────────────────────────────────────────────────────────────────────────────────

/** The loop a vehicle drives: up the right-hand lane, round the turnaround, back down the other lane. */
function loopCurve(leg: Leg) {
  const up = new THREE.Vector3(0, 1, 0)
  const n = new THREE.Vector3()
  const lane = (i: number, sgn: number) => {
    n.crossVectors(leg.tan[i], up).multiplyScalar(sgn * LANE)
    return new THREE.Vector3(leg.pts[i].x + n.x, BASE + leg.h[i], leg.pts[i].z + n.z)
  }
  const pts: THREE.Vector3[] = []
  const last = leg.pts.length - 1
  for (let i = 0; i <= last; i += 2) pts.push(lane(i, 1))
  const turn = (i: number, dir: number) => {
    const c = leg.pts[i].clone().addScaledVector(leg.tan[i], dir * 4).setY(BASE)
    n.crossVectors(leg.tan[i], up).normalize()
    for (let k = 1; k < 10; k++) {
      const a = (k / 10) * Math.PI
      pts.push(c.clone().addScaledVector(n, dir * 4.5 * Math.cos(a)).addScaledVector(leg.tan[i], dir * 4.5 * Math.sin(a)))
    }
  }
  turn(last, 1)
  for (let i = last - (last % 2); i >= 0; i -= 2) pts.push(lane(i, -1))
  turn(0, -1)
  return new THREE.CatmullRomCurve3(pts, true, "centripetal")
}

type Part = { mesh: "box" | "glass" | "wheel" | "tank"; at: [number, number, number]; size: [number, number, number]; color?: "body" | "load" }
const KINDS: Record<"car" | "semi" | "box" | "tanker", { parts: Part[]; body: ColorName[]; load: ColorName[]; len: number }> = {
  car: {
    len: 4,
    body: ["red", "white", "black", "silver", "blue", "darkGray", "yellow", "darkRed", "sandBlue", "green", "azure"],
    load: [],
    parts: [
      { mesh: "box", at: [0, 0.78, 0], size: [1.8, 0.8, 3.6], color: "body" },
      { mesh: "glass", at: [0, 1.5, -0.2], size: [1.64, 0.68, 1.9] },
      ...wheels([1.2, -1.2], 0.92),
    ],
  },
  semi: {
    len: 12,
    body: ["red", "blue", "white", "black", "yellow", "darkGreen"],
    load: ["white", "silver", "white", "lightGray", "darkRed", "blue"],
    parts: [
      { mesh: "box", at: [0, 1.6, 4.7], size: [2.2, 2.2, 2.2], color: "body" },
      { mesh: "glass", at: [0, 2.15, 5.78], size: [2.0, 0.8, 0.08] },
      { mesh: "box", at: [0, 0.9, 5.9], size: [2.0, 0.7, 0.4], color: "body" },
      { mesh: "box", at: [0, 2.05, -1.3], size: [2.3, 2.8, 9], color: "load" },
      ...wheels([4.8, -3.6, -5.0], 1.0),
    ],
  },
  box: {
    len: 8,
    body: ["white", "red", "blue", "darkGray"],
    load: ["white", "yellow", "orange", "white"],
    parts: [
      { mesh: "box", at: [0, 1.3, 2.8], size: [2.0, 1.7, 1.9], color: "body" },
      { mesh: "glass", at: [0, 1.7, 3.76], size: [1.8, 0.7, 0.08] },
      { mesh: "box", at: [0, 1.85, -0.9], size: [2.2, 2.6, 5.0], color: "load" },
      ...wheels([2.8, -2.4], 0.98),
    ],
  },
  tanker: {
    len: 11,
    body: ["red", "white", "blue", "black"],
    load: ["silver"],
    parts: [
      { mesh: "box", at: [0, 1.6, 4.0], size: [2.2, 2.2, 2.1], color: "body" },
      { mesh: "glass", at: [0, 2.15, 5.03], size: [2.0, 0.8, 0.08] },
      { mesh: "tank", at: [0, 2.0, -1.3], size: [2.3, 2.3, 7.4], color: "load" },
      ...wheels([4.0, -3.2, -4.6], 1.0),
    ],
  },
}
function wheels(zs: number[], x: number): Part[] {
  return zs.flatMap((z) => [-1, 1].map((s) => ({ mesh: "wheel" as const, at: [s * x, 0.42, z] as [number, number, number], size: [0.4, 0.84, 0.84] as [number, number, number] })))
}

function vehicles(): Piece {
  const r = rng(404)
  const loops = STREET.map(loopCurve)
  const lengths = loops.map((c) => c.getLength())
  type V = { leg: number; u: number; kind: keyof typeof KINDS; body: ColorName; load: ColorName }
  const list: V[] = []
  const SPEED = 11
  lengths.forEach((L, leg) => {
    const n = Math.floor(L / 46)
    for (let k = 0; k < n; k++) {
      const roll = r()
      const kind: keyof typeof KINDS = roll < 0.58 ? "car" : roll < 0.78 ? "semi" : roll < 0.92 ? "box" : "tanker"
      const K = KINDS[kind]
      list.push({ leg, u: (k + r() * 0.3) / n, kind, body: K.body[Math.floor(r() * K.body.length)], load: K.load.length ? K.load[Math.floor(r() * K.load.length)] : "white" })
    }
  })
  const count = { box: 0, glass: 0, wheel: 0, tank: 0 }
  for (const v of list) for (const p of KINDS[v.kind].parts) count[p.mesh]++
  const meshes = {
    box: new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), brickMaterials().solid, count.box),
    glass: new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x1d2a38, roughness: 0.1, metalness: 0.3 }), count.glass),
    wheel: new THREE.InstancedMesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 12).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1b1b1b, roughness: 0.7 }), count.wheel),
    tank: new THREE.InstancedMesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 16).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xd4d8dc, metalness: 0.7, roughness: 0.25 }), count.tank),
  }
  const group = new THREE.Group()
  const c = new THREE.Color()
  const slots: { v: V; part: Part; mesh: THREE.InstancedMesh; i: number; local: THREE.Matrix4 }[] = []
  const used = { box: 0, glass: 0, wheel: 0, tank: 0 }
  for (const v of list)
    for (const part of KINDS[v.kind].parts) {
      const i = used[part.mesh]++
      const mesh = meshes[part.mesh]
      const local = new THREE.Matrix4().compose(new THREE.Vector3(...part.at), new THREE.Quaternion(), new THREE.Vector3(...part.size))
      if (part.mesh === "box") mesh.setColorAt(i, c.setHex(PALETTE[part.color === "load" ? v.load : v.body].hex))
      slots.push({ v, part, mesh, i, local })
    }
  for (const m of Object.values(meshes)) {
    m.castShadow = true
    m.frustumCulled = false
    group.add(m)
  }
  const at = new THREE.Vector3()
  const tan = new THREE.Vector3()
  const ahead = new THREE.Vector3()
  const up = new THREE.Vector3(0, 1, 0)
  const frame = new THREE.Matrix4()
  const tmp = new THREE.Matrix4()
  const frames = new Map<V, THREE.Matrix4>()
  for (const v of list) frames.set(v, new THREE.Matrix4())
  return {
    group,
    update: ({ dt, motion }: Frame) => {
      for (const v of list) {
        if (motion) v.u = (v.u + (SPEED * dt) / lengths[v.leg]) % 1
        const curve = loops[v.leg]
        curve.getPointAt(v.u, at)
        curve.getTangentAt(v.u, tan)
        // +z along the direction of travel (lookAt points -z at the target, so look back the other way).
        frame.lookAt(at, ahead.copy(at).sub(tan), up)
        frame.setPosition(at)
        frames.get(v)!.copy(frame)
      }
      for (const s of slots) s.mesh.setMatrixAt(s.i, tmp.multiplyMatrices(frames.get(s.v)!, s.local))
      for (const m of Object.values(meshes)) m.instanceMatrix.needsUpdate = true
    },
  }
}
