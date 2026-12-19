import * as THREE from "three"

// Sky, ground, water and light. Everything here is driven by an `Atmosphere`, which the journey blends
// from chapter to chapter (dawn over Chicago, golden hour in Seattle, night at the top of the Needle).

export type Atmosphere = {
  top: number
  horizon: number
  bottom: number
  sun: number
  sunIntensity: number
  hemi: number
  fog: number
  night: number
  /** Sun direction: azimuth and elevation in degrees. */
  az: number
  el: number
}

export function studTexture(size = 64) {
  const c = document.createElement("canvas")
  c.width = c.height = size
  const g = c.getContext("2d")!
  g.fillStyle = "rgb(226,226,226)"
  g.fillRect(0, 0, size, size)
  const r = size * 0.3
  const cx = size / 2
  // Soft shadow to the lower right, then the stud face with a highlight.
  g.fillStyle = "rgba(0,0,0,0.22)"
  g.beginPath()
  g.arc(cx + size * 0.05, cx + size * 0.06, r, 0, Math.PI * 2)
  g.fill()
  const grad = g.createLinearGradient(cx - r, cx - r, cx + r, cx + r)
  grad.addColorStop(0, "rgb(255,255,255)")
  grad.addColorStop(1, "rgb(214,214,214)")
  g.fillStyle = grad
  g.beginPath()
  g.arc(cx, cx, r, 0, Math.PI * 2)
  g.fill()
  g.strokeStyle = "rgba(0,0,0,0.12)"
  g.lineWidth = size * 0.02
  g.stroke()
  // Faint seams between baseplate cells so large areas still read as plastic.
  g.strokeStyle = "rgba(0,0,0,0.035)"
  g.strokeRect(0, 0, size, size)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

export function createSky() {
  const uniforms = {
    uTop: { value: new THREE.Color() },
    uHorizon: { value: new THREE.Color() },
    uBottom: { value: new THREE.Color() },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uSun: { value: new THREE.Color() },
    uNight: { value: 0 },
  }
  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }`,
    fragmentShader: `
      uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uBottom; uniform vec3 uSunDir; uniform vec3 uSun; uniform float uNight;
      varying vec3 vDir;
      float hash(vec3 p){ p = fract(p*0.3183099+.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      void main(){
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 col = h > 0.0 ? mix(uHorizon, uTop, pow(smoothstep(0.0, 0.55, h), 0.8)) : mix(uHorizon, uBottom, smoothstep(0.0, -0.2, h));
        float s = max(dot(d, normalize(uSunDir)), 0.0);
        col += uSun * (pow(s, 900.0) * 3.0 + pow(s, 12.0) * 0.28) * (1.0 - uNight * 0.85);
        // Stars: square, like 1x1 round plates seen from far away.
        vec3 cell = floor(d * 220.0);
        float st = step(0.9965, hash(cell)) * smoothstep(0.05, 0.3, h);
        col += vec3(st) * uNight * 0.9;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(5000, 32, 16), mat)
  mesh.frustumCulled = false
  mesh.renderOrder = -1
  return { mesh, uniforms }
}

export function createGround(tex: THREE.Texture) {
  const size = 4000
  const t = tex.clone()
  t.repeat.set(size, size)
  t.needsUpdate = true
  const geo = new THREE.PlaneGeometry(size, size)
  geo.rotateX(-Math.PI / 2)
  const mat = new THREE.MeshStandardMaterial({ color: 0x3f8c48, map: t, roughness: 0.55, envMapIntensity: 0.3 })
  const mesh = new THREE.Mesh(geo, mat)
  mesh.receiveShadow = true
  return mesh
}

/** Flat water made of transparent tiles, with a slow ripple in the shader. */
export function createWater(w: number, d: number, tex: THREE.Texture) {
  const t = tex.clone()
  t.repeat.set(w / 2, d / 2)
  t.needsUpdate = true
  const geo = new THREE.PlaneGeometry(w, d)
  geo.rotateX(-Math.PI / 2)
  const mat = new THREE.MeshStandardMaterial({
    color: 0x2f86c9,
    roughness: 0.08,
    metalness: 0.15,
    transparent: true,
    opacity: 0.88,
    envMapIntensity: 1.1,
    bumpMap: t,
    bumpScale: 0.6,
  })
  const mesh = new THREE.Mesh(geo, mat)
  mesh.receiveShadow = true
  return mesh
}

export function createLights() {
  const hemi = new THREE.HemisphereLight(0xdfefff, 0x5a7a4a, 1)
  const sun = new THREE.DirectionalLight(0xffffff, 2)
  sun.castShadow = true
  sun.shadow.bias = -0.0004
  sun.shadow.normalBias = 0.04
  const cam = sun.shadow.camera
  cam.left = cam.bottom = -75
  cam.right = cam.top = 75
  cam.near = 1
  cam.far = 600
  return { hemi, sun }
}

const c1 = new THREE.Color()
const c2 = new THREE.Color()
export function lerpColor(a: number, b: number, t: number, out: THREE.Color) {
  return out.copy(c1.setHex(a)).lerp(c2.setHex(b), t)
}
