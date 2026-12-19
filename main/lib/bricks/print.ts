import * as THREE from "three"

// Printed tiles and signs: text drawn on a canvas and mapped onto a thin slab, like a decorated part.
export type PrintOptions = {
  bg?: string
  fg?: string
  font?: string
  /** Size of the slab in studs. */
  w: number
  h: number
  depth?: number
  border?: string
  lines?: string[]
}

const FONT = "800 {size}px 'Bricolage Grotesque', ui-sans-serif, system-ui, sans-serif"

export function printedSign(text: string, opts: PrintOptions): THREE.Mesh {
  const { bg = "#1b2a34", fg = "#ffffff", w, h, depth = 0.3, border } = opts
  const lines = opts.lines ?? [text]
  const ppu = 64
  const c = document.createElement("canvas")
  c.width = Math.round(w * ppu)
  c.height = Math.round(h * ppu)
  const g = c.getContext("2d")!
  g.fillStyle = bg
  g.fillRect(0, 0, c.width, c.height)
  if (border) {
    g.strokeStyle = border
    g.lineWidth = ppu * 0.12
    g.strokeRect(ppu * 0.14, ppu * 0.14, c.width - ppu * 0.28, c.height - ppu * 0.28)
  }
  g.fillStyle = fg
  g.textAlign = "center"
  g.textBaseline = "middle"
  let size = (c.height / lines.length) * 0.62
  const widest = () => Math.max(...lines.map((l) => g.measureText(l).width))
  g.font = (opts.font ?? FONT).replace("{size}", String(size))
  while (widest() > c.width * 0.88 && size > 8) {
    size *= 0.92
    g.font = (opts.font ?? FONT).replace("{size}", String(size))
  }
  lines.forEach((l, i) => g.fillText(l, c.width / 2, (c.height / lines.length) * (i + 0.53)))
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  const side = new THREE.MeshStandardMaterial({ color: bg, roughness: 0.4 })
  const face = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4 })
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, depth), [side, side, side, side, face, side])
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}
