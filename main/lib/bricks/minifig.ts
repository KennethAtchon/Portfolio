import * as THREE from "three"
import { molded, plastic } from "./build"
import * as Ken from "./ken"
import { PALETTE, type ColorName } from "./palette"
import { printedSign } from "./print"

// A minifigure about 4 bricks tall (5 studs), built from primitives, with swappable headgear.
// `ken: true` builds Kenneth himself, from the parts in ken.ts: bubble curls, goatee, maroon tank top.
export type Headgear = "beanie" | "cap" | "backpack" | "laptop" | "gradcap" | "lanyard" | "hardhat" | "helmet" | "headphones" | "none"

export type MinifigOptions = {
  skin?: ColorName
  torso?: ColorName
  legs?: ColorName
  hair?: ColorName
  gear?: Headgear
  print?: string
  /** Kenneth's likeness. */
  ken?: boolean
  /** Kenneth's phone, in the hand on the viewer's right. He waves with the other one. */
  phone?: boolean
}

/** Kenneth wears his tank top, except where the chapter calls for a costume. */
const KEN_OUTFIT: Partial<Record<Headgear, Ken.KenOutfit>> = { gradcap: "gown", hardhat: "vest", helmet: "spacesuit" }

/** Where his hands are free, he has his phone out. */
const PHONE_WITH: Headgear[] = ["none", "beanie", "backpack"]

/** Kenneth, dressed for the given gear. */
export function kenFig(gear: Headgear = "none", phone = PHONE_WITH.includes(gear)): MinifigOptions {
  return { ken: true, skin: "kenSkin", legs: "navy", gear, phone }
}

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas")
  c.width = w
  c.height = h
  draw(c.getContext("2d")!)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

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

function cast(geometry: THREE.BufferGeometry, material: THREE.Material | THREE.Material[]) {
  const m = new THREE.Mesh(geometry, material)
  m.castShadow = true
  m.receiveShadow = true
  return m
}

/** Kenneth's arm angle with his hand on a cup on the counter. */
const REACH = -1.248

/** Where the phone sits, from the grip of the hand that holds it. */
const PHONE_AT = new THREE.Vector3(-0.02, 0.02, 0)

export class Minifig {
  readonly root = new THREE.Group()
  private rig = new THREE.Group()
  private legL = new THREE.Group()
  private legR = new THREE.Group()
  private armL = new THREE.Group()
  private armR = new THREE.Group()
  private handR!: THREE.Mesh
  /** The hand's resting turn on the wrist. */
  private wrist = 0
  private head = new THREE.Group()
  /** Hats and headphones go here; on Kenneth it is bigger, to clear his hair. */
  private hat = new THREE.Group()
  private phase = Math.random() * 10
  private ken: boolean
  private phone: boolean
  waving = false

  constructor(opts: MinifigOptions = {}) {
    this.root.add(this.rig)
    this.rig.add(this.legL, this.legR, this.armL, this.armR, this.head)
    // Legs pivot at the hips, arms at the shoulders.
    this.legL.position.set(-0.5, 1.55, 0)
    this.legR.position.set(0.5, 1.55, 0)
    this.armL.position.set(-0.95, 3.25, 0)
    this.armR.position.set(0.95, 3.25, 0)
    this.head.position.y = 3.5
    this.ken = !!opts.ken
    this.phone = this.ken && !!opts.phone
    // Kenneth's head sits lower: his neck is wide and short.
    if (this.ken) this.head.position.y = 3.42
    if (this.ken) this.buildKen(opts)
    else this.buildFigure(opts)
    this.head.add(this.hat)
    this.addGear(opts.gear ?? "none", opts.hair ?? "black")
  }

