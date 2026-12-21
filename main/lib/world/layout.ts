import type { Headgear } from "../bricks/minifig"
import type { Atmosphere } from "./env"

// Where everything stands, and what the camera does at each stop. The road runs from Chicago (z ≈ 0)
// toward the Space Needle at the far end (z ≈ -960), so the Needle is on the horizon the whole way.

export type V3 = [number, number, number]

export const roadX = (z: number) => 7 * Math.sin(z / 55)

const smoother = (x: number) => x * x * x * (x * (x * 6 - 15) + 10)
const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
/** Hold still around each stop, move between them. */
export const dwell = (t: number) => smoother(clamp01((t - 0.16) / 0.68))

export const COFFEE: V3 = [roadX(-904), 0.4, -904]
export const NEEDLE: V3 = [0, 0, -960]

export const PLACES = {
  // Chicago is built in world coordinates round the origin; Kenneth stands on Michigan Avenue just north of the river.
  chicago: { at: [0, 0, 0] as V3, yaw: 0 },
  laneTech: { at: [42, 0, -125] as V3, yaw: -0.24 },
  crownPoint: { at: [-42, 0, -250] as V3, yaw: 0.24 },
  pnw: { at: [42, 0, -375] as V3, yaw: -0.24 },
  seattle: { at: [7, 0, -620] as V3, yaw: 0 },
  brazil: { at: [42, 0, -745] as V3, yaw: -0.26 },
  apollo: { at: [-44, 0, -865] as V3, yaw: 0.3 },
}

export type Travel = "walk" | "fly" | "rocket" | "ride"

export type Stop = {
  cam: V3
  target: V3
  atmo: Atmosphere
  gear: Headgear
  /** Where the minifig stands: a point on the road, or on the Needle's halo. */
  ken: V3
  /** Which side the text card sits on; the picture slides the other way. */
  card: "left" | "right"
  /** How the minifig gets from this stop to the next. */
  next?: Travel
  /** The minifig goes inside here (the diorama has its own copy of him), so the walker hides on arrival. */
  inside?: boolean
  /** On tall screens, how far to turn toward the side (-1 left … 1 right); defaults to away from the card. */
  portraitAim?: number
}

/** A point given in a landmark's own coordinates, turned into world coordinates. */
function local(place: { at: V3; yaw: number }, [x, y, z]: V3): V3 {
  const c = Math.cos(place.yaw)
  const s = Math.sin(place.yaw)
  return [place.at[0] + x * c + z * s, place.at[1] + y, place.at[2] - x * s + z * c]
}

/** A spot on the road, nudged toward the diorama's side so the text card doesn't cover it. */
const kenAt = (z: number, dx = 0): V3 => [roadX(z) + dx, 0.4, z]

// Follow the campus crosswalk, then the aisle between the desks. Points are
// in the classroom's local frame, shared with the stationary figure in pnw.ts.
export const DESK: V3 = [5.5, 0.4, -4.6]
const walkIn = [[-28, 0.4, 22], [-6, 0.4, 22], [-6, 0.4, 5], [2.4, 0.4, 5], [2.4, 0.4, -4.6], DESK].map((point) => local(PLACES.pnw, point as V3))
const turn = kenAt(walkIn[0][2])
const approach = [turn, ...walkIn]
const distance = approach.map(() => 0)
for (let j = 1; j < approach.length; j++) {
  const a = approach[j - 1],
    b = approach[j]
  distance[j] = distance[j - 1] + Math.hypot(b[0] - a[0], b[2] - a[2])
}

export function classroomWalk(t: number): V3 {
  const start = pz + 13
  const street = start - turn[2]
  const traveled = dwell(t) * (street + distance[distance.length - 1])
  if (traveled <= street) return kenAt(start - traveled)
  for (let j = 1; j < approach.length; j++) {
    if (traveled > street + distance[j]) continue
    const a = approach[j - 1],
      b = approach[j]
    const u = (traveled - street - distance[j - 1]) / (distance[j] - distance[j - 1])
    return [a[0] + (b[0] - a[0]) * u, 0.4, a[2] + (b[2] - a[2]) * u]
  }
  return approach[approach.length - 1]
}

