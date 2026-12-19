import * as THREE from "three"
import { brickMesh, buildGrid, plastic } from "../bricks/build"
import { Grid } from "../bricks/grid"
import { Minifig, type MinifigOptions } from "../bricks/minifig"
import type { ColorName } from "../bricks/palette"
import { rng, roundTree, tower } from "../world/kit"
import { add, baseplate, clockFace, sign } from "../world/landmarks"

// Box art for the "Sets I've built" shelf: one small diorama per project, built from the same bricks as the
// journey, each telling that project's story. scripts/render-sets.mjs photographs them into public/sets/.

const P = 0.4
const B = 1.2

export type View = { az: number; el: number; zoom?: number; lift?: number }
export type SetModel = { group: THREE.Group; view: View }

const FONT = (px: number, weight = 800) => `${weight} ${px}px 'Bricolage Grotesque', ui-sans-serif, system-ui, sans-serif`
const MONO = (px: number, weight = 600) => `${weight} ${px}px ui-monospace, Menlo, monospace`

/** A slab with a canvas drawing on its front face. */
function panel(w: number, h: number, draw: (g: CanvasRenderingContext2D, W: number, H: number) => void, opts: { depth?: number; side?: string } = {}) {
  const ppu = 72
  const c = document.createElement("canvas")
  c.width = Math.round(w * ppu)
  c.height = Math.round(h * ppu)
  const g = c.getContext("2d")!
  draw(g, c.width, c.height)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  const side = new THREE.MeshStandardMaterial({ color: opts.side ?? "#1b2a34", roughness: 0.4 })
  const face = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35 })
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, opts.depth ?? 0.3), [side, side, side, side, face, side])
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

function put<T extends THREE.Object3D>(group: THREE.Object3D, obj: T, x: number, y: number, z: number, ry = 0): T {
  obj.position.set(x, y, z)
  obj.rotation.y = ry
  group.add(obj)
  return obj
}

function cast<T extends THREE.Mesh>(m: T) {
  m.castShadow = true
  m.receiveShadow = true
  return m
}

const KEN: MinifigOptions = { torso: "darkBlue", legs: "sandBlue", print: "</>" }

function fig(group: THREE.Group, opts: MinifigOptions & { wave?: boolean; walk?: boolean }, x: number, z: number, ry = 0, y = P) {
  const f = new Minifig(opts)
  f.waving = !!opts.wave
  f.update(0.3, opts.walk ? 1 : 0)
  put(group, f.root, x, y, z, ry)
  return f
}

function rod(color: ColorName, r: number, from: THREE.Vector3, to: THREE.Vector3) {
  const dir = to.clone().sub(from)
  const m = cast(new THREE.Mesh(new THREE.CylinderGeometry(r, r, dir.length(), 8), plastic(color)))
  m.position.copy(from).add(to).multiplyScalar(0.5)
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())
  return m
}
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

function car(color: ColorName) {
  const g = new Grid("plate")
  g.box(0, 0, 0, 2, 2, 4, color)
  g.box(0, 2, 1, 2, 2, 2, "glass")
  g.box(0, 4, 1, 2, 1, 2, color, true)
  const grp = new THREE.Group()
  const body = buildGrid(g)
  body.position.set(-1, 0.42, -2)
  grp.add(body)
  const wheel = new THREE.CylinderGeometry(0.42, 0.42, 0.36, 14)
  wheel.rotateZ(Math.PI / 2)
  for (const [x, z] of [
    [-1.05, -1.2],
    [1.05, -1.2],
    [-1.05, 1.2],
    [1.05, 1.2],
  ])
    put(grp, cast(new THREE.Mesh(wheel, plastic("black"))), x, 0.42, z)
  return grp
}

// ─── 1 · Edge Platform: a gatehouse at the edge ───────────────────────────────────────────────────

