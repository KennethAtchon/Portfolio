import * as THREE from "three"
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js"
import { printedSign } from "./print"
import { plastic } from "./build"
import { PALETTE, type ColorName } from "./palette"

// A minifigure about 4 bricks tall (5 studs), built from primitives, with swappable headgear.
// `ken: true` builds Kenneth himself: his skin tone, short textured black hair, beard and face, blue jeans
// and white sneakers, and an outfit from his own photos (the black puffer jacket, the beige tee).
export type Headgear = "beanie" | "cap" | "backpack" | "laptop" | "gradcap" | "lanyard" | "hardhat" | "helmet" | "headphones" | "none"
export type Outfit = "hoodie" | "puffer" | "tee" | "gown" | "spacesuit" | "vest"

export type MinifigOptions = {
  skin?: ColorName
  torso?: ColorName
  legs?: ColorName
  hair?: ColorName
  gear?: Headgear
  print?: string
  /** Kenneth's likeness. */
  ken?: boolean
  outfit?: Outfit
}

/** What Kenneth wears with each piece of gear. */
const KEN_OUTFIT: Record<Headgear, Outfit> = {
  none: "puffer",
  beanie: "puffer",
  headphones: "puffer",
  backpack: "hoodie",
  laptop: "tee",
  lanyard: "tee",
  cap: "tee",
  gradcap: "gown",
  hardhat: "vest",
  helmet: "spacesuit",
}

/** Kenneth, dressed for the given gear (or in the given outfit). */
export function kenFig(gear: Headgear = "none", outfit?: Outfit): MinifigOptions {
  return { ken: true, skin: "kenSkin", hair: "black", legs: "denim", torso: "puffer", gear, outfit, print: "</>" }
}

const hex = (c: ColorName) => `#${PALETTE[c].hex.toString(16).padStart(6, "0")}`

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeatY = 1) {
  const c = document.createElement("canvas")
  c.width = w
  c.height = h
  draw(c.getContext("2d")!)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  if (repeatY !== 1) {
    t.wrapT = THREE.RepeatWrapping
    t.repeat.set(1, repeatY)
  }
  return t
}

