// Brick colours, close to the classic plastic palette. "solid" is ordinary ABS, "trans" is see-through,
// "glow" is always lit (flames, LEDs) and "light" is a window: dark glass by day, warm light by night.
export type Kind = "solid" | "trans" | "glow" | "light"

export const PALETTE = {
  white: { hex: 0xf4f4f4, kind: "solid" },
  black: { hex: 0x1b2a34, kind: "solid" },
  red: { hex: 0xc91a09, kind: "solid" },
  darkRed: { hex: 0x720e0f, kind: "solid" },
  yellow: { hex: 0xf2cd37, kind: "solid" },
  orange: { hex: 0xfe8a18, kind: "solid" },
  lightOrange: { hex: 0xf8bb3d, kind: "solid" },
  blue: { hex: 0x0055bf, kind: "solid" },
  darkBlue: { hex: 0x0a3463, kind: "solid" },
  azure: { hex: 0x36aebf, kind: "solid" },
  darkAzure: { hex: 0x078bc9, kind: "solid" },
  sandBlue: { hex: 0x6074a1, kind: "solid" },
  green: { hex: 0x237841, kind: "solid" },
  brightGreen: { hex: 0x4b9f4a, kind: "solid" },
  darkGreen: { hex: 0x184632, kind: "solid" },
  lime: { hex: 0xbbe90b, kind: "solid" },
  sandGreen: { hex: 0xa0bcac, kind: "solid" },
  olive: { hex: 0x9b9a5a, kind: "solid" },
  tan: { hex: 0xe4cd9e, kind: "solid" },
  darkTan: { hex: 0x958a73, kind: "solid" },
  nougat: { hex: 0xd09168, kind: "solid" },
  brown: { hex: 0x582a12, kind: "solid" },
  darkBrown: { hex: 0x352100, kind: "solid" },
  lightGray: { hex: 0xa0a5a9, kind: "solid" },
  darkGray: { hex: 0x6c6e68, kind: "solid" },
  silver: { hex: 0xb8bcc2, kind: "solid" },
  gold: { hex: 0xaa7f2e, kind: "solid" },
  pink: { hex: 0xfc97ac, kind: "solid" },
  // Kenneth's likeness: his skin tone, a beige tee, a black puffer jacket and blue jeans.
  kenSkin: { hex: 0x6b4632, kind: "solid" },
  beige: { hex: 0xcdbba3, kind: "solid" },
  puffer: { hex: 0x1d2126, kind: "solid" },
  denim: { hex: 0x3b5d8a, kind: "solid" },
  // City stone and glass.
  limestone: { hex: 0xd9ceb4, kind: "solid" },
  bronze: { hex: 0x2f2a25, kind: "solid" },
  skyGlass: { hex: 0x8db4d6, kind: "solid" },
  tealGlass: { hex: 0x6fa8a0, kind: "solid" },
  purple: { hex: 0x81007b, kind: "solid" },
  snow: { hex: 0xffffff, kind: "solid" },
  glass: { hex: 0xc8f0ff, kind: "trans" },
  transBlue: { hex: 0x5aa9e6, kind: "trans" },
  water: { hex: 0x2f7fc1, kind: "trans" },
  window: { hex: 0xffd27a, kind: "light" },
  windowBlue: { hex: 0xbfe6ff, kind: "light" },
  flame: { hex: 0xff7a1a, kind: "glow" },
  flameCore: { hex: 0xffe27a, kind: "glow" },
  led: { hex: 0xfff3c4, kind: "glow" },
  neonRed: { hex: 0xff3b3b, kind: "glow" },
  neonGreen: { hex: 0x3dff7a, kind: "glow" },
  neonBlue: { hex: 0x4fc3ff, kind: "glow" },
} as const satisfies Record<string, { hex: number; kind: Kind }>

export type ColorName = keyof typeof PALETTE

export const COLOR_NAMES = Object.keys(PALETTE) as ColorName[]
export const COLOR_ID: Record<ColorName, number> = Object.fromEntries(COLOR_NAMES.map((n, i) => [n, i])) as Record<ColorName, number>