function platform(): SetModel {
  const group = new THREE.Group()
  const base = baseplate(-20, -16, 40, 32, "green")
  base.box(-3, 0, -3, 6, 1, 19, "darkGray", true)
  base.box(-17, 0, -11, 34, 1, 4, "darkGray", true)
  for (let z = 0; z < 16; z += 3) base.set(0, 0, z, "yellow", true)
  add(group, base, 0)

  const g = new Grid("brick")
  g.box(-17, 0, -3, 34, 4, 2, "lightGray")
  for (let x = -17; x < 17; x += 2) g.box(x, 4, -3, 1, 1, 2, "lightGray")
  g.clearBox(-3, 0, -3, 6, 3, 2)
  for (const x of [-8, 4]) {
    g.box(x, 0, -4, 4, 7, 4, "lightGray")
    for (const [a, b] of [
      [0, 0],
      [3, 0],
      [0, 3],
      [3, 3],
    ])
      g.set(x + a, 7, -4 + b, "lightGray")
  }
  // The CloudFront cloud resting on the towers.
  g.box(-9, 8, -5, 18, 1, 6, "white")
  g.box(-8, 9, -5, 16, 1, 6, "white")
  g.box(-5, 10, -4, 10, 1, 4, "white")
  // Behind the wall: frontend, backend and the proxy between them.
  tower(g, -17, 0, -16, 9, 7, 5, "azure", { win: "windowBlue", every: 2 })
  tower(g, 8, 0, -16, 9, 7, 5, "orange", { win: "window", every: 2 })
  g.box(-2, 0, -16, 4, 5, 4, "darkGray")
  // Tenants: finished houses and one going up.
  ;(
    [
      [-18, 3, "red"],
      [-13, 3, "yellow"],
      [-18, 9, "blue"],
    ] as [number, number, ColorName][]
  ).forEach(([x, z, c]) => {
    g.box(x, 0, z, 3, 2, 3, "white")
    g.set(x + 1, 0, z + 2, "brown")
    g.box(x, 2, z, 3, 1, 3, c)
    g.set(x + 1, 3, z + 1, c)
  })
  g.box(-13, 0, 9, 3, 1, 3, "lime")
  g.box(-13, 1, 9, 1, 1, 3, "lime")
  g.box(-9, 0, 12, 1, 10, 1, "yellow")
  g.box(-14, 10, 12, 7, 1, 1, "yellow")
  roundTree(g, 12, 0, 6, 2.4)
  roundTree(g, 16, 0, 12, 2.2, "green")
  roundTree(g, 9, 0, 13, 1.8)
  add(group, g)

  group.add(rod("black", 0.05, V(-11.5, P + 11 * B, 12.5), V(-11.5, P + 6.2, 12.5)))

  sign(group, "WAF", 0, P + 4 * B + 1.4, -1.9, { w: 4.6, h: 2.6, bg: "#0055bf", fg: "#ffffff", border: "#ffffff" })
  sign(group, "CLOUDFRONT", -0.5, P + 9 * B + 0.6, 1.18, { w: 9.5, h: 1.5, bg: "#ffffff", fg: "#0055bf" })
  for (const x of [-6, 6]) sign(group, "λ", x, P + 5 * B, 0.17, { w: 2, h: 2, bg: "#f2cd37", fg: "#1b2a34" })
  sign(group, "FRONTEND", -13.5, P + 5.6 * B, -10.84, { w: 6.8, h: 1.4, bg: "#1b2a34", fg: "#ffffff" })
  sign(group, "BACKEND", 12.5, P + 5.6 * B, -10.84, { w: 7, h: 1.4, bg: "#1b2a34", fg: "#ffffff" })
  sign(group, "", -13.5, P + 1.1, 15.6, { w: 11, h: 2.2, bg: "#00852b", fg: "#ffffff", lines: ["NEW TENANT", "VIA CODE REVIEW ✓"] })

  ;(["red", "yellow", "azure"] as ColorName[]).forEach((c, i) => put(group, car(c), 0, P, 3 + i * 5.2))
  fig(group, { ...KEN, gear: "cap", wave: true }, 5, 1.5, -0.35)
  return { group, view: { az: 14, el: 40, zoom: 1.02, lift: -1 } }
}

// ─── 2 · Exva: a trading desk where the bot shows its work ────────────────────────────────────────

function exva(): SetModel {
  const group = new THREE.Group()
  add(group, baseplate(-19, -13, 38, 26, "darkBlue"), 0)
  const g = new Grid("brick")
  g.box(-16, 0, -12, 32, 14, 1, "darkGray")
  g.box(-15, 2, -12, 30, 10, 1, "black")
  // Candles: a dip, then the recovery the bot bought.
  const candles: [number, number, boolean][] = [
    [6, 2, false],
    [5, 2, false],
    [3, 3, false],
    [2, 2, false],
    [3, 3, true],
    [5, 2, true],
    [6, 3, true],
    [8, 2, false],
    [7, 3, true],
  ]
  candles.forEach(([b, h, up], i) => {
    const x = -14 + i * 3.2
    g.box(Math.round(x), 2 + b, -11, 2, h, 1, up ? "brightGreen" : "red")
    group.add(rod(up ? "brightGreen" : "red", 0.12, V(Math.round(x) + 1, P + (2 + b - 0.7) * B, -10.5), V(Math.round(x) + 1, P + (2 + b + h + 0.7) * B, -10.5)))
  })
  // The bot.
  g.box(-13, 0, 2, 1, 2, 1, "darkGray")
  g.box(-10, 0, 2, 1, 2, 1, "darkGray")
  g.box(-14, 2, 1, 6, 3, 3, "silver")
  g.set(-11, 3, 3, "neonGreen")
  g.box(-15, 2, 2, 1, 3, 1, "lightGray")
  g.box(-8, 3, 2, 1, 2, 1, "lightGray")
  g.box(-13, 5, 1, 4, 2, 3, "lightGray")
  g.set(-13, 6, 3, "neonBlue")
  g.set(-10, 6, 3, "neonBlue")
  g.set(-12, 7, 2, "darkGray")
  g.set(-12, 8, 2, "red")
  // Decision posts along the front.
  for (const x of [3, 7, 11, 15]) g.box(x, 0, 9, 1, 2, 1, "darkGray")
  add(group, g)

  const receipt = panel(
    5.4,
    7.6,
    (c, W, H) => {
      c.fillStyle = "#fffdf6"
      c.fillRect(0, 0, W, H)
      c.fillStyle = "#1b2a34"
      c.textAlign = "center"
      c.font = FONT(W * 0.12)
      c.fillText("RECEIPT", W / 2, H * 0.12)
      c.font = MONO(W * 0.062)
      c.textAlign = "left"
      ;["BAR CLOSED", "RSI(2)  8.4 < 10", "TREND   above SMA", "RISK    within cap"].forEach((t, i) => c.fillText(t, W * 0.09, H * (0.27 + i * 0.1)))
      c.setLineDash([8, 8])
      c.strokeStyle = "#1b2a34"
      c.lineWidth = 3
      c.beginPath()
      c.moveTo(W * 0.08, H * 0.67)
      c.lineTo(W * 0.92, H * 0.67)
      c.stroke()
      c.fillStyle = "#00852b"
      c.beginPath()
      c.roundRect(W * 0.12, H * 0.73, W * 0.76, H * 0.15, 14)
      c.fill()
      c.fillStyle = "#fff"
      c.textAlign = "center"
      c.font = FONT(W * 0.12)
      c.fillText("BUY · PAPER", W / 2, H * 0.84)
    },
    { depth: 0.12, side: "#fffdf6" },
  )
  put(group, receipt, -3, P + 3.9, 4.5, 0.12).rotation.z = 0.05
  put(group, cast(new THREE.Mesh(new THREE.BoxGeometry(3, 0.4, 1.2), plastic("darkGray"))), -3, P + 0.2, 4.5)

  ;(
    [
      ["BUY", "#00852b", "#fff"],
      ["HOLD", "#f2cd37", "#1b2a34"],
      ["SKIP", "#a0a5a9", "#1b2a34"],
      ["SELL", "#c91a09", "#fff"],
    ] as const
  ).forEach(([t, bg, fg], i) => sign(group, t, 3.5 + i * 4, P + 2 * B + 0.8, 9.5, { w: 3.2, h: 1.5, bg, fg }))
  sign(group, "EXVA · BOTS ON PAPER · 24/7", 0, P + 12.9 * B, -10.84, { w: 16, h: 1.4, bg: "#1b2a34", fg: "#3dff7a" })
  const clock = clockFace(1.6)
  put(group, clock, 12.5, P + 12.9 * B, -10.83)
  fig(group, { ...KEN, gear: "none", wave: true }, 7, 4, -0.4)
  return { group, view: { az: -16, el: 24, zoom: 0.9, lift: 1 } }
}

