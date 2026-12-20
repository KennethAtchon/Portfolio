import * as THREE from "three"
import { brickMaterials, buildChunked, buildGrid, plastic } from "../bricks/build"
import { buildCrowd, outfit, type CrowdFig } from "../bricks/crowd"
import { Grid } from "../bricks/grid"
import { kenFig, Minifig } from "../bricks/minifig"
import { PALETTE, type ColorName } from "../bricks/palette"
import { printedSign } from "../bricks/print"
import { chicagoFlag, rng, roundTree, waveFlag } from "./kit"
import type { Frame, Piece } from "./landmarks"
import { roadX } from "./layout"
import { ADLER, BED_Y, BRIDGES, isWater, MAIN, shoreX, WATER_Y } from "./water"

// Chicago at about one stud to ten metres, with the skyline stretched upward so it reads from far away.
// Built in world coordinates (north is -z, the lake is east). The road through it is Michigan Avenue:
// the Loop to the west, Grant Park and Millennium Park to the east, the river crossing just south of where
// Kenneth stands, Navy Pier out in the lake, and the Riverwalk along the river's south bank.

const P = 0.4
const B = 1.2

/** The city's footprint, so trees, towns and flower beds keep out. */
export const CITY = { x0: -185, x1: 110, z0: -112, z1: 250 }
export function inCity(x: number, z: number, pad = 0) {
  return x > CITY.x0 - pad && x < CITY.x1 + pad && z > CITY.z0 - pad && z < CITY.z1 + pad
}

/** Lake Shore Drive's centre line. */
export const lsdX = (z: number) => (z < -30 ? 40 + (-30 - z) * 0.75 - 5 : 35)

// ─── Building kit ───────────────────────────────────────────────────────────────────────────────────

type Look = {
  wall: ColorName
  glass?: ColorName
  /** curtain: mullions and floor bands; piers: vertical stripes; ribbon: bands of glass; punched: windows in masonry. */
  kind?: "curtain" | "piers" | "ribbon" | "punched"
  every?: number
  floor?: number
  /** Ground-floor shop windows. */
  shop?: ColorName | null
}

/** Hollow walls with a facade pattern on all four sides. `j0` keeps the pattern continuous across tiers. */
function facade(g: Grid, x: number, y: number, z: number, w: number, h: number, d: number, L: Look, j0 = 0) {
  const { wall, glass = "windowBlue", kind = "punched", every = kind === "punched" ? 2 : 3, floor = 5, shop = "windowBlue" } = L
  for (let j = 0; j < h; j++) {
    const J = j + j0
    const pick = (i: number, len: number): ColorName => {
      if (i === 0 || i === len - 1) return wall
      if (J === 0 && shop) return i % 4 === 0 ? wall : shop
      switch (kind) {
        case "curtain":
          return J % floor === floor - 1 || i % every === 0 ? wall : glass
        case "piers":
          return i % every === 0 ? wall : glass
        case "ribbon":
          return J % 2 === 0 ? glass : wall
        default:
          return i % every === 1 && J % 4 !== 3 ? glass : wall
      }
    }
    for (let i = 0; i < w; i++) {
      g.set(x + i, y + j, z, pick(i, w))
      g.set(x + i, y + j, z + d - 1, pick(i, w))
    }
    for (let k = 1; k < d - 1; k++) {
      g.set(x, y + j, z + k, pick(k, d))
      g.set(x + w - 1, y + j, z + k, pick(k, d))
    }
  }
}

type Spec = { x: number; z: number; w: number; d: number; tiers: number[]; inset?: number; look: Look; roof?: ColorName; top?: "mech" | "water" | "none" }

/** A tower in stacked tiers, each stepping in by `inset` on every side. Returns the roof's top layer and footprint. */
function highrise(g: Grid, s: Spec, r: () => number) {
  const { inset = 1, roof = "darkGray", top = "mech" } = s
  let { x, z, w, d } = s
  let y = 0
  s.tiers.forEach((h, n) => {
    facade(g, x, y, z, w, h, d, s.look, y)
    y += h
    g.box(x, y, z, w, 1, d, n === s.tiers.length - 1 ? roof : s.look.wall)
    y += 1
    if (n < s.tiers.length - 1) {
      x += inset
      z += inset
      w -= inset * 2
      d -= inset * 2
    }
  })
  if (top === "mech" && w > 4 && d > 4) g.box(x + 1 + Math.floor(r() * (w - 4)), y, z + 1 + Math.floor(r() * (d - 4)), 2, 1 + Math.floor(r() * 2), 2, "lightGray")
  if (top === "water" && w > 3 && d > 3 && r() < 0.35) {
    const tx = x + 1 + Math.floor(r() * (w - 3))
    const tz = z + 1 + Math.floor(r() * (d - 3))
    g.set(tx, y, tz, "brown").set(tx + 1, y, tz, "brown")
    g.box(tx, y + 1, tz, 2, 1, 2, "brown").set(tx, y + 2, tz, "darkBrown")
  }
  return { y, x, z, w, d }
}

const MASONRY: ColorName[] = ["limestone", "tan", "darkTan", "darkRed", "brown", "lightGray", "white", "sandBlue", "nougat"]
const GLASS_WALL: ColorName[] = ["silver", "darkGray", "black", "lightGray", "white"]
const GLASS: ColorName[] = ["windowBlue", "skyGlass", "tealGlass", "skyGlass", "window"]

/** A plausible downtown building for a footprint, from a seeded random source. */
function filler(g: Grid, x: number, z: number, w: number, d: number, r: () => number, maxH = 40, minH = 8) {
  const h = Math.round(minH + Math.pow(r(), 1.6) * (maxH - minH))
  const modern = r() < 0.55
  const look: Look = modern
    ? { wall: GLASS_WALL[Math.floor(r() * GLASS_WALL.length)], glass: GLASS[Math.floor(r() * GLASS.length)], kind: r() < 0.6 ? "curtain" : "ribbon", every: 3, floor: 4 + Math.floor(r() * 4) }
    : { wall: MASONRY[Math.floor(r() * MASONRY.length)], glass: "window", kind: r() < 0.25 ? "piers" : "punched", every: 2 }
  const tiers = h > 26 && r() < 0.7 ? [Math.round(h * 0.55), Math.round(h * 0.3), Math.round(h * 0.15)] : h > 16 && r() < 0.5 ? [Math.round(h * 0.7), Math.round(h * 0.3)] : [h]
  highrise(g, { x, z, w, d, tiers, look, roof: modern ? "darkGray" : "lightGray", top: modern ? "mech" : r() < 0.5 ? "water" : "mech" }, r)
}

/** Fill a city block with one to four buildings. */
function block(g: Grid, x0: number, x1: number, z0: number, z1: number, r: () => number, maxH = 40, minH = 6) {
  const w = x1 - x0 - 2
  const d = z1 - z0 - 2
  const split = r()
  if (split < 0.3) filler(g, x0 + 1, z0 + 1, w, d, r, maxH, minH)
  else if (split < 0.65) {
    const a = Math.round(w * (0.4 + r() * 0.2))
    filler(g, x0 + 1, z0 + 1, a, d, r, maxH, minH)
    filler(g, x0 + 2 + a, z0 + 1, w - a - 1, d, r, maxH * 0.8, minH)
  } else {
    const a = Math.round(w / 2)
    const b = Math.round(d / 2)
    filler(g, x0 + 1, z0 + 1, a, b, r, maxH, minH)
    filler(g, x0 + 2 + a, z0 + 1, w - a - 1, b, r, maxH * 0.7, minH)
    filler(g, x0 + 1, z0 + 2 + b, a, d - b - 1, r, maxH * 0.7, minH)
    filler(g, x0 + 2 + a, z0 + 2 + b, w - a - 1, d - b - 1, r, maxH * 0.6, minH)
  }
}

/** Three round lobes about a centre, like Lake Point Tower's floor plan. */
function lobedDisc(g: Grid, cx: number, cz: number, y: number, rLobe: number, spread: number, c: ColorName) {
  for (let k = 0; k < 3; k++) {
    const a = (k * Math.PI * 2) / 3 + Math.PI / 2
    g.disc(cx + Math.cos(a) * spread, y, cz + Math.sin(a) * spread, rLobe, c)
  }
  g.disc(cx, y, cz, spread, c)
}

