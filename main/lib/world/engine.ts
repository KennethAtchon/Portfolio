import * as THREE from "three"
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js"
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js"
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js"
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js"
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js"
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js"
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js"
import { brickUniforms, buildGrid, plastic, setGlossyBricks } from "../bricks/build"
import { Grid } from "../bricks/grid"
import { Minifig, type Headgear } from "../bricks/minifig"
import { createGround, createLights, createSky, createWater, lerpColor, studTexture, type Atmosphere } from "./env"
import { cloud, mountain, pine, rng, road, roundTree } from "./kit"
import { boats, FARMS, farms, flowers, plazaCrowd, streetlights, TOWNS, towns, traffic } from "./extras"
import { apollo, brazil, chicago, crownPoint, laneTech, rainier, seattle, spaceNeedle, type Frame, type Piece } from "./landmarks"
import { purdueNorthwest } from "./pnw"
import { dwell, elevatorAt, NEEDLE, PLACES, rideCamera, STOPS, VIA, roadX, type V3 } from "./layout"

export type Quality = "high" | "low"

// Peaks between Indiana and Washington, in half-scale grid units: x, z, radius, height.
const PEAKS: [number, number, number, number][] = [
  [-46, -240, 15, 17],
  [36, -228, 12, 13],
  [70, -262, 19, 21],
  [-86, -258, 21, 23],
  [136, -276, 24, 25],
  [-150, -232, 18, 18],
  [-30, -282, 12, 12],
]

// Monorail from Day 1 toward the Needle: start and end z.
const MONO = [-660, -742]

const v = (a: V3) => new THREE.Vector3(...a)
const WHITE = new THREE.Color(0xffffff)
const clamp01 = (x: number) => Math.min(1, Math.max(0, x))

export class World {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(42, 1, 0.5, 9000)
  private pieces: Piece[] = []
  private camCurve: THREE.CatmullRomCurve3
  private tgtCurve: THREE.CatmullRomCurve3
  private stopIndex: number[] = []
  private kens = new Map<Headgear, Minifig>()
  private kenPos = new THREE.Vector3()
  private kenYaw = 0
  private plane = new THREE.Group()
  private clouds: THREE.Object3D[] = []
  private fireworks!: THREE.InstancedMesh
  private sparks: { dir: THREE.Vector3; burst: number }[] = []
  private sky = createSky()
  private lights = createLights()
  private fog = new THREE.Fog(0xffffff, 520, 3800)
  private uplight = new THREE.PointLight(0xffd9a0, 0, 170, 2)
  private raf = 0
  private last = 0
  private clock = 0
  private progress = 0
  private target = 0
  private shift = { x: 0, y: 0 }
  private size = { w: 1, h: 1 }
  private dpr = 1
  private maxDpr = 2
  private frameTimes: number[] = []
  private running = false
  private paused = false
  readonly motion: boolean

  constructor(
    private canvas: HTMLCanvasElement,
    private opts: { quality: Quality; reducedMotion: boolean; fixedQuality?: boolean; onFirstFrame?: () => void },
  ) {
    this.motion = !opts.reducedMotion
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance", alpha: false })
    // Neutral keeps the plastic colours true; ACES greys them out.
    this.renderer.toneMapping = THREE.NeutralToneMapping
    this.renderer.toneMappingExposure = 0.92
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.maxDpr = opts.quality === "high" ? 2 : 1.5
    this.dpr = Math.min(window.devicePixelRatio || 1, this.maxDpr)
    this.renderer.setPixelRatio(this.dpr)

    const pmrem = new THREE.PMREMGenerator(this.renderer)
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    pmrem.dispose()
    this.scene.fog = this.fog

    setGlossyBricks(opts.quality === "high")
    const size = opts.quality === "high" ? 4096 : 1024
    this.lights.sun.shadow.mapSize.set(size, size)
    this.scene.add(this.sky.mesh, this.lights.hemi, this.lights.sun, this.lights.sun.target)

    this.build()
    if (opts.quality === "high") this.setupPost()

    // Camera path: every stop, plus a waypoint inside the flight and the launch.
    const cams: THREE.Vector3[] = []
    const tgts: THREE.Vector3[] = []
    STOPS.forEach((s, i) => {
      this.stopIndex.push(cams.length)
      cams.push(v(s.cam))
      tgts.push(v(s.target))
      if (VIA[i]) {
        cams.push(v(VIA[i].cam))
        tgts.push(v(VIA[i].target))
      }
    })
    this.camCurve = new THREE.CatmullRomCurve3(cams, false, "centripetal")
    this.tgtCurve = new THREE.CatmullRomCurve3(tgts, false, "centripetal")
  }