// ─── 3 · Cross-Site Sessions: the cookie bridge and the backend cable car ───────────────────────

function sessions(): SetModel {
  const group = new THREE.Group()
  const water = new Grid("plate")
  water.box(-23, 0, -14, 46, 1, 28, "darkAzure", true)
  water.box(-22, 1, -12, 14, 2, 24, "green")
  water.box(8, 1, -12, 14, 2, 24, "green")
  water.box(-22, 1, 10, 14, 2, 2, "tan")
  water.box(8, 1, 10, 14, 2, 2, "tan")
  // Bridge deck and piers.
  water.box(-9, 2, -1, 18, 1, 4, "tan", true)
  for (const x of [-4, 3]) water.box(x, 1, -1, 1, 1, 4, "darkGray")
  add(group, water, 0)

  const top = 3 * 0.4
  const g = new Grid("brick")
  tower(g, -20, 0, -10, 9, 5, 7, "white", { win: "window", every: 2 })
  tower(g, 11, 0, -10, 9, 5, 7, "white", { win: "window", every: 2 })
  for (let i = 0; i < 4; i++) {
    g.box(-20, 5 + i, -10 + i, 9, 1, 7 - i * 2, "red")
    g.box(11, 5 + i, -10 + i, 9, 1, 7 - i * 2, "blue")
  }
  for (let x = -9; x <= 8; x += 2) g.set(x, 0, -1, "brown")
  g.box(-9, 1, -1, 18, 1, 1, "brown")
  for (let x = -9; x <= 8; x += 4) g.set(x, 0, 2, "brown")
  // The iframe: an arch over the bridge.
  g.box(-3, 0, -2, 1, 4, 1, "azure")
  g.box(-3, 0, 3, 1, 4, 1, "azure")
  g.box(-3, 4, -2, 1, 1, 6, "azure")
  // Cable car towers.
  g.box(-19, 0, 4, 1, 12, 1, "darkGray")
  g.box(18, 0, 4, 1, 12, 1, "darkGray")
  roundTree(g, -12, 0, 6, 2)
  roundTree(g, 13, 0, 7, 2, "green")
  const grid = add(group, g, top)
  grid.position.y = top

  sign(group, "SITE A", -15.5, top + 2.4 * B, -2.84, { w: 5, h: 1.3, bg: "#c91a09", fg: "#fff" })
  sign(group, "SITE B", 15.5, top + 2.4 * B, -2.84, { w: 5, h: 1.3, bg: "#0055bf", fg: "#fff" })
  sign(group, "IFRAME", -2.5, top + 5.5 * B, 3.25, { w: 4.2, h: 1.1, bg: "#36aebf", fg: "#1b2a34" })

  // Cable and gondola: the backend path.
  const cy = top + 12 * B
  group.add(rod("black", 0.08, V(-18.5, cy, 4.5), V(18.5, cy, 4.5)))
  const gondola = new THREE.Group()
  gondola.add(cast(new THREE.Mesh(new THREE.BoxGeometry(4.4, 3, 2.6), plastic("red"))))
  const win = cast(new THREE.Mesh(new THREE.BoxGeometry(3.6, 1, 2.66), new THREE.MeshStandardMaterial({ color: 0x1b2a34, roughness: 0.1 })))
  win.position.y = 0.5
  gondola.add(win)
  gondola.add(rod("darkGray", 0.07, V(0, 1.5, 0), V(0, 3.4, 0)))
  put(group, gondola, 6, cy - 3.4, 4.5)
  sign(gondola, "", 0, -0.75, 1.32, { w: 3.6, h: 0.9, bg: "#ffffff", fg: "#1b2a34", lines: ["ID ↔ ID"] })

  // Ken crossing with a cookie.
  const ken = fig(group, { ...KEN, gear: "none", walk: true }, 2, 0.8, Math.PI / 2 - 0.95, top)
  const cookie = new THREE.Group()
  cookie.add(cast(new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.34, 28), plastic("nougat"))))
  const r = rng(5)
  for (let i = 0; i < 7; i++) {
    const a = r() * Math.PI * 2
    const d = 0.3 + r() * 0.95
    put(cookie, cast(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.36, 8), plastic("darkBrown"))), Math.cos(a) * d, 0.04, Math.sin(a) * d)
  }
  cookie.rotation.x = Math.PI / 2
  cookie.position.set(0, 2.8, 1.1)
  ken.root.add(cookie)
  return { group, view: { az: 8, el: 26, zoom: 0.88, lift: 2 } }
}

