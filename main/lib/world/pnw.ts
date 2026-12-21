import { DESK } from "./layout"
import * as THREE from "three"
import { plastic } from "../bricks/build"
import { buildCrowd, outfit, type CrowdFig } from "../bricks/crowd"
import { Grid } from "../bricks/grid"
import { kenFig, Minifig } from "../bricks/minifig"
import { rng, roundTree, tower } from "./kit"
import { add, baseplate, clockFace, sign, type Piece } from "./landmarks"

// Purdue University Northwest, Hammond: an open-front classroom you can look into, like a modular set with
// the front wall lifted off. Course numbers come from Kenneth's own homework headers:
// CS 30200 (a process scheduler in C++), CS 33600 Network Programming (an HTTP server in Java) and
// CS 45500 Computer Graphics (a renderer in Java), the last two from Prof. Roger Kraft's course pages.

const P = 0.4
const B = 1.2

function chalkboard(w: number, h: number) {
  const ppu = 80
  const c = document.createElement("canvas")
  c.width = w * ppu
  c.height = h * ppu
  const g = c.getContext("2d")!
  const W = c.width
  const H = c.height
  g.fillStyle = "#2f5d46"
  g.fillRect(0, 0, W, H)
  // Old chalk smudges.
  for (let i = 0; i < 40; i++) {
    g.fillStyle = `rgba(255,255,255,${0.02 + (i % 5) * 0.008})`
    g.fillRect((i * 97) % W, (i * 53) % H, 120 + (i % 7) * 30, 20 + (i % 3) * 10)
  }
  g.fillStyle = "#f4f1e8"
  g.strokeStyle = "#f4f1e8"
  g.lineWidth = 4
  const hand = (size: number, weight = 600) => `${weight} ${size}px 'Bricolage Grotesque', 'Comic Sans MS', ui-sans-serif, sans-serif`
  g.font = hand(H * 0.12, 800)
  g.fillText("Today:", W * 0.04, H * 0.16)
  const lines = [
    ["CS 30200", "process scheduler in C++"],
    ["CS 33600", "Network Programming: write an HTTP server"],
    ["CS 45500", "Computer Graphics: build a renderer (Prof. Kraft)"],
  ]
  lines.forEach(([code, what], i) => {
    const y = H * (0.31 + i * 0.15)
    g.font = hand(H * 0.095, 800)
    g.fillText(code, W * 0.04, y)
    g.font = hand(H * 0.082, 600)
    g.fillText(what, W * 0.21, y)
  })
  // Scheduler queues from the CS 30200 project: CPU, DISK, TTY.
  const qx = W * 0.05
  const qy = H * 0.8
  ;["CPU", "DISK", "TTY"].forEach((q, i) => {
    g.strokeRect(qx + i * W * 0.1, qy - H * 0.06, W * 0.085, H * 0.09)
    g.font = hand(H * 0.05, 700)
    g.fillText(q, qx + i * W * 0.1 + W * 0.012, qy)
  })
  // A wireframe cube, for the graphics class.
  const cx = W * 0.82
  const cy = H * 0.72
  const s = H * 0.13
  g.beginPath()
  g.rect(cx - s, cy - s * 0.4, s * 1.4, s * 1.4)
  g.rect(cx - s * 0.5, cy - s * 0.9, s * 1.4, s * 1.4)
  for (const [ax, ay] of [
    [-s, -s * 0.4],
    [s * 0.4, -s * 0.4],
    [-s, s],
    [s * 0.4, s],
  ])
    g.moveTo(cx + ax, cy + ay), g.lineTo(cx + ax + s * 0.5, cy + ay - s * 0.5)
  g.stroke()
  g.font = hand(H * 0.055, 700)
  g.fillText("O(n log n)", W * 0.4, H * 0.86)
  g.fillText("EXAM FRIDAY", W * 0.78, H * 0.14)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  const frame = plastic("brown")
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.3), [frame, frame, frame, frame, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }), frame])
  mesh.receiveShadow = true
  return mesh
}

function poster(text: string[], bg: string, fg: string) {
  const c = document.createElement("canvas")
  c.width = 240
  c.height = 320
  const g = c.getContext("2d")!
  g.fillStyle = bg
  g.fillRect(0, 0, 240, 320)
  g.fillStyle = fg
  g.textAlign = "center"
  text.forEach((t, i) => {
    g.font = `800 ${i === 0 ? 46 : 26}px 'Bricolage Grotesque', ui-sans-serif, sans-serif`
    g.fillText(t, 120, 90 + i * 56)
  })
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return new THREE.Mesh(new THREE.PlaneGeometry(3, 4), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }))
}