// ─── Landmarks ───────────────────────────────────────────────────────────────────────────────────────

type Rod = [number, number, number, number, number]

/** Willis Tower: nine bundled tubes that stop at different heights, black with bronze glass. */
function willis(g: Grid, rods: Rod[]) {
  const H = [
    [56, 77, 43],
    [77, 92, 92],
    [43, 77, 56],
  ]
  const x0 = -91
  const z0 = 61
  for (let rr = 0; rr < 3; rr++)
    for (let cc = 0; cc < 3; cc++) {
      const h = H[rr][cc]
      facade(g, x0 + cc * 4, 0, z0 + rr * 4, 4, h, 4, { wall: "black", glass: "window", kind: "curtain", every: 3, floor: 14, shop: null })
      g.box(x0 + cc * 4, h, z0 + rr * 4, 4, 1, 4, "black")
    }
  // The two antennas on the tallest tubes.
  rods.push([x0 + 6, P + 93 * B, z0 + 6, 22, 0.32], [x0 + 10, P + 93 * B, z0 + 6, 18, 0.32])
}

/** 875 North Michigan (the Hancock): tapering, black, with X-bracing on every face. */
function hancock(g: Grid, rods: Rod[]) {
  const cx = -34
  const cz = -80
  const H = 84
  for (let y = 0; y < H; y++) {
    const t = y / H
    const hw = Math.round(7 - t * 2.5)
    const hd = Math.round(6 - t * 2)
    for (let x = -hw; x < hw; x++)
      for (let z = -hd; z < hd; z++) {
        const edgeX = x === -hw || x === hw - 1
        const edgeZ = z === -hd || z === hd - 1
        if (!edgeX && !edgeZ && y < H - 1) continue
        if (y === H - 1) {
          g.set(cx + x, y, cz + z, "black")
          continue
        }
        // The X braces span 21 floors: a diagonal from corner to corner, both ways.
        const seg = (y % 21) / 21
        const u = edgeZ ? (x + hw) / (2 * hw - 1) : (z + hd) / (2 * hd - 1)
        const brace = Math.abs(u - seg) < 0.09 || Math.abs(1 - u - seg) < 0.09 || y % 21 === 0
        const corner = edgeX && edgeZ
        g.set(cx + x, y, cz + z, corner || brace ? "black" : (x + z + y) % 2 ? "window" : "darkGray")
      }
  }
  rods.push([cx - 1.5, P + H * B, cz, 18, 0.3], [cx + 1.5, P + H * B, cz, 18, 0.3])
}

/** Trump International Tower: silver glass on the river with three setbacks and a spire. */
function trump(g: Grid, rods: Rod[], r: () => number) {
  const top = highrise(g, { x: -37, z: 5, w: 12, d: 14, tiers: [30, 26, 26], inset: 2, look: { wall: "silver", glass: "skyGlass", kind: "curtain", every: 3, floor: 30, shop: "windowBlue" }, roof: "silver", top: "none" }, r)
  rods.push([-31, P + top.y * B, 12, 24, 0.4])
}

/** Marina City: the two corncobs, with a spiral garage below and scalloped balconies above. */
function marinaCity(g: Grid) {
  for (const cx of [-52.5, -45.5]) {
    const cz = 12
    for (let y = 0; y < 48; y++)
      for (let x = Math.floor(cx - 4); x <= Math.ceil(cx + 4); x++)
        for (let z = cz - 4; z <= cz + 4; z++) {
          const d = Math.hypot(x + 0.5 - cx, z + 0.5 - cz)
          if (y < 16) {
            if (d <= 3.3 && d > 2.2) g.set(x, y, z, y % 2 ? "darkGray" : "lightGray")
            continue
          }
          // Petal balconies on odd layers, glass behind them on even ones.
          const petal = Math.cos(Math.atan2(z + 0.5 - cz, x + 0.5 - cx) * 8) > 0
          const R = y % 2 && petal ? 3.6 : 3.0
          if (d <= R && d > R - 1.2) g.set(x, y, z, y % 2 ? "white" : "windowBlue")
        }
    g.disc(cx, 48, cz, 3.2, "white")
  }
}

/** The Wrigley Building: white terracotta with its clock tower at the corner by the bridge. */
function wrigley(g: Grid) {
  facade(g, -20, 0, 6, 12, 15, 13, { wall: "white", glass: "window", kind: "punched", every: 2, shop: "windowBlue" })
  g.box(-21, 15, 5, 14, 1, 15, "white")
  // Clock tower, stepping up to a cupola.
  facade(g, -14, 16, 13, 6, 12, 6, { wall: "white", glass: "window", kind: "punched", every: 2, shop: null })
  g.box(-15, 28, 12, 8, 1, 8, "white")
  g.box(-14, 29, 13, 6, 4, 6, "white")
  g.box(-13, 33, 14, 4, 2, 4, "white")
  g.box(-12, 35, 15, 2, 2, 2, "white")
}

/** Tribune Tower: limestone Gothic with flying buttresses round its crown. */
function tribune(g: Grid) {
  facade(g, 8, 0, 4, 9, 26, 10, { wall: "limestone", glass: "window", kind: "piers", every: 2, shop: "windowBlue" })
  g.box(8, 26, 4, 9, 1, 10, "limestone")
  facade(g, 9, 27, 5, 7, 4, 8, { wall: "limestone", glass: "window", kind: "piers", every: 2, shop: null })
  g.box(10, 31, 6, 5, 1, 6, "limestone")
  // Pinnacles and buttresses.
  for (const [x, z] of [
    [8, 4],
    [16, 4],
    [8, 13],
    [16, 13],
    [12, 4],
    [12, 13],
    [8, 8],
    [16, 8],
  ])
    g.box(x, 27, z, 1, 6, 1, "limestone")
  for (const [x, z] of [
    [10, 6],
    [14, 6],
    [10, 11],
    [14, 11],
  ])
    g.box(x, 32, z, 1, 3, 1, "limestone")
}

/** Aon Center: a tall white shaft of vertical stone piers. */
function aon(g: Grid) {
  facade(g, 12, 0, 52, 10, 78, 10, { wall: "white", glass: "windowBlue", kind: "piers", every: 2, shop: "windowBlue" })
  g.box(12, 78, 52, 10, 1, 10, "white")
}

/** Two Prudential Plaza: grey granite with a chevron crown and a spire. */
function prudential(g: Grid, rods: Rod[]) {
  facade(g, 13, 0, 39, 9, 56, 9, { wall: "lightGray", glass: "windowBlue", kind: "curtain", every: 2, floor: 8 })
  for (let i = 0; i < 4; i++) g.box(13 + i, 56 + i * 2, 39 + i, 9 - i * 2, 2, 9 - i * 2, i % 2 ? "darkGray" : "lightGray")
  rods.push([17.5, P + 64 * B, 43.5, 14, 0.25])
}

/** St. Regis Chicago: three stacked frustums of blue-green glass by the river mouth. */
function stRegis(g: Grid) {
  const segs = [
    [0, 26, 5.2, 4.2],
    [26, 26, 4.6, 5.6],
    [52, 24, 5.4, 3.8],
  ]
  for (const [y0, h, ra, rb] of segs)
    for (let j = 0; j < h; j++) {
      const t = j / h
      const rr = ra + (rb - ra) * t
      for (let x = -6; x < 6; x++)
        for (let z = -4; z < 4; z++) {
          const e = Math.max(Math.abs(x + 0.5) / rr, Math.abs(z + 0.5) / (rr * 0.66))
          if (e > 1 || e < 0.72) continue
          g.set(32 + x, y0 + j, 56 + z, j === h - 1 ? "silver" : (x + j) % 3 === 0 ? "white" : "tealGlass")
        }
    }
  g.box(28, 76, 54, 8, 1, 4, "silver")
}

/** Aqua: glass with white balconies that ripple from floor to floor. */
function aqua(g: Grid) {
  const x0 = 22
  const z0 = -49
  const w = 9
  const d = 8
  for (let y = 0; y < 62; y++) {
    for (let i = 0; i < w; i++)
      for (let k = 0; k < d; k++) {
        const edge = i === 0 || k === 0 || i === w - 1 || k === d - 1
        if (!edge) continue
        const wave = Math.sin(i * 0.9 + y * 0.35) + Math.sin(k * 0.8 - y * 0.27)
        g.set(x0 + i, y, z0 + k, y % 2 === 1 && wave > 0.1 ? "white" : "tealGlass")
      }
  }
  g.box(x0, 62, z0, w, 1, d, "white")
}