// ─── 4 · Federated Frontend: the chunk consolidator ───────────────────────────────────────────────

function federation(): SetModel {
  const group = new THREE.Group()
  add(group, baseplate(-22, -14, 44, 28, "lightGray", "yellow"), 0)
  const g = new Grid("brick")
  const r = rng(9)
  const pile: ColorName[] = ["red", "blue", "yellow", "green", "orange", "azure", "white", "lime", "pink"]
  for (let x = -20; x <= -12; x++)
    for (let z = -9; z <= 3; z++) {
      const d = Math.hypot(x + 16, (z + 3) * 0.8)
      const h = Math.max(0, Math.round(4.5 - d * 0.75 + (r() - 0.5) * 1.5))
      for (let y = 0; y < h; y++) if (r() > 0.12) g.set(x, y, z, pile[Math.floor(r() * pile.length)])
    }
  // Belts in and out.
  for (const x of [-11, -6, 5, 10]) g.box(x, 0, -3, 1, 1, 1, "darkGray")
  g.box(-11, 1, -4, 7, 1, 3, "black")
  g.box(5, 1, -4, 6, 1, 3, "black")
  g.set(-10, 2, -3, "red")
  g.set(-8, 2, -3, "azure")
  g.set(-7, 2, -3, "yellow")
  // The machine, with a funnel on top.
  g.box(-4, 0, -7, 9, 7, 8, "yellow")
  g.box(-3, 3, 0, 7, 1, 1, "windowBlue")
  g.walls(-5, 7, -8, 11, 1, 10, "orange")
  g.walls(-6, 8, -9, 13, 1, 12, "orange")
  // Tenants: a little town along the back.
  for (let i = 0; i < 18; i++) {
    const x = -20 + i * 2.3
    const h = 1 + Math.floor(r() * 3)
    g.box(Math.round(x), 0, -13, 1, h, 1, pile[i % pile.length])
  }
  add(group, g)

  const mega = brickMesh(2, 1.2, 4, "blue")
  mega.scale.setScalar(2.2)
  put(group, mega, 15.5, P, -2.5)
  sign(group, "bundle.js", 15.5, P + 1.4, 1.96, { w: 4, h: 1.1, bg: "#0055bf", fg: "#ffffff" })
  sign(group, "CONSOLIDATOR", 0.5, P + 5.4 * B, 1.17, { w: 8, h: 1.3, bg: "#1b2a34", fg: "#f2cd37" })
  for (const x of [-2, 3]) put(group, clockFace(0.9), x, P + 1.8 * B, 1.03)
  sign(group, "N REQUESTS", -16, P + 0.9, 5.2, { w: 7, h: 1.4, bg: "#ffffff", fg: "#1b2a34", border: "#1b2a34" })
  sign(group, "1 REQUEST", 15.5, P + 0.9, 6.2, { w: 6.4, h: 1.4, bg: "#00852b", fg: "#ffffff" })

  const board = panel(7.5, 6.2, (c, W, H) => {
    c.fillStyle = "#ffffff"
    c.fillRect(0, 0, W, H)
    c.fillStyle = "#1b2a34"
    c.font = FONT(W * 0.066)
    c.textAlign = "center"
    c.fillText("EVERY CONFIG, MEASURED", W / 2, H * 0.13)
    const cols = 6
    const rows = 4
    const s = W * 0.11
    const gx = (W - cols * s - (cols - 1) * s * 0.3) / 2
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++) {
        const x = gx + i * s * 1.3
        const y = H * 0.24 + j * s * 1.3
        const best = i === 3 && j === 1
        c.fillStyle = best ? "#0055bf" : (i + j) % 4 === 0 ? "#ffffff" : "#ece6d6"
        c.strokeStyle = best ? "#0055bf" : "#a0a5a9"
        c.setLineDash((i + j) % 4 === 0 ? [6, 6] : [])
        c.lineWidth = 3
        c.beginPath()
        c.roundRect(x, y, s, s, 8)
        c.fill()
        c.stroke()
      }
  })
  put(group, board, 10, P + 6.2, -10, -0.25)
  for (const dx of [-2.6, 2.6]) put(group, cast(new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.2, 0.4), plastic("darkGray"))), 10 + dx * Math.cos(0.25), P + 1.6, -10 + dx * Math.sin(0.25))
  fig(group, { ...KEN, gear: "hardhat", wave: true }, 6, 5, -0.3)
  return { group, view: { az: 14, el: 30, zoom: 0.9 } }
}

// ─── 5 · A to Z Sign-In: two phones become one ───────────────────────────────────────────────────

