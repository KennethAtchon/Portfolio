import * as THREE from "three"
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js"
import { mergeGeometries, toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js"
import { molded } from "./build"
import { PALETTE } from "./palette"

// Kenneth's own parts: a rounded head with a printed face, molded bubble curls, a maroon tank top, bare
// bent arms with clip hands, and a phone. minifig.ts puts them together and moves them.
//
// Head space: y = 0.2 is the chin, +z is the front, and the head's radius is HEAD_R.

const HEAD_R = 0.62
const HEAD_H = 1.15
const CHIN = 0.2
const INK = "#0f0b09"

export type KenOutfit = "tank" | "vest" | "gown" | "spacesuit"

const css = (c: keyof typeof PALETTE) => `#${PALETTE[c].hex.toString(16).padStart(6, "0")}`

function memo<T>(make: () => T) {
  let v: T | null = null
  return () => (v ??= make())
}

function print(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas")
  c.width = w
  c.height = h
  draw(c.getContext("2d")!)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

// ─── Head ────────────────────────────────────────────────────────────────────────────────────────────

/** A minifig head: straight sides with softly rounded top and bottom edges. The print wraps all the way round. */
export const headGeometry = memo(() => {
  const pts = [new THREE.Vector2(0, 0)]
  const corner = (cx: number, cy: number, r: number, from: number, to: number) => {
    for (let i = 0; i <= 8; i++) {
      const a = from + ((to - from) * i) / 8
      pts.push(new THREE.Vector2(cx + Math.cos(a) * r, cy + Math.sin(a) * r))
    }
  }
  corner(HEAD_R - 0.19, 0.19, 0.19, -Math.PI / 2, 0)
  corner(HEAD_R - 0.16, HEAD_H - 0.16, 0.16, 0, Math.PI / 2)
  pts.push(new THREE.Vector2(0, HEAD_H))
  const g = new THREE.LatheGeometry(pts, 48, Math.PI)
  const p = g.attributes.position
  const uv = g.attributes.uv
  // Print by height, so the face looks the same from the front whatever the corners do.
  for (let i = 0; i < p.count; i++) uv.setY(i, p.getY(i) / HEAD_H)
  g.translate(0, CHIN, 0)
  return g
})

/** The face, in studs: x from the centre line as seen from the front, y up from the chin. */
const faceTexture = memo(() => {
  const W = 2048
  const ppu = W / (Math.PI * 2 * HEAD_R)
  const H = Math.round(HEAD_H * ppu)
  return print(W, H, (g) => {
    const X = (x: number) => W / 2 + Math.asin(THREE.MathUtils.clamp(x / HEAD_R, -1, 1)) * HEAD_R * ppu
    const Y = (y: number) => H - y * ppu
    type P = [number, number]
    /** A closed or open path through points; three pairs in one entry make a Bézier curve. */
    const path = (s: number, ...steps: (P | [P, P, P])[]) => {
      g.beginPath()
      steps.forEach((st, i) => {
        if (Array.isArray(st[0])) {
          const [a, b, c] = st as [P, P, P]
          g.bezierCurveTo(X(a[0] * s), Y(a[1]), X(b[0] * s), Y(b[1]), X(c[0] * s), Y(c[1]))
        } else {
          const [x, y] = st as P
          if (i) g.lineTo(X(x * s), Y(y))
          else g.moveTo(X(x * s), Y(y))
        }
      })
    }
    g.fillStyle = css("kenSkin")
    g.fillRect(0, 0, W, H)
    g.lineCap = g.lineJoin = "round"

    for (const s of [-1, 1]) {
      // Cheekbones: one thin line each side.
      g.strokeStyle = "rgba(58,26,14,0.62)"
      g.lineWidth = 6
      path(s, [0.468, 0.53], [[0.462, 0.45], [0.42, 0.42], [0.402, 0.375]], [[0.386, 0.33], [0.386, 0.29], [0.383, 0.25]])
      g.stroke()

      g.fillStyle = g.strokeStyle = INK
      g.lineWidth = 6
      // Eyebrows: thick and blunt by the nose, tapering to a point.
      path(s, [0.084, 0.794], [[0.15, 0.806], [0.24, 0.812], [0.29, 0.79]], [[0.34, 0.768], [0.366, 0.728], [0.386, 0.694]], [[0.35, 0.722], [0.3, 0.742], [0.24, 0.744]], [[0.18, 0.745], [0.12, 0.738], [0.084, 0.733]])
      g.closePath()
      g.fill()
      g.stroke()

      // Eyes: a dark oval under a lid that flicks out at both ends, with one round glint.
      const ex = 0.196
      g.beginPath()
      g.ellipse(X(ex * s), Y(0.594), 42, 45, 0, 0, Math.PI * 2)
      g.fill()
      path(s, [0.109, 0.646], [[0.15, 0.692], [0.24, 0.692], [0.288, 0.64]], [[0.25, 0.656], [0.15, 0.656], [0.109, 0.646]])
      g.closePath()
      g.fill()
      g.fillStyle = "#f3f3f1"
      g.beginPath()
      g.arc(X(ex * s - 0.004), Y(0.626), 18, 0, Math.PI * 2)
      g.fill()
      g.strokeStyle = "rgba(58,26,14,0.6)"
      g.lineWidth = 5
      path(s, [0.232, 0.528], [[0.26, 0.527], [0.28, 0.532], [0.294, 0.542]])
      g.stroke()

      // Moustache: two halves with a gap under the nose.
      g.fillStyle = INK
      path(s, [0.016, 0.436], [[0.05, 0.452], [0.09, 0.45], [0.125, 0.442]], [[0.19, 0.428], [0.268, 0.395], [0.262, 0.296]], [[0.24, 0.345], [0.215, 0.372], [0.17, 0.38]], [[0.11, 0.39], [0.06, 0.386], [0.016, 0.373]])
      g.closePath()
      g.fill()
    }

    // A closed, easy smile.
    g.fillStyle = INK
    path(1, [-0.2, 0.346], [[-0.12, 0.306], [0.12, 0.306], [0.2, 0.346]], [[0.214, 0.336], [0.206, 0.322], [0.18, 0.312]], [[0.1, 0.265], [-0.1, 0.265], [-0.18, 0.312]], [[-0.206, 0.322], [-0.214, 0.336], [-0.2, 0.346]])
    g.closePath()
    g.fill()

    // Under the lip, then the goatee: arms up toward the moustache and a ragged top edge.
    g.fillStyle = "rgba(44,20,12,0.72)"
    path(1, [-0.1, 0.23], [0.1, 0.23], [[0.075, 0.2], [0.055, 0.185], [0.045, 0.17]], [-0.045, 0.17], [[-0.055, 0.185], [-0.075, 0.2], [-0.1, 0.23]])
    g.closePath()
    g.fill()
    g.fillStyle = INK
    const ragged: P[] = [[-0.142, 0.158], [-0.124, 0.17], [-0.106, 0.16], [-0.082, 0.182], [-0.064, 0.172], [-0.044, 0.19], [-0.02, 0.178], [0.004, 0.192], [0.026, 0.178], [0.05, 0.188], [0.068, 0.17], [0.088, 0.18], [0.106, 0.16], [0.124, 0.168], [0.142, 0.158]]
    path(1, [-0.258, 0.262], [[-0.235, 0.2], [-0.2, 0.168], [-0.142, 0.158]], ...ragged.slice(1), [[0.2, 0.168], [0.235, 0.2], [0.258, 0.262]], [[0.285, 0.2], [0.27, 0.13], [0.21, 0.088]], [[0.12, 0.044], [-0.12, 0.044], [-0.21, 0.088]], [[-0.27, 0.13], [-0.285, 0.2], [-0.258, 0.262]])
    g.closePath()
    g.fill()
  })
})

export const faceMaterial = () => molded({ map: faceTexture() })

// ─── Hair ────────────────────────────────────────────────────────────────────────────────────────────

/** Height of the hair's lower edge at an angle from the front: a round hairline, sideburns, then the nape. */
function hairEdge(a: number) {
  const pts = [
    [0, 1.24],
    [0.6, 1.225],
    [0.84, 1.16],
    [0.98, 1.02],
    [1.05, 0.84],
    [1.13, 0.77],
    [1.38, 0.77],
    [1.52, 0.73],
    [1.72, 0.6],
    [2.2, 0.52],
    [Math.PI, 0.5],
  ]
  const x = Math.min(Math.PI, Math.abs(a))
  for (let i = 1; i < pts.length; i++) {
    const [x1, y1] = pts[i]
    const [x0, y0] = pts[i - 1]
    if (x <= x1) return THREE.MathUtils.lerp(y0, y1, THREE.MathUtils.smoothstep(x, x0, x1) * 0.5 + ((x - x0) / (x1 - x0)) * 0.5)
  }
  return pts[pts.length - 1][1]
}

/** Silhouettes from the nape to the crown: his full hair, and the same hair pressed down by a hat. */
const FULL = [[0.655, 0.45], [0.685, 0.7], [0.71, 0.95], [0.715, 1.18], [0.68, 1.42], [0.585, 1.62], [0.42, 1.75], [0.22, 1.81], [0, 1.83]]
const PRESSED = [[0.655, 0.45], [0.685, 0.7], [0.7, 0.95], [0.69, 1.14], [0.63, 1.28], [0.5, 1.36], [0.3, 1.4], [0.12, 1.41], [0, 1.41]]

/**
 * One molded shell covered in round curls. It is a height field over the silhouette above: every curl is a
 * ball sunk into the surface, neighbours melt together, and the shell rolls down to the head at its edge.
 */
function hairGeometry(profile: number[][]) {
  const COLS = 168
  const ROWS = 68
  const BALL = 0.135
  const SINK = 0.042
  const curve = new THREE.CatmullRomCurve3(profile.map(([r, y]) => new THREE.Vector3(r, y, 0)), false, "centripetal")
  const length = curve.getLength()
  const steps = curve.getSpacedPoints(200)
  const at = (s: number, out: THREE.Vector2) => {
    const f = THREE.MathUtils.clamp(s, 0, 1) * 200
    const i = Math.min(199, Math.floor(f))
    return out.set(THREE.MathUtils.lerp(steps[i].x, steps[i + 1].x, f - i), THREE.MathUtils.lerp(steps[i].y, steps[i + 1].y, f - i))
  }

  const q = new THREE.Vector2()
  const angle = (i: number) => (i / COLS) * Math.PI * 2 - Math.PI
  // The edge as a line around the head, to measure how far any point of the shell is from it.
  const starts: number[] = []
  const edge: THREE.Vector3[] = []
  for (let i = 0; i <= COLS; i++) {
    const h = hairEdge(angle(i))
    let s = 0
    while (s < 1 && at(s, q).y < h) s += 0.0025
    starts.push(s)
    at(s, q)
    edge.push(new THREE.Vector3(Math.sin(angle(i)) * q.x, q.y, Math.cos(angle(i)) * q.x))
  }
  // Curls sit in rings from the crown down, each ring offset from the last, with a little jitter. The
  // spacing is tuned so that one ring lands just above the hairline at the front.
  let seed = 11
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const curls: THREE.Vector3[] = []
  const front = (1 - starts[COLS / 2]) * length - 0.1
  const step = front / Math.max(1, Math.round(front / 0.19))
  for (let k = 0, d = 0; d < length; k++, d += step) {
    at(1 - d / length, q)
    const n = Math.max(1, Math.round((Math.PI * 2 * q.x) / 0.222))
    for (let i = 0; i < n; i++) {
      const a = ((i + (k % 2) * 0.5 + (rand() - 0.5) * 0.3) / n) * Math.PI * 2
      at(1 - (d + (rand() - 0.5) * 0.04) / length, q)
      curls.push(new THREE.Vector3(Math.sin(a) * q.x, q.y, Math.cos(a) * q.x))
    }
  }

  const line = new THREE.Line3()
  const near = new THREE.Vector3()

  const pos = new Float32Array((COLS + 1) * (ROWS + 1) * 3)
  const base = new THREE.Vector3()
  const normal = new THREE.Vector3()
  const p0 = new THREE.Vector2()
  const p1 = new THREE.Vector2()
  for (let i = 0; i <= COLS; i++) {
    const a = angle(i === COLS ? 0 : i)
    for (let j = 0; j <= ROWS; j++) {
      // Rows are level all the way round; where they would pass below the edge they stop on it.
      const s = Math.max(starts[i], j / ROWS)
      at(s, q)
      at(s - 0.01, p0)
      at(s + 0.01, p1)
      const tr = p1.x - p0.x
      const ty = p1.y - p0.y
      const tl = Math.hypot(tr, ty) || 1
      base.set(Math.sin(a) * q.x, q.y, Math.cos(a) * q.x)
      normal.set((Math.sin(a) * ty) / tl, -tr / tl, (Math.cos(a) * ty) / tl)
      if (j === ROWS) normal.set(0, 1, 0)

      let dEdge = Infinity
      for (let e = 0; e < COLS; e++) {
        line.set(edge[e], edge[e + 1]).closestPointToPoint(base, true, near)
        dEdge = Math.min(dEdge, near.distanceToSquared(base))
      }
      dEdge = Math.sqrt(dEdge)

      // Smooth maximum over the curls that reach this point.
      let sum = 1
      for (const c of curls) {
        const d2 = c.distanceToSquared(base)
        if (d2 < BALL * BALL) sum += Math.exp((Math.sqrt(BALL * BALL - d2) - SINK) / 0.011) - Math.exp(-SINK / 0.011)
      }
      const bump = Math.log(sum) * 0.011
      // Curls fade out toward the edge, and the sideburns stay smooth.
      const burn = 1 - 0.8 * (1 - THREE.MathUtils.smoothstep(base.y, 0.9, 1.12)) * (1 - THREE.MathUtils.smoothstep(Math.abs(a), 1.35, 1.6))
      const lift = bump * THREE.MathUtils.smoothstep(dEdge, 0, 0.07) * burn
      const roll = Math.max(0, 1 - dEdge / 0.06)
      const inset = (Math.hypot(base.x, base.z) - (HEAD_R - 0.02)) * (1 - Math.sqrt(1 - roll * roll))
      base.addScaledVector(normal, lift)
      base.x -= Math.sin(a) * inset
      base.z -= Math.cos(a) * inset
      base.toArray(pos, (i * (ROWS + 1) + j) * 3)
    }
  }
  const index: number[] = []
  for (let i = 0; i < COLS; i++)
    for (let j = 0; j < ROWS; j++) {
      const v = i * (ROWS + 1) + j
      const w = v + ROWS + 1
      const top = (j + 1) / ROWS
      if (top > starts[i]) index.push(v, w, v + 1)
      if (top > starts[i + 1] && j < ROWS - 1) index.push(w, w + 1, v + 1)
    }
  const g = new THREE.BufferGeometry()
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  // Close the seam at the back and the point at the crown: both share one normal.
  const n = g.attributes.normal
  for (let j = 0; j <= ROWS; j++) {
    const b = COLS * (ROWS + 1) + j
    normal.set(n.getX(j) + n.getX(b), n.getY(j) + n.getY(b), n.getZ(j) + n.getZ(b)).normalize()
    n.setXYZ(j, normal.x, normal.y, normal.z)
    n.setXYZ(b, normal.x, normal.y, normal.z)
  }
  for (let i = 0; i <= COLS; i++) n.setXYZ(i * (ROWS + 1) + ROWS, 0, 1, 0)
  return g
}

export const fullHair = memo(() => hairGeometry(FULL))
export const hatHair = memo(() => hairGeometry(PRESSED))
export const hairMaterial = () => molded({ color: 0x14110f, roughness: 0.36 })

// ─── Torso ───────────────────────────────────────────────────────────────────────────────────────────

export const TORSO = { w: 1.95, h: 1.55, d: 1.0 }

/** The torso block: rounded edges, narrower at the shoulders. Six material groups, like a box. */
export const torsoGeometry = memo(() => {
  const g = new RoundedBoxGeometry(TORSO.w, TORSO.h, TORSO.d, 3, 0.09)
  const p = g.attributes.position
  const uv = g.attributes.uv
  for (let i = 0; i < p.count; i++) {
    const up = p.getY(i) / TORSO.h + 0.5
    p.setX(i, p.getX(i) * (1 - 0.26 * up))
    p.setZ(i, p.getZ(i) * (1 - 0.08 * up))
    // Straight-on projection: the print doesn't bend with the taper.
    uv.setXY(i, p.getX(i) / TORSO.w + 0.5, up)
  }
  g.computeVertexNormals()
  return g
})

/** Draw on the torso's front in studs: x from the centre line, y down from the shoulders. */
function torsoPrint(draw: (g: CanvasRenderingContext2D) => void) {
  const ppu = 420
  return print(Math.round(TORSO.w * ppu), Math.round(TORSO.h * ppu), (g) => {
    g.scale(ppu, ppu)
    g.translate(TORSO.w / 2, 0)
    g.lineCap = "round"
    draw(g)
  })
}

function drawTank(g: CanvasRenderingContext2D) {
  const fold = "#341013"
  g.fillStyle = css("tank")
  g.fillRect(-2, 0, 4, 2)
  // Scoop neck: skin, a heavy outline, and the seam just outside it.
  g.fillStyle = css("kenSkin")
  g.strokeStyle = INK
  g.lineWidth = 0.036
  g.beginPath()
  g.ellipse(0, 0.02, 0.42, 0.33, 0, 0, Math.PI)
  g.fill()
  g.fillRect(-0.42, 0, 0.84, 0.03)
  g.beginPath()
  g.ellipse(0, 0.02, 0.42, 0.33, 0, 0, Math.PI)
  g.stroke()
  g.strokeStyle = fold
  g.lineWidth = 0.02
  g.beginPath()
  g.ellipse(0, 0.02, 0.5, 0.41, 0, 0.1, Math.PI - 0.1)
  g.stroke()
  for (const s of [-1, 1]) {
    const curve = (x0: number, y0: number, ax: number, ay: number, bx: number, by: number, x1: number, y1: number) => {
      g.beginPath()
      g.moveTo(s * x0, y0)
      g.bezierCurveTo(s * ax, ay, s * bx, by, s * x1, y1)
      g.stroke()
    }
    // Collarbones, then the chest and stomach showing through the shirt.
    g.strokeStyle = "rgba(70,34,18,0.8)"
    g.lineWidth = 0.022
    curve(0.34, 0.1, 0.24, 0.11, 0.13, 0.1, 0.09, 0.2)
    g.strokeStyle = fold
    g.lineWidth = 0.026
    curve(0.71, 0.62, 0.68, 0.8, 0.46, 0.8, 0.24, 0.85)
    curve(0.24, 0.85, 0.21, 0.855, 0.19, 0.84, 0.18, 0.81)
    curve(0.8, 1.19, 0.76, 1.32, 0.68, 1.4, 0.56, 1.46)
    curve(0.42, 1.25, 0.32, 1.28, 0.2, 1.26, 0.09, 1.23)
  }
}

const tankFront = memo(() => torsoPrint(drawTank))

/** Site safety: an orange vest, open over the tank. */
const vestFront = memo(() =>
  torsoPrint((g) => {
    drawTank(g)
    for (const s of [-1, 1]) {
      g.fillStyle = css("orange")
      g.beginPath()
      g.moveTo(s * 0.46, 0)
      g.lineTo(s * 1.1, 0)
      g.lineTo(s * 1.1, 1.6)
      g.lineTo(s * 0.3, 1.6)
      g.lineTo(s * 0.36, 0.5)
      g.fill()
      g.fillStyle = "#e0e4e8"
      for (const y of [0.86, 1.16]) g.fillRect(s > 0 ? 0.34 : -1.34, y, 1, 0.1)
    }
  }),
)

/** Graduation gown: black, white collar, gold stole. */
const gownFront = memo(() =>
  torsoPrint((g) => {
    g.fillStyle = "#111417"
    g.fillRect(-2, 0, 4, 2)
    g.fillStyle = "#ffffff"
    g.beginPath()
    g.moveTo(-0.22, 0)
    g.lineTo(0.22, 0)
    g.lineTo(0, 0.26)
    g.fill()
    g.fillStyle = "#cfb991"
    for (const s of [-1, 1]) {
      g.beginPath()
      g.moveTo(s * 0.2, 0)
      g.lineTo(s * 0.36, 0)
      g.lineTo(s * 0.4, 1.6)
      g.lineTo(s * 0.2, 1.6)
      g.fill()
    }
  }),
)

const spaceFront = memo(() =>
  torsoPrint((g) => {
    g.fillStyle = "#eef0f2"
    g.fillRect(-2, 0, 4, 2)
    g.fillStyle = "#9aa3ab"
    g.fillRect(-0.43, 0.42, 0.86, 0.43)
    ;["#c91a09", "#f2cd37", "#0055bf", "#4b9f4a"].forEach((c, i) => {
      g.fillStyle = c
      g.fillRect(-0.335 + i * 0.185, 0.53, 0.11, 0.09)
    })
    g.fillStyle = "#1b2a34"
    g.fillRect(-0.335, 0.69, 0.66, 0.075)
  }),
)

/** Torso faces (+x, -x, +y, -y, front, back) and the arm material for an outfit. */
export function outfitMaterials(outfit: KenOutfit, skin: THREE.Material): { faces: THREE.Material[]; arm: THREE.Material } {
  const wear = (map: THREE.Texture, color: keyof typeof PALETTE, bareArms: boolean) => {
    // Clothes are satin; skin and hair shine.
    const satin = { roughness: 0.62, envMapIntensity: 0.3 }
    const plain = molded({ color: PALETTE[color].hex, ...satin }, 0.05)
    return { faces: [plain, plain, plain, plain, molded({ map, ...satin }, 0.05), plain], arm: bareArms ? skin : plain }
  }
  switch (outfit) {
    case "tank":
      return wear(tankFront(), "tank", true)
    case "vest":
      return wear(vestFront(), "orange", true)
    case "gown":
      return wear(gownFront(), "black", false)
    case "spacesuit":
      return wear(spaceFront(), "white", false)
  }
}

// ─── Arms and hands ──────────────────────────────────────────────────────────────────────────────────
// Arm space: the origin is the shoulder. `s` is -1 for the arm on the viewer's left and 1 for the right.

type Pose = { elbow: THREE.Vector3; cuff: THREE.Vector3; grip: THREE.Vector3 }

/** The everyday arm: a slight bend at the elbow, hand a little forward. */
export const armPose = (s: number): Pose => ({
  elbow: new THREE.Vector3(s * 0.21, -0.6, 0.02),
  cuff: new THREE.Vector3(s * 0.235, -0.93, 0.17),
  grip: new THREE.Vector3(s * 0.22, -1.2472, 0.3858),
})

/** The phone arm: elbow out, forearm across the stomach. */
export const phonePose: Pose = {
  elbow: new THREE.Vector3(0.24, -0.6, 0.1),
  cuff: new THREE.Vector3(0.08, -0.83, 0.54),
  grip: new THREE.Vector3(-0.27, -0.86, 0.78),
}

/** How far forward the everyday forearm points, from straight down. */
export const FOREARM = Math.atan2(0.3858 - 0.17, 1.2472 - 0.93)

/** The arm (one molded piece: round shoulder, elbow, open cuff) and the wrist peg inside it. */
export function armGeometry({ elbow, cuff, grip }: Pose) {
  const RINGS = 22
  const SIDES = 18
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, -0.05, 0), new THREE.Vector3(elbow.x * 0.62, elbow.y * 0.5, elbow.z * 0.3), elbow, cuff], false, "centripetal")
  const tube = new THREE.TubeGeometry(curve, RINGS, 1, SIDES)
  const p = tube.attributes.position
  const c = new THREE.Vector3()
  const v = new THREE.Vector3()
  const radius = (t: number) => THREE.MathUtils.lerp(0.28, 0.245, THREE.MathUtils.smoothstep(t, 0.2, 1))
  for (let i = 0; i <= RINGS; i++) {
    curve.getPointAt(i / RINGS, c)
    for (let j = 0; j <= SIDES; j++) {
      const k = i * (SIDES + 1) + j
      v.fromBufferAttribute(p, k).sub(c).multiplyScalar(radius(i / RINGS)).add(c)
      p.setXYZ(k, v.x, v.y, v.z)
    }
  }
  const shoulder = new THREE.SphereGeometry(0.28, SIDES, 12).translate(0, -0.05, 0)
  const point = new THREE.Quaternion()
  const down = curve.getTangentAt(1)
  point.setFromUnitVectors(new THREE.Vector3(0, 1, 0), down)
  // A rounded lip closes the cuff.
  const lip = new THREE.LatheGeometry([[0.245, -0.02], [0.24, 0.02], [0.215, 0.036], [0.165, 0.036], [0.155, 0]].map(([x, y]) => new THREE.Vector2(x, y)), SIDES)
  lip.applyQuaternion(point).translate(cuff.x, cuff.y, cuff.z)
  const inside = new THREE.CircleGeometry(0.16, SIDES).rotateX(-Math.PI / 2)
  inside.applyQuaternion(point).translate(cuff.x, cuff.y, cuff.z)
  const arm = mergeGeometries([tube, shoulder, lip, inside])!
  const span = grip.clone().sub(cuff)
  const peg = new THREE.CylinderGeometry(0.115, 0.115, span.length(), 14).translate(0, span.length() / 2 - 0.16, 0)
  peg.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), span.normalize())).translate(cuff.x, cuff.y, cuff.z)
  return { arm, peg }
}