  private composer: EffectComposer | null = null
  private bloom: UnrealBloomPass | null = null
  private gtao: GTAOPass | null = null

  /** Ambient occlusion for the gaps between bricks, and bloom for anything that glows. */
  private setupPost() {
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 })
    const composer = new EffectComposer(this.renderer, target)
    composer.addPass(new RenderPass(this.scene, this.camera))
    const gtao = new GTAOPass(this.scene, this.camera, 1, 1)
    gtao.updateGtaoMaterial({ radius: 2.4, distanceExponent: 1.6, thickness: 1.6, scale: 1.6, samples: 14, distanceFallOff: 1 })
    gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 })
    gtao.blendIntensity = 1
    composer.addPass(gtao)
    const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.2, 0.55, 0.92)
    composer.addPass(bloom)
    composer.addPass(new OutputPass())
    this.composer = composer
    this.bloom = bloom
    this.gtao = gtao
  }

  private place(piece: Piece, at: V3, yaw = 0) {
    piece.group.position.set(...at)
    piece.group.rotation.y = yaw
    this.scene.add(piece.group)
    this.pieces.push(piece)
  }

  private build() {
    const studs = studTexture()
    this.scene.add(createGround(studs))

    const lake = createWater(380, 260, studs)
    lake.position.set(250, 0.12, 70)
    const bay = createWater(460, 760, studs)
    bay.position.set(-320, 0.12, -1000)
    this.scene.add(lake, bay)

    // Road from Chicago to the Needle.
    const roadGrid = new Grid("plate")
    const pts: [number, number][] = []
    for (let z = 170; z >= -932; z -= 4) pts.push([roadX(z), z])
    road(roadGrid, pts, 8)
    this.scene.add(buildGrid(roadGrid, { studs: false }))

    this.place(chicago(), PLACES.chicago.at, PLACES.chicago.yaw)
    this.place(laneTech(), PLACES.laneTech.at, PLACES.laneTech.yaw)
    this.place(crownPoint(), PLACES.crownPoint.at, PLACES.crownPoint.yaw)
    this.place(purdueNorthwest(), PLACES.pnw.at, PLACES.pnw.yaw)
    this.place(seattle(), PLACES.seattle.at, PLACES.seattle.yaw)
    this.place(brazil(), PLACES.brazil.at, PLACES.brazil.yaw)
    this.place(apollo(), PLACES.apollo.at, PLACES.apollo.yaw)
    this.place(spaceNeedle(), NEEDLE)
    this.uplight.position.set(NEEDLE[0] + 40, 150, NEEDLE[2] + 55)
    this.scene.add(this.uplight)
    this.place(rainier(), [-620, 0, -2350])
    // Life between the landmarks.
    for (const piece of [traffic(), streetlights(), flowers(), boats(), farms(), towns(), plazaCrowd()]) {
      this.scene.add(piece.group)
      this.pieces.push(piece)
    }

    // The mountains you fly over between Indiana and Washington.
    const peaks = new Grid("brick")
    PEAKS.forEach(([x, z, r, h], i) => mountain(peaks, x, z, r, h, 0.5, i + 3))
    const pk = buildGrid(peaks, { studs: false })
    pk.scale.setScalar(2)
    this.scene.add(pk)

    // Monorail from Day 1 to the Needle.
    const mono = new Grid("brick")
    for (let z = MONO[0]; z >= MONO[1]; z--) {
      mono.box(-25, 7, z, 2, 1, 1, "white")
      if (z % 10 === 0) mono.box(-25, 0, z, 2, 7, 1, "lightGray")
    }
    const monoMesh = buildGrid(mono)
    monoMesh.position.y = 0.4
    this.scene.add(monoMesh)
    const monoTrain = new THREE.Group()
    const mBody = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.4, 16), plastic("red"))
    mBody.position.y = 1.2
    const mWin = new THREE.Mesh(new THREE.BoxGeometry(2.66, 0.8, 14), new THREE.MeshStandardMaterial({ color: 0x1b2a34, roughness: 0.1 }))
    mWin.position.y = 1.6
    mBody.castShadow = true
    monoTrain.add(mBody, mWin)
    monoTrain.position.set(-24, 0.4 + 8 * 1.2, MONO[0])
    this.scene.add(monoTrain)
    this.pieces.push({
      group: monoTrain,
      update: ({ t, motion }) => {
        const u = motion ? (Math.sin(t * 0.18) + 1) / 2 : 0.3
        monoTrain.position.z = MONO[0] - 10 - u * (MONO[0] - MONO[1] - 20)
      },
    })

    // Trees: broadleaf in the Midwest, evergreens in the Pacific Northwest.
    const trees = new Grid("brick")
    const r = rng(11)
    const keepOut = [...Object.values(PLACES).map((p) => p.at), NEEDLE]
    let planted = 0
    for (let i = 0; i < 4000 && planted < 300; i++) {
      const x = Math.round((r() - 0.5) * 520)
      const z = Math.round(150 - r() * 1150)
      if (Math.abs(x - roadX(z)) < 10) continue
      if (keepOut.some(([px, , pz]) => Math.hypot(x - px, z - pz) < 42)) continue
      if (TOWNS.some(([tx, tz]) => Math.abs(x - tx) < 24 && Math.abs(z - tz) < 20)) continue
      if (FARMS.some(([fx, fz]) => x > fx - 30 && x < fx + 40 && z > fz - 36 && z < fz + 20)) continue
      if (x > 55 && z > -65 && z < 200) continue
      if (x < -85 && z < -615) continue
      if (PEAKS.some(([mx, mz, mr]) => Math.hypot(x - mx * 2, z - mz * 2) < mr * 2 + 4)) continue
      if (Math.abs(x + 24) < 5 && z < MONO[0] + 5 && z > MONO[1] - 5) continue
      if (z < -430) pine(trees, x, 0, z, r() < 0.4 ? 2 : 1)
      else if (r() < 0.25) pine(trees, x, 0, z)
      else roundTree(trees, x, 0, z, 2 + r() * 1.2, r() < 0.5 ? "brightGreen" : "green")
      planted++
    }
    this.scene.add(buildGrid(trees, { shadows: this.opts.quality === "high" }))

    // Clouds.
    for (let i = 0; i < 30; i++) {
      const c = buildGrid(cloud(i + 1), { shadows: false, studs: i % 2 === 0 })
      const rr = rng(100 + i)
      const inFlight = i < 12
      c.position.set((rr() - 0.5) * (inFlight ? 300 : 800), inFlight ? 70 + rr() * 26 : 95 + rr() * 70, inFlight ? -430 - rr() * 130 : 150 - rr() * 1200)
      c.scale.setScalar(inFlight ? 1.4 : 2)
      c.userData.speed = 0.6 + rr() * 1.2
      this.clouds.push(c)
      this.scene.add(c)
    }

    // The plane for the flight west.
    const pg = new Grid("brick")
    pg.box(-1, 0, -7, 3, 2, 15, "white")
    pg.box(-1, 2, -5, 3, 1, 11, "white")
    pg.box(-9, 0, -1, 19, 1, 4, "white")
    pg.box(-3, 0, 6, 7, 1, 2, "white")
    pg.box(0, 2, 6, 1, 4, 2, "blue")
    pg.box(-1, 1, -8, 3, 1, 1, "darkBlue")
    for (let z = -5; z < 6; z += 2) {
      pg.set(-1, 1, z, "windowBlue")
      pg.set(1, 1, z, "windowBlue")
    }
    const planeMesh = buildGrid(pg, { shadows: false })
    planeMesh.position.x = -0.5
    this.plane.add(planeMesh)
    this.plane.visible = false
    this.scene.add(this.plane)

    // Fireworks over the Needle for the finale: bursts of glowing 1×1 round plates.
    const BURSTS = 6
    const PER = 44
    this.fireworks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.5, 0.5, 0.4, 8), new THREE.MeshBasicMaterial({ toneMapped: false }), BURSTS * PER)
    const fr = rng(77)
    const palette = [0xff4d4d, 0xffd23f, 0x4fc3ff, 0x7dff9a, 0xff8af0, 0xffffff]
    const col = new THREE.Color()
    for (let b = 0; b < BURSTS; b++)
      for (let k = 0; k < PER; k++) {
        const dir = new THREE.Vector3(fr() * 2 - 1, fr() * 2 - 1, fr() * 2 - 1).normalize().multiplyScalar(0.75 + fr() * 0.25)
        this.sparks.push({ dir, burst: b })
        this.fireworks.setColorAt(b * PER + k, col.setHex(palette[(b + (k % 3 === 0 ? 1 : 0)) % palette.length]))
      }
    this.fireworks.frustumCulled = false
    this.fireworks.visible = false
    this.scene.add(this.fireworks)

    // The minifigure: one per outfit, the right one is shown.
    // ♪ shapes, always facing the camera.
    const head = new THREE.SphereGeometry(0.42, 12, 8).scale(1.25, 0.9, 0.5).rotateZ(0.35)
    const stem = new THREE.BoxGeometry(0.12, 1.5, 0.12).translate(0.44, 0.72, 0)
    const flag = new THREE.BoxGeometry(0.5, 0.16, 0.12).rotateZ(-0.5).translate(0.66, 1.3, 0)
    const noteGeo = mergeGeometries([head.toNonIndexed(), stem.toNonIndexed(), flag.toNonIndexed()])!
    this.notes = new THREE.InstancedMesh(noteGeo, new THREE.MeshBasicMaterial({ toneMapped: false }), 7)
    const noteCols = [0xffcd03, 0x4fc3ff, 0xff6b8a, 0x7dff9a, 0xffffff, 0xfe8a18, 0xb48cff]
    const nc = new THREE.Color()
    noteCols.forEach((c, i) => this.notes.setColorAt(i, nc.setHex(c)))
    this.notes.frustumCulled = false
    this.notes.visible = false
    this.scene.add(this.notes)

    for (const gear of ["none", "beanie", "backpack", "laptop", "gradcap", "lanyard", "hardhat", "helmet", "headphones"] as Headgear[]) {
      const k = new Minifig({ gear })
      k.root.visible = false
      this.kens.set(gear, k)
      this.scene.add(k.root)
    }
    this.kenPos.set(...STOPS[0].ken)
  }

  setProgress(p: number) {
    if (this.override) return
    this.target = Math.max(0, Math.min(STOPS.length - 1, p))
  }

  /** Shift the picture so its subject sits beside the text: fractions of the viewport. */
  setShift(x: number, y: number) {
    this.shift = { x, y }
    this.applyView()
  }

  private pointer = new THREE.Vector2()
  private pointerS = new THREE.Vector2()
  private hop = -1
  private ray = new THREE.Raycaster()

  /** Pointer position in -1…1 across the viewport, for parallax. */
  setPointer(x: number, y: number) {
    this.pointer.set(x, y)
  }

  /** Is the minifigure under this point (-1…1)? */
  hits(x: number, y: number) {
    const fig = [...this.kens.values()].find((f) => f.root.visible)
    if (!fig) return false
    this.ray.setFromCamera(new THREE.Vector2(x, y), this.camera)
    return this.ray.intersectObject(fig.root, true).length > 0
  }

  /** Click on the minifigure: he hops. Returns whether it was hit. */
  poke(x: number, y: number) {
    if (!this.hits(x, y)) return false
    if (this.hop < 0) this.hop = 0
    return true
  }

  setPaused(paused: boolean) {
    this.paused = paused
  }

  private portrait = false
  resize(w: number, h: number) {
    this.size = { w, h }
    this.portrait = w / h < 0.8
    this.renderer.setSize(w, h, false)
    if (this.composer) {
      // The scene target is multisampled; 1.5× is plenty and keeps AO affordable on retina screens.
      this.composer.setPixelRatio(Math.min(this.dpr, 1.5))
      this.composer.setSize(w, h)
    }
    this.camera.aspect = w / h
    // Wider field of view on tall screens so the landmarks still fit.
    this.camera.fov = w / h < 0.8 ? 58 : 42
    this.applyView()
  }

  private side = 1
  private applyView() {
    const { w, h } = this.size
    this.camera.setViewOffset(w, h, -this.shift.x * this.side * w, -this.shift.y * h, w, h)
    this.camera.updateProjectionMatrix()
  }

  start() {
    if (this.running) return
    this.running = true
    this.last = performance.now()
    this.progress = this.target
    const loop = (now: number) => {
      if (!this.running) return
      this.raf = requestAnimationFrame(loop)
      const dt = Math.min(0.05, (now - this.last) / 1000)
      this.last = now
      if (this.paused) return
      this.frame(dt)
      this.adapt(dt)
    }
    this.raf = requestAnimationFrame(loop)
  }

  stop() {
    this.running = false
    cancelAnimationFrame(this.raf)
  }

  private firstFrame = true
  private override: { cam: V3; target: V3; stop: number } | null = null

  /** Hold the camera at a fixed view (used to photograph the dioramas). Pass null to follow the scroll again. */
  setOverride(view: { cam: V3; target: V3; stop: number } | null) {
    this.override = view
    if (view) this.target = this.progress = view.stop
  }

  /** Bricks and studs in the scene, for the curious. */
  stats() {
    let bricks = 0
    let studs = 0
    this.scene.traverse((o) => {
      const m = o as THREE.InstancedMesh
      if (!m.isInstancedMesh) return
      if (m.geometry.type === "BoxGeometry") bricks += m.count
      else studs += m.count
    })
    return { bricks, studs }
  }

  private frame(dt: number) {
    this.clock += dt
    const k = this.motion ? 1 - Math.exp(-dt * 4.5) : 1
    this.progress += (this.target - this.progress) * k
    if (Math.abs(this.target - this.progress) < 1e-4) this.progress = this.target
    const p = this.progress
    const n = STOPS.length - 1
    const i = Math.min(n - 1, Math.floor(p))
    const t = p - i
    const e = dwell(t)

    // Camera.
    const a = this.stopIndex[i]
    const b = this.stopIndex[i + 1]
    const u = (a + (b - a) * e) / (this.camCurve.points.length - 1)
    this.camera.position.copy(this.camCurve.getPoint(u))
    const look = this.tgtCurve.getPoint(u)
    if (this.override) {
      this.camera.position.set(...this.override.cam)
      look.set(...this.override.target)
    } else if (this.portrait) {
      // Tall screens are narrow: turn toward the diorama beside the road (it sits opposite the card).
      const aim = (k: number) => STOPS[k].portraitAim ?? (k === 0 || k === n ? 0 : STOPS[k].card === "left" ? 1 : -1)
      const dx = (aim(i) + (aim(i + 1) - aim(i)) * e) * 8
      look.x += dx
      this.camera.position.x += dx * 0.35
      // Step back a little so the Needle stays in the narrow frame.
      this.camera.position.lerp(look, -0.18)
    }
    // The elevator ride: the camera rises alongside the car.
    if (!this.override && STOPS[i].next === "ride") {
      const rc = rideCamera(e)
      this.camera.position.set(...rc.cam)
      look.set(...rc.target)
    }
    // A little parallax from the pointer, so the scene answers the mouse.
    if (!this.override && this.motion) {
      this.pointerS.lerp(this.pointer, 1 - Math.exp(-dt * 3))
      const fwd = look.clone().sub(this.camera.position)
      const dist = fwd.length()
      const right = fwd.cross(this.camera.up).normalize()
      this.camera.position.addScaledVector(right, this.pointerS.x * dist * 0.035).y += this.pointerS.y * dist * 0.025
    }
    this.camera.lookAt(look)
    // Slide the picture away from the text card: +1 when the card is on the left.
    const sideOf = (k: number) => (STOPS[k].card === "left" ? 1 : -1)
    this.side = this.override ? 0 : sideOf(i) + (sideOf(i + 1) - sideOf(i)) * e
    this.applyView()

    // Light and sky.
    const atmo = blend(STOPS[i].atmo, STOPS[i + 1].atmo, e)
    this.applyAtmosphere(atmo, look)

    // Minifigure.
    this.updateKen(i, t, dt)

    // Plane for the flight west.
    if (STOPS[i].next === "fly" && t > 0.12 && t < 0.78) {
      const f = clamp01((t - 0.12) / 0.76)
      const from = v(STOPS[i].ken)
      const to = v(STOPS[i + 1].ken)
      const pos = from.clone().lerp(to, f)
      pos.y = 10 + Math.sin(f * Math.PI * 0.9) * 72
      pos.x -= Math.sin(f * Math.PI) * 8
      this.plane.position.copy(pos)
      this.plane.rotation.set(Math.cos(f * Math.PI) * 0.22, Math.atan2(-(to.x - from.x), -(to.z - from.z)), Math.sin(f * Math.PI * 2) * 0.25, "YXZ")
      this.plane.visible = true
    } else this.plane.visible = false

    for (const c of this.clouds) {
      if (this.motion) c.position.x += dt * c.userData.speed
      if (c.position.x > 400) c.position.x = -400
    }

    this.updateFireworks(atmo.night)

    const f: Frame = { t: this.clock, dt, p, motion: this.motion }
    for (const piece of this.pieces) piece.update?.(f)

    if (this.composer && this.bloom) {
      // Daylight whites stay crisp; at night windows, lamps, fireworks and the flame glow.
      const dark = Math.max(0, atmo.night - 0.4) / 0.6
      this.bloom.strength = 0.08 + dark * 0.55
      this.bloom.threshold = 1.3 - dark * 0.55
      this.composer.render(dt)
    } else this.renderer.render(this.scene, this.camera)
    if (this.firstFrame) {
      this.firstFrame = false
      this.opts.onFirstFrame?.()
    }
  }

  private updateKen(i: number, t: number, dt: number) {
    const from = STOPS[i]
    const to = STOPS[i + 1]
    const prev = this.kenPos.clone()
    let visible = true
    if (from.next === "walk") {
      const w = clamp01((t - 0.1) / 0.8)
      const z = from.ken[2] + (to.ken[2] - from.ken[2]) * w
      const off0 = from.ken[0] - roadX(from.ken[2])
      const off1 = to.ken[0] - roadX(to.ken[2])
      this.kenPos.set(roadX(z) + off0 + (off1 - off0) * w, 0.4, z)
    } else if (from.next === "ride") {
      // Step from the door into the glass car, ride up, step out on top.
      const e = dwell(t)
      const car = elevatorAt(e)
      if (e >= 0.985) this.kenPos.set(...to.ken)
      else if (t < 0.12) {
        const w = t / 0.12
        this.kenPos.set(from.ken[0] + (car[0] - from.ken[0]) * w, 0.4, from.ken[2] + (car[2] - from.ken[2]) * w)
      } else this.kenPos.set(car[0], car[1] + 0.4, car[2])
    } else {
      // Flights and launches: off the map in the middle, then arrive.
      visible = t < 0.2 || t > 0.8
      this.kenPos.set(...(t < 0.5 ? from.ken : to.ken))
    }
    // At a stop where he goes inside, the diorama has its own minifig: hide the walker there.
    if ((from.inside && t < 0.12) || (to.inside && t > 0.88)) visible = false
    const moved = this.kenPos.distanceTo(prev)
    const walking = visible && moved > 0.02 && moved < 5
    const gear = (t < 0.5 ? from : to).gear
    const kp = this.kenPos
    let yaw: number
    if (walking) yaw = Math.atan2(kp.x - prev.x, kp.z - prev.z)
    else yaw = Math.atan2(this.camera.position.x - kp.x, this.camera.position.z - kp.z)
    let d = yaw - this.kenYaw
    d = Math.atan2(Math.sin(d), Math.cos(d))
    this.kenYaw += d * Math.min(1, dt * 8)
    for (const [g, fig] of this.kens) {
      const on = visible && g === gear
      fig.root.visible = on
      if (!on) continue
      fig.root.position.copy(kp)
      fig.root.rotation.y = this.kenYaw
      // A hop and a spin when clicked.
      if (this.hop >= 0) {
        this.hop += dt
        const h = this.hop / 0.75
        if (h >= 1) this.hop = -1
        else {
          fig.root.position.y += Math.sin(Math.PI * h) * 3.4
          fig.root.rotation.y += h * Math.PI * 2
        }
      }
      fig.waving = !walking && (t < 0.12 || t > 0.88)
      fig.update(this.motion ? dt : 0, walking ? 1 : 0)
    }
    this.updateNotes(visible && gear === "headphones" ? this.kenPos : null)
  }

  // Music notes drifting up from the headphones.
  private notes!: THREE.InstancedMesh
  private noteM = new THREE.Matrix4()
  private noteP = new THREE.Vector3()
  private noteS = new THREE.Vector3()
  private updateNotes(at: THREE.Vector3 | null) {
    this.notes.visible = !!at && this.motion
    if (!at || !this.motion) return
    const n = this.notes.count
    for (let i = 0; i < n; i++) {
      const life = (this.clock * 0.45 + i / n) % 1
      this.noteP.set(at.x + Math.sin(i * 2.3 + life * 4) * 1.6, at.y + 5.4 + life * 7, at.z + Math.cos(i * 1.7) * 0.8)
      const size = Math.sin(Math.PI * Math.min(1, life * 1.4)) * 1.1
      this.noteM.compose(this.noteP, this.camera.quaternion, this.noteS.setScalar(Math.max(0, size)))
      this.notes.setMatrixAt(i, this.noteM)
    }
    this.notes.instanceMatrix.needsUpdate = true
  }

  private fwM = new THREE.Matrix4()
  private fwQ = new THREE.Quaternion()
  private fwP = new THREE.Vector3()
  private fwS = new THREE.Vector3()
  private updateFireworks(night: number) {
    const on = night > 0.7 && this.motion
    this.fireworks.visible = on
    if (!on) return
    const [nx, , nz] = NEEDLE
    const period = 3.2
    this.sparks.forEach((s, i) => {
      const t = this.clock / period + s.burst / 6
      const cycle = Math.floor(t)
      const age = t - cycle
      const r = rng(cycle * 13 + s.burst * 101)
      const ox = nx + (r() - 0.5) * 150
      const oy = 150 + r() * 55
      const oz = nz - 10 - r() * 90
      const reach = 32 * (1 - Math.pow(1 - age, 3))
      this.fwP.set(ox + s.dir.x * reach, oy + s.dir.y * reach - age * age * 14, oz + s.dir.z * reach)
      const sc = age < 0.08 ? 0 : (1 - age) * 1.6
      this.fwM.compose(this.fwP, this.fwQ, this.fwS.setScalar(sc))
      this.fireworks.setMatrixAt(i, this.fwM)
    })
    this.fireworks.instanceMatrix.needsUpdate = true
  }

  private sunDir = new THREE.Vector3()
  private applyAtmosphere(a: Atmosphere, look: THREE.Vector3) {
    const u = this.sky.uniforms
    u.uTop.value.setHex(a.top)
    u.uHorizon.value.setHex(a.horizon)
    u.uBottom.value.setHex(a.bottom)
    u.uSun.value.setHex(a.sun)
    u.uNight.value = a.night
    const az = THREE.MathUtils.degToRad(a.az)
    const el = THREE.MathUtils.degToRad(a.el)
    this.sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el))
    u.uSunDir.value.copy(this.sunDir)
    this.sky.mesh.position.copy(this.camera.position)

    const sun = this.lights.sun
    sun.color.setHex(a.sun)
    sun.intensity = a.sunIntensity
    sun.target.position.copy(look)
    sun.position.copy(look).addScaledVector(this.sunDir, 300)
    this.lights.hemi.intensity = a.hemi
    this.lights.hemi.color.setHex(a.top).lerp(WHITE, 0.55)
    this.fog.color.setHex(a.fog)
    this.scene.environmentIntensity = 1 - a.night * 0.82
    this.uplight.intensity = Math.max(0, a.night - 0.75) * 4 * 6000
    brickUniforms.uNight.value = a.night
  }

  /** Drop the pixel ratio if frames are slow. */
  private adapt(dt: number) {
    if (this.opts.fixedQuality) return
    this.frameTimes.push(dt)
    if (this.frameTimes.length < 90) return
    const avg = this.frameTimes.reduce((s, x) => s + x, 0) / this.frameTimes.length
    this.frameTimes = []
    if (avg > 1 / 40 && this.composer) {
      // First thing to go when frames are slow: the post-processing.
      this.composer.dispose()
      this.composer = null
    } else if (avg > 1 / 40 && this.dpr > 1) {
      this.dpr = Math.max(1, this.dpr - 0.25)
      this.renderer.setPixelRatio(this.dpr)
      this.resize(this.size.w, this.size.h)
    } else if (avg > 1 / 30 && this.renderer.shadowMap.enabled) {
      this.renderer.shadowMap.enabled = false
      this.scene.traverse((o) => {
        if ((o as THREE.Mesh).material) ((o as THREE.Mesh).material as THREE.Material).needsUpdate = true
      })
    }
  }

  dispose() {
    this.stop()
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh
      m.geometry?.dispose()
      const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : []
      for (const mat of mats) {
        for (const val of Object.values(mat)) if (val instanceof THREE.Texture) val.dispose()
        mat.dispose()
      }
    })
    this.scene.environment?.dispose()
    this.renderer.dispose()
  }
}

function blend(a: Atmosphere, b: Atmosphere, t: number): Atmosphere {
  const c = new THREE.Color()
  const col = (x: number, y: number) => lerpColor(x, y, t, c).getHex()
  const num = (x: number, y: number) => x + (y - x) * t
  return {
    top: col(a.top, b.top),
    horizon: col(a.horizon, b.horizon),
    bottom: col(a.bottom, b.bottom),
    sun: col(a.sun, b.sun),
    sunIntensity: num(a.sunIntensity, b.sunIntensity),
    hemi: num(a.hemi, b.hemi),
    fog: col(a.fog, b.fog),
    night: num(a.night, b.night),
    az: num(a.az, b.az),
    el: num(a.el, b.el),
  }
}