function screen(kind: "signin" | "swift" | "java") {
  return (c: CanvasRenderingContext2D, W: number, H: number) => {
    c.fillStyle = kind === "signin" ? "#f7f9fb" : "#14212b"
    c.fillRect(0, 0, W, H)
    if (kind !== "signin") {
      const col = kind === "swift" ? ["#fe8a18", "#f8bb3d", "#aab7c4"] : ["#4b9f4a", "#bbe90b", "#aab7c4"]
      c.font = FONT(W * 0.12)
      c.fillStyle = col[0]
      c.fillText(kind === "swift" ? "Swift" : "Java", W * 0.1, H * 0.12)
      for (let i = 0; i < 11; i++) {
        c.fillStyle = col[i % 3]
        c.beginPath()
        c.roundRect(W * (0.1 + (i % 4) * 0.06), H * (0.2 + i * 0.065), W * (0.3 + ((i * 37) % 5) * 0.08), H * 0.035, 6)
        c.fill()
      }
      return
    }
    c.fillStyle = "#0a3463"
    c.fillRect(0, 0, W, H * 0.13)
    c.fillStyle = "#ffffff"
    c.font = FONT(W * 0.1)
    c.textAlign = "center"
    c.fillText("A to Z", W / 2, H * 0.085)
    c.fillStyle = "#1b2a34"
    c.font = FONT(W * 0.12)
    c.fillText("Sign in", W / 2, H * 0.26)
    for (const [y, label] of [
      [0.34, "Login"],
      [0.48, "Password"],
    ] as const) {
      c.fillStyle = "#69707a"
      c.font = FONT(W * 0.05, 600)
      c.textAlign = "left"
      c.fillText(label, W * 0.12, H * y)
      c.fillStyle = "#ffffff"
      c.strokeStyle = "#a0a5a9"
      c.lineWidth = 4
      c.beginPath()
      c.roundRect(W * 0.1, H * (y + 0.02), W * 0.8, H * 0.07, 12)
      c.fill()
      c.stroke()
    }
    c.fillStyle = "#1b2a34"
    c.font = FONT(W * 0.07)
    c.fillText("• • • • • • •", W * 0.15, H * 0.574)
    c.fillStyle = "#f2cd37"
    c.beginPath()
    c.roundRect(W * 0.1, H * 0.66, W * 0.8, H * 0.08, 14)
    c.fill()
    c.fillStyle = "#1b2a34"
    c.textAlign = "center"
    c.font = FONT(W * 0.075)
    c.fillText("Sign in", W / 2, H * 0.715)
    // The accessibility mark.
    const cx = W / 2
    const cy = H * 0.86
    const rr = W * 0.08
    c.strokeStyle = "#0055bf"
    c.lineWidth = 6
    c.beginPath()
    c.arc(cx, cy, rr, 0, Math.PI * 2)
    c.stroke()
    c.fillStyle = "#0055bf"
    c.beginPath()
    c.arc(cx, cy - rr * 0.5, rr * 0.16, 0, Math.PI * 2)
    c.fill()
    c.beginPath()
    c.moveTo(cx - rr * 0.6, cy - rr * 0.22)
    c.lineTo(cx + rr * 0.6, cy - rr * 0.22)
    c.moveTo(cx, cy - rr * 0.2)
    c.lineTo(cx, cy + rr * 0.15)
    c.lineTo(cx - rr * 0.35, cy + rr * 0.6)
    c.moveTo(cx, cy + rr * 0.15)
    c.lineTo(cx + rr * 0.35, cy + rr * 0.6)
    c.stroke()
  }
}

function phone(w: number, h: number, color: ColorName, kind: Parameters<typeof screen>[0]) {
  const grp = new THREE.Group()
  grp.add(brickMesh(w, h, 1, color))
  const s = panel(w - 0.7, h - 1.4, screen(kind), { depth: 0.06, side: "#14212b" })
  s.position.set(0, h / 2 + 0.1, 0.52)
  grp.add(s)
  return grp
}

function reactNative(): SetModel {
  const group = new THREE.Group()
  const base = baseplate(-21, -11, 42, 24, "lightGray")
  base.box(-15, 0, -7, 30, 1, 14, "tan", true)
  // Floor arrows from each old app to the new one.
  base.box(-10, 0, 3, 4, 1, 1, "yellow", true)
  base.set(-6, 0, 2, "yellow", true)
  base.set(-6, 0, 4, "yellow", true)
  base.set(-6, 0, 3, "yellow", true)
  base.set(-5, 0, 3, "yellow", true)
  base.box(6, 0, 3, 4, 1, 1, "yellow", true)
  base.set(5, 0, 2, "yellow", true)
  base.set(5, 0, 4, "yellow", true)
  base.set(5, 0, 3, "yellow", true)
  base.set(4, 0, 3, "yellow", true)
  add(group, base, 0)

  put(group, phone(8, 14, "black", "signin"), 0, P, -3)
  put(group, phone(5.2, 9.4, "silver", "swift"), -13, P, -1, 0.38)
  put(group, phone(5.2, 9.4, "green", "java"), 13, P, -1, -0.38)
  sign(group, "SWIFT + OBJ-C", -13, P + 0.8, 4, { w: 6.6, h: 1.4, bg: "#ffffff", fg: "#1b2a34", border: "#1b2a34" }, 0.2)
  sign(group, "JAVA", 13, P + 0.8, 4, { w: 4.4, h: 1.4, bg: "#ffffff", fg: "#1b2a34", border: "#1b2a34" }, -0.2)
  sign(group, "ONE REACT NATIVE APP", 0, P + 0.8, 9.6, { w: 11, h: 1.4, bg: "#0055bf", fg: "#ffffff" })
  sign(group, "4× FASTER RELEASES", 13.5, P + 0.8, 9.2, { w: 9, h: 1.4, bg: "#f2cd37", fg: "#1b2a34" }, -0.2)
  fig(group, { ...KEN, gear: "lanyard", wave: true }, -6, 6.5, 0.3)
  return { group, view: { az: 0, el: 18, zoom: 0.86, lift: 2 } }
}