const DAWN: Atmosphere = { top: 0x3b6fb6, horizon: 0xf6cfae, bottom: 0x8fb38a, sun: 0xffc08a, sunIntensity: 2.6, hemi: 0.95, fog: 0xc9d6ea, night: 0, az: 60, el: 18 }
const MORNING: Atmosphere = { top: 0x4f8fdc, horizon: 0xcfe6fb, bottom: 0x8fb38a, sun: 0xfff1d6, sunIntensity: 2.8, hemi: 1.0, fog: 0xcfe3f5, night: 0, az: 50, el: 38 }
const NOON: Atmosphere = { top: 0x3f86e0, horizon: 0xd8ecff, bottom: 0x8fb38a, sun: 0xffffff, sunIntensity: 3.0, hemi: 1.05, fog: 0xd6e9fb, night: 0, az: 25, el: 55 }
const AFTERNOON: Atmosphere = { top: 0x4a86cf, horizon: 0xf3e2c4, bottom: 0x8fb38a, sun: 0xffe2b0, sunIntensity: 2.8, hemi: 0.95, fog: 0xe9dcc6, night: 0, az: -30, el: 32 }
const GOLDEN: Atmosphere = { top: 0x5a76b8, horizon: 0xffbf7a, bottom: 0x7d9a76, sun: 0xffa45c, sunIntensity: 2.6, hemi: 0.8, fog: 0xf0b98a, night: 0.08, az: -55, el: 14 }
const DUSK: Atmosphere = { top: 0x2b2f6b, horizon: 0xff8a5c, bottom: 0x4a5a5a, sun: 0xff7a4a, sunIntensity: 1.6, hemi: 0.55, fog: 0xb3707a, night: 0.55, az: -70, el: 6 }
const TWILIGHT: Atmosphere = { top: 0x141a45, horizon: 0x7a4f86, bottom: 0x232838, sun: 0xff8a5c, sunIntensity: 0.9, hemi: 0.42, fog: 0x3b3768, night: 0.82, az: -80, el: 3 }
const NIGHT: Atmosphere = { top: 0x070b22, horizon: 0x24305e, bottom: 0x10161f, sun: 0x9fb4ff, sunIntensity: 0.55, hemi: 0.32, fog: 0x1b2347, night: 1, az: 140, el: 40 }

const [, , cz] = PLACES.chicago.at
const [, , lz] = PLACES.laneTech.at
const [, , pz] = PLACES.crownPoint.at
const [, , uz] = PLACES.pnw.at
const [, , sz] = PLACES.seattle.at
const [, , bz] = PLACES.brazil.at
const [ax, , az] = PLACES.apollo.at
const [nx, , nz] = NEEDLE

// ─── The Space Needle elevator ──────────────────────────────────────────────────────────────────────
// A glass car on the outside of the core, between two pairs of legs, facing the road. It rides from the
// plaza to the observation level while the journey goes from stop 9 to stop 10.

export const ELEVATOR = { angle: Math.PI / 6, r: 5.6, bottom: 0.4, top: 0.4 + 104 * 1.2 }
const SUMMIT = { cam: [nx + 50, 134, nz + 72] as V3, target: [nx + 2, 131, nz + 2] as V3 }

/** How far up the elevator is, 0 to 1, for a given journey progress. */
export function rideProgress(p: number) {
  return p <= 9 ? 0 : p >= 10 ? 1 : dwell(p - 9)
}

/** The elevator floor's position in world space. */
export function elevatorAt(e: number): V3 {
  const { angle, r, bottom, top } = ELEVATOR
  return [nx + Math.cos(angle) * r, bottom + (top - bottom) * e, nz + Math.sin(angle) * r]
}

function elevatorDoor(): V3 {
  return [nx + Math.cos(ELEVATOR.angle) * 9.5, 0.4, nz + Math.sin(ELEVATOR.angle) * 9.5]
}

/** The camera rides alongside the car, swinging round and back until it reaches the summit view. */
export function rideCamera(e: number): { cam: V3; target: V3 } {
  const a0 = ELEVATOR.angle + 0.45
  const a1 = Math.atan2(SUMMIT.cam[2] - nz, SUMMIT.cam[0] - nx)
  const r0 = 30
  const r1 = Math.hypot(SUMMIT.cam[0] - nx, SUMMIT.cam[2] - nz)
  const a = a0 + (a1 - a0) * e
  const r = r0 + (r1 - r0) * e
  const y = 9 + (SUMMIT.cam[1] - 9) * e
  const car = elevatorAt(e)
  const w = smoother(clamp01((e - 0.7) / 0.3))
  const t: V3 = [car[0] + (SUMMIT.target[0] - car[0]) * w, car[1] + 3 + (SUMMIT.target[1] - car[1] - 3) * w, car[2] + (SUMMIT.target[2] - car[2]) * w]
  return { cam: [nx + Math.cos(a) * r, y, nz + Math.sin(a) * r], target: t }
}

