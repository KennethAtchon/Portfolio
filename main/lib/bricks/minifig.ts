import * as THREE from "three"
import { plastic } from "./build"
import { PALETTE, type ColorName } from "./palette"

// A minifigure about 4 bricks tall (5 studs), built from primitives, with swappable headgear.
export type Headgear = "beanie" | "cap" | "backpack" | "laptop" | "gradcap" | "lanyard" | "hardhat" | "helmet" | "headphones" | "none"

export type MinifigOptions = {
  skin?: ColorName
  torso?: ColorName
  legs?: ColorName
  hair?: ColorName
  gear?: Headgear
  print?: string
}

function torsoTexture(base: number, print: string) {
  const c = document.createElement("canvas")
  c.width = 128
  c.height = 128
  const g = c.getContext("2d")!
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
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function faceTexture(skin: number) {
  const c = document.createElement("canvas")
  c.width = 256
  c.height = 128
  const g = c.getContext("2d")!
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
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

export class Minifig {
  readonly root = new THREE.Group()
  private rig = new THREE.Group()
  private legL = new THREE.Group()
  private legR = new THREE.Group()
  private armL = new THREE.Group()
  private armR = new THREE.Group()
  private head = new THREE.Group()
  private phase = Math.random() * 10
  waving = false

  constructor(opts: MinifigOptions = {}) {
    this.root.add(this.rig)
    const { skin = "yellow", torso = "darkBlue", legs = "sandBlue", hair = "black", gear = "none", print = "</>" } = opts
    const skinM = plastic(skin)
    const legM = plastic(legs)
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
    for (const [leg, x] of [
      [this.legL, -0.5],
      [this.legR, 0.5],
    ] as const) {
      leg.position.set(x, 1.55, 0)
      leg.add(cast(new THREE.Mesh(legGeo, legM)), cast(new THREE.Mesh(footGeo, legM)))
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
    const tex = torsoTexture(torsoBase, print)
    const front = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4 })
    const body = cast(new THREE.Mesh(tg, [torsoM, torsoM, torsoM, torsoM, front, torsoM]))
    body.position.y = 1.95 + 0.775
    this.rig.add(body)

    // Arms pivot at the shoulders.
    const armGeo = new THREE.CylinderGeometry(0.26, 0.3, 1.25, 10)
    armGeo.translate(0, -0.55, 0)
    const handGeo = new THREE.TorusGeometry(0.22, 0.1, 6, 10, Math.PI * 1.5)
    for (const [arm, s] of [
      [this.armL, -1],
      [this.armR, 1],
    ] as const) {
      arm.position.set(s * 0.95, 3.25, 0)
      const a = cast(new THREE.Mesh(armGeo, torsoM))
      a.rotation.z = s * 0.18
      const hand = cast(new THREE.Mesh(handGeo, skinM))
      hand.position.set(s * 0.22, -1.3, 0.12)
      hand.rotation.set(Math.PI / 2, 0, Math.PI * 0.25)
      arm.add(a, hand)
      this.rig.add(arm)
    }

    // Head with a printed face and the top stud.
    this.head.position.y = 3.5
    const neck = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.2, 10), skinM))
    neck.position.y = 0.1
    const faceM = new THREE.MeshStandardMaterial({ map: faceTexture(PALETTE[skin].hex), roughness: 0.35 })
    const headGeo = new THREE.CylinderGeometry(0.62, 0.62, 1.0, 24)
    headGeo.rotateY(Math.PI)
    const head = cast(new THREE.Mesh(headGeo, [faceM, skinM, skinM]))
    head.position.y = 0.7
    const stud = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.2, 12), skinM))
    stud.position.y = 1.28
    this.head.add(neck, head, stud)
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
    const hairCap = () => add(this.head, new THREE.Mesh(new THREE.SphereGeometry(0.7, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), hairM), 0, 0.95)

    switch (gear) {
      case "beanie": {
        const m = plastic("red")
        add(this.head, new THREE.Mesh(new THREE.SphereGeometry(0.72, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), m), 0, 1.0)
        add(this.head, new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.74, 0.28, 20), plastic("white")), 0, 1.05)
        add(this.head, new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 8), plastic("white")), 0, 1.78)
        break
      }
      case "cap": {
        const m = plastic("blue")
        add(this.head, new THREE.Mesh(new THREE.SphereGeometry(0.7, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), m), 0, 0.98)
        add(this.head, new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.08, 0.7), m), 0, 1.02, 0.75)
        break
      }
      case "gradcap": {
        hairCap()
        const m = plastic("black")
        add(this.head, new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.35, 20), m), 0, 1.3)
        const board = add(this.head, new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.1, 1.7), m), 0, 1.5)
        board.rotation.y = Math.PI / 4
        const tassel = add(this.head, new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.7, 6), plastic("yellow")), 0.65, 1.15, 0.2)
        tassel.rotation.z = 0.1
        break
      }
      case "hardhat": {
        const m = plastic("yellow")
        add(this.head, new THREE.Mesh(new THREE.SphereGeometry(0.72, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), m), 0, 1.0)
        add(this.head, new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.08, 24), m), 0, 1.02)
        add(this.head, new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 1.3), m), 0, 1.68)
        break
      }
      case "helmet": {
        const shell = new THREE.Mesh(new THREE.SphereGeometry(1.0, 24, 16), plastic("white"))
        add(this.head, shell, 0, 0.75)
        const visor = new THREE.Mesh(
          new THREE.SphereGeometry(1.02, 24, 16, -Math.PI * 0.3, Math.PI * 0.6, Math.PI * 0.3, Math.PI * 0.35),
          new THREE.MeshStandardMaterial({ color: 0xffb547, metalness: 0.9, roughness: 0.08 }),
        )
        visor.rotation.y = Math.PI / 2
        add(this.head, visor, 0, 0.75)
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
        const strap = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.05, 6, 16, Math.PI), plastic("darkAzure"))
        strap.rotation.set(Math.PI * 0.62, 0, Math.PI)
        add(this.rig, strap, 0, 3.25, 0.28)
        add(this.rig, new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.6, 0.05), plastic("white")), 0, 2.5, 0.54)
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
        add(this.head, band, 0, 0.78)
        for (const sx of [-1, 1]) {
          const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.3, 16), plastic("red"))
          cup.rotation.z = Math.PI / 2
          add(this.head, cup, sx * 0.72, 0.72)
        }
        break
      }
      case "none":
        hairCap()
        break
    }
  }

  /** Advance the idle / walk / wave animation. `walk` is 0 (still) to 1 (full stride). */
  update(dt: number, walk = 0) {
    this.phase += dt * (walk > 0.01 ? 9 : 1.6)
    const s = Math.sin(this.phase)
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
    this.head.rotation.y = walk > 0.05 ? 0 : Math.sin(this.phase * 0.5) * 0.35
    this.rig.position.y = walk > 0.05 ? Math.abs(Math.cos(this.phase)) * 0.12 : 0
  }
}