/** Deterministic random numbers, so every copy of the print is the same. */
function seeded(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

// ─── Generic prints ────────────────────────────────────────────────────────────────────────────────

function hoodieTexture(base: number, print: string) {
  return canvasTexture(128, 128, (g) => {
    g.fillStyle = `#${base.toString(16).padStart(6, "0")}`
    g.fillRect(0, 0, 128, 128)
    // Hoodie strings and pocket.
    g.strokeStyle = "rgba(255,255,255,0.85)"
    g.lineWidth = 3
    g.beginPath()
    g.moveTo(52, 6)
    g.lineTo(50, 34)
    g.moveTo(76, 6)
    g.lineTo(78, 34)
    g.stroke()
    g.strokeStyle = "rgba(0,0,0,0.25)"
    g.strokeRect(34, 92, 60, 28)
    g.fillStyle = "#ffffff"
    g.font = "bold 34px ui-monospace, Menlo, monospace"
    g.textAlign = "center"
    g.textBaseline = "middle"
    g.fillText(print, 64, 64)
  })
}

function faceTexture(skin: number) {
  return canvasTexture(256, 128, (g) => {
    g.fillStyle = `#${skin.toString(16).padStart(6, "0")}`
    g.fillRect(0, 0, 256, 128)
    // The face sits in the middle of the wrap (the front of the head).
    g.fillStyle = "#1b1b1b"
    g.beginPath()
    g.ellipse(112, 52, 6, 9, 0, 0, Math.PI * 2)
    g.ellipse(144, 52, 6, 9, 0, 0, Math.PI * 2)
    g.fill()
    g.strokeStyle = "#1b1b1b"
    g.lineWidth = 5
    g.lineCap = "round"
    g.beginPath()
    g.arc(128, 66, 20, Math.PI * 0.18, Math.PI * 0.82)
    g.stroke()
    g.beginPath()
    g.moveTo(104, 36)
    g.lineTo(118, 34)
    g.moveTo(138, 34)
    g.lineTo(152, 36)
    g.stroke()
  })
}

// ─── Kenneth ─────────────────────────────────────────────────────────────────────────────────────────
// The head is a cylinder (r 0.62, 1 tall, from y 0.2 to 1.2 in head space). Its face print wraps all the
// way round: 2048 px is the full circle, so the front is x = 1024 and 512 px is the head's height.

const HAIR_C = 0.85
const HAIR_R = 0.7
const HAIR_INK = "#15100d"

/** Where the hairline sits (height above the hair's centre) at an angle from the front, in radians. */
function hairline(a: number) {
  const pts: [number, number][] = [
    [0, 0.19],
    [0.5, 0.18],
    [0.66, 0.06],
    [1.02, 0.02],
    [1.12, -0.24],
    [1.34, -0.24],
    [1.44, -0.07],
    [1.86, -0.07],
    [2.35, -0.3],
    [Math.PI, -0.32],
  ]
  const x = Math.min(Math.PI, Math.abs(a))
  for (let i = 1; i < pts.length; i++) {
    const [x1, y1] = pts[i]
    const [x0, y0] = pts[i - 1]
    if (x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0)
  }
  return pts[pts.length - 1][1]
}

let kenFace: THREE.CanvasTexture | null = null
function kenFaceTexture() {
  if (kenFace) return kenFace
  kenFace = canvasTexture(2048, 512, (g) => {
    const cx = 1024
    const skin = hex("kenSkin")
    const shade = "#4a2f21"
    const ink = "#130c09"
    const beard = "#1a120e"
    const r = seeded(7)
    g.fillStyle = skin
    g.fillRect(0, 0, 2048, 512)

    // Hair colour behind the hair piece, following the hairline all the way round.
    const hairArea = new Path2D()
    hairArea.moveTo(0, 0)
    for (let x = 0; x <= 2048; x += 8) {
      const a = ((x - cx) / 2048) * Math.PI * 2
      hairArea.lineTo(x, Math.max(0, (1.2 - (HAIR_C + hairline(a))) * 512 + 6))
    }
    hairArea.lineTo(2048, 0)
    hairArea.closePath()
    g.fillStyle = HAIR_INK
    g.fill(hairArea)

    // Ears, on the sides of the head.
    for (const s of [-1, 1]) {
      const x = cx + s * 512
      g.fillStyle = "#5c3b29"
      g.beginPath()
      g.ellipse(x, 262, 34, 62, 0, 0, Math.PI * 2)
      g.fill()
      g.strokeStyle = shade
      g.lineWidth = 6
      g.beginPath()
      g.ellipse(x + s * 4, 262, 18, 40, 0, -Math.PI * 0.5, Math.PI * 0.6)
      g.stroke()
    }

    // Beard: sideburns down the jaw, round the chin, and a thin moustache.
    const side = (s: number): [number, number][] => [
      [s * 448, 286],
      [s * 372, 286],
      [s * 362, 352],
      [s * 318, 408],
      [s * 236, 440],
      [s * 150, 432],
      [s * 96, 404],
      [s * 80, 376],
      [s * 78, 340],
      [s * 64, 322],
      [s * 28, 314],
    ]
    const left = side(-1)
    const right = side(1).reverse()
    const beardArea = new Path2D()
    beardArea.moveTo(cx - 470, 512)
    beardArea.lineTo(cx - 470, 286)
    for (const [x, y] of left) beardArea.lineTo(cx + x, y)
    beardArea.quadraticCurveTo(cx, 310, cx + 28, 314)
    for (const [x, y] of right) beardArea.lineTo(cx + x, y)
    beardArea.lineTo(cx + 470, 286)
    beardArea.lineTo(cx + 470, 512)
    beardArea.closePath()
    g.fillStyle = beard
    g.fill(beardArea)
    // A soft, hairy edge where the beard meets the cheeks, and stubble above it.
    g.lineCap = "round"
    for (const pts of [left, right]) {
      for (let i = 0; i < pts.length - 1; i++) {
        const [x0, y0] = pts[i]
        const [x1, y1] = pts[i + 1]
        const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 3)
        for (let k = 0; k < n; k++) {
          const t = k / n
          const x = cx + x0 + (x1 - x0) * t
          const y = y0 + (y1 - y0) * t
          g.strokeStyle = `rgba(26,18,14,${0.5 + r() * 0.5})`
          g.lineWidth = 1.5 + r() * 2
          g.beginPath()
          g.moveTo(x, y + 4)
          g.lineTo(x + (r() - 0.5) * 8, y - 4 - r() * 9)
          g.stroke()
        }
      }
    }
    for (let i = 0; i < 900; i++) {
      const x = cx + (r() - 0.5) * 760
      const y = 300 + r() * 150
      const dx = Math.abs(x - cx)
      if (dx < 90 || y < 300 + dx * 0.05) continue
      g.fillStyle = `rgba(26,18,14,${0.12 + r() * 0.16})`
      g.fillRect(x, y, 2, 2)
    }
    // Curl texture inside the beard and the hair only.
    for (const area of [beardArea, hairArea]) {
      g.save()
      g.clip(area)
      for (let i = 0; i < 2600; i++) {
        g.fillStyle = r() < 0.5 ? "rgba(70,52,40,0.35)" : "rgba(0,0,0,0.35)"
        g.beginPath()
        g.arc(r() * 2048, r() * 512, 1.2 + r() * 1.6, 0, Math.PI * 2)
        g.fill()
      }
      g.restore()
    }

    // Nose: broad, with soft wings and nostrils.
    const glow = g.createLinearGradient(cx - 16, 0, cx + 16, 0)
    glow.addColorStop(0, "rgba(255,214,180,0)")
    glow.addColorStop(0.5, "rgba(255,214,180,0.12)")
    glow.addColorStop(1, "rgba(255,214,180,0)")
    g.fillStyle = glow
    g.fillRect(cx - 16, 206, 32, 70)
    g.strokeStyle = shade
    g.lineWidth = 5
    for (const s of [-1, 1]) {
      g.beginPath()
      g.arc(cx + s * 36, 280, 15, s < 0 ? Math.PI * 0.55 : -Math.PI * 0.45, s < 0 ? Math.PI * 1.45 : Math.PI * 0.45)
      g.stroke()
      g.fillStyle = "#2a1a12"
      g.beginPath()
      g.ellipse(cx + s * 22, 290, 11, 6, s * 0.35, 0, Math.PI * 2)
      g.fill()
    }
    g.fillStyle = "rgba(255,214,180,0.16)"
    g.beginPath()
    g.ellipse(cx, 270, 12, 8, 0, 0, Math.PI * 2)
    g.fill()

    // Bold pad-printed details remain legible when the whole face is a dozen pixels high.
    g.lineJoin = "round"
    g.fillStyle = "#fff5df"
    g.strokeStyle = ink
    g.lineWidth = 10
    g.beginPath()
    g.moveTo(cx - 80, 338)
    g.bezierCurveTo(cx - 36, 357, cx + 37, 357, cx + 83, 332)
    g.bezierCurveTo(cx + 50, 409, cx - 49, 411, cx - 80, 338)
    g.fill()
    g.stroke()
    for (const side of [-1, 1]) {
      const x = cx + side * 109
      const eye = (dx: number, dy: number, rx: number, ry: number, col: string) => {
        g.fillStyle = col
        g.beginPath()
        g.ellipse(x + dx, 223 + dy, rx, ry, 0, 0, Math.PI * 2)
        g.fill()
      }
      eye(0, 0, 34, 40, "#24150f")
      eye(0, -1, 30, 36, "#0c0909")
      eye(-9, -14, 11, 12, "#fffdf6")
      eye(11, 12, 4, 5, "#c6905a")
      g.strokeStyle = ink
      g.lineWidth = 17
      g.beginPath()
      g.moveTo(x - side * 44, 157)
      g.quadraticCurveTo(x, side === 1 ? 124 : 134, x + side * 44, 151)
      g.stroke()
    }
  })
  return kenFace
}