/** Lake Point Tower: three curving lobes of dark bronze glass at the foot of Navy Pier. */
function lakePoint(g: Grid) {
  for (let y = 0; y < 5; y++) g.box(19, y, -14, 12, 1, 12, y === 4 ? "green" : "darkTan")
  for (let y = 5; y < 60; y++) lobedDisc(g, 25, -8, y, 3.4, 2.6, y % 4 === 0 || y === 59 ? "black" : "bronze")
}

/** The Merchandise Mart: a whole riverbank of limestone, with towers on its river front. */
function merchMart(g: Grid) {
  facade(g, -92, 0, 4, 16, 20, 16, { wall: "limestone", glass: "window", kind: "piers", every: 2, shop: "windowBlue" })
  g.box(-92, 20, 4, 16, 1, 16, "darkTan")
  facade(g, -88, 21, 15, 8, 5, 4, { wall: "limestone", glass: "window", kind: "piers", every: 2, shop: null })
  g.box(-88, 26, 15, 8, 1, 4, "darkTan")
}

/** The Chicago Board of Trade: Art Deco limestone with a pyramid roof and Ceres on top. */
function boardOfTrade(g: Grid) {
  facade(g, -55, 0, 133, 12, 36, 12, { wall: "limestone", glass: "window", kind: "piers", every: 2 })
  for (let i = 0; i < 4; i++) g.box(-55 + i, 36 + i, 133 + i, 12 - i * 2, 1, 12 - i * 2, i === 0 ? "limestone" : "green")
  g.box(-49, 40, 139, 1, 2, 1, "gold")
}

/** Bundle of tall buildings along the river's south bank and in the West Loop, by hand. */
function namedLoop(g: Grid, r: () => number) {
  // 333 Wacker: green glass, its curved face following the bend of the river.
  for (let y = 0; y <= 36; y++)
    for (let x = -92; x < -78; x++)
      for (let z = 41; z < 55; z++) {
        const d = Math.hypot(x + 0.5 + 78, z + 0.5 - 55)
        if (d > 14) continue
        const wall = d > 12.8 || x === -79 || z === 54
        if (y === 36) g.set(x, y, z, "sandGreen")
        else if (wall) g.set(x, y, z, y % 4 === 3 ? "sandGreen" : "tealGlass")
      }
  // 300 North LaSalle and Wolf Point: glass on the river.
  highrise(g, { x: -74, z: 41, w: 13, d: 13, tiers: [44, 10], look: { wall: "silver", glass: "skyGlass", kind: "curtain", every: 3, floor: 6 } }, r)
}

// ─── Parks, fountains, the Bean ──────────────────────────────────────────────────────────────────────

function cloudGate() {
  const bean = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.05, envMapIntensity: 1.5 }))
  bean.scale.set(5.2, 2.5, 3.3)
  bean.position.set(16, P + 2.1, 78)
  bean.castShadow = true
  return bean
}

/** Pritzker Pavilion: a burst of steel ribbons over the stage and a trellis over the Great Lawn. */
function pritzker() {
  const grp = new THREE.Group()
  const steel = new THREE.MeshStandardMaterial({ color: 0xdfe3e6, metalness: 0.85, roughness: 0.22, side: THREE.DoubleSide })
  for (let i = 0; i < 9; i++) {
    const a = (i / 8 - 0.5) * 2.4
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.sin(a) * 4, 8, -1 - Math.cos(a) * 1.5), new THREE.Vector3(Math.sin(a) * 7, 10 + (i % 3) * 1.5, 1 + Math.cos(a) * 1.2))
    const ribbon = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.5, 4, false), steel)
    ribbon.scale.set(1, 1, 0.35)
    grp.add(ribbon)
  }
  const pipe = new THREE.MeshStandardMaterial({ color: 0xcfd4d8, metalness: 0.7, roughness: 0.3 })
  for (let k = -3; k <= 3; k++) {
    for (const dir of [1, -1]) {
      const pts = [] as THREE.Vector3[]
      for (let s = 0; s <= 10; s++) {
        const t = s / 10
        pts.push(new THREE.Vector3(k * 2.2 + dir * (t - 0.5) * 8, 7 + Math.sin(t * Math.PI) * 2.5, 2 + t * 22))
      }
      grp.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.12, 4, false), pipe))
    }
  }
  grp.position.set(31, P, 66)
  grp.traverse((o) => (o.castShadow = true))
  return grp
}

/** Buckingham Fountain: tiers of pink stone in a wide pool, and a jet that rises and falls. */
function buckingham(g: Grid, pool: Grid) {
  const cx = 28
  const cz = 132
  pool.disc(cx, 0, cz, 10, "nougat", true, 9)
  pool.disc(cx, 0, cz, 9, "water", true)
  g.cylinder(cx, 0, cz, 5, 1, "nougat", 4)
  g.disc(cx, 0, cz, 4, "water")
  g.cylinder(cx, 1, cz, 1.4, 2, "nougat")
  g.cylinder(cx, 3, cz, 3.2, 1, "nougat", 2.2)
  g.disc(cx, 3, cz, 2.2, "water")
  g.cylinder(cx, 4, cz, 0.9, 2, "nougat")
  g.cylinder(cx, 6, cz, 1.8, 1, "nougat", 0.8)
}

// ─── Navy Pier ───────────────────────────────────────────────────────────────────────────────────────

const PIER = { x0: 41, x1: 152, z0: -14, z1: -2 }
const WHEEL = { x: 66, z: -6.5, r: 15, y: P + 18 }

function navyPier(g: Grid, deck: Grid) {
  const { x0, x1, z0, z1 } = PIER
  // The deck stands on stone walls from the lake bed to street level.
  for (let x = x0; x < x1; x++)
    for (let z = z0; z < z1; z++) {
      const edge = x === x1 - 1 || z === z0 || z === z1 - 1
      if (edge) deck.set(x, 0, z, "limestone").set(x, 1, z, "limestone").set(x, 2, z, "limestone")
    }
  // The headhouse with its twin towers.
  facade(g, 42, 0, -14, 10, 5, 12, { wall: "tan", glass: "window", kind: "punched", every: 2, shop: "windowBlue" })
  g.roof(42, 5, -14, 10, 12, "darkRed", "z", "tan")
  for (const z of [-14, -5]) {
    g.box(42, 5, z, 3, 5, 3, "tan")
    g.hipRoof(42, 10, z, 3, 3, "darkRed", 1)
    g.set(43, 11, z + 1, "darkRed")
  }
  // The long sheds on the north side with their glass roofs.
  facade(g, 53, 0, -14, 46, 3, 5, { wall: "tan", glass: "windowBlue", kind: "punched", every: 3, shop: "windowBlue" })
  g.box(53, 3, -14, 46, 1, 5, "skyGlass", true)
  // Festival Hall, with its arched roof.
  facade(g, 100, 0, -14, 22, 4, 10, { wall: "white", glass: "windowBlue", kind: "ribbon", shop: "windowBlue" })
  g.roof(100, 4, -14, 22, 10, "lightGray", "x", "white")
  // The Grand Ballroom: a round hall with a dome and a lantern, at the very end.
  g.cylinder(142, 0, -8, 7.2, 4, "tan", 6)
  for (let y = 4; y < 9; y++) g.disc(142, y, -8, 7.4 - (y - 4) * 1.4, y === 4 ? "white" : "lightGray", false, y === 4 ? 6.4 : -1)
  g.cylinder(142, 9, -8, 1, 2, "white")
  // Wheel supports: two A-frames either side of the wheel.
  for (const z of [-11, -3]) {
    for (let y = 0; y < 15; y++) {
      const o = Math.round((15 - y) * 0.35)
      g.set(WHEEL.x - 1 - o, y, z, "white")
      g.set(WHEEL.x + o, y, z, "white")
    }
  }
}

