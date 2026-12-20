// The scroll journey: one stop per section, in the same order as STOPS in lib/world/layout.ts.
// Show, don't tell: a title, one line and a few numbers per stop; the 3D world carries the rest.
// Facts come from data/profile.ts (which mirrors the résumé) and KENNETH_ATCHON_INFO.md.

export type Photo = {
  src: string
  alt: string
  caption: string
  credit?: { name: string; url: string; license: string }
}

export type Stat = { value: string; label: string }

export type Stop = {
  id: string
  step: number
  place: string
  title: string
  line: string
  stats: Stat[]
  photo?: Photo
  link?: { label: string; href: string }
  /** Offer the elevator-music button on this card. */
  music?: boolean
  /** Where the card sits on wide screens; the 3D picture slides the other way. */
  card: "left" | "right"
}

export const hero = {
  kicker: "Software engineer at Amazon · Seattle",
  title: ["Built", "brick", "by brick."],
  line: "Chicago to the Space Needle on a yellow brick road. Scroll to build it.",
  cta: "Start the build",
}

export const stops: Stop[] = [
  {
    id: "chicago",
    step: 1,
    place: "Chicago, IL",
    title: "The baseplate.",
    line: "Every build starts somewhere. Mine came with a beanie.",
    stats: [],
    photo: { src: "/journey/chicago.webp", alt: "Brick-built Chicago from the lake: Willis Tower, the Aon Center, the Hancock and Navy Pier with its Ferris wheel", caption: "Chicago, in bricks" },
    card: "right",
  },
  {
    id: "lane-tech",
    step: 2,
    place: "Lane Tech · Chicago",
    title: "First lines of code.",
    line: "Class of 2020. Spent the summer in a Python bootcamp instead of outside.",
    stats: [
      { value: "2020", label: "graduated" },
      { value: "Python", label: "first language" },
    ],
    photo: { src: "/journey/lane-tech.webp", alt: "Brick-built Lane Tech with its clock tower and football field", caption: "Lane Tech, in bricks" },
    card: "left",
  },
  {
    id: "crown-point",
    step: 3,
    place: "Crown Point, IN",
    title: "Home base. Remote jobs.",
    line: "Three remote roles, zero commutes, one very tired laptop.",
    stats: [
      { value: "3", label: "remote roles" },
      { value: "2", label: "Azure certs" },
    ],
    photo: { src: "/journey/crown-point.webp", alt: "Brick-built Lake County Courthouse on the Crown Point square", caption: "Crown Point, in bricks" },
    card: "right",
  },
  {
    id: "pnw",
    step: 4,
    place: "Purdue Northwest · Hammond",
    title: "Class is in session.",
    line: "Built a 3D renderer in Prof. Kraft’s graphics class. This site is the sequel.",
    stats: [
      { value: "3.87", label: "GPA, high honors" },
      { value: "~20%", label: "finished the CS 30200 scheduler. I did." },
    ],
    photo: { src: "/journey/pnw.webp", alt: "Brick-built Purdue Northwest campus with a commencement stage", caption: "CS 45500, in bricks" },
    card: "left",
  },
  {
    id: "seattle",
    step: 5,
    place: "Seattle · Amazon",
    title: "Day\u00a01.",
    line: "First assignment: the front door. Hundreds of thousands of people walk through it.",
    stats: [
      { value: "8", label: "sign-in screens" },
      { value: "4×", label: "faster releases" },
    ],
    photo: { src: "/journey/seattle.webp", alt: "Brick-built Seattle towers and three glass spheres", caption: "Day 1, in bricks" },
    link: { label: "How sign-in was rebuilt", href: "/work/react-native" },
    card: "right",
  },
  {
    id: "brazil",
    step: 6,
    place: "Brazil · Amazon",
    title: "The brick factory.",
    line: "Amazon’s build system. Nothing ships until it says so.",
    stats: [
      { value: "211", label: "code reviews" },
      { value: "46", label: "packages" },
      { value: "300+", label: "tenants sped up" },
    ],
    photo: { src: "/journey/brazil.webp", alt: "A brick factory stamping bricks on a conveyor, labelled Brazil", caption: "Brazil, artist’s impression" },
    link: { label: "The 300+ tenant speed-up", href: "/work/federation" },
    card: "left",
  },
  {
    id: "apollo",
    step: 7,
    place: "Apollo · Amazon",
    title: "Liftoff.",
    line: "Amazon’s deploy system. Three, two, one… keep scrolling.",
    stats: [
      { value: "18", label: "prod deploys" },
      { value: "59", label: "countries" },
      { value: "0", label: "launch incidents" },
    ],
    photo: { src: "/journey/apollo.webp", alt: "A brick rocket on its launch pad next to a red lattice tower, labelled Apollo", caption: "Apollo, artist’s impression" },
    link: { label: "The edge platform", href: "/work/platform" },
    card: "right",
  },
  {
    id: "needle",
    step: 8,
    place: "Space Needle · Seattle",
    title: "Going up.",
    line: "Headphones on. The real elevator takes 41 seconds to the top; this one takes a scroll.",
    stats: [
      { value: "520 ft", label: "to the observation deck" },
      { value: "10 mph", label: "elevator speed" },
    ],
    music: true,
    card: "left",
  },
]

export const summit = {
  step: 9,
  place: "Top of the Space Needle",
  title: "The view from the top (so far).",
  line: "Next step: your team.",
}