const textures = new Map<string, THREE.CanvasTexture>()
function cached(key: string, make: () => THREE.CanvasTexture) {
  let t = textures.get(key)
  if (!t) textures.set(key, (t = make()))
  return t
}

/** Quilted channels of a puffer jacket: puffy bands with dark seams. */
function quilt(g: CanvasRenderingContext2D, w: number, h: number, band: number) {
  for (let y = 0; y < h; y += band) {
    const gr = g.createLinearGradient(0, y, 0, y + band)
    gr.addColorStop(0, "#0d0f11")
    gr.addColorStop(0.18, "#24292e")
    gr.addColorStop(0.45, "#30363c")
    gr.addColorStop(0.85, "#1a1d21")
    gr.addColorStop(1, "#0d0f11")
    g.fillStyle = gr
    g.fillRect(0, y, w, band)
  }
}

function pufferFront() {
  return canvasTexture(256, 256, (g) => {
    quilt(g, 256, 256, 32)
    // Stand-up collar, with the beige collar of the shirt underneath.
    g.fillStyle = "#16191c"
    g.fillRect(0, 0, 256, 20)
    g.fillStyle = hex("beige")
    g.beginPath()
    g.moveTo(92, 0)
    g.lineTo(164, 0)
    g.lineTo(128, 52)
    g.fill()
    g.strokeStyle = "#a8957a"
    g.lineWidth = 4
    g.beginPath()
    g.moveTo(96, 0)
    g.lineTo(122, 34)
    g.moveTo(160, 0)
    g.lineTo(134, 34)
    g.stroke()
    // Zip and pull.
    g.fillStyle = "#4c5157"
    g.fillRect(126, 48, 4, 208)
    g.fillStyle = "#9aa0a6"
    g.fillRect(123, 56, 10, 16)
    // Pocket welts.
    g.strokeStyle = "#0a0b0d"
    g.lineWidth = 4
    g.beginPath()
    g.moveTo(30, 170)
    g.lineTo(52, 222)
    g.moveTo(226, 170)
    g.lineTo(204, 222)
    g.stroke()
  })
}

