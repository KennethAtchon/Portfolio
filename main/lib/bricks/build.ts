import * as THREE from "three"
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js"
import type { Grid } from "./grid"
import { PALETTE, type ColorName, type Kind } from "./palette"

export const STUD_R = 0.3
export const STUD_H = 0.18
const GAP = 0.035

// Shared uniforms: `uNight` turns window bricks from dark glass into warm light.
export const brickUniforms = { uNight: { value: 0 } }

function bevel(material: THREE.Material) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uNight = brickUniforms.uNight
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vBL;\nvarying vec3 vBH;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
#ifdef USE_INSTANCING
  vec3 bScale = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
#else
  vec3 bScale = vec3(1.0);
#endif
  vBL = position * bScale;
  vBH = 0.5 * bScale;`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vBL;\nvarying vec3 vBH;\nuniform float uNight;")
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
  vec3 bd = vBH - abs(vBL);
  float bMin = min(bd.x, min(bd.y, bd.z));
  float bMax = max(bd.x, max(bd.y, bd.z));
  float bMid = bd.x + bd.y + bd.z - bMin - bMax;
  float bEdge = 1.0 - smoothstep(0.0, 0.07, bMid);
  diffuseColor.rgb *= 1.0 - 0.22 * bEdge;`,
      )
  }
  return material
}

function lightMaterial() {
  // Windows: tinted dark glass in daylight, their own colour at night.
  const m = new THREE.MeshBasicMaterial({ color: 0xffffff })
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uNight = brickUniforms.uNight
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uNight;")
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
  vec3 bDay = mix(vec3(0.10, 0.17, 0.26), diffuseColor.rgb, 0.18);
  diffuseColor.rgb = mix(bDay, diffuseColor.rgb * 1.25, uNight);`,
      )
  }
  return m
}

let materials: Record<Kind, THREE.Material> | null = null
export function brickMaterials(): Record<Kind, THREE.Material> {
  if (materials) return materials
  materials = {
    solid: bevel(new THREE.MeshStandardMaterial({ roughness: 0.34, metalness: 0, envMapIntensity: 0.55 })),
    trans: bevel(new THREE.MeshStandardMaterial({ roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.42, depthWrite: false, envMapIntensity: 1.2 })),
    glow: new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
    light: lightMaterial(),
  }
  return materials
}

function studGeometry() {
  // Open cylinder plus a top cap: nobody sees the underside of a stud.
  const side = new THREE.CylinderGeometry(STUD_R, STUD_R, STUD_H, 10, 1, true)
  const cap = new THREE.CircleGeometry(STUD_R, 10)
  cap.rotateX(-Math.PI / 2)
  cap.translate(0, STUD_H / 2, 0)
  return mergeGeometries([side, cap])!
}

let geometries: { body: THREE.BoxGeometry; stud: THREE.BufferGeometry } | null = null
function brickGeometries() {
  if (!geometries) geometries = { body: new THREE.BoxGeometry(1, 1, 1), stud: studGeometry() }
  return geometries
}

const tmpM = new THREE.Matrix4()
const tmpC = new THREE.Color()
const tmpQ = new THREE.Quaternion()
const tmpP = new THREE.Vector3()
const tmpS = new THREE.Vector3()

export type BuildOptions = { shadows?: boolean; studs?: boolean }

/** Turn a voxel grid into a group of instanced meshes: one draw call per material for bodies and one for studs. */
export function buildGrid(grid: Grid, opts: BuildOptions = {}): THREE.Group {
  const { shadows = true, studs: withStuds = true } = opts
  const { bricks, studs } = grid.bricks()
  const mats = brickMaterials()
  const geo = brickGeometries()
  const group = new THREE.Group()
  const H = grid.layer

  const byKind = <T extends { color: ColorName }>(list: T[]) => {
    const out: Partial<Record<Kind, T[]>> = {}
    for (const item of list) (out[PALETTE[item.color].kind] ??= []).push(item)
    return out
  }

  for (const [kind, list] of Object.entries(byKind(bricks)) as [Kind, typeof bricks][]) {
    const mesh = new THREE.InstancedMesh(geo.body, mats[kind], list.length)
    list.forEach((b, i) => {
      tmpP.set(b.x + b.w / 2, b.y * H + H / 2, b.z + b.d / 2)
      tmpS.set(b.w - GAP, H - GAP * 0.6, b.d - GAP)
      tmpM.compose(tmpP, tmpQ.identity(), tmpS)
      mesh.setMatrixAt(i, tmpM)
      mesh.setColorAt(i, tmpC.setHex(PALETTE[b.color].hex))
    })
    mesh.castShadow = shadows && kind === "solid"
    mesh.receiveShadow = shadows && kind === "solid"
    mesh.computeBoundingSphere()
    group.add(mesh)
  }

  if (withStuds && studs.length) {
    for (const [kind, list] of Object.entries(byKind(studs)) as [Kind, typeof studs][]) {
      const mesh = new THREE.InstancedMesh(geo.stud, mats[kind], list.length)
      list.forEach((s, i) => {
        tmpP.set(s.x + 0.5, (s.y + 1) * H + STUD_H / 2 - GAP * 0.3, s.z + 0.5)
        tmpM.compose(tmpP, tmpQ.identity(), tmpS.set(1, 1, 1))
        mesh.setMatrixAt(i, tmpM)
        mesh.setColorAt(i, tmpC.setHex(PALETTE[s.color].hex))
      })
      mesh.receiveShadow = shadows && kind === "solid"
      mesh.computeBoundingSphere()
      group.add(mesh)
    }
  }
  return group
}

/** A single brick of arbitrary size as its own mesh, for parts that move. */
export function brickMesh(w: number, h: number, d: number, color: ColorName, studs = true): THREE.Group {
  const g = new THREE.Group()
  const mats = brickMaterials()
  const kind = PALETTE[color].kind
  const mat = mats[kind]
  const body = new THREE.InstancedMesh(brickGeometries().body, mat, 1)
  tmpM.compose(tmpP.set(0, h / 2, 0), tmpQ.identity(), tmpS.set(w - GAP, h - GAP * 0.6, d - GAP))
  body.setMatrixAt(0, tmpM)
  body.setColorAt(0, tmpC.setHex(PALETTE[color].hex))
  body.castShadow = kind === "solid"
  body.receiveShadow = kind === "solid"
  g.add(body)
  if (studs) {
    const n = Math.round(w) * Math.round(d)
    const st = new THREE.InstancedMesh(brickGeometries().stud, mat, n)
    let i = 0
    for (let a = 0; a < Math.round(w); a++)
      for (let b = 0; b < Math.round(d); b++) {
        tmpM.compose(tmpP.set(-w / 2 + a + 0.5, h + STUD_H / 2, -d / 2 + b + 0.5), tmpQ.identity(), tmpS.set(1, 1, 1))
        st.setMatrixAt(i, tmpM)
        st.setColorAt(i++, tmpC.setHex(PALETTE[color].hex))
      }
    g.add(st)
  }
  return g
}

/** Plain-coloured standard material that still gets the plastic look. */
export function plastic(color: ColorName, extra: THREE.MeshStandardMaterialParameters = {}) {
  return new THREE.MeshStandardMaterial({ color: PALETTE[color].hex, roughness: 0.34, metalness: 0, envMapIntensity: 0.55, ...extra })
}
