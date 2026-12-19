import * as THREE from "three"
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js"
import { SET_MODELS } from "./models"

// Photographs one set model for its box: soft studio backdrop, key and fill light, a contact shadow.

function backdrop() {
  const c = document.createElement("canvas")
  c.width = 16
  c.height = 512
  const g = c.getContext("2d")!
  const grad = g.createLinearGradient(0, 0, 0, 512)
  grad.addColorStop(0, "#bfe0fb")
  grad.addColorStop(0.55, "#eaf4fb")
  grad.addColorStop(1, "#fdfaf2")
  g.fillStyle = grad
  g.fillRect(0, 0, 16, 512)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

export async function renderSet(slug: string, width = 1600, height = 1000, type = "image/webp") {
  const make = SET_MODELS[slug]
  if (!make) throw new Error(`No set model for ${slug}`)
  const canvas = document.createElement("canvas")
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true })
  renderer.setPixelRatio(1)
  renderer.setSize(width, height, false)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.8
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap

  const scene = new THREE.Scene()
  scene.background = backdrop()
  const pmrem = new THREE.PMREMGenerator(renderer)
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  scene.environmentIntensity = 0.55

  const { group, view } = make()
  scene.add(group)
  const box = new THREE.Box3().setFromObject(group)
  const sphere = box.getBoundingSphere(new THREE.Sphere())
  const center = box.getCenter(new THREE.Vector3())

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShadowMaterial({ opacity: 0.2 }))
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  scene.add(floor)

  scene.add(new THREE.HemisphereLight(0xeaf4ff, 0x8a8170, 0.75))
  const key = new THREE.DirectionalLight(0xfff4e0, 2.6)
  key.position.copy(center).add(new THREE.Vector3(-0.55, 1, 0.7).normalize().multiplyScalar(120))
  key.target.position.copy(center)
  key.castShadow = true
  key.shadow.mapSize.set(4096, 4096)
  key.shadow.bias = -0.0003
  key.shadow.normalBias = 0.03
  const s = sphere.radius * 1.2
  Object.assign(key.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 300 })
  const fill = new THREE.DirectionalLight(0xdbe8ff, 0.7)
  fill.position.copy(center).add(new THREE.Vector3(1, 0.5, 0.6).multiplyScalar(100))
  scene.add(key, key.target, fill)

  const camera = new THREE.PerspectiveCamera(30, width / height, 1, 1000)
  const az = THREE.MathUtils.degToRad(view.az)
  const el = THREE.MathUtils.degToRad(view.el)
  const hfov = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(15)) * camera.aspect)
  const dist = (sphere.radius / Math.sin(hfov / 2)) * (view.zoom ?? 1)
  const target = center.clone().add(new THREE.Vector3(0, view.lift ?? 0, 0))
  camera.position.copy(target).add(new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(dist))
  camera.lookAt(target)

  renderer.render(scene, camera)
  const url = canvas.toDataURL(type, 0.86)
  renderer.dispose()
  pmrem.dispose()
  return url
}