/** Camera for a diorama beside the road: just off the road, looking ahead, so the Needle stays at the vanishing point. */
function beside([x, , z]: V3, opts: { back?: number; height?: number; aim?: number; look?: number } = {}) {
  const side = Math.sign(x)
  const { back = 84, height = 30, aim = 12, look = 11 } = opts
  return { cam: [-side * 13, height, z + back] as V3, target: [side * aim, look, z - 10] as V3, card: (side < 0 ? "right" : "left") as Stop["card"] }
}

export const STOPS: Stop[] = [
  // 0 · Hero: from south of Chicago, the skyline with Navy Pier and the lake beside it, and the yellow
  // brick road running out of the city to the Needle on the horizon.
  { cam: [40, 205, 390], target: [-48, 0, -300], atmo: DAWN, gear: "none", ken: kenAt(cz + 28), card: "left", next: "walk" },
  // 1 · Chicago: up Michigan Avenue from Millennium Park. Kenneth on the bridge over the river, the Wrigley
  // Building and Tribune Tower either side, the Magnificent Mile and the yellow brick road beyond.
  { cam: [8, 48, 96], target: [-4, 6, 8], card: "right", atmo: MORNING, gear: "beanie", ken: kenAt(cz + 28), next: "walk" },
  // 2 · Lane Tech
  { ...beside(PLACES.laneTech.at), atmo: MORNING, gear: "backpack", ken: kenAt(lz + 13), next: "walk" },
  // 3 · Crown Point
  { ...beside(PLACES.crownPoint.at), atmo: NOON, gear: "laptop", ken: kenAt(pz + 13), next: "walk" },
  // 4 · Purdue Northwest
  // Looking into the open-front classroom.
  { cam: local(PLACES.pnw, [-5, 21, 40]), target: local(PLACES.pnw, [-3, 2, -6]), card: "left", atmo: AFTERNOON, gear: "gradcap", ken: kenAt(uz + 13), next: "fly", inside: true, portraitAim: -0.4 },
  // 5 · Seattle, Day 1
  { cam: [5, 25, -530], target: [5, 23, -623], card: "right", portraitAim: 0, atmo: GOLDEN, gear: "lanyard", ken: kenAt(sz + 13), next: "walk" },
  // 6 · Brazil
  { ...beside(PLACES.brazil.at), atmo: GOLDEN, gear: "hardhat", ken: kenAt(bz + 13), next: "walk" },
  // 7 · Apollo
  { ...beside(PLACES.apollo.at, { height: 34, look: 22, back: 104 }), atmo: DUSK, gear: "helmet", ken: kenAt(az + 14), next: "walk" },
  // The handoff happens on the near side of the stand, before entering the plaza.
  { cam: [COFFEE[0]-1.3, 5.6, -889], target: [COFFEE[0]+4.7, 4.1, -904], card: "right", atmo: DUSK, gear: "lanyard", ken: kenAt(COFFEE[2], 2.1), next: "walk", portraitAim: 0 },
  // 9 · The foot of the Needle: headphones on, into the elevator.
  { ...rideCamera(0), card: "left", atmo: TWILIGHT, gear: "headphones", ken: elevatorDoor(), next: "ride", portraitAim: 0 },
  // 10 · On top of the Needle at night.
  { cam: SUMMIT.cam, target: SUMMIT.target, atmo: NIGHT, gear: "headphones", ken: [nx + 12.5, 0.4 + 108 * 1.2, nz + 17.5], card: "left" },
]

/** Extra camera waypoints inside a transition, keyed by the stop they leave from. */
export const VIA: Record<number, { cam: V3; target: V3 }[]> = {
  // Down over the lake and Grant Park, past Navy Pier, clear of the towers.
  0: [{ cam: [62, 92, 160], target: [-8, 8, 30] }],
  // North up the Magnificent Mile, between the towers.
  1: [{ cam: [-3, 40, 16], target: [0, 12, -56] }],
  4: [{ cam: [6, 96, -440], target: [3, 53, -492] }],
  5: [
    { cam: [7, 14, -590], target: [6, 8, -621] },
    { cam: [6, 12, -625], target: [3, 5, -662] },
    { cam: [1, 27, -650], target: [2, 5, -686] },
  ],
  7: [{ cam: [4, 20, -844], target: [3, 4, -876] }],
  8: [{ cam: [4, 7, -915], target: [8, 4, -934] }],

}