/** The Centennial Wheel: rim, spokes and gondolas that stay level while it turns. */
function centennialWheel(): Piece {
  const group = new THREE.Group()
  const wheel = new THREE.Group()
  const white = plastic("white", { roughness: 0.3 })
  const rim = new THREE.Mesh(new THREE.TorusGeometry(WHEEL.r, 0.35, 8, 72), white)
  const rim2 = new THREE.Mesh(new THREE.TorusGeometry(WHEEL.r - 1.2, 0.18, 6, 72), white)
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 8.4, 16).rotateX(Math.PI / 2), plastic("lightGray"))
  wheel.add(rim, rim2, hub)
  const N = 32
  const spokeGeo = new THREE.CylinderGeometry(0.08, 0.08, WHEEL.r, 4).translate(0, WHEEL.r / 2, 0)
  const spokes = new THREE.InstancedMesh(spokeGeo, white, N)
  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const zAxis = new THREE.Vector3(0, 0, 1)
  for (let i = 0; i < N; i++) {
    m.makeRotationFromQuaternion(q.setFromAxisAngle(zAxis, (i / N) * Math.PI * 2))
    spokes.setMatrixAt(i, m)
  }
  wheel.add(spokes)
  for (const o of wheel.children) o.castShadow = true
  wheel.position.set(WHEEL.x, WHEEL.y, WHEEL.z)
  group.add(wheel)
  // Gondolas.
  const G = 21
  const body = new THREE.InstancedMesh(new THREE.BoxGeometry(1.5, 1.6, 1.4), plastic("white"), G)
  const glass = new THREE.InstancedMesh(new THREE.BoxGeometry(1.56, 0.8, 1.46), new THREE.MeshStandardMaterial({ color: 0x5aa9e6, roughness: 0.1, metalness: 0.3 }), G)
  body.castShadow = true
  group.add(body, glass)
  // Lights round the rim for the evening.
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(WHEEL.r + 0.25, 0.12, 4, 96), brickMaterials().light))
  const p = new THREE.Vector3()
  const one = new THREE.Vector3(1, 1, 1)
  return {
    group,
    update: ({ t, motion }: Frame) => {
      const a = motion ? t * 0.05 : 0.3
      wheel.rotation.z = a
      for (let i = 0; i < G; i++) {
        const b = a + (i / G) * Math.PI * 2
        p.set(WHEEL.x + Math.cos(b) * (WHEEL.r + 0.2), WHEEL.y + Math.sin(b) * (WHEEL.r + 0.2) - 1.1, WHEEL.z + 0.9)
        m.compose(p, q.identity(), one)
        body.setMatrixAt(i, m)
        m.compose(p.setY(p.y + 0.2), q, one)
        glass.setMatrixAt(i, m)
      }
      body.instanceMatrix.needsUpdate = true
      glass.instanceMatrix.needsUpdate = true
    },
  }
}

// ─── Boats ───────────────────────────────────────────────────────────────────────────────────────────

/** A boat from bricks: hull, cabin, deck, low enough to pass under the bridges. Bow toward +z. */
function hull(len: number, beam: number, hullC: ColorName, cabin: ColorName, deckC: ColorName, opts: { stripe?: ColorName; upper?: boolean } = {}) {
  const g = new Grid("plate")
  for (let z = 0; z < len; z++) {
    const taper = Math.min(3, len - z)
    const w = Math.max(1, beam - (3 - taper) * 2)
    const x0 = Math.floor((beam - w) / 2)
    g.box(x0, 0, z, w, 1, 1, hullC)
    g.box(x0, 1, z, w, 1, 1, opts.stripe ?? hullC)
    g.box(x0, 2, z, w, 1, 1, deckC, true)
  }
  const c0 = 2
  const c1 = Math.max(c0 + 2, len - 4)
  for (let y = 3; y < 5; y++) g.walls(1, y, c0, beam - 2, 1, c1 - c0, y === 4 ? "windowBlue" : cabin)
  g.box(1, 5, c0, beam - 2, 1, c1 - c0, cabin, true)
  if (opts.upper) for (let z = c0; z < c1; z += 2) g.set(1, 6, z, "darkGray").set(beam - 2, 6, z, "darkGray")
  const mesh = buildGrid(g)
  mesh.position.set(-beam / 2, 0, -len / 2)
  const grp = new THREE.Group()
  grp.add(mesh)
  return grp
}

/** Boats ride a little low, so the hull sits in the water. */
const BOAT_Y = WATER_Y - 0.5

/** The water taxi (yellow and black, as at Ping Tom Park), a tour boat and kayaks, running the river. */
function riverBoats(): Piece {
  const group = new THREE.Group()
  const taxi = hull(9, 4, "yellow", "yellow", "black", { stripe: "black" })
  const tour = hull(13, 5, "white", "white", "darkBlue", { stripe: "darkBlue", upper: true })
  const tour2 = hull(12, 5, "darkBlue", "white", "white", { stripe: "white", upper: true })
  const kayaks: THREE.Mesh[] = []
  for (const c of ["red", "orange", "yellow", "lime"] as ColorName[]) {
    const k = new THREE.Mesh(new THREE.CapsuleGeometry(0.35, 2.2, 4, 8).rotateX(Math.PI / 2), plastic(c))
    kayaks.push(k)
    group.add(k)
  }
  group.add(taxi, tour, tour2)
  // Routes: along the main stem, and the water taxi down the South Branch to Ping Tom Park.
  const main = [new THREE.Vector3(30, 0, 24.5), new THREE.Vector3(-96, 0, 24.5)]
  const taxiRoute = new THREE.CatmullRomCurve3([new THREE.Vector3(30, 0, 28), new THREE.Vector3(-60, 0, 28), new THREE.Vector3(-98, 0, 31), new THREE.Vector3(-100.5, 0, 80), new THREE.Vector3(-98.5, 0, 140), new THREE.Vector3(-99, 0, 197)])
  const L = taxiRoute.getLength()
  const v = new THREE.Vector3()
  const ahead = new THREE.Vector3()
  const y = BOAT_Y
  const place = (b: THREE.Object3D, s: number, path: (u: number, out: THREE.Vector3) => THREE.Vector3, len: number) => {
    // Ping-pong along the path, turning round at each end.
    const span = len
    const d = ((s % (2 * span)) + 2 * span) % (2 * span)
    const fwd = d < span
    const u = (fwd ? d : 2 * span - d) / span
    path(u, v)
    path(Math.min(1, Math.max(0, u + (fwd ? 0.002 : -0.002))), ahead)
    b.position.set(v.x, y + Math.sin(s * 0.7) * 0.05, v.z)
    if (ahead.distanceToSquared(v) > 1e-6) b.rotation.y = Math.atan2(ahead.x - v.x, ahead.z - v.z)
  }
  const line = (u: number, out: THREE.Vector3) => out.copy(main[0]).lerp(main[1], u)
  return {
    group,
    update: ({ t, motion }: Frame) => {
      const tt = motion ? t : 20
      place(taxi, tt * 4 + L * 0.2, (u, o) => taxiRoute.getPointAt(u, o), L)
      place(tour, tt * 2.6 + 40, line, 126)
      place(tour2, tt * 2.2 + 150, line, 126)
      kayaks.forEach((k, i) => {
        place(k, tt * 1.4 + i * 11, (u, o) => line(u, o).setZ(i % 2 ? 21.5 : 30), 126)
        k.position.y = WATER_Y + 0.2
      })
    },
  }
}