/** The clip hand: a thick C, open toward -y, that closes around anything along z. Centred on the grip. */
export const handGeometry = memo(() => {
  const OUT = 0.25
  const IN = 0.135
  const gap = 0.86
  const up = -Math.PI / 2
  const c = new THREE.Shape()
  c.absarc(0, 0, OUT, up + gap * 0.82, up - gap * 0.82 + Math.PI * 2, false)
  c.absarc(0, 0, IN, up - gap + Math.PI * 2, up + gap, true)
  c.closePath()
  const g = new THREE.ExtrudeGeometry(c, { depth: 0.24, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.024, bevelOffset: -0.024, bevelSegments: 2, curveSegments: 14 })
  return toCreasedNormals(g.translate(0, 0, -0.12), 0.7)
})

/** The phone hand's turn: opening toward the middle of the body, clip upright. */
export const phoneHandTurn = memo(() => {
  const y = new THREE.Vector3(0.95, 0, -0.31).normalize()
  const z = new THREE.Vector3(0, 1, 0)
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z))
})

/** His phone, seen from the back: a black slab with one lens. Its lower right edge is at the origin. */
export function phone() {
  const g = new THREE.Group()
  const W = 0.64
  const H = 1.14
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(geo, mat)
    m.position.set(x, y, z)
    m.castShadow = true
    g.add(m)
    return m
  }
  const cx = -W / 2 + 0.1
  const cy = H / 2 - 0.36
  add(new RoundedBoxGeometry(W, H, 0.13, 2, 0.035), molded({ color: 0x141414, roughness: 0.42 }), cx, cy, 0)
  const lens = (r: number, z: number, color: number) => add(new THREE.CylinderGeometry(r, r, 0.02, 20).rotateX(Math.PI / 2), molded({ color, roughness: 0.2 }), cx - W / 2 + 0.15, cy + H / 2 - 0.2, z)
  lens(0.09, 0.068, 0x2a2a2a)
  lens(0.062, 0.074, 0x050507)
  // The screen, lighting up his side of it.
  add(new THREE.PlaneGeometry(W - 0.08, H - 0.1).rotateY(Math.PI), new THREE.MeshBasicMaterial({ color: 0x9fd8ff }), cx, cy, -0.067).castShadow = false
  return g
}

// ─── Legs ────────────────────────────────────────────────────────────────────────────────────────────

export const thighGeometry = memo(() => new RoundedBoxGeometry(0.95, 1.2, 1.05, 2, 0.05).translate(0, -0.6, 0))
export const hipGeometry = memo(() => new RoundedBoxGeometry(1.95, 0.4, 1.0, 2, 0.05))
export const shoeGeometry = memo(() => new RoundedBoxGeometry(1.0, 0.36, 1.32, 2, 0.07).translate(0, -1.3, 0.12))