function drawTee(g: CanvasRenderingContext2D) {
  {
    g.fillStyle = hex("beige")
    g.fillRect(0, 0, 256, 256)
    g.fillStyle = hex("kenSkin")
    g.beginPath()
    g.ellipse(128, 0, 44, 30, 0, 0, Math.PI * 2)
    g.fill()
    g.strokeStyle = "#b5a288"
    g.lineWidth = 7
    g.beginPath()
    g.ellipse(128, 0, 46, 32, 0, 0, Math.PI)
    g.stroke()
    // A few soft folds.
    g.strokeStyle = "rgba(90,70,50,0.12)"
    g.lineWidth = 10
    g.lineCap = "round"
    g.beginPath()
    g.moveTo(60, 120)
    g.quadraticCurveTo(100, 150, 110, 220)
    g.moveTo(200, 110)
    g.quadraticCurveTo(170, 170, 176, 230)
    g.stroke()
  }
}

const teeFront = () => canvasTexture(256, 256, drawTee)

function vestFront() {
  return canvasTexture(256, 256, (g) => {
    drawTee(g)
    g.fillStyle = "#fe8a18"
    for (const x of [0, 156]) g.fillRect(x, 24, 100, 232)
    g.fillStyle = "#e0e4e8"
    for (const y of [150, 196]) {
      g.fillRect(0, y, 100, 14)
      g.fillRect(156, y, 100, 14)
    }
  })
}

function gownFront() {
  return canvasTexture(256, 256, (g) => {
    g.fillStyle = "#111417"
    g.fillRect(0, 0, 256, 256)
    g.fillStyle = "#ffffff"
    g.beginPath()
    g.moveTo(100, 0)
    g.lineTo(156, 0)
    g.lineTo(128, 40)
    g.fill()
    // The gold stole.
    g.fillStyle = "#cfb991"
    g.beginPath()
    g.moveTo(84, 0)
    g.lineTo(104, 0)
    g.lineTo(104, 256)
    g.lineTo(80, 256)
    g.moveTo(152, 0)
    g.lineTo(172, 0)
    g.lineTo(176, 256)
    g.lineTo(152, 256)
    g.fill()
  })
}

function spaceFront() {
  return canvasTexture(256, 256, (g) => {
    g.fillStyle = "#eef0f2"
    g.fillRect(0, 0, 256, 256)
    g.fillStyle = "#9aa3ab"
    g.fillRect(72, 70, 112, 70)
    const cols = ["#c91a09", "#f2cd37", "#0055bf", "#4b9f4a"]
    cols.forEach((c, i) => {
      g.fillStyle = c
      g.fillRect(84 + i * 24, 88, 14, 14)
    })
    g.fillStyle = "#1b2a34"
    g.fillRect(84, 114, 86, 12)
  })
}