/** Sailboats moored behind the Monroe Harbor breakwater, and cruise boats docked at Navy Pier. */
function harbor(): Piece {
  const group = new THREE.Group()
  const r = rng(61)
  const boats: THREE.Group[] = []
  for (let i = 0; i < 16; i++) {
    const b = new THREE.Group()
    const hullG = new Grid("plate")
    hullG.box(0, 0, 1, 2, 3, 4, r() < 0.7 ? "white" : "darkBlue")
    hullG.set(0, 0, 0, "white").set(1, 0, 0, "white")
    const hm = buildGrid(hullG, { studs: false })
    hm.position.set(-1, 0, -3)
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 7, 4), plastic("lightGray"))
    mast.position.y = 4
    b.add(hm, mast)
    b.position.set(52 + (i % 4) * 7 + r() * 2, BOAT_Y, 72 + Math.floor(i / 4) * 13 + r() * 3)
    b.rotation.y = -0.3 + r() * 0.2
    boats.push(b)
    group.add(b)
  }
  const odyssey = hull(18, 6, "white", "white", "lightGray", { stripe: "darkBlue", upper: true })
  odyssey.position.set(84, BOAT_Y, 2.5)
  odyssey.rotation.y = Math.PI / 2
  const spirit = hull(15, 5, "white", "white", "white", { stripe: "red", upper: true })
  spirit.position.set(118, BOAT_Y, 2)
  spirit.rotation.y = -Math.PI / 2
  const seadog = hull(8, 3, "yellow", "blue", "white", { stripe: "blue" })
  seadog.position.set(150, BOAT_Y, 6)
  seadog.rotation.y = Math.PI / 2
  group.add(odyssey, spirit, seadog)
  return {
    group,
    update: ({ t, motion }: Frame) => {
      if (!motion) return
      boats.forEach((b, i) => {
        b.position.y = BOAT_Y + Math.sin(t * 1.1 + i) * 0.08
        b.rotation.z = Math.sin(t * 0.8 + i * 1.7) * 0.04
      })
      seadog.position.x = 150 + Math.sin(t * 0.08) * 60
      seadog.rotation.y = Math.cos(t * 0.08) > 0 ? Math.PI / 2 : -Math.PI / 2
    },
  }
}

// ─── The L and Lake Shore Drive ──────────────────────────────────────────────────────────────────────

const LOOP: [number, number][] = [
  [-76, 58],
  [-22, 58],
  [-22, 130],
  [-76, 130],
]
const LOOP_LEN = 2 * (54 + 72)

function loopL(g: Grid) {
  for (let s = 0; s < 4; s++) {
    const [ax, az] = LOOP[s]
    const [bx, bz] = LOOP[(s + 1) % 4]
    const len = Math.abs(bx - ax) + Math.abs(bz - az)
    for (let i = 0; i <= len; i++) {
      const x = ax + Math.sign(bx - ax) * i
      const z = az + Math.sign(bz - az) * i
      g.box(x - 1, 5, z - 1, 2, 1, 2, "darkGray")
      if (i % 7 === 0) {
        g.box(x - 1, 0, z - 1, 1, 5, 1, "darkGray")
        g.box(x, 0, z, 1, 5, 1, "darkGray")
      }
    }
  }
}

function lTrain(): Piece {
  const group = new THREE.Group()
  const cars: THREE.Group[] = []
  const bodyM = plastic("silver", { metalness: 0.4, roughness: 0.3 })
  const stripeM = plastic("darkBlue")
  const winM = new THREE.MeshStandardMaterial({ color: 0x1b2a34, roughness: 0.1 })
  for (let i = 0; i < 4; i++) {
    const car = new THREE.Group()
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.0, 5), bodyM)
    body.position.y = 1
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.3, 5.02), stripeM)
    stripe.position.y = 0.6
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.6, 4.2), winM)
    win.position.y = 1.35
    body.castShadow = true
    car.add(body, stripe, win)
    cars.push(car)
    group.add(car)
  }
  group.position.y = P + 6 * B
  const perim = (s: number) => {
    let d = ((s % LOOP_LEN) + LOOP_LEN) % LOOP_LEN
    for (let i = 0; i < 4; i++) {
      const [ax, az] = LOOP[i]
      const [bx, bz] = LOOP[(i + 1) % 4]
      const L = Math.abs(bx - ax) + Math.abs(bz - az)
      if (d <= L) {
        const t = d / L
        return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, a: Math.atan2(bx - ax, bz - az) }
      }
      d -= L
    }
    return { x: LOOP[0][0], z: LOOP[0][1], a: 0 }
  }
  return {
    group,
    update: ({ t, motion }: Frame) => {
      const s0 = motion ? t * 8 : 30
      cars.forEach((car, i) => {
        const q = perim(s0 - i * 5.3)
        car.position.set(q.x, 0, q.z)
        car.rotation.y = q.a
      })
    },
  }
}

// ─── Ping Tom Park ───────────────────────────────────────────────────────────────────────────────────

/** The pagoda pavilion on the South Branch: orange columns, lattice railings, a green-tiled roof. */
function pingTom(g: Grid, group: THREE.Group) {
  const cx = -112
  const cz = 200
  g.box(cx - 5, 0, cz - 5, 10, 1, 10, "lightGray", true)
  for (let i = cx - 5; i < cx + 5; i++)
    for (const z of [cz - 5, cz + 4]) if (i % 2 === 0) g.set(i, 1, z, "darkRed")
  for (let k = cz - 4; k < cz + 4; k++) if (k % 2 === 0) g.set(cx - 5, 1, k, "darkRed")
  // Roof: two tiers with upturned corners.
  g.box(cx - 6, 5, cz - 6, 12, 1, 12, "darkRed")
  g.hipRoof(cx - 6, 6, cz - 6, 12, 12, "sandGreen", 2)
  for (const [x, z] of [
    [cx - 7, cz - 7],
    [cx + 6, cz - 7],
    [cx - 7, cz + 6],
    [cx + 6, cz + 6],
  ])
    g.set(x, 6, z, "sandGreen")
  g.box(cx - 3, 8, cz - 3, 6, 1, 6, "darkRed")
  g.hipRoof(cx - 3, 9, cz - 3, 6, 6, "sandGreen", 2)
  g.set(cx, 11, cz, "gold")
  const colM = plastic("orange", { roughness: 0.3 })
  for (const [x, z] of [
    [-4, -4],
    [4, -4],
    [-4, 4],
    [4, 4],
    [0, -4],
    [0, 4],
  ]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 4.8, 12), colM)
    col.position.set(cx + x, P + 1.2 + 2.4, cz + z)
    col.castShadow = true
    group.add(col)
  }
  // The water taxi's dock.
  const dock = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.4, 10), plastic("darkTan"))
  dock.position.set(-101.8, WATER_Y + 0.3, 197)
  group.add(dock)
}

/** The St. Charles Air Line lift bridge: two steel towers with the span raised between them. */
function liftBridge(g: Grid) {
  const z = 172
  for (const x of [-107, -90]) {
    for (let y = 0; y < 22; y++) {
      g.set(x, y, z, "darkGray").set(x + 1, y, z + 3, "darkGray").set(x, y, z + 3, "darkGray").set(x + 1, y, z, "darkGray")
      if (y % 4 === 0) g.box(x, y, z, 2, 1, 4, "darkGray")
    }
    g.box(x, 22, z, 2, 1, 4, "darkGray")
  }
  for (let x = -106; x < -89; x++) {
    g.set(x, 17, z + 1, "darkGray").set(x, 17, z + 2, "darkGray")
    if (x % 3 === 0) g.set(x, 18, z + 1, "darkGray").set(x, 19, z + 2, "darkGray")
    g.set(x, 20, z + 1, "darkGray")
  }
}

// ─── Streets ─────────────────────────────────────────────────────────────────────────────────────────

const LOOP_X: [number, number][] = [
  [-92, -78],
  [-74, -60],
  [-56, -42],
  [-38, -24],
  [-20, -8],
]
const LOOP_Z: [number, number][] = [
  [40, 56],
  [60, 74],
  [78, 92],
  [96, 110],
  [114, 128],
  [132, 146],
]
const NORTH_Z: [number, number][] = [
  [-14, 0],
  [-32, -18],
  [-50, -36],
  [-68, -54],
  [-88, -72],
]

const nearRoad = (x: number, z: number, m = 5) => Math.abs(x + 0.5 - roadX(z + 0.5)) < m

/** Paint a rectangle of tiles on dry land, keeping off the main road. */
function paint(g: Grid, x0: number, x1: number, z0: number, z1: number, c: ColorName, tile = true) {
  for (let x = x0; x < x1; x++)
    for (let z = z0; z < z1; z++) {
      if (isWater(x + 0.5, z + 0.5) || nearRoad(x, z, 4.6)) continue
      g.set(x, 0, z, c, tile)
    }
}

