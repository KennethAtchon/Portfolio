import * as THREE from "three"
import { Grid } from "../bricks/grid"
import { plastic } from "../bricks/build"
import type { ColorName } from "../bricks/palette"
import { Minifig } from "../bricks/minifig"
import { PLACES, roadX } from "./layout"
import { roundTree, tower } from "./kit"
import { add, sign, type Piece } from "./landmarks"

// A compressed Regrade streetscape. The road, rather than a scale street map,
// is the centerline. Facade references: nbbj.com/work/amazon-in-the-regrade.
export function campus(group: THREE.Group) {
  const pavement = new Grid("plate")
  const g = new Grid("brick")
  for (const side of [-1, 1]) {
    for (let z = -38; z < 28; z++) {
      const x = Math.round(roadX(z + PLACES.seattle.at[2])) - PLACES.seattle.at[0]
      const edge = x + side * 5
      pavement.box(side < 0 ? -47 : edge, 0, z, 47 - side * edge, 1, 1, "lightGray", true)
      pavement.set(edge - (side > 0 ? 0 : 1), 0, z, "white", true)
      for (let n = 8; n < 46; n += 6) pavement.set(side * n, 0, z, "tan", true)
    }
  }
  add(group, pavement, 0)
  // Day 1's dark projecting frame, Doppler's green fins and re:Invent's warm mullions.
  function office(x: number, z: number, w: number, d: number, h: number, name: string, glass: ColorName, fin: ColorName) {
    tower(g, x, 0, z, w, h, d, "darkBlue", { win: glass, every: 1, roof: "darkGray" })
    for (let y = 5; y < h; y++) {
      const stripe = name === "DAY 1" && y % 2 === 0
      for (let i = 1; i < w - 1; i++) {
        const bar = i % 4 === 0
        const color = stripe ? "silver" : bar ? "sandBlue" : (i * 7 + y * 13) % 19 < 4 ? "windowBlue" : glass
        g.set(x + i, y, z + d - 1, color)
      }
      for (let j = 1; j < d - 1; j++) g.set(x < 0 ? x + w - 1 : x, y, z + j, j % 3 ? glass : fin)
    }
    // Narrow sun fins sit in front of the glass rather than replacing entire windows.
    for (let i = 1; i < w; i += 2) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.16, (h - 6) * 1.2, 0.32), plastic(fin))
      rib.position.set(x + i, 0.4 + (h + 6) * 0.6, z + d + 0.04)
      group.add(rib)
    }
    for (let i = 0; i < w; i += 3) g.box(x + i, 0, z + d, 1, 5, 1, "bronze")
    g.box(x - 1, 5, z + d, w + 2, 1, 2, "black", true)
    g.box(x + 2, h + 1, z + 1, w - 4, 3, d - 3, "silver")
    for (let i = 2; i < w - 2; i += 2) g.box(x + i, h + 1, z + d - 2, 1, 3, 1, "darkGray")
    if (name === "DAY 1") {
      g.box(x - 1, 6, z - 1, 2, h - 2, d + 2, "darkBlue")
      g.box(x, h + 3, z - 1, w, 1, d + 2, "darkBlue")
    }
    sign(group, name, x + w / 2, h * 1.2 - 3, z + d + 0.3, { w: w - 2, h: 3.2, bg: "#172d3a", fg: "#ffffff", border: "#efaa39" })
    sign(group, name, x + w / 2, 6.9, z + d + 2.15, { w: 9, h: 1.75, bg: "#172d3a", fg: "#ffffff" })
  }
  office(-32, -23, 21, 15, 39, "DAY 1", "skyGlass", "sandBlue")
  office(10, -6, 16, 16, 31, "DOPPLER", "tealGlass", "lime")
  office(26, -32, 19, 19, 45, "re:Invent", "sandBlue", "darkRed")
  // A low, timber-coloured meeting center and planted roof on the plaza.
  tower(g, 10, 0, 15, 18, 7, 9, "brown", { every: 2, win: "window", roof: "olive" })
  for (let i = 10; i < 28; i += 2) g.box(i, 1, 24, 1, 6, 1, "nougat")
  sign(group, "MEETING CENTER", 19, 5, 25.2, { w: 13, h: 2, bg: "#262421" })
  for (const [x, z] of [
    [-36, 18],
    [-9, 21],
    [8, 12],
    [31, 16],
    [-9, -30],
    [8, -22],
    [-40, -8],
  ]) {
    g.box(x - 2, 0, z - 2, 4, 1, 4, "white")
    roundTree(g, x, 1, z, 2.4, "brightGreen")
  }
  add(group, g)
}

export function espressoStand(): Piece {
  const group = new THREE.Group()
  const walls = new Grid("brick")
  // The stall is on the right shoulder. A small ledge reaches toward Kenneth.
  walls.box(4, 0, -5, 8, 5, 1, "darkGreen")
  walls.box(4, 0, -4, 1, 5, 4, "darkGreen")
  walls.box(11, 0, -4, 1, 5, 4, "darkGreen")
  walls.box(4, 0, 0, 8, 2, 1, "darkGreen")
  walls.box(3, 5, -6, 10, 1, 8, "darkGreen")
  for (let x = 3; x <= 12; x++) walls.slope(x, 5, 2, x % 2 ? "white" : "green", 0)
  add(group, walls)
  const pad = new Grid("plate")
  pad.box(4, 0, -6, 9, 1, 9, "darkTan", true)
  add(group, pad, -0.4)
  const counter = new Grid("plate")
  counter.box(3, 0, 0, 10, 1, 2, "nougat", true)
  add(group, counter, 2.4)
  sign(group, "COFFEE", 8, 7.65, 3.2, { w: 7, h: 1.55, bg: "#123b31", fg: "#ffefca", border: "#f5bc5f" })
  sign(group, "", 9.8, 4.4, 0.7, { w: 2.3, h: 2.7, lines: ["MENU", "Latte", "Mocha", "Espresso"], bg: "#14352a", fg: "#fff3db", border: "#f2cf8a" })
  const barista = new Minifig({ torso: "green", hair: "brown", gear: "cap" })
  barista.root.position.set(6.7, 0, -1.6)
  group.add(barista.root)
  const planter = new Grid("brick")
  planter.box(12, 0, 1, 3, 1, 3, "brown", true)
  roundTree(planter, 13, 1, 2, 1.85, "olive")
  add(group, planter, 0)
  const lights = new THREE.MeshBasicMaterial({ color: 0xffdf9c })
  for (let i = 0; i < 9; i++) {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), lights)
    bulb.position.set(4 + i, 6.24, 2.1)
    group.add(bulb)
  }
  const fill = new THREE.PointLight(0xffedcf, 21, 11)
  fill.position.set(1, 6, 4)
  group.add(fill)
  const light = new THREE.PointLight(0xffdfa9, 28, 13)
  light.position.set(4.8, 5.8, 3)
  group.add(light)
  return { group }
}

export function takeawayCup() {
  const cup = new THREE.Group()
  for (const [top, bottom, h, y, material] of [
    [0.32, 0.23, 0.8, 0.4, "white"],
    [0.3, 0.275, 0.28, 0.38, "darkGreen"],
    [0.355, 0.355, 0.09, 0.82, "black"],
    [0.3, 0.335, 0.08, 0.9, "black"],
  ] as const) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, h, 24), plastic(material))
    mesh.position.y = y
    cup.add(mesh)
  }
  return cup
}