/** Sleeve texture: `top` is the share of the arm covered by fabric (the rest is skin). */
function sleeve(fabric: string, top: number, quilted = false) {
  return canvasTexture(64, 128, (g) => {
    g.fillStyle = hex("kenSkin")
    g.fillRect(0, 0, 64, 128)
    const h = Math.round(128 * top)
    if (quilted) {
      g.save()
      g.beginPath()
      g.rect(0, 0, 64, h)
      g.clip()
      quilt(g, 64, h, 22)
      g.restore()
    } else {
      g.fillStyle = fabric
      g.fillRect(0, 0, 64, h)
    }
    if (top < 1) {
      g.fillStyle = "rgba(0,0,0,0.18)"
      g.fillRect(0, h - 6, 64, 6)
    }
  })
}

function sideQuilt() {
  return canvasTexture(128, 128, (g) => quilt(g, 128, 128, 16))
}

const kenMat = (map: THREE.Texture, roughness = 0.5) => new THREE.MeshStandardMaterial({ map, roughness, envMapIntensity: 0.5 })

/** Torso faces (+x, -x, +y, -y, front, back) and the arm material for an outfit. */
function outfitMaterials(outfit: Outfit, print: string): { faces: THREE.Material[]; arm: THREE.Material } {
  switch (outfit) {
    case "puffer": {
      const side = kenMat(cached("puffer-side", sideQuilt), 0.38)
      const top = plastic("puffer", { roughness: 0.4 })
      return { faces: [side, side, top, top, kenMat(cached("puffer-front", pufferFront), 0.38), side], arm: kenMat(cached("puffer-arm", () => sleeve("#1d2126", 1, true)), 0.38) }
    }
    case "tee":
    case "vest": {
      const plain = plastic(outfit === "vest" ? "orange" : "beige", { roughness: 0.6 })
      const front = kenMat(cached(outfit, outfit === "vest" ? vestFront : teeFront), 0.6)
      return { faces: [plain, plain, plain, plain, front, plain], arm: kenMat(cached("tee-arm", () => sleeve(hex("beige"), 0.42)), 0.6) }
    }
    case "gown": {
      const plain = plastic("black", { roughness: 0.6 })
      return { faces: [plain, plain, plain, plain, kenMat(cached("gown", gownFront), 0.6), plain], arm: plain }
    }
    case "spacesuit": {
      const plain = plastic("white")
      return { faces: [plain, plain, plain, plain, kenMat(cached("space", spaceFront), 0.4), plain], arm: plain }
    }
    case "hoodie": {
      const plain = plastic("darkBlue")
      return { faces: [plain, plain, plain, plain, kenMat(cached(`hoodie-${print}`, () => hoodieTexture(PALETTE.darkBlue.hex, print)), 0.4), plain], arm: plain }
    }
  }
}

let hairGeo: THREE.BufferGeometry | null = null
/**
 * Short, tightly curled hair with a sharp line-up at the front: a cap that hugs the head (straight sides,
 * a low rounded top), trimmed to the hairline, then covered in tiny curls. One merged geometry.
 */
function kenHairGeometry() {
  if (hairGeo) return hairGeo
  const profile = [
    [0.652, 0.5],
    [0.652, 1.2],
    [0.64, 1.27],
    [0.6, 1.33],
    [0.5, 1.385],
    [0.32, 1.415],
    [0, 1.425],
  ].map(([r, y]) => new THREE.Vector2(r, y))
  const base = new THREE.LatheGeometry(profile, 72)
  const p = base.attributes.position
  for (let i = 0; i < p.count; i++) {
    const h = HAIR_C + hairline(Math.atan2(p.getX(i), p.getZ(i)))
    if (p.getY(i) < h) p.setY(i, h)
  }
  base.computeVertexNormals()
  const parts: THREE.BufferGeometry[] = [base.toNonIndexed()]
  const curl = new THREE.IcosahedronGeometry(1, 0)
  const curve = new THREE.CatmullRomCurve3(profile.map((q) => new THREE.Vector3(q.x, q.y, 0)))
  const r = seeded(11)
  const at = new THREE.Vector3()
  let made = 0
  for (let i = 0; i < 6000 && made < 520; i++) {
    const a = (r() - 0.5) * Math.PI * 2
    curve.getPoint(r() * 0.97, at)
    // Curls on top; the sides and sideburns stay a smooth, short fade.
    if (at.y < Math.max(0.98, HAIR_C + hairline(a) + 0.06)) continue
    const rad = at.x + 0.008
    const s = 0.028 + r() * 0.022
    parts.push(curl.clone().scale(s, s, s).translate(Math.sin(a) * rad, at.y, Math.cos(a) * rad))
    made++
  }
  hairGeo = mergeGeometries(parts)!
  return hairGeo
}