function streets(): Grid {
  const g = new Grid("plate")
  // Downtown, both sides of the river: asphalt, then the blocks' sidewalks on top.
  paint(g, -93, -1, 34, 150, "darkGray")
  paint(g, -93, -3, -90, 22, "darkGray")
  for (const [x0, x1] of LOOP_X) for (const [z0, z1] of LOOP_Z) paint(g, x0, x1, z0, z1, "lightGray")
  for (const [x0, x1] of LOOP_X) for (const [z0, z1] of [[4, 20] as [number, number], ...NORTH_Z]) paint(g, x0, Math.min(x1, -13), z0, z1, "lightGray")
  // Michigan Avenue's sidewalks.
  for (let z = -92; z < 170; z++) {
    const rx = roadX(z + 0.5)
    for (let x = Math.floor(rx - 8); x <= Math.ceil(rx + 8); x++) {
      const d = Math.abs(x + 0.5 - rx)
      if (d >= 4.6 && d < 7.6 && !isWater(x + 0.5, z + 0.5)) g.set(x, 0, z, (x + z) % 9 === 0 ? "darkGray" : "lightGray", true)
    }
  }
  // Riverside promenades on both banks.
  paint(g, -93, 40, 36, 38, "tan")
  paint(g, -93, 40, 18, 20, "tan")
  // The east side: Streeterville and the New Eastside.
  paint(g, 6, 31, -66, 22, "darkGray")
  for (const [z0, z1] of [
    [-64, -52],
    [-48, -36],
    [-32, -18],
  ] as [number, number][]) {
    paint(g, 6, 18, z0, z1, "lightGray")
    paint(g, 22, 30, z0, z1, "lightGray")
  }
  paint(g, 6, 31, 2, 20, "lightGray")
  paint(g, 8, 39, 36, 63, "darkGray")
  for (const [x0, x1, z0, z1] of [
    [11, 23, 38, 49],
    [11, 23, 51, 63],
    [26, 38, 51, 62],
  ])
    paint(g, x0, x1, z0, z1, "lightGray")
  // Lakeshore East Park, on the corner where the river meets the lake.
  paint(g, 25, 39, 37, 50, "brightGreen", false)
  for (let x = 25; x < 39; x++) paint(g, x, x + 1, 43, 44, "tan")
  // Millennium Park's plaza round the Bean, the Crown Fountain plaza, and paths through Grant Park.
  paint(g, 9, 24, 70, 86, "tan")
  paint(g, 8, 23, 91, 100, "black")
  paint(g, 24, 38, 64, 70, "lightGray")
  for (let z = 100; z < 150; z++) for (let x = 8; x < 38; x++) if (z % 16 === 4 || x === 28 || x === 8 || z === 132) paint(g, x, x + 1, z, z + 1, "tan")
  // The Museum Campus plaza and Soldier Field's lot.
  paint(g, 6, 30, 150, 172, "lightGray")
  paint(g, 40, 70, 176, 216, "darkGray")
  // Lake Shore Drive itself is drawn by street.ts.
  // West of the river: the West Loop's grid, and Chinatown.
  paint(g, -180, -106, -40, 170, "darkGray")
  paint(g, -92, -40, 150, 244, "darkGray")
  return g
}

// ─── Assemble ────────────────────────────────────────────────────────────────────────────────────────

function people(r: () => number, areas: [number, number, number, number, number][], extra: Partial<CrowdFig> = {}) {
  const figs: CrowdFig[] = []
  for (const [x, z, w, d, n] of areas)
    for (let i = 0; i < n; i++) {
      const fx = x + r() * w
      const fz = z + r() * d
      if (isWater(fx, fz) && extra.y === undefined) continue
      figs.push({ x: fx, z: fz, yaw: (r() - 0.5) * 6, ...outfit(r), ...extra })
    }
  return figs
}