  private buildKen({ skin = "kenSkin", legs = "navy", gear = "none" }: MinifigOptions) {
    const skinM = molded({ color: PALETTE[skin].hex })
    const legM = molded({ color: PALETTE[legs].hex })
    const shoeM = plastic("white", { roughness: 0.5 })
    const soleM = plastic("lightGray")
    const sole = new THREE.BoxGeometry(1.02, 0.1, 1.36).translate(0, -1.47, 0.12)
    for (const leg of [this.legL, this.legR]) leg.add(cast(Ken.thighGeometry(), legM), cast(Ken.shoeGeometry(), shoeM), cast(sole, soleM))
    const hips = cast(Ken.hipGeometry(), legM)
    hips.position.y = 1.75

    const wear = Ken.outfitMaterials(KEN_OUTFIT[gear] ?? "tank", skinM)
    const body = cast(Ken.torsoGeometry(), wear.faces)
    body.position.y = 1.95 + Ken.TORSO.h / 2
    this.rig.add(hips, body)

    this.wrist = -Ken.FOREARM
    for (const [arm, s] of [
      [this.armL, -1],
      [this.armR, 1],
    ] as const) {
      const holding = s === 1 && this.phone
      const pose = holding ? Ken.phonePose : Ken.armPose(s)
      const parts = Ken.armGeometry(pose)
      const hand = cast(Ken.handGeometry(), skinM)
      hand.position.copy(pose.grip)
      if (holding) hand.quaternion.copy(Ken.phoneHandTurn())
      else hand.rotation.x = this.wrist
      if (holding) {
        const p = Ken.phone()
        p.position.copy(pose.grip).add(PHONE_AT)
        p.rotation.set(-0.12, -0.32, 0)
        arm.add(p)
      }
      if (s === 1) this.handR = hand
      arm.add(cast(parts.arm, wear.arm), cast(parts.peg, skinM), hand)
    }

    const neck = cast(new THREE.CylinderGeometry(0.39, 0.39, 0.26, 28), skinM)
    neck.position.y = 0.1
    this.head.add(neck, cast(Ken.headGeometry(), Ken.faceMaterial()))
  }