export class Minifig {
  readonly root = new THREE.Group()
  private rig = new THREE.Group()
  private legL = new THREE.Group()
  private legR = new THREE.Group()
  private armL = new THREE.Group()
  private armR = new THREE.Group()
  private handR!: THREE.Mesh
  private head = new THREE.Group()
  /** Hats and headphones go here; on Kenneth it is a touch bigger, to clear his hair. */
  private hat = new THREE.Group()
  private phase = Math.random() * 10
  private ken: boolean
  waving = false

  constructor(opts: MinifigOptions = {}) {
    this.root.add(this.rig)
    const { skin = "yellow", torso = "darkBlue", legs = "sandBlue", hair = "black", gear = "none", print = "</>", ken = false } = opts
    this.ken = ken
    const skinM = plastic(skin)
    const legM = ken ? plastic(legs, { roughness: 0.62 }) : plastic(legs)
    const torsoBase = PALETTE[torso].hex
    const torsoM = plastic(torso)
    const cast = (m: THREE.Mesh) => {
      m.castShadow = true
      m.receiveShadow = true
      return m
    }

    // Legs pivot at the hips (y = 1.55).
    const legGeo = new THREE.BoxGeometry(0.95, 1.5, 1.05)
    legGeo.translate(0, -0.75, 0)
    const footGeo = new THREE.BoxGeometry(0.95, 0.3, 1.25)
    footGeo.translate(0, -1.35, 0.1)
    // White sneakers with a grey sole.
    const shoeGeo = new THREE.BoxGeometry(1.0, 0.34, 1.32)
    shoeGeo.translate(0, -1.31, 0.12)
    const soleGeo = new THREE.BoxGeometry(1.02, 0.1, 1.36)
    soleGeo.translate(0, -1.47, 0.12)
    const shoeM = plastic("white", { roughness: 0.5 })
    const soleM = plastic("lightGray")
    for (const [leg, x] of [
      [this.legL, -0.5],
      [this.legR, 0.5],
    ] as const) {
      leg.position.set(x, 1.55, 0)
      if (ken) {
        const thigh = new THREE.BoxGeometry(0.95, 1.2, 1.05)
        thigh.translate(0, -0.6, 0)
        leg.add(cast(new THREE.Mesh(thigh, legM)), cast(new THREE.Mesh(shoeGeo, shoeM)), cast(new THREE.Mesh(soleGeo, soleM)))
      } else leg.add(cast(new THREE.Mesh(legGeo, legM)), cast(new THREE.Mesh(footGeo, legM)))
      this.rig.add(leg)
    }
    const hips = cast(new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.4, 1.0), legM))
    hips.position.y = 1.75
    this.rig.add(hips)

    // Torso: a box with the top pinched in.
    const tg = new THREE.BoxGeometry(1.95, 1.55, 1.0)
    const p = tg.attributes.position
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setX(i, p.getX(i) * 0.74)
    tg.computeVertexNormals()
    let faces: THREE.Material[]
    let armM: THREE.Material = torsoM
    if (ken) {
      const o = outfitMaterials(opts.outfit ?? KEN_OUTFIT[gear], print)
      faces = o.faces
      armM = o.arm
    } else {
      const front = new THREE.MeshStandardMaterial({ map: hoodieTexture(torsoBase, print), roughness: 0.4 })
      faces = [torsoM, torsoM, torsoM, torsoM, front, torsoM]
    }
    const body = cast(new THREE.Mesh(tg, faces))
    body.position.y = 1.95 + 0.775
    this.rig.add(body)

    // Arms pivot at the shoulders.
    const armGeo = new THREE.CylinderGeometry(0.26, 0.3, 1.25, 12)
    armGeo.translate(0, -0.55, 0)
    const handGeo = new THREE.TorusGeometry(0.22, 0.1, 6, 10, Math.PI * 1.5)
    for (const [arm, s] of [
      [this.armL, -1],
      [this.armR, 1],
    ] as const) {
      arm.position.set(s * 0.95, 3.25, 0)
      const a = cast(new THREE.Mesh(armGeo, armM))
      a.rotation.z = s * 0.18
      const hand = cast(new THREE.Mesh(handGeo, skinM))
      hand.position.set(s * 0.22, -1.3, 0.12)
      hand.rotation.set(Math.PI / 2, 0, Math.PI * 0.25)
      if (s === 1) this.handR = hand
      arm.add(a, hand)
      this.rig.add(arm)
    }

    // Head with a printed face and the top stud.
    this.head.position.y = 3.5
    const neck = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.2, 10), skinM))
    neck.position.y = 0.1
    const faceM = new THREE.MeshStandardMaterial({ map: ken ? kenFaceTexture() : faceTexture(PALETTE[skin].hex), roughness: ken ? 0.61 : 0.35 })
    const headGeo = new THREE.CylinderGeometry(0.62, 0.62, 1.0, ken ? 40 : 24)
    headGeo.rotateY(Math.PI)
    const head = cast(new THREE.Mesh(headGeo, [faceM, skinM, skinM]))
    head.position.y = 0.7
    const stud = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.2, 12), skinM))
    stud.position.y = 1.28
    this.head.add(neck, head, stud, this.hat)
    if (ken) {
      // A little beard below the chin, so it reads in silhouette too.
      const chin = cast(new THREE.Mesh(new THREE.SphereGeometry(1, 20, 10), new THREE.MeshStandardMaterial({ color: 0x1a120e, roughness: 0.8 })))
      chin.scale.set(0.42, 0.13, 0.3)
      chin.position.set(0, 0.21, 0.36)
      this.head.add(chin)
      this.hat.scale.setScalar(1.08)
    }
    this.rig.add(this.head)

    this.addGear(gear, hair)
  }

  private addGear(gear: Headgear, hair: ColorName) {
    const hairM = plastic(hair)
    const add = (parent: THREE.Object3D, m: THREE.Mesh, x = 0, y = 0, z = 0) => {
      m.position.set(x, y, z)
      m.castShadow = true
      parent.add(m)
      return m
    }
    const hairCap = () => {
      if (this.ken) {
        const m = new THREE.MeshStandardMaterial({ color: 0x0e0b09, roughness: 0.9, envMapIntensity: 0.25 })
        return add(this.head, new THREE.Mesh(kenHairGeometry(), m))
      }
      return add(this.head, new THREE.Mesh(new THREE.SphereGeometry(0.7, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), hairM), 0, 0.95)
    }
    // Kenneth's hair shows under hats too.
    const under = () => {
      if (this.ken) hairCap()
    }

    switch (gear) {
      case "beanie": {
        under()
        const m = plastic("red")
        add(this.hat, new THREE.Mesh(new THREE.SphereGeometry(0.72, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), m), 0, 1.0)
        add(this.hat, new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.74, 0.28, 20), plastic("white")), 0, 1.05)
        add(this.hat, new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 8), plastic("white")), 0, 1.78)
        break
      }
      case "cap": {
        under()
        const m = plastic("blue")
        add(this.hat, new THREE.Mesh(new THREE.SphereGeometry(0.7, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), m), 0, 0.98)
        add(this.hat, new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.08, 0.7), m), 0, 1.02, 0.75)
        break
      }
      case "gradcap": {
        hairCap()
        const m = plastic("black")
        add(this.hat, new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.35, 20), m), 0, 1.3)
        const board = add(this.hat, new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.1, 1.7), m), 0, 1.5)
        board.rotation.y = Math.PI / 4
        const tassel = add(this.hat, new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.7, 6), plastic("yellow")), 0.65, 1.15, 0.2)
        tassel.rotation.z = 0.1
        break
      }
      case "hardhat": {
        under()
        const m = plastic("yellow")
        add(this.hat, new THREE.Mesh(new THREE.SphereGeometry(0.72, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), m), 0, 1.0)
        add(this.hat, new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.08, 24), m), 0, 1.02)
        add(this.hat, new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 1.3), m), 0, 1.68)
        break
      }
      case "helmet": {
        const shell = new THREE.Mesh(new THREE.SphereGeometry(1.0, 24, 16), plastic("white"))
        add(this.hat, shell, 0, 0.75)
        const visor = new THREE.Mesh(
          new THREE.SphereGeometry(1.02, 24, 16, -Math.PI * 0.3, Math.PI * 0.6, Math.PI * 0.3, Math.PI * 0.35),
          new THREE.MeshStandardMaterial({ color: 0xffb547, metalness: 0.9, roughness: 0.08 }),
        )
        visor.rotation.y = Math.PI / 2
        add(this.hat, visor, 0, 0.75)
        const pack = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.6, 0.6), plastic("white"))
        add(this.rig, pack, 0, 2.7, -0.8)
        break
      }
      case "backpack": {
        hairCap()
        add(this.rig, new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, 0.6), plastic("red")), 0, 2.7, -0.8)
        break
      }
      case "lanyard": {
        hairCap()
        const path = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.42, 3.5, 0.07),
          new THREE.Vector3(-0.39, 3.44, 0.545),
          new THREE.Vector3(0, 2.76, 0.56),
          new THREE.Vector3(0.39, 3.44, 0.545),
          new THREE.Vector3(0.42, 3.5, 0.07),
        ])
        const strap = new THREE.Mesh(new THREE.TubeGeometry(path, 30, 0.04, 6, false), plastic("darkBlue"))
        this.rig.add(strap)
        add(this.rig, printedSign("KA", { w: 0.57, h: 0.51, depth: 0.065, bg: "#fff4db", fg: "#14304c" }), 0, 2.53, 0.56)
        add(this.rig, new THREE.Mesh(new THREE.BoxGeometry(0.57, 0.1, 0.07), plastic("orange")), 0, 2.26, 0.56)
        break
      }
      case "laptop": {
        hairCap()
        const lap = new THREE.Group()
        const base = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.1, 1.1), plastic("silver"))
        const lid = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.05, 0.08), plastic("silver"))
        lid.position.set(0, 0.5, -0.55)
        lid.rotation.x = -0.25
        const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.85), new THREE.MeshBasicMaterial({ color: 0x7fd3ff }))
        screen.position.set(0, 0.5, -0.5)
        screen.rotation.x = -0.25
        lap.add(base, lid, screen)
        lap.position.set(0, 2.15, 1.25)
        this.rig.add(lap)
        break
      }
      case "headphones": {
        hairCap()
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.09, 8, 24, Math.PI), plastic("black"))
        add(this.hat, band, 0, 0.78)
        for (const sx of [-1, 1]) {
          const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.3, 16), plastic("red"))
          cup.rotation.z = Math.PI / 2
          add(this.hat, cup, sx * 0.72, 0.72)
        }
        if (this.ken) this.hat.scale.setScalar(1.14)
        break
      }
      case "none":
        hairCap()
        break
    }
  }

  /** Curl the arm around an upright cup. Return the grip in world space. */
  reachForCup(reach: number, lift: number, grip: THREE.Vector3) {
    this.armR.rotation.x += (-1.456 - 0.48 * lift - this.armR.rotation.x) * reach
    this.armR.rotation.z *= 1 - reach
    this.head.rotation.y = this.head.rotation.y * (1 - reach) + 0.26 * (1 - lift) * reach
    this.handR.rotation.x = Math.PI / 2
    this.handR.scale.setScalar(1)
    this.head.rotation.x = 0.2 * reach * (1 - lift)
    // Keep the open claw horizontal as the raised arm pivots.
    this.handR.rotation.x = Math.PI / 2 - this.armR.rotation.x * reach
    this.handR.scale.setScalar(1 + 0.48 * reach)
    this.armR.localToWorld(grip.set(0.22, -1.3, 0.12))
  }

  /** Advance the idle / walk / wave animation. `walk` is 0 (still) to 1 (full stride). */
  update(dt: number, walk = 0, stridePhase?: number) {
    this.phase += dt * (walk > 0.01 ? 9 : 1.6)
    const s = Math.sin(stridePhase ?? this.phase)
    const stride = 0.6 * walk
    this.legL.rotation.x = s * stride
    this.legR.rotation.x = -s * stride
    this.armL.rotation.x = -s * stride * 0.8
    if (this.waving && walk < 0.05) {
      this.armR.rotation.x = -Math.PI * 0.85
      this.armR.rotation.z = 0.35 + Math.sin(this.phase * 3.2) * 0.35
    } else {
      this.armR.rotation.x = s * stride * 0.8
      this.armR.rotation.z *= 0.9
    }
    this.handR.rotation.x = Math.PI / 2
    this.handR.scale.setScalar(1)
    this.head.rotation.x = 0
    this.head.rotation.y = walk > 0.05 ? 0 : Math.sin(this.phase * 0.5) * 0.35
    this.rig.position.y = walk > 0.05 ? Math.abs(Math.cos(stridePhase ?? this.phase)) * 0.12 : 0
  }
}