// ─── 6 · Azelify: direct the edit by talking to it ──────────────────────────────────────────────

function azelify(): SetModel {
  const group = new THREE.Group()
  const base = baseplate(-21, -13, 42, 26, "black")
  // The timeline as a film strip across the front.
  base.box(-18, 0, 8, 36, 1, 3, "black", true)
  for (let x = -18; x < 18; x += 2) {
    base.set(x, 0, 8, "white", true)
    base.set(x, 0, 10, "white", true)
  }
  let x0 = -18
  ;(
    [
      [6, "red"],
      [8, "azure"],
      [5, "yellow"],
      [7, "lime"],
      [5, "orange"],
      [5, "pink"],
    ] as [number, ColorName][]
  ).forEach(([w, c]) => {
    base.box(x0, 0, 9, w - 1, 1, 1, c, true)
    x0 += w
  })
  add(group, base, 0)

  const g = new Grid("brick")
  g.box(-19, 0, -13, 38, 11, 1, "brightGreen")
  for (const x of [-17, 16]) {
    g.box(x, 0, -9, 1, 8, 1, "darkGray")
    g.box(x - 1, 8, -10, 3, 2, 2, "darkGray")
    g.box(x - 1, 8, -8, 3, 2, 1, "led")
  }
  // Director's chair.
  g.box(11, 0, 4, 1, 2, 1, "brown")
  g.box(14, 0, 4, 1, 2, 1, "brown")
  g.box(11, 0, 6, 1, 2, 1, "brown")
  g.box(14, 0, 6, 1, 2, 1, "brown")
  g.box(11, 2, 4, 4, 1, 3, "red")
  g.box(11, 3, 6, 4, 2, 1, "red")
  add(group, g)

  // Camera on a tripod, aimed at the set.
  const rig = new THREE.Group()
  for (const a of [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3]) rig.add(rod("darkGray", 0.14, V(0, 6, 0), V(Math.cos(a) * 2.2, 0, Math.sin(a) * 2.2)))
  const body = brickMesh(3, 2.4, 5, "black")
  body.position.y = 6
  rig.add(body)
  const lens = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 2, 18), plastic("darkGray", { metalness: 0.5, roughness: 0.3 })))
  lens.rotation.x = Math.PI / 2
  lens.position.set(0, 7.2, -3.4)
  rig.add(lens)
  for (const z of [-1.2, 1.4]) {
    const reel = cast(new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.5, 20), plastic("darkGray")))
    reel.rotation.z = Math.PI / 2
    reel.position.set(0, 9.9, z)
    rig.add(reel)
  }
  put(group, rig, -10, P, 3, 0.45)

  const clapper = panel(5.4, 4.2, (c, W, H) => {
    c.fillStyle = "#14212b"
    c.fillRect(0, 0, W, H)
    for (let i = -1; i < 9; i++) {
      c.fillStyle = i % 2 ? "#ffffff" : "#14212b"
      c.beginPath()
      c.moveTo((i * W) / 8, 0)
      c.lineTo(((i + 1) * W) / 8, 0)
      c.lineTo(((i + 1.6) * W) / 8, H * 0.2)
      c.lineTo(((i + 0.6) * W) / 8, H * 0.2)
      c.fill()
    }
    c.fillStyle = "#ffffff"
    c.font = FONT(W * 0.12)
    c.fillText("AZELIFY", W * 0.08, H * 0.43)
    c.font = MONO(W * 0.06)
    c.fillText("SCENE 1   TAKE 1", W * 0.08, H * 0.62)
    c.fillText("DIRECTOR: YOU", W * 0.08, H * 0.8)
  })
  put(group, clapper, 2, P + 3.2, 3.2, -0.15)
  put(group, cast(new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.4, 0.4), plastic("darkGray"))), 2, P + 0.7, 3.2)

  const play = panel(7, 4.4, (c, W, H) => {
    c.fillStyle = "#0a1020"
    c.fillRect(0, 0, W, H)
    c.fillStyle = "#ffffff"
    c.beginPath()
    c.moveTo(W * 0.43, H * 0.3)
    c.lineTo(W * 0.6, H * 0.45)
    c.lineTo(W * 0.43, H * 0.6)
    c.fill()
    c.fillStyle = "#36aebf"
    c.fillRect(W * 0.08, H * 0.8, W * 0.55, H * 0.05)
    c.fillStyle = "#3d4752"
    c.fillRect(W * 0.63, H * 0.8, W * 0.29, H * 0.05)
  })
  put(group, play, 8, P + 6.4, -7, -0.2)
  put(group, cast(new THREE.Mesh(new THREE.BoxGeometry(0.5, 4.2, 0.5), plastic("darkGray"))), 8, P + 2.1, -7)

  const bubble = panel(
    7.6,
    3,
    (c, W, H) => {
      c.clearRect(0, 0, W, H)
      c.fillStyle = "#ffffff"
      c.beginPath()
      c.roundRect(4, 4, W - 8, H * 0.78, 28)
      c.fill()
      c.beginPath()
      c.moveTo(W * 0.62, H * 0.78)
      c.lineTo(W * 0.7, H)
      c.lineTo(W * 0.74, H * 0.78)
      c.fill()
      c.fillStyle = "#1b2a34"
      c.font = FONT(H * 0.22)
      c.textAlign = "center"
      c.fillText("“Cut to the close-up.”", W / 2, H * 0.47)
    },
    { depth: 0.02, side: "#ffffff" },
  )
  ;(bubble.material as THREE.MeshStandardMaterial[])[4].transparent = true
  put(group, bubble, 4.5, P + 8.6, 5.5, -0.15)
  const ken = fig(group, { ...KEN, gear: "cap" }, 8, 5, -0.6)
  const horn = cast(new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.6, 16, 1, true), plastic("yellow", { side: THREE.DoubleSide })))
  horn.rotation.x = -Math.PI / 2
  horn.position.set(0.2, 4.2, 1.2)
  ken.root.add(horn)
  return { group, view: { az: -10, el: 26, zoom: 0.88, lift: 1.5 } }
}

