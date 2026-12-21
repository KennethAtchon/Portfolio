import * as THREE from "three"
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js"
import type { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js"
import type { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js"
import type { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js"
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js"
import { brickUniforms, buildChunked, buildGrid, plastic, setGlossyBricks } from "../bricks/build"
import { Grid } from "../bricks/grid"
import { kenFig, Minifig, type Headgear } from "../bricks/minifig"
import { createLights, createSky, createWater, groundMaterial, lerpColor, studTexture, type Atmosphere } from "./env"
import { buildWaterfront, isWater } from "./water"
import { cloud, mountain, pine, rng, roundTree, yellowBrickRoad } from "./kit"
import { boats, FARMS, farms, flowers, plazaCrowd, streetlights, TOWNS, towns } from "./extras"
import { street, streetDist } from "./street"
import { apollo, brazil, crownPoint, laneTech, rainier, seattle, spaceNeedle, type Frame, type Piece } from "./landmarks"
import { chicago, inCity } from "./chicago"
import { inMetro, metro } from "./metro"
import { purdueNorthwest } from "./pnw"
import { campus, espressoStand, takeawayCup } from "./campus"
import { classroomWalk, COFFEE, dwell, elevatorAt, NEEDLE, PLACES, rideCamera, STOPS, VIA, roadX, type V3 } from "./layout"

export type Quality = "high" | "low"
export type LoadProgress = (fraction: number, label: string) => void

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

// Pixels the post-processing chain may draw per frame (about 1440×900 at 1.7×), and without it.
const PIXEL_BUDGET = { post: 2.4e6, direct: 3.8e6 }
// Beyond this distance studs, minifigs and other small parts are smaller than a pixel: skip them.
const DETAIL_FAR = { high: 190, low: 140 }

const v = (a: V3) => new THREE.Vector3(...a)
const WHITE = new THREE.Color(0xffffff)
const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
/** Let the browser paint (and the loader animate) between build steps. */
const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => setTimeout(r, 0)))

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
  private kenPrev = new THREE.Vector3()
  private kenYaw = 0
  private stride = 0
  private cup = takeawayCup()
  private grip = new THREE.Vector3()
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
  private loaded = false
  private warming = false
  readonly motion: boolean

  constructor(
    private canvas: HTMLCanvasElement,
    private opts: { quality: Quality; reducedMotion: boolean; fixedQuality?: boolean; onFirstFrame?: () => void },
  ) {
    this.motion = !opts.reducedMotion
    // The post-processing chain does its own anti-aliasing, so only the direct path asks for MSAA.
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: opts.quality !== "high", powerPreference: "high-performance", alpha: false })
    // Neutral keeps the plastic colours true; ACES greys them out.
    // Checking each shader for errors makes the browser wait for it to compile; skip that in production.
    this.renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production"
    this.renderer.toneMapping = THREE.NeutralToneMapping
    this.renderer.toneMappingExposure = 0.92
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.maxDpr = opts.quality === "high" ? 2 : 1.5
    this.dpr = Math.min(window.devicePixelRatio || 1, this.maxDpr)
    this.renderer.setPixelRatio(this.dpr)
    this.scene.fog = this.fog
    setGlossyBricks(opts.quality === "high")
    const size = opts.quality === "high" ? 2048 : 1024
    this.lights.sun.shadow.mapSize.set(size, size)
    this.scene.add(this.sky.mesh, this.lights.hemi, this.lights.sun, this.lights.sun.target)

    // Camera path: every stop, plus extra waypoints inside some transitions.
    const cams: THREE.Vector3[] = []
    const tgts: THREE.Vector3[] = []
    STOPS.forEach((s, i) => {
      this.stopIndex.push(cams.length)
      cams.push(v(s.cam))
      tgts.push(v(s.target))
      for (const via of VIA[i] ?? []) {
        cams.push(v(via.cam))
        tgts.push(v(via.target))
      }
    })
    this.camCurve = new THREE.CatmullRomCurve3(cams, false, "centripetal")
    this.tgtCurve = new THREE.CatmullRomCurve3(tgts, false, "centripetal")
  }

  /**
   * Build the world a piece at a time, yielding between pieces so the page stays responsive and the
   * loader can show real progress. Shaders compile before the first frame, in parallel where the GPU
   * driver allows it, so the first scroll doesn't stutter.
   */
  async load(onProgress: LoadProgress = () => {}) {
    const steps: [string, () => void][] = [
      ["Laying the baseplate", () => this.buildGround()],
      ["Building Chicago", () => this.addAll(chicago(this.opts.quality === "low"))],
      ["Building Lane Tech", () => this.place(laneTech(), PLACES.laneTech.at, PLACES.laneTech.yaw)],
      ["Building Crown Point", () => this.place(crownPoint(), PLACES.crownPoint.at, PLACES.crownPoint.yaw)],
      ["Building Purdue Northwest", () => this.place(purdueNorthwest(), PLACES.pnw.at, PLACES.pnw.yaw)],
      ["Building Seattle", () => {
        const hub = seattle()
        campus(hub.group)
        this.place(hub, PLACES.seattle.at, PLACES.seattle.yaw)
        this.place(espressoStand(), COFFEE)
        this.scene.add(this.cup)
      }],
      ["Building Brazil", () => this.place(brazil(), PLACES.brazil.at, PLACES.brazil.yaw)],
      ["Building Apollo", () => this.place(apollo(), PLACES.apollo.at, PLACES.apollo.yaw)],
      ["Building the Space Needle", () => this.buildNeedle()],
      ["Raising the mountains", () => this.buildMountains()],
      ["Planting trees", () => this.buildTrees()],
      ["Building towns and farms", () => this.addAll([towns(), farms()])],
      ["Building the neighbourhoods", () => this.addAll(metro(this.opts.quality === "high"))],
      ["Starting the traffic", () => this.buildLife()],
      ["Hanging the clouds", () => this.buildSky()],
    ]
    const total = steps.length + 2
    for (let i = 0; i < steps.length; i++) {
      onProgress(i / total, steps[i][0])
      await nextFrame()
      steps[i][1]()
    }
    if (this.opts.quality === "high") {
      onProgress(steps.length / total, "Polishing the plastic")
      await this.setupPost()
    }
    onProgress((steps.length + 1) / total, "Warming up the GPU")
    await nextFrame()
    this.scene.updateMatrixWorld(true)
    this.collectDetail()
    // Things that start hidden still need their shaders ready.
    const hidden = [this.plane, this.fireworks, this.notes]
    for (const o of hidden) o.visible = true
    try {
      await this.renderer.compileAsync(this.scene, this.camera)
    } catch {
      this.renderer.compile(this.scene, this.camera)
    }
    for (const o of hidden) o.visible = false
    // Draw once while the loader still covers the page: geometry uploads, the shadow map and the
    // post passes' shaders all land here instead of stuttering the reveal.
    this.progress = this.target
    const first = this.firstFrame
    this.firstFrame = false
    this.warming = true
    this.frame(0)
    this.warming = false
    this.firstFrame = first
    await this.gpuDone()
    this.loaded = true
    onProgress(1, "Ready")
  }

  /** Wait, without blocking the page, until the GPU has worked through everything sent so far. */
  private async gpuDone(limit = 6000) {
    const gl = this.renderer.getContext()
    if (typeof WebGL2RenderingContext === "undefined" || !(gl instanceof WebGL2RenderingContext)) return nextFrame()
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    if (!sync) return nextFrame()
    gl.flush()
    const start = performance.now()
    while (performance.now() - start < limit) {
      await nextFrame()
      const status = gl.clientWaitSync(sync, 0, 0)
      if (status !== gl.TIMEOUT_EXPIRED) break
    }
    gl.deleteSync(sync)
  }

  private composer: EffectComposer | null = null
  private bloom: UnrealBloomPass | null = null
  private gtao: GTAOPass | null = null

  /**
   * Ambient occlusion for the gaps between bricks, bloom for anything that glows, SMAA for edges.
   * Loaded on demand, so phones never download it. One plain half-float target (no MSAA): about a
   * quarter of the memory a 4× multisampled chain needs. AO runs at half resolution.
   */
  private async setupPost() {
    const [{ EffectComposer }, { RenderPass }, { GTAOPass }, { UnrealBloomPass }, { OutputPass }, { SMAAPass }] = await Promise.all([
      import("three/examples/jsm/postprocessing/EffectComposer.js"),
      import("three/examples/jsm/postprocessing/RenderPass.js"),
      import("three/examples/jsm/postprocessing/GTAOPass.js"),
      import("three/examples/jsm/postprocessing/UnrealBloomPass.js"),
      import("three/examples/jsm/postprocessing/OutputPass.js"),
      import("three/examples/jsm/postprocessing/SMAAPass.js"),
    ])
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType })
    const composer = new EffectComposer(this.renderer, target)
    composer.addPass(new RenderPass(this.scene, this.camera))
    const gtao = new GTAOPass(this.scene, this.camera, 1, 1)
    const setSize = gtao.setSize.bind(gtao)
    gtao.setSize = (w: number, h: number) => setSize(Math.max(1, Math.round(w / 2)), Math.max(1, Math.round(h / 2)))
    gtao.updateGtaoMaterial({ radius: 2.4, distanceExponent: 1.6, thickness: 1.6, scale: 1.6, samples: 12, distanceFallOff: 1 })
    gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 10 })
    gtao.blendIntensity = 1
    composer.addPass(gtao)
    const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.2, 0.55, 0.92)
    composer.addPass(bloom)
    composer.addPass(new OutputPass())
    composer.addPass(new SMAAPass())
    this.composer = composer
    this.bloom = bloom
    this.gtao = gtao
    this.resize(this.size.w, this.size.h)
  }

  private place(piece: Piece, at: V3, yaw = 0) {
    piece.group.position.set(...at)
    piece.group.rotation.y = yaw
    this.scene.add(piece.group)
    this.pieces.push(piece)
  }

  private addAll(pieces: Piece[]) {
    for (const piece of pieces) {
      this.scene.add(piece.group)
      this.pieces.push(piece)
    }
  }

  private buildGround() {
    const pmrem = new THREE.PMREMGenerator(this.renderer)
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    pmrem.dispose()
    const studs = studTexture()
    // Lake Michigan and the Chicago River are cut into the ground; Elliott Bay lies on top of it.
    this.scene.add(buildWaterfront(groundMaterial(studs), studs, this.opts.quality === "high"))
    const bay = createWater(460, 760, studs)
    bay.position.set(-320, 0.12, -1000)
    this.scene.add(bay)
    // Kenneth's yellow brick road, from Chicago to the Needle. Cars and trucks have their own street.
    const roadGrid = new Grid("plate")
    const pts: [number, number][] = []
    for (let z = 170; z >= -932; z -= 2) pts.push([roadX(z), z])
    yellowBrickRoad(roadGrid, pts, 8)
    this.scene.add(buildChunked(roadGrid, 80, { studs: false }))
    this.kenPos.set(...STOPS[0].ken)
    this.kenPrev.copy(this.kenPos)
  }

  private buildNeedle() {
    this.place(spaceNeedle(), NEEDLE)
    this.uplight.position.set(NEEDLE[0] + 40, 150, NEEDLE[2] + 55)
    this.scene.add(this.uplight)
  }

  private buildMountains() {
    this.place(rainier(), [-620, 0, -2350])
    // The mountains you fly over between Indiana and Washington.
    const peaks = new Grid("brick")
    PEAKS.forEach(([x, z, r, h], i) => mountain(peaks, x, z, r, h, 0.5, i + 3))
    const pk = buildGrid(peaks, { studs: false })
    pk.scale.setScalar(2)
    this.scene.add(pk)
  }

  /** Trees in 160-stud chunks, so off-screen chunks are culled and far ones drop their studs. */
  private buildTrees() {
    const chunks = new Map<string, Grid>()
    const r = rng(11)
    const keepOut = [...Object.values(PLACES).filter((p) => p !== PLACES.chicago).map((p) => p.at), NEEDLE]
    let planted = 0
    for (let i = 0; i < 4000 && planted < 300; i++) {
      const x = Math.round((r() - 0.5) * 520)
      const z = Math.round(150 - r() * 1150)
      if ((Math.abs(x - PLACES.seattle.at[0]) < 52 && Math.abs(z - PLACES.seattle.at[2]) < 42) || Math.abs(x - roadX(z)) < 10 || (Math.abs(z - COFFEE[2]) < 12 && Math.abs(x - COFFEE[0]) < 18)) continue
      if (inCity(x, z, 6) || inMetro(x, z) || streetDist(x, z) < 9 || isWater(x, z) || isWater(x + 3, z) || isWater(x - 3, z) || isWater(x, z + 3) || isWater(x, z - 3)) continue
      if (keepOut.some(([px, , pz]) => Math.hypot(x - px, z - pz) < 42)) continue
      if (TOWNS.some(([tx, tz]) => Math.abs(x - tx) < 24 && Math.abs(z - tz) < 20)) continue
      if (FARMS.some(([fx, fz]) => x > fx - 30 && x < fx + 40 && z > fz - 36 && z < fz + 20)) continue
      if (x < -85 && z < -615) continue
      if (PEAKS.some(([mx, mz, mr]) => Math.hypot(x - mx * 2, z - mz * 2) < mr * 2 + 4)) continue
      if (Math.abs(x + 24) < 5 && z < MONO[0] + 5 && z > MONO[1] - 5) continue
      const k = `${Math.floor(x / 160)},${Math.floor(z / 160)}`
      let trees = chunks.get(k)
      if (!trees) chunks.set(k, (trees = new Grid("brick")))
      if (z < -430) pine(trees, x, 0, z, r() < 0.4 ? 2 : 1)
      else if (r() < 0.25) pine(trees, x, 0, z)
      else roundTree(trees, x, 0, z, 2 + r() * 1.2, r() < 0.5 ? "brightGreen" : "green")
      planted++
    }
    for (const trees of chunks.values()) this.scene.add(buildGrid(trees, { shadows: this.opts.quality === "high" }))
  }

  private buildLife() {
    this.addAll([...street(this.opts.quality === "high"), streetlights(), flowers(), boats(), plazaCrowd()])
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
  }

  private buildSky() {
    // Clouds.
    for (let i = 0; i < 30; i++) {
      const c = buildGrid(cloud(i + 1), { shadows: false, studs: i % 2 === 0 })
      const rr = rng(100 + i)
      const inFlight = i < 12
      c.position.set((rr() - 0.5) * (inFlight ? 300 : 800), inFlight ? 70 + rr() * 26 : 95 + rr() * 70, inFlight ? -430 - rr() * 130 : 150 - rr() * 1200)
      // Drifting clouds must stay above the chase camera's sightline.
      if (inFlight) c.position.y += 43
      c.scale.setScalar(inFlight ? 1.4 : 2)
      c.userData.speed = 0.6 + rr() * 1.2
      this.clouds.push(c)
      this.scene.add(c)
    }

    // The plane for the flight west.
    const pg = new Grid("brick")
    pg.box(-1, 0, -7, 3, 2, 15, "white")
    pg.box(-1, 2, -5, 3, 1, 11, "white")
    for (const side of [-1, 1]) {
      for (let i = 2; i <= 10; i++) {
        const edge = Math.floor((i - 2) * 0.58) - 2
        pg.box(i * side, 0, edge, 1, 1, i > 8 ? 2 : 4, i > 8 ? "blue" : "white")
      }
      pg.box(side * 10, 1, 2, 1, 1, 2, "blue")
      const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.83, 0.74, 3.7, 16), plastic("silver"))
      engine.rotation.x = Math.PI / 2
      engine.position.set(side * 4.7, -0.66, -0.55)
      const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 3.74, 16), plastic("black"))
      vent.rotation.x = Math.PI / 2
      vent.position.copy(engine.position)
      this.plane.add(engine, vent)
      pg.box(side, 0, -6, 1, 1, 12, "azure")
    }
    pg.box(0, 1, -9, 1, 1, 1, "white")
    pg.box(-1, 2, -6, 3, 1, 1, "darkBlue")
    pg.box(-3, 0, 6, 7, 1, 2, "white")
    pg.box(0, 2, 5, 1, 1, 3, "blue")
    pg.box(0, 3, 6, 1, 2, 2, "blue")
    pg.set(0, 5, 7, "azure")
    pg.box(-1, 1, 6, 3, 1, 2, "skyGlass")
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

    // The first outfits, so the opening scenes don't build a minifig mid-scroll.
    for (const gear of ["none", "beanie"] as Headgear[]) this.ken(gear)
  }

  /** The minifig in a given outfit, built the first time it's needed. */
  private ken(gear: Headgear) {
    let k = this.kens.get(gear)
    if (!k) {
      k = new Minifig(kenFig(gear))
      k.root.visible = false
      this.kens.set(gear, k)
      this.scene.add(k.root)
    }
    return k
  }

  // Small parts (studs, crowds) get hidden beyond DETAIL_FAR; checked a few times a second.
  private detail: THREE.Object3D[] = []
  private detailTick = 0
  private sphere = new THREE.Sphere()
  private collectDetail() {
    this.detail = []
    this.scene.traverse((o) => {
      if (o.userData.detail) this.detail.push(o)
    })
  }
  private updateDetail() {
    if (++this.detailTick % 6 !== 0) return
    const far = DETAIL_FAR[this.opts.quality]
    const cam = this.camera.position
    for (const o of this.detail) {
      const m = o as THREE.InstancedMesh
      if (!m.boundingSphere) m.computeBoundingSphere()
      this.sphere.copy(m.boundingSphere!).applyMatrix4(m.matrixWorld)
      m.visible = cam.distanceTo(this.sphere.center) - this.sphere.radius < far
    }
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
  private pointerHit = new THREE.Vector2()

  /** Pointer position in -1…1 across the viewport, for parallax. */
  setPointer(x: number, y: number) {
    this.pointer.set(x, y)
  }

  /** Is the minifigure under this point (-1…1)? */
  hits(x: number, y: number) {
    const fig = [...this.kens.values()].find((f) => f.root.visible)
    if (!fig) return false
    this.ray.setFromCamera(this.pointerHit.set(x, y), this.camera)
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
    // Spend at most a fixed number of pixels per frame: big retina screens render a little softer
    // instead of four times slower.
    const budget = this.composer ? PIXEL_BUDGET.post : PIXEL_BUDGET.direct
    const ratio = Math.max(1, Math.min(this.dpr, Math.sqrt(budget / Math.max(1, w * h))))
    this.renderer.setPixelRatio(ratio)
    this.renderer.setSize(w, h, false)
    if (this.composer) {
      this.composer.setPixelRatio(ratio)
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
    // Phones and slower machines draw at 30 fps: half the GPU work and battery, still smooth.
    const minStep = this.opts.quality === "low" ? 1 / 31 : 0
    let acc = 0
    const loop = (now: number) => {
      if (!this.running) return
      this.raf = requestAnimationFrame(loop)
      acc += Math.min(0.1, (now - this.last) / 1000)
      this.last = now
      if (this.paused || !this.loaded || acc < minStep) return
      const dt = Math.min(0.05, acc)
      acc = 0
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

  private look = new THREE.Vector3()
  private fwd = new THREE.Vector3()
  private chase = new THREE.Vector3()
  private flyPos = new THREE.Vector3()
  private atmo = { ...STOPS[0].atmo }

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
    this.camCurve.getPoint(u, this.camera.position)
    const look = this.tgtCurve.getPoint(u, this.look)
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
    if (!this.override && STOPS[i + 1].inside) {
      const focus = THREE.MathUtils.smoothstep(t, 0.25, 0.5) * (1 - THREE.MathUtils.smoothstep(t, 0.73, 0.84))
      const [x, y, z] = classroomWalk(t)
      look.lerp(this.chase.set(x, y + 3, z), focus)
      this.camera.position.lerp(this.chase.set(x - 9, 24, z + 42), focus)
    }
    // The elevator ride: the camera rises alongside the car.
    if (!this.override && STOPS[i].next === "ride") {
      const rc = rideCamera(e)
      this.camera.position.set(...rc.cam)
      look.set(...rc.target)
    }
    // Sample the flight once. Use the same point for the aircraft and the tracking shot.
    const flight = STOPS[i].next === "fly"
    const lock = flight ? THREE.MathUtils.smoothstep(t, 0.13, 0.29) * (1 - THREE.MathUtils.smoothstep(t, 0.72, 0.86)) : 0
    this.plane.visible = lock > 0
    if (this.plane.visible) {
      const f = clamp01((t - 0.13) / 0.73)
      const angle = Math.PI * f
      const pos = this.flyPos.set(6 - 17 * Math.sin(angle), 7 + 63 * Math.sin(angle), -385 - 205 * f)
      this.plane.position.copy(pos)
      this.plane.rotation.set(
        Math.atan2(63 * Math.PI * Math.cos(angle), 205),
        Math.atan2(17 * Math.PI * Math.cos(angle), 205),
        0.22 * Math.sin(2 * angle),
        "YXZ",
      )
      this.plane.scale.setScalar(THREE.MathUtils.smoothstep(t, 0.22, 0.3) * (1 - THREE.MathUtils.smoothstep(t, 0.72, 0.81)))
      if (!this.override) {
        const back = this.portrait ? 53 : 35
        this.chase.set(15 + 9 * Math.cos(angle), 12 + 6 * Math.sin(angle), back).add(pos)
        this.camera.position.lerp(this.chase, lock)
        look.lerp(pos, lock)
      }
    }
    const campusView = THREE.MathUtils.smoothstep(p, 4.8, 4.86) * (1 - THREE.MathUtils.smoothstep(p, 5.16, 5.43))
    if (!this.override && this.portrait) {
      this.camera.position.z += campusView * 26
      if (i === 5) look.x += (roadX(look.z) - look.x) * Math.sin(Math.PI * e)
    }
    if (!this.override && p > 7.5 && p < 8.4) {
      // An establishing shot of the kiosk, then a portrait as he lifts the cup.
      const cafe = THREE.MathUtils.smoothstep(p, 7.5, 7.82) * (1 - THREE.MathUtils.smoothstep(p, 8.17, 8.4))
      const close = THREE.MathUtils.smoothstep(p, 7.98, 8.145) * (1 - THREE.MathUtils.smoothstep(p, 8.16, 8.36))
      const [x, , z] = COFFEE
      if (this.portrait) {
        look.x += 1.4 * cafe
        this.camera.position.z += 2 * cafe
      }
      this.camera.position.lerp(this.chase.set(x + 1.1, 4.9, z + (this.portrait ? 8 : 6.9)), close)
      look.lerp(this.chase.set(x + 2.8, 3.7, z), close)
    }
    // A little parallax from the pointer, so the scene answers the mouse.
    if (!this.override && this.motion) {
      this.pointerS.lerp(this.pointer, 1 - Math.exp(-dt * 3))
      const fwd = this.fwd.copy(look).sub(this.camera.position)
      const dist = fwd.length()
      const right = fwd.cross(this.camera.up).normalize()
      this.camera.position.addScaledVector(right, this.pointerS.x * dist * 0.035).y += this.pointerS.y * dist * 0.025
    }
    this.camera.lookAt(look)
    // Slide the picture away from the text card: +1 when the card is on the left.
    const sideOf = (k: number) => (STOPS[k].card === "left" ? 1 : -1)
    this.side = this.override ? 0 : (sideOf(i) + (sideOf(i + 1) - sideOf(i)) * e) * (1-lock)
    this.side *= 1 - 0.27 * campusView
    this.applyView()

    // Light and sky.
    const atmo = blend(STOPS[i].atmo, STOPS[i + 1].atmo, e, this.atmo)
    this.applyAtmosphere(atmo, look)

    // Minifigure.
    this.updateKen(i, t, dt)

    for (const c of this.clouds) {
      if (this.motion) c.position.x += dt * c.userData.speed
      if (c.position.x > 400) c.position.x = -400
    }

    this.updateFireworks(atmo.night)

    const f: Frame = { t: this.clock, dt, p, motion: this.motion }
    for (const piece of this.pieces) piece.update?.(f)
    this.updateDetail()

    if (this.composer && this.bloom) {
      // Daylight whites stay crisp; at night windows, lamps, fireworks and the flame glow.
      const dark = Math.max(0, atmo.night - 0.4) / 0.6
      this.bloom.enabled = dark > 0.01 || this.warming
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
    const prev = this.kenPrev.copy(this.kenPos)
    let visible = true
    if (to.inside) {
      this.kenPos.set(...classroomWalk(t))
    } else if (from.next === "walk") {
      const w = dwell(t)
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
      visible = t >= 0.86
      this.kenPos.set(...(t < 0.5 ? from.ken : to.ken))
    }
    // At a stop where he goes inside, the diorama has its own minifig: hide the walker there.
    if (to.inside && t >= 0.84) visible = false
    const moved = this.kenPos.distanceTo(prev)
    const walking = visible && moved > 0.002 && moved < 12 && from.next === "walk"
    const p = i + t
    const pickup = THREE.MathUtils.smoothstep(p, 7.84, 7.99)
    const lift = THREE.MathUtils.smoothstep(p, 7.99, 8.13)
    if (walking) this.stride += moved * 1.8
    const gear = to.inside && t > 0.7 ? "none" : (t < 0.5 ? from : to).gear
    const kp = this.kenPos
    let yaw: number
    if (walking) yaw = Math.atan2(kp.x - prev.x, kp.z - prev.z)
    else yaw = Math.atan2(this.camera.position.x - kp.x, this.camera.position.z - kp.z)
    let d = yaw - this.kenYaw
    d = Math.atan2(Math.sin(d), Math.cos(d))
    this.kenYaw += d * Math.min(1, dt * 8)
    // The takeaway cup rests on the counter until the hand closes around it.
    this.cup.position.set(COFFEE[0] + 3.27, COFFEE[1] + 2.8, COFFEE[2] + 1.305)
    const counterPose = THREE.MathUtils.smoothstep(p, 7.8, 7.84) * (1 - THREE.MathUtils.smoothstep(p, 8.14, 8.26))
    this.kenYaw = Math.atan2(Math.sin(this.kenYaw), Math.cos(this.kenYaw)) * (1 - counterPose)
    if (visible) this.ken(gear)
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
      fig.waving = p < 7.78 && !walking && (t < 0.12 || t > 0.88)
      fig.update(this.motion ? dt : 0, walking ? 1 : 0, walking && this.motion ? this.stride : undefined)
      if (pickup > 0) {
        fig.reachForCup(pickup, lift, this.grip)
        if (p >= 7.99) {
          this.cup.position.copy(this.grip)
          this.cup.position.y -= 0.42
        }
      }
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

  private bursts: [number, number, number, number][] = []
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
    // Each burst's origin and age, once per frame.
    for (let b = 0; b < 6; b++) {
      const t = this.clock / period + b / 6
      const cycle = Math.floor(t)
      const r = rng(cycle * 13 + b * 101)
      this.bursts[b] = [nx + (r() - 0.5) * 150, 150 + r() * 55, nz - 10 - r() * 90, t - cycle]
    }
    this.sparks.forEach((s, i) => {
      const [ox, oy, oz, age] = this.bursts[s.burst]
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
    this.composer?.dispose()
    this.composer = null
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

const blendColor = new THREE.Color()
/** Mix two atmospheres into `out` (reused every frame, so nothing is allocated). */
function blend(a: Atmosphere, b: Atmosphere, t: number, out: Atmosphere): Atmosphere {
  const col = (x: number, y: number) => lerpColor(x, y, t, blendColor).getHex()
  const num = (x: number, y: number) => x + (y - x) * t
  out.top = col(a.top, b.top)
  out.horizon = col(a.horizon, b.horizon)
  out.bottom = col(a.bottom, b.bottom)
  out.sun = col(a.sun, b.sun)
  out.sunIntensity = num(a.sunIntensity, b.sunIntensity)
  out.hemi = num(a.hemi, b.hemi)
  out.fog = col(a.fog, b.fog)
  out.night = num(a.night, b.night)
  out.az = num(a.az, b.az)
  out.el = num(a.el, b.el)
  return out
}