  private buildFigure({ skin = "yellow", torso = "darkBlue", legs = "sandBlue", print = "</>" }: MinifigOptions) {
    const skinM = plastic(skin)
    const legM = plastic(legs)
    const torsoM = plastic(torso)

    const legGeo = new THREE.BoxGeometry(0.95, 1.5, 1.05).translate(0, -0.75, 0)
    const footGeo = new THREE.BoxGeometry(0.95, 0.3, 1.25).translate(0, -1.35, 0.1)
    for (const leg of [this.legL, this.legR]) leg.add(cast(legGeo, legM), cast(footGeo, legM))
    const hips = cast(new THREE.BoxGeometry(1.95, 0.4, 1.0), legM)
    hips.position.y = 1.75

    // Torso: a box with the top pinched in.
    const tg = new THREE.BoxGeometry(1.95, 1.55, 1.0)
    const p = tg.attributes.position
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setX(i, p.getX(i) * 0.74)
    tg.computeVertexNormals()
    const front = new THREE.MeshStandardMaterial({ map: hoodieTexture(PALETTE[torso].hex, print), roughness: 0.4 })
    const body = cast(tg, [torsoM, torsoM, torsoM, torsoM, front, torsoM])
    body.position.y = 1.95 + 0.775
    this.rig.add(hips, body)

    this.wrist = Math.PI / 2
    const armGeo = new THREE.CylinderGeometry(0.26, 0.3, 1.25, 12).translate(0, -0.55, 0)
    const handGeo = new THREE.TorusGeometry(0.22, 0.1, 6, 10, Math.PI * 1.5)
    for (const [arm, s] of [
      [this.armL, -1],
      [this.armR, 1],
    ] as const) {
      const a = cast(armGeo, torsoM)
      a.rotation.z = s * 0.18
      const hand = cast(handGeo, skinM)
      hand.position.set(s * 0.22, -1.3, 0.12)
      hand.rotation.set(this.wrist, 0, Math.PI * 0.25)
      if (s === 1) this.handR = hand
      arm.add(a, hand)
    }

    // Head with a printed face and the top stud.
    const neck = cast(new THREE.CylinderGeometry(0.28, 0.28, 0.2, 10), skinM)
    neck.position.y = 0.1
    const faceM = new THREE.MeshStandardMaterial({ map: faceTexture(PALETTE[skin].hex), roughness: 0.35 })
    const head = cast(new THREE.CylinderGeometry(0.62, 0.62, 1.0, 24).rotateY(Math.PI), [faceM, skinM, skinM])
    head.position.y = 0.7
    const stud = cast(new THREE.CylinderGeometry(0.3, 0.3, 0.2, 12), skinM)
    stud.position.y = 1.28
    this.head.add(neck, head, stud)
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
      if (this.ken) return add(this.head, new THREE.Mesh(Ken.fullHair(), Ken.hairMaterial()))
      return add(this.head, new THREE.Mesh(new THREE.SphereGeometry(0.7, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), hairM), 0, 0.95)
    }
    // Kenneth's hair shows under hats too, pressed down so they fit.
    const under = () => {
      if (this.ken) add(this.head, new THREE.Mesh(Ken.hatHair(), Ken.hairMaterial()))
    }
    if (this.ken) this.hat.scale.setScalar(1.14)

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
        if (this.ken) under()
        else hairCap()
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
        // Up and over the curls.
        if (this.ken) band.scale.y = 1.2
        add(this.hat, band, 0, 0.78)
        for (const sx of [-1, 1]) {
          const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.3, 16), plastic("red"))
          cup.rotation.z = Math.PI / 2
          add(this.hat, cup, sx * 0.72, 0.72)
        }
        break
      }
      case "none":
        hairCap()
        break
    }
  }

  /** Raise Kenneth's arm and close the hand around an upright cup. Return the grip in world space. */
  reachForCup(reach: number, lift: number, grip: THREE.Vector3) {
    this.armR.rotation.x += (REACH - 0.48 * lift - this.armR.rotation.x) * reach
    this.armR.rotation.z *= 1 - reach
    this.head.rotation.y = this.head.rotation.y * (1 - reach) + 0.26 * (1 - lift) * reach
    this.head.rotation.x = 0.2 * reach * (1 - lift)
    // Keep the open clip upright as the raised arm pivots.
    this.handR.rotation.x = THREE.MathUtils.lerp(this.wrist, -Math.PI / 2 - this.armR.rotation.x, reach)
    this.handR.scale.setScalar(1 + 0.48 * reach)
    this.armR.localToWorld(grip.copy(this.handR.position))
  }

  /** Advance the idle / walk / wave animation. `walk` is 0 (still) to 1 (full stride). */
  update(dt: number, walk = 0, stridePhase?: number) {
    this.phase += dt * (walk > 0.01 ? 9 : 1.6)
    const s = Math.sin(stridePhase ?? this.phase)
    const stride = 0.6 * walk
    this.legL.rotation.x = s * stride
    this.legR.rotation.x = -s * stride
    this.armL.rotation.x = -s * stride * 0.8
    this.armR.rotation.x = s * stride * 0.8
    if (this.phone) {
      // The phone stays up; it only bobs with his step.
      this.armR.rotation.x *= 0.08
      this.armR.rotation.z = 0
      // Standing still, the free hand comes up a little.
      this.armL.rotation.x -= 0.3 * (1 - walk)
    }
    const [arm, side] = this.phone ? [this.armL, -1] : [this.armR, 1]
    if (this.waving && walk < 0.05) {
      arm.rotation.x = -Math.PI * 0.85
      arm.rotation.z = side * (0.35 + Math.sin(this.phase * 3.2) * 0.35)
    } else arm.rotation.z *= 0.9
    if (!this.phone) this.handR.rotation.x = this.wrist
    this.handR.scale.setScalar(1)
    this.head.rotation.x = 0
    this.head.rotation.y = walk > 0.05 ? 0 : Math.sin(this.phase * 0.5) * 0.35
    this.rig.position.y = walk > 0.05 ? Math.abs(Math.cos(stridePhase ?? this.phase)) * 0.12 : 0
  }
}