// ─── 7 · Two-Person Review: two keys open the vault ─────────────────────────────────────────────

function flagTexture(i: number) {
  const sets = [
    ["#c91a09", "#ffffff", "#0055bf"],
    ["#00852b", "#ffffff", "#c91a09"],
    ["#1b2a34", "#c91a09", "#f2cd37"],
    ["#0055bf", "#f2cd37", "#0055bf"],
    ["#c91a09", "#ffffff", "#c91a09"],
    ["#ffffff", "#00852b", "#fe8a18"],
  ]
  const s = sets[i % sets.length]
  const vertical = i % 2 === 0
  const c = document.createElement("canvas")
  c.width = 96
  c.height = 64
  const g = c.getContext("2d")!
  s.forEach((col, k) => {
    g.fillStyle = col
    if (vertical) g.fillRect(k * 32, 0, 32, 64)
    else g.fillRect(0, (k * 64) / 3, 96, 64 / 3 + 1)
  })
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function twoPerson(): SetModel {
  const group = new THREE.Group()
  add(group, baseplate(-21, -13, 42, 26, "lightGray", "yellow"), 0)
  const g = new Grid("brick")
  g.box(-19, 0, -13, 38, 10, 2, "darkGray")
  for (const x of [-11, 9]) {
    g.box(x, 0, -3, 3, 2, 3, "yellow")
    g.box(x, 1, -3, 3, 1, 3, "black")
    g.paint(x, 1, -3, 1, 1, 3, "yellow")
    g.paint(x + 2, 1, -3, 1, 1, 3, "yellow")
  }
  add(group, g)

  const metal = plastic("silver", { metalness: 0.75, roughness: 0.25 })
  const door = cast(new THREE.Mesh(new THREE.CylinderGeometry(5.4, 5.4, 1, 40), metal))
  door.rotation.x = Math.PI / 2
  put(group, door, 0, P + 6, -10.4)
  const ring = cast(new THREE.Mesh(new THREE.TorusGeometry(5.5, 0.35, 10, 48), plastic("darkGray", { metalness: 0.5 })))
  put(group, ring, 0, P + 6, -9.9)
  const wheel = cast(new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.22, 8, 28), plastic("darkGray", { metalness: 0.5 })))
  put(group, wheel, 0, P + 6, -9.6)
  for (let k = 0; k < 3; k++) {
    const bar = cast(new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.3, 0.3), plastic("darkGray")))
    bar.rotation.z = (k * Math.PI) / 3
    put(group, bar, 0, P + 6, -9.6)
  }
  for (let k = 0; k < 12; k++) {
    const a = (k * Math.PI) / 6
    put(group, cast(new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), plastic("darkGray"))), Math.cos(a) * 4.6, P + 6 + Math.sin(a) * 4.6, -9.85)
  }
  // Two keys, turned.
  for (const x of [-9.5, 10.5]) {
    const key = new THREE.Group()
    key.add(cast(new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.18, 8, 18), plastic("gold", { metalness: 0.6, roughness: 0.3 }))))
    const shaft = cast(new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.2, 0.25), plastic("gold", { metalness: 0.6 })))
    shaft.position.y = -1
    key.add(shaft)
    key.rotation.y = Math.PI / 2
    put(group, key, x, P + 2 * B + 1.4, -1.5)
  }
  const go = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), new THREE.MeshBasicMaterial({ color: 0x3dff7a, toneMapped: false }))
  put(group, go, 8, P + 10 * B + 1.1, -12)
  put(group, cast(new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), plastic("darkRed"))), 5.4, P + 10 * B + 1.1, -12)
  sign(group, "", -6, P + 10 * B + 1.5, -12, { w: 12, h: 3, bg: "#1b2a34", fg: "#3dff7a", lines: ["DEMO MODE", "UNLOCKED"], border: "#3dff7a" })
  // Thirteen flags along the wall.
  for (let i = 0; i < 13; i++) {
    const x = -18 + i * 3
    if (x > -12.5 && x < 10) continue
    put(group, rod("lightGray", 0.08, V(0, 0, 0), V(0, 3.2, 0)), x, P + 10 * B + 1.6, -11.6)
    const f = cast(new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.2), new THREE.MeshStandardMaterial({ map: flagTexture(i), side: THREE.DoubleSide })))
    put(group, f, x + 0.95, P + 10 * B + 2.6, -11.6)
  }
  sign(group, "13 COUNTRIES", 13.5, P + 0.8, 9.2, { w: 7.4, h: 1.4, bg: "#f2cd37", fg: "#1b2a34" }, -0.15)
  fig(group, { ...KEN, gear: "none" }, -9.5, -6, 0.35)
  fig(group, { torso: "red", legs: "black", hair: "brown", print: "OK", gear: "none" }, 10.5, -6, -0.35)
  return { group, view: { az: 0, el: 22, zoom: 0.86, lift: 2 } }
}