export function purdueNorthwest(): Piece {
  const group = new THREE.Group()
  const base = baseplate(-28, -18, 56, 48, "green")
  base.box(-21, 0, -13, 30, 1, 15, "tan", true)
  base.box(-9, 0, 2, 6, 1, 28, "lightGray", true)
  base.box(-27, 0, 20, 54, 1, 4, "lightGray", true)
  add(group, base, 0)

  const g = new Grid("brick")
  // Back wall with high windows and a gold band, side walls that step down toward the open front.
  g.box(-22, 0, -14, 32, 8, 1, "lightGray")
  for (let x = -21; x <= 8; x += 2) g.set(x, 6, -14, "windowBlue")
  g.box(-22, 7, -14, 32, 1, 1, "gold")
  for (let z = -14; z <= 1; z++) {
    const h = Math.max(2, 8 - Math.floor((z + 14) / 2.5))
    g.box(-22, 0, z, 1, h, 1, "lightGray")
    g.box(9, 0, z, 1, h, 1, "lightGray")
  }
  // Teacher's desk.
  g.box(-15, 0, -11, 1, 1, 2, "darkGray")
  g.box(-11, 0, -11, 1, 1, 2, "darkGray")
  g.box(-15, 1, -11, 5, 1, 2, "brown", true)
  // Student desks and chairs: two rows of five, facing the board.
  const r = rng(12)
  const figs: CrowdFig[] = []
  for (const z of [-8, -3])
    for (const x of [-20, -14, -8, -2, 4]) {
      g.set(x, 0, z, "darkGray")
      g.set(x + 2, 0, z, "darkGray")
      g.box(x, 1, z, 3, 1, 2, "brown", true)
      if (x === 4) continue // Kenneth stands between these two desks: no chairs, nobody in front of him.
      g.box(x, 0, z + 3, 2, 1, 2, "blue")
      figs.push({ x: x + 1.5, y: 0.05, z: z + 3.6, yaw: Math.PI, sit: true, ...outfit(r) })
    }
  // The library next door, with a real sloped roof.
  tower(g, 12, 0, -16, 14, 7, 10, "tan", { win: "window", every: 2, band: { color: "gold", every: 7 }, roof: null })
  g.roof(11, 7, -17, 16, 12, "darkGray", "x", "tan")
  // Commencement stage, black and gold.
  g.box(12, 0, 6, 14, 1, 6, "black")
  for (let i = 0; i < 6; i++) {
    const y = Math.round(Math.sin((i / 5) * Math.PI) * 5)
    g.box(12 + i * 2.6, 1, 6, 1, 1 + y, 1, i % 2 ? "gold" : "black")
  }
  for (const [x, z] of [
    [-25, 4],
    [-25, 15],
    [25, 25],
  ])
    roundTree(g, x, 0, z, 2.3)
  add(group, g)

  // Graduates outside, in black.
  for (let i = 0; i < 9; i++) figs.push({ x: 13 + (i % 5) * 2.6, z: 14 + Math.floor(i / 5) * 3, yaw: (r() - 0.5) * 0.8, torso: "black", legs: "black", hair: "black" })
  // A few people on the path.
  for (let i = 0; i < 3; i++) figs.push({ x: 19 + i * 3, z: 21 + (i % 2), yaw: 0.4 * i, ...outfit(r) })
  group.add(buildCrowd(figs))

  // The board, the clock and posters.
  const board = chalkboard(19, 5.2)
  board.position.set(-6.5, P + 4.4, -12.84)
  group.add(board)
  const clock = clockFace(1.2)
  clock.position.set(6, P + 4.4, -12.97)
  group.add(clock)
  const seg = poster(["SEGFAULT", "(core dumped)", "keep going"], "#c91a09", "#ffffff")
  seg.position.set(-20.94, P + 4.6, -10)
  seg.rotation.y = Math.PI / 2
  const cow = poster(["cow.obj", "rendered", "by hand"], "#f2cd37", "#1b2a34")
  cow.position.set(8.94, P + 4.6, -10)
  cow.rotation.y = -Math.PI / 2
  group.add(seg, cow)
  sign(group, "PURDUE NORTHWEST", -6.5, P + 8 * B + 1.2, -13.6, { w: 15, h: 2.2, bg: "#1b1b1b", fg: "#cfb991" })
  sign(group, "LIBRARY", 19, P + 4.5 * B, -5.84, { w: 6, h: 1.4, bg: "#1b1b1b", fg: "#cfb991" })
  const board2 = sign(group, "", -22, P + 6.5, 13, { w: 9, h: 5, bg: "#111111", fg: "#cfb991", lines: ["GPA 3.87", "HIGH HONORS"], border: "#cfb991" }, 0.35)
  void board2
  const legM = plastic("darkGray")
  for (const dx of [-3, 3]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.5, 4, 0.5), legM)
    leg.position.set(-22 + dx * Math.cos(0.35), P + 2, 13 - dx * Math.sin(0.35))
    group.add(leg)
  }

  // The professor at the board, and Kenneth at his desk, waving at you.
  const prof = new Minifig({ torso: "darkTan", legs: "black", hair: "lightGray", print: "∑", gear: "none" })
  prof.waving = true
  prof.update(0.4, 0)
  prof.root.position.set(1.5, P, -10.6)
  prof.root.rotation.y = -0.5
  group.add(prof.root)
  const ken = new Minifig(kenFig("none", false))
  ken.waving = true
  ken.update(0.2, 0)
  ken.root.position.set(...DESK)
  ken.root.rotation.y = 0.15
  group.add(ken.root)

  // Kenneth's desk: laptop (lid facing you, with a sticker), a tower of coffee, a rubber duck, books.
  const deskTop = P + 2 * B
  const lid = sign(group, "", 5.5, deskTop + 0.75, -2.2, { w: 2.6, h: 1.6, bg: "#b8bcc2", fg: "#c91a09", lines: ["segfault", "survivor"], depth: 0.12 }, Math.PI)
  lid.rotation.set(-0.25, 0, 0)
  lid.rotation.y = 0
  const base2 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 1.7), plastic("silver"))
  base2.position.set(5.5, deskTop + 0.06, -2.9)
  group.add(base2)
  for (let i = 0; i < 4; i++) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.34, 0.62, 12), plastic("white"))
    cup.position.set(3.5, deskTop + 0.31 + i * 0.6, -2.3)
    cup.castShadow = true
    group.add(cup)
  }
  const duck = new THREE.Group()
  duck.add(new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 8), plastic("yellow")))
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), plastic("yellow"))
  head.position.set(0, 0.42, 0.2)
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.25, 8), plastic("orange"))
  beak.rotation.x = Math.PI / 2
  beak.position.set(0, 0.4, 0.5)
  duck.add(head, beak)
  duck.position.set(7.1, deskTop + 0.4, -1.8)
  group.add(duck)
  ;(["red", "blue", "green"] as const).forEach((col, i) => {
    const book = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.32, 1.0), plastic(col))
    book.position.set(7.0, deskTop + 0.16 + i * 0.33, -3.0)
    book.rotation.y = i * 0.2
    group.add(book)
  })

  // Mortarboards in the air over the stage.
  const caps: THREE.Group[] = []
  const capM = plastic("black")
  const tasselM = plastic("gold")
  for (let i = 0; i < 9; i++) {
    const c = new THREE.Group()
    c.add(new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 1.4), capM))
    const k = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.4, 10), capM)
    k.position.y = -0.25
    const ts = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.6, 0.1), tasselM)
    ts.position.set(0.6, -0.3, 0.6)
    c.add(k, ts)
    c.userData = { x: 14 + (i % 5) * 2.6, z: 9 + Math.floor(i / 5) * 3, ph: i * 1.7 }
    caps.push(c)
    group.add(c)
  }
  group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && !(o as THREE.InstancedMesh).isInstancedMesh) o.castShadow = true
  })
  return {
    group,
    update: ({ t, p, motion }) => {
      ken.root.visible = p >= 3.84 && p < 4.24
      const tt = motion ? t : 0
      caps.forEach((c) => {
        const { x, z, ph } = c.userData as { x: number; z: number; ph: number }
        c.position.set(x + Math.sin(tt * 0.7 + ph) * 1.5, P + 12 + Math.sin(tt * 1.3 + ph) * 3, z + Math.cos(tt * 0.6 + ph))
        c.rotation.set(Math.sin(tt + ph) * 0.6, tt * 1.4 + ph, Math.cos(tt * 0.8 + ph) * 0.5)
      })
      if (motion) {
        ken.update(1 / 60, 0)
        prof.update(1 / 90, 0)
      }
    },
  }
}