/** `lite` (phones and slower machines) leaves the studs off the rooftops, which are too small to see there. */
export function chicago(lite = false): Piece[] {
  const r = rng(2024)
  const pieces: Piece[] = []
  const rods: Rod[] = []
  const addGrid = (grid: Grid, y = P, shadows = true) => {
    const m = buildChunked(grid, 40, { shadows: shadows && !lite, studs: !lite || y === 0 })
    m.position.y = y
    return m
  }

  // Streets and plazas.
  const streetGroup = new THREE.Group()
  streetGroup.add(addGrid(streets(), 0))
  pieces.push({ group: streetGroup })

  // The Loop.
  const loop = new Grid("brick")
  willis(loop, rods)
  boardOfTrade(loop)
  namedLoop(loop, r)
  loopL(loop)
  for (let xi = 0; xi < LOOP_X.length; xi++)
    for (let zi = 0; zi < LOOP_Z.length; zi++) {
      const [x0, x1] = LOOP_X[xi]
      const [z0, z1] = LOOP_Z[zi]
      if ((xi === 0 && zi <= 1) || (xi === 1 && zi === 0) || (xi === 2 && zi === 5)) continue
      // Taller toward the river and the west; Michigan Avenue's street wall is a little lower.
      const maxH = xi === 4 ? 34 : 58 - zi * 5
      block(loop, x0, x1, z0, z1, r, maxH, xi === 4 ? 12 : 10)
    }
  const loopGroup = new THREE.Group()
  loopGroup.add(addGrid(loop))
  pieces.push({ group: loopGroup })

  // River North and the Magnificent Mile.
  const north = new Grid("brick")
  hancock(north, rods)
  trump(north, rods, r)
  marinaCity(north)
  wrigley(north)
  merchMart(north)
  highrise(north, { x: -73, z: 5, w: 12, d: 14, tiers: [38, 8], look: { wall: "darkGray", glass: "skyGlass", kind: "curtain", every: 3, floor: 6 } }, r)
  for (let xi = 0; xi < 4; xi++)
    for (let zi = 0; zi < NORTH_Z.length; zi++) {
      const [x0, x1] = LOOP_X[xi]
      const [z0, z1] = NORTH_Z[zi]
      if ((xi === 2 || xi === 3) && zi === 4) continue
      block(north, x0, x1, z0, z1, r, zi >= 3 ? 30 : 44, 8)
    }
  // The Water Tower, the castle that survived the fire.
  north.box(-20, 0, -48, 4, 6, 4, "limestone").box(-19, 6, -47, 2, 8, 2, "limestone").set(-19, 14, -47, "darkGray")
  const northGroup = new THREE.Group()
  northGroup.add(addGrid(north))
  pieces.push({ group: northGroup })

  // East of Michigan Avenue: Streeterville, the New Eastside, the parks and the Museum Campus.
  const east = new Grid("brick")
  const pool = new Grid("plate")
  tribune(east)
  lakePoint(east)
  aon(east)
  prudential(east, rods)
  stRegis(east)
  aqua(east)
  highrise(east, { x: 22, z: 3, w: 8, d: 11, tiers: [30, 6, 4], look: { wall: "limestone", glass: "window", kind: "piers", every: 2 } }, r)
  for (const [z0, z1] of [
    [-64, -52],
    [-48, -36],
    [-32, -18],
  ] as [number, number][]) {
    block(east, 6, 18, z0, z1, r, 40, 10)
    if (z0 !== -48) block(east, 22, 30, z0, z1, r, 46, 12)
  }
  buckingham(east, pool)
  // The Art Institute, with its lions facing Michigan Avenue.
  facade(east, 11, 0, 104, 14, 5, 13, { wall: "limestone", glass: "window", kind: "piers", every: 2, shop: null })
  east.box(11, 5, 104, 14, 1, 13, "limestone").roof(13, 6, 106, 10, 9, "sandGreen", "z", "limestone")
  for (const z of [107, 114]) east.box(9, 0, z, 1, 1, 1, "limestone").box(9, 1, z, 1, 1, 1, "sandGreen")
  // Crown Fountain's two glass towers.
  east.box(9, 0, 93, 2, 11, 5, "glass").box(20, 0, 93, 2, 11, 5, "glass")
  // The Field Museum, Shedd Aquarium and Adler Planetarium.
  facade(east, 9, 0, 154, 20, 6, 14, { wall: "white", glass: "window", kind: "piers", every: 2, shop: null })
  east.box(9, 6, 154, 20, 1, 14, "white").box(13, 7, 157, 12, 2, 8, "white").roof(14, 9, 158, 10, 6, "lightGray", "x", "white")
  for (const x of [15, 17, 19, 21, 23]) east.box(x, 0, 153, 1, 6, 1, "white").box(x, 0, 168, 1, 6, 1, "white")
  east.cylinder(54, 0, 152, 7, 5, "white", 6)
  for (let y = 5; y < 10; y++) east.disc(54, y, 152, 6.5 - (y - 5) * 1.3, y % 2 ? "white" : "sandGreen", false, y === 5 ? 5 : -1)
  east.cylinder(ADLER.x1 - 7, 0, (ADLER.z0 + ADLER.z1) / 2, 4.6, 3, "darkTan", 3.6)
  for (let y = 3; y < 7; y++) east.disc(ADLER.x1 - 7, y, (ADLER.z0 + ADLER.z1) / 2, 4.2 - (y - 3) * 1.1, "bronze")
  // Soldier Field: the colonnades, the bowl and the field.
  {
    const cx = 55
    const cz = 196
    for (let y = 0; y < 8; y++)
      for (let x = -15; x <= 15; x++)
        for (let z = -19; z <= 19; z++) {
          const e = Math.hypot((x + 0.5) / 14.5, (z + 0.5) / 18.5)
          const rIn = 0.64 + y * 0.035
          if (e > 1 || e < rIn) continue
          east.set(cx + x, y, cz + z, y === 7 ? "silver" : y % 2 ? "darkGray" : "lightGray")
        }
    for (let z = -12; z <= 12; z += 2) for (const x of [-16, 15]) east.box(cx + x, 0, cz + z, 1, 6, 1, "white")
    pool.box(cx - 8, 0, cz - 11, 17, 1, 23, "brightGreen", true)
    for (let z = -10; z <= 10; z += 4) pool.box(cx - 8, 0, cz + z, 17, 1, 1, "white", true)
  }
  const eastGroup = new THREE.Group()
  eastGroup.add(addGrid(east), addGrid(pool, 0.4, false))
  eastGroup.add(cloudGate(), pritzker())
  pieces.push({ group: eastGroup })

  // West of the river: the West Loop's warehouses and lofts, Chinatown, Ping Tom Park.
  const west = new Grid("brick")
  for (let x = -176; x < -108; x += 17)
    for (let z = -36; z < 166; z += 17) {
      let dry = true
      for (let i = 0; i < 13 && dry; i += 3) for (let k = 0; k < 13 && dry; k += 3) if (isWater(x + i, z + k)) dry = false
      if (!dry) continue
      const h = 4 + Math.floor(Math.pow(r(), 1.5) * (z < 60 ? 26 : 14))
      const c = (["darkRed", "brown", "tan", "darkTan", "red", "lightGray"] as ColorName[])[Math.floor(r() * 6)]
      highrise(west, { x: x + 1, z: z + 1, w: 11 + Math.floor(r() * 2), d: 11, tiers: [h], look: { wall: c, glass: "window", kind: "punched", every: 2 }, roof: "darkGray", top: r() < 0.5 ? "water" : "mech" }, r)
    }
  // The big loft across the river from the pagoda, and Chinatown.
  highrise(west, { x: -89, z: 184, w: 18, d: 26, tiers: [17], look: { wall: "lightGray", glass: "window", kind: "punched", every: 2 }, roof: "darkGray" }, r)
  for (let i = 0; i < 6; i++) {
    const x = -84 + (i % 3) * 14
    const z = 218 + Math.floor(i / 3) * 13
    const c: ColorName = i % 2 ? "red" : "darkRed"
    facade(west, x, 0, z, 11, 3 + (i % 3), 9, { wall: c, glass: "window", kind: "punched", every: 2 })
    west.hipRoof(x - 1, 3 + (i % 3), z - 1, 13, 11, i % 3 ? "sandGreen" : "green", 2)
  }
  // The Chinatown Gate on Wentworth.
  west.box(-46, 0, 192, 1, 5, 1, "red").box(-38, 0, 192, 1, 5, 1, "red").box(-47, 5, 191, 11, 1, 3, "sandGreen").box(-45, 6, 191, 7, 1, 3, "sandGreen")
  // The South Loop's towers.
  for (let x = -86; x < -40; x += 17) for (let z = 150; z < 186; z += 17) block(west, x, x + 14, z, z + 14, r, 32, 8)
  const westGroup = new THREE.Group()
  westGroup.add(addGrid(west))
  const pt = new Grid("brick")
  pingTom(pt, westGroup)
  liftBridge(pt)
  westGroup.add(addGrid(pt))
  pieces.push({ group: westGroup })

  // Navy Pier.
  const pier = new Grid("brick")
  const pierDeck = new Grid("brick")
  navyPier(pier, pierDeck)
  const pierGroup = new THREE.Group()
  const deckTop = new Grid("plate")
  for (let x = PIER.x0; x < PIER.x1 - 1; x++) for (let z = PIER.z0 + 1; z < PIER.z1 - 1; z++) deckTop.set(x, 0, z, z > -7 ? "tan" : "lightGray", true)
  const dm = addGrid(pierDeck, BED_Y)
  const dt = addGrid(deckTop, 0)
  pierGroup.add(dm, dt, addGrid(pier))
  const flag = chicagoFlag()
  flag.position.set(150, P, -3)
  flag.scale.setScalar(0.8)
  pierGroup.add(flag)
  const flagMesh = flag.getObjectByName("flag") as THREE.Mesh
  const pierSign = printedSign("NAVY PIER", { w: 8, h: 1.6, bg: "#0a3463", fg: "#ffffff" })
  pierSign.position.set(47, P + 5 * B + 1.2, -1.85)
  pierGroup.add(pierSign)
  pieces.push({ group: pierGroup, update: ({ t, motion }) => motion && waveFlag(flagMesh, t) })
  pieces.push(centennialWheel())

  // The Riverwalk: a ledge just above the water along the south bank, with cafés, steps and trees.
  const WALK_Y = BED_Y + 4 * 0.4
  const walk = new Grid("plate")
  for (let x = -92; x < 31; x++) {
    if (BRIDGES.some(([a, b]) => x >= a && x < b) || nearRoad(x, 28, 7.6)) continue
    for (let z = 32; z < 35; z++) {
      walk.set(x, 3, z, "tan", true)
      if (z === 32) for (let y = 0; y < 3; y++) walk.set(x, y, z, "lightGray")
      // The River Theater's steps up to the street.
      if (x > -66 && x < -58) for (let y = 4; y < 5 + (z - 32) * 1.5; y++) walk.set(x, y, z, "tan", y === Math.floor(4 + (z - 32) * 1.5))
    }
  }
  const walkGroup = new THREE.Group()
  const wm = buildChunked(walk, 40)
  wm.position.y = BED_Y
  walkGroup.add(wm)
  // Café umbrellas.
  const umbrellas: [number, number, ColorName][] = []
  for (let x = -88; x < 28; x += 9) if (!BRIDGES.some(([a, b]) => x >= a - 2 && x < b + 2) && !nearRoad(x, 28, 10) && !(x > -68 && x < -56)) umbrellas.push([x + 0.5, 33.6, (["red", "yellow", "white", "darkAzure", "lime"] as ColorName[])[Math.floor(r() * 5)]])
  for (const [x, z, c] of umbrellas) {
    const u = new THREE.Mesh(new THREE.ConeGeometry(1.5, 0.8, 8), plastic(c))
    u.position.set(x, WALK_Y + 2.6, z)
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.4, 4), plastic("white"))
    pole.position.set(x, WALK_Y + 1.2, z)
    const table = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.12, 10), plastic("white"))
    table.position.set(x, WALK_Y + 0.9, z)
    u.castShadow = true
    walkGroup.add(u, pole, table)
  }
  pieces.push({ group: walkGroup })

  // Bridges: Michigan Avenue's bridgehouses, the cross-street bascules, and Lake Shore Drive.
  const bridges = new Grid("plate")
  const span = (xa: number, xb: number, rail: ColorName, deck: ColorName = "darkGray") => {
    for (let x = xa; x < xb; x++)
      for (let z = MAIN.z0; z < MAIN.z1; z++) {
        bridges.set(x, 7, z, "black").set(x, 8, z, deck, true)
        if (x === xa || x === xb - 1) bridges.set(x, 6, z, "black").set(x, 9, z, rail).set(x, 10, z, rail)
      }
  }
  for (const [a, b] of BRIDGES.slice(0, 4)) span(a, b, "darkRed")
  span(BRIDGES[4][0], BRIDGES[4][1], "lightGray", "black")
  // Michigan Avenue's deck: girders under the road, sidewalks and railings either side.
  for (let z = MAIN.z0; z < MAIN.z1; z++) {
    const rx = roadX(z + 0.5)
    for (let x = Math.floor(rx - 8); x <= Math.ceil(rx + 8); x++) {
      const d = Math.abs(x + 0.5 - rx)
      if (d >= 7.6) continue
      bridges.set(x, 7, z, "black")
      if (d >= 4.6) bridges.set(x, 8, z, "lightGray", true)
      if (d >= 6.6) bridges.set(x, 6, z, "black").set(x, 9, z, "darkGray").set(x, 10, z, "darkGray")
    }
  }
  const bg = buildChunked(bridges, 40)
  bg.position.y = BED_Y
  const houses = new Grid("brick")
  for (const z of [17, 36])
    for (const s of [-1, 1]) {
      const x = Math.round(roadX(z + 2) + s * 9.5) - 1
      houses.box(x, 0, z, 3, 5, 3, "limestone").box(x, 5, z, 3, 1, 3, "white").set(x + 1, 6, z + 1, "limestone")
      houses.set(x + 1, 2, z + (z < 28 ? 2 : 0), "window")
    }
  const bridgeGroup = new THREE.Group()
  bridgeGroup.add(bg, addGrid(houses))
  pieces.push({ group: bridgeGroup })

  // Trees: Grant Park's rows, Lincoln Park, street trees on Michigan Avenue and in Streeterville.
  const trees = new Grid("brick")
  for (const [x, z] of [
    [28, 39],
    [35, 40],
    [27, 47],
    [33, 47],
  ])
    roundTree(trees, x, 0, z, 2, "brightGreen")
  for (let z = 102; z < 150; z += 6)
    for (let x = 10; x < 38; x += 6) {
      if (Math.hypot(x - 28, z - 132) < 12 || (x < 26 && z < 120)) continue
      roundTree(trees, x, 0, z + (x % 12 ? 0 : 3), 1.9 + r() * 0.6, r() < 0.5 ? "green" : "brightGreen")
    }
  for (let i = 0; i < 70; i++) {
    const x = Math.round(-10 + r() * 100)
    const z = Math.round(-110 + r() * 44)
    if (isWater(x, z) || nearRoad(x, z, 8) || Math.abs(x + 0.5 - lsdX(z)) < 5 || (x > 10 && z < -86)) continue
    roundTree(trees, x, 0, z, 1.8 + r() * 0.9, r() < 0.5 ? "green" : "brightGreen")
  }
  for (let z = -86; z < 150; z += 7) {
    if (z > 16 && z < 39) continue
    const rx = roadX(z)
    for (const s of [-1, 1]) {
      const x = Math.floor(rx + s * 6.6)
      trees.box(x, 0, z, 1, 2, 1, "brown").box(x - 1, 2, z - 1, 3, 1, 3, "green").box(x, 3, z, 1, 1, 1, "brightGreen")
    }
  }
  for (let x = 10; x < 39; x += 4) roundTree(trees, x, 0, 172 + (x % 8), 1.6, "green")
  const treeGroup = new THREE.Group()
  treeGroup.add(addGrid(trees))
  // Lurie Garden's flowers.
  const garden = new Grid("plate")
  for (let x = 25; x < 38; x++) for (let z = 93; z < 100; z++) if ((x * 7 + z * 3) % 5 !== 0) garden.set(x, 0, z, (["purple", "pink", "lime", "yellow"] as ColorName[])[(x + z) % 4], false)
  treeGroup.add(addGrid(garden, 0))
  pieces.push({ group: treeGroup })

  // Antennas and spires.
  const rodM = new THREE.MeshStandardMaterial({ color: 0xe6e6e6, metalness: 0.5, roughness: 0.3 })
  const rodGroup = new THREE.Group()
  for (const [x, y, z, h, rad] of rods) {
    const a = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.5, rad, h, 6), rodM)
    a.position.set(x, y + h / 2, z)
    a.castShadow = true
    rodGroup.add(a)
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3b3b, toneMapped: false }))
    tip.position.set(x, y + h, z)
    rodGroup.add(tip)
  }
  pieces.push({ group: rodGroup })

  // Signs: the Chicago Theatre's marquee on State Street, a flag on the Riverwalk, clocks on the Wrigley.
  const signs = new THREE.Group()
  const theatre = printedSign("", { w: 2.6, h: 12, bg: "#c91a09", fg: "#fff6d5", lines: ["C", "H", "I", "C", "A", "G", "O"] })
  theatre.position.set(-38.6, P + 4 * B + 6, 66)
  const theatreBack = theatre.clone()
  theatreBack.rotation.y = Math.PI
  signs.add(theatre, theatreBack)
  const rflag = chicagoFlag()
  rflag.position.set(9.5, P, 37.2)
  signs.add(rflag)
  const rflagMesh = rflag.getObjectByName("flag") as THREE.Mesh
  const clockM = (rad: number) => {
    const c = document.createElement("canvas")
    c.width = c.height = 128
    const g = c.getContext("2d")!
    g.fillStyle = "#f4f4f4"
    g.beginPath()
    g.arc(64, 64, 62, 0, Math.PI * 2)
    g.fill()
    g.strokeStyle = "#1b2a34"
    g.lineWidth = 8
    g.stroke()
    g.lineCap = "round"
    g.beginPath()
    g.moveTo(64, 64)
    g.lineTo(64, 22)
    g.moveTo(64, 64)
    g.lineTo(96, 70)
    g.stroke()
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    return new THREE.Mesh(new THREE.CircleGeometry(rad, 24), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 }))
  }
  const c1 = clockM(1.8)
  c1.position.set(-11, P + 31 * B, 19.05)
  const c2 = clockM(1.8)
  c2.position.set(-7.95, P + 31 * B, 16)
  c2.rotation.y = Math.PI / 2
  signs.add(c1, c2)
  pieces.push({ group: signs, update: ({ t, motion }) => motion && waveFlag(rflagMesh, t) })

  // People: the Riverwalk, the Bean, Navy Pier, Grant Park, Michigan Avenue, the beach.
  const sidewalk: CrowdFig[] = []
  for (let i = 0; i < 40; i++) {
    const z = -88 + r() * 236
    if (z > 17 && z < 39) continue
    const side = r() < 0.5 ? -1 : 1
    sidewalk.push({ x: roadX(z) + side * (5.4 + r() * 1.6), z, yaw: r() < 0.5 ? 0 : Math.PI, ...outfit(r) })
  }
  const beach: CrowdFig[] = []
  for (let i = 0; i < 24; i++) {
    const z = -94 + r() * 54
    beach.push({ x: shoreX(z) + 0.6 + r() * 1.2, z, y: 0, yaw: Math.PI / 2 + (r() - 0.5), ...outfit(r) })
  }
  const crowd = [
    ...people(r, [[-88, 32.2, 118, 2.6, 34]], { y: WALK_Y }),
    ...people(r, [[44, -8, 104, 4.5, 30]], { y: P }),
    ...people(r, [
      [9, 70, 15, 16, 22],
      [24, 64, 14, 6, 6],
      [24, 72, 14, 20, 16],
      [10, 100, 28, 46, 14],
      [-124, 192, 5, 16, 5],
      [6, 150, 24, 20, 8],
      [-93, 18.2, 120, 1.6, 16],
    ]),
    ...sidewalk.filter((f) => !isWater(f.x, f.z)),
    ...beach,
  ]
  pieces.push({ group: buildCrowd(crowd) })

  // A Kenneth at Ping Tom Park, under the pagoda by the river, where he had his picture taken.
  const pingKen = new Minifig(kenFig("none"))
  pingKen.update(0.3, 0)
  pingKen.root.position.set(-112, P + B, 202)
  pingKen.root.rotation.y = Math.PI / 2
  pieces.push({ group: new THREE.Group().add(pingKen.root) as THREE.Group, update: ({ dt, motion }) => motion && pingKen.update(dt, 0) })

  pieces.push(riverBoats(), harbor(), lTrain())

  // The Monroe Harbor breakwater.
  const wall = new Grid("plate")
  for (let z = 64; z < 126; z++) for (let y = 0; y < 4; y++) wall.set(88, y, z, "limestone")
  const wg = buildGrid(wall)
  wg.position.y = BED_Y
  pieces.push({ group: new THREE.Group().add(wg) as THREE.Group })

  return pieces
}