// ─── 8 · Alumni Lite: farewell mail in 27 languages ─────────────────────────────────────────────

function envelope(word: string) {
  return panel(
    3.6,
    2.4,
    (c, W, H) => {
      c.fillStyle = "#fffdf6"
      c.fillRect(0, 0, W, H)
      c.strokeStyle = "#c9c2b0"
      c.lineWidth = 5
      c.beginPath()
      c.moveTo(0, 0)
      c.lineTo(W / 2, H * 0.55)
      c.lineTo(W, 0)
      c.stroke()
      c.fillStyle = "#c91a09"
      c.fillRect(W * 0.78, H * 0.62, W * 0.14, H * 0.26)
      c.fillStyle = "#1b2a34"
      c.font = FONT(H * 0.3)
      c.textAlign = "left"
      c.fillText(word, W * 0.08, H * 0.86)
    },
    { depth: 0.06, side: "#fffdf6" },
  )
}

function alumni(): SetModel {
  const group = new THREE.Group()
  const base = baseplate(-21, -13, 42, 26, "green")
  base.box(-21, 0, 4, 42, 1, 6, "lightGray", true)
  add(group, base, 0)
  const g = new Grid("brick")
  // Mailbox.
  g.box(-14, 0, -2, 1, 2, 1, "darkGray")
  g.box(-10, 0, -2, 1, 2, 1, "darkGray")
  g.box(-15, 2, -3, 6, 4, 4, "blue")
  g.box(-14, 6, -3, 4, 1, 4, "blue")
  g.box(-14, 5, 0, 4, 1, 1, "black")
  // The gate, propped open.
  for (const x of [11, 19]) g.box(x, 0, -6, 1, 3, 1, "lime")
  g.box(12, 0, -6, 1, 2, 1, "lime")
  g.box(15, 0, -6, 4, 1, 1, "lime")
  g.box(15, 2, -6, 4, 1, 1, "lime")
  roundTree(g, -18, 0, -9, 2.6)
  roundTree(g, 19, 0, -11, 2.2, "green")
  add(group, g)

  // The globe, in plates.
  const globe = new Grid("plate")
  const r = 4.6
  const noise = (x: number, y: number, z: number) => Math.sin(x * 0.9) + Math.sin(y * 0.55 + z * 0.8) + Math.cos(z * 0.7 - x * 0.4)
  for (let x = -5; x <= 5; x++)
    for (let y = -12; y <= 12; y++)
      for (let z = -5; z <= 5; z++) {
        const d = Math.hypot(x + 0.5, (y + 0.5) * 0.4, z + 0.5)
        if (d > r || d < r - 1.4) continue
        globe.set(x, y + 12, z, noise(x, y * 0.4, z) > 0.7 ? "green" : "blue")
      }
  const gm = add(group, globe, 0)
  gm.position.set(5, P + 4.2, -4)
  put(group, cast(new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 4.6, 10), plastic("darkGray"))), 5.5, P + 2.3, -3.5)
  put(group, cast(new THREE.Mesh(new THREE.CylinderGeometry(2, 2.2, 0.6, 20), plastic("darkGray"))), 5.5, P + 0.3, -3.5)

  const words = ["Hello", "Hola", "Bonjour", "Hallo", "Ciao", "Olá", "Hej", "Merhaba"]
  words.forEach((w, i) => {
    const t = i / (words.length - 1)
    const e = envelope(w)
    put(group, e, -12 + t * 17, P + 9.5 + Math.sin(t * Math.PI) * 7 + (i % 2) * 1.1, -1 + Math.sin(i * 1.7) * 2, 0.35 - t * 0.5)
    e.rotation.z = Math.sin(i * 2.1) * 0.35
  })
  sign(group, "27 LANGUAGES", -15, P + 0.8, 5.2, { w: 7.6, h: 1.4, bg: "#ffffff", fg: "#0055bf", border: "#0055bf" })
  sign(group, "FEATURE GATE: ON", 15, P + 4.6, -5.4, { w: 8.4, h: 1.4, bg: "#bbe90b", fg: "#1b2a34" })

  fig(group, { ...KEN, gear: "none" }, -8.5, 2.5, 0.5)
  const leaver = fig(group, { torso: "orange", legs: "darkGray", hair: "brown", print: "★", gear: "none", wave: true }, 2, 7, 0.4)
  const bag = new THREE.Group()
  bag.add(cast(new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.5, 0.7), plastic("brown"))))
  const handle = cast(new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.08, 6, 12, Math.PI), plastic("black")))
  handle.position.y = 0.75
  bag.add(handle)
  bag.position.set(-1.6, 1.1, 0.2)
  leaver.root.add(bag)
  return { group, view: { az: 6, el: 22, zoom: 0.88, lift: 2.5 } }
}

export const SET_MODELS: Record<string, () => SetModel> = {
  platform,
  exva,
  sessions,
  federation,
  "react-native": reactNative,
  azelify,
  "two-person": twoPerson,
  alumni,
}
