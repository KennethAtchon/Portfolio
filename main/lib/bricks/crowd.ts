import * as THREE from "three"
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js"
import { PALETTE, type ColorName } from "./palette"

// Background minifigures, drawn as six instanced meshes however many there are: legs, torso and arms,
// hands and neck, head (with a printed face), hair, and sitting legs. They hold still; the hero minifig
// (minifig.ts) is the one that moves.

export type CrowdFig = {
  x: number
  y?: number
  z: number
  yaw?: number
  torso?: ColorName
  legs?: ColorName
  hair?: ColorName | null
  skin?: ColorName
  sit?: boolean
}

const TORSOS: ColorName[] = ["red", "blue", "darkBlue", "green", "orange", "white", "azure", "darkRed", "sandGreen", "black", "lime", "purple", "yellow", "tan"]
const LEGS: ColorName[] = ["sandBlue", "black", "darkGray", "darkBlue", "tan", "darkTan", "brown"]
const HAIR: (ColorName | null)[] = ["black", "brown", "darkBrown", "darkTan", "black", "nougat", null]

/** A random everyday outfit from a seeded random source. */
export function outfit(r: () => number): Pick<CrowdFig, "torso" | "legs" | "hair"> {
  return { torso: TORSOS[Math.floor(r() * TORSOS.length)], legs: LEGS[Math.floor(r() * LEGS.length)], hair: HAIR[Math.floor(r() * HAIR.length)] }
}

function box(w: number, h: number, d: number, x: number, y: number, z: number) {
  return new THREE.BoxGeometry(w, h, d).translate(x, y, z)
}

let parts: Record<"legs" | "sit" | "torso" | "skin" | "head" | "hair", THREE.BufferGeometry> | null = null
function geometries() {
  if (parts) return parts
  const legs = mergeGeometries([box(0.95, 1.5, 1.05, -0.5, 0.8, 0), box(0.95, 1.5, 1.05, 0.5, 0.8, 0), box(0.95, 0.3, 1.25, -0.5, 0.2, 0.1), box(0.95, 0.3, 1.25, 0.5, 0.2, 0.1), box(1.95, 0.4, 1.0, 0, 1.75, 0)])!
  const sit = mergeGeometries([box(1.95, 0.4, 1.0, 0, 1.75, 0), box(0.95, 0.5, 1.5, -0.5, 1.55, 0.7), box(0.95, 0.5, 1.5, 0.5, 1.55, 0.7), box(0.95, 1.35, 0.9, -0.5, 0.75, 1.3), box(0.95, 1.35, 0.9, 0.5, 0.75, 1.3)])!
  const t = new THREE.BoxGeometry(1.95, 1.55, 1.0)
  const p = t.attributes.position
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setX(i, p.getX(i) * 0.74)
  t.translate(0, 2.725, 0)
  const arm = (s: number) => {
    const a = new THREE.CylinderGeometry(0.26, 0.3, 1.25, 8)
    a.translate(0, -0.55, 0)
    a.rotateZ(s * 0.18)
    a.translate(s * 0.95, 3.25, 0)
    return a
  }
  const torso = mergeGeometries([t.toNonIndexed(), arm(-1).toNonIndexed(), arm(1).toNonIndexed()])!
  torso.computeVertexNormals()
  const hand = (s: number) => new THREE.TorusGeometry(0.22, 0.1, 6, 10, Math.PI * 1.5).rotateX(Math.PI / 2).translate(s * 1.38, 1.92, 0.12)
  const skin = mergeGeometries([hand(-1), hand(1), new THREE.CylinderGeometry(0.28, 0.28, 0.2, 10).translate(0, 3.6, 0), new THREE.CylinderGeometry(0.3, 0.3, 0.2, 10).translate(0, 4.78, 0)])!
  const head = new THREE.CylinderGeometry(0.62, 0.62, 1.0, 20).rotateY(Math.PI).translate(0, 4.2, 0)
  const hair = new THREE.SphereGeometry(0.7, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.42).translate(0, 4.45, 0)
  parts = { legs, sit, torso, skin, head, hair }
  return parts
}

let faceMaterial: THREE.MeshStandardMaterial | null = null
function face() {
  if (faceMaterial) return faceMaterial
  const c = document.createElement("canvas")
  c.width = 256
  c.height = 128
  const g = c.getContext("2d")!
  g.fillStyle = "#ffffff"
  g.fillRect(0, 0, 256, 128)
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
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  faceMaterial = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35 })
  return faceMaterial
}

let plain: THREE.MeshStandardMaterial | null = null
const material = () => (plain ??= new THREE.MeshStandardMaterial({ roughness: 0.34, envMapIntensity: 0.55 }))

export function buildCrowd(figs: CrowdFig[], shadows = true): THREE.Group {
  const group = new THREE.Group()
  if (!figs.length) return group
  const geo = geometries()
  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const pos = new THREE.Vector3()
  const one = new THREE.Vector3(1, 1, 1)
  const up = new THREE.Vector3(0, 1, 0)
  const color = new THREE.Color()

  const layer = (g: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], list: CrowdFig[], pick: (f: CrowdFig) => ColorName) => {
    if (!list.length) return
    const mesh = new THREE.InstancedMesh(g, mat, list.length)
    list.forEach((f, i) => {
      m.compose(pos.set(f.x, f.y ?? 0.4, f.z), q.setFromAxisAngle(up, f.yaw ?? 0), one)
      mesh.setMatrixAt(i, m)
      mesh.setColorAt(i, color.setHex(PALETTE[pick(f)].hex))
    })
    mesh.castShadow = shadows
    mesh.receiveShadow = shadows
    mesh.computeBoundingSphere()
    mesh.userData.detail = true
    group.add(mesh)
  }

  layer(geo.legs, material(), figs.filter((f) => !f.sit), (f) => f.legs ?? "sandBlue")
  layer(geo.sit, material(), figs.filter((f) => f.sit), (f) => f.legs ?? "sandBlue")
  layer(geo.torso, material(), figs, (f) => f.torso ?? "red")
  layer(geo.skin, material(), figs, (f) => f.skin ?? "yellow")
  layer(geo.head, [face(), material(), material()], figs, (f) => f.skin ?? "yellow")
  layer(geo.hair, material(), figs.filter((f) => f.hair), (f) => f.hair!)
  return group
}
