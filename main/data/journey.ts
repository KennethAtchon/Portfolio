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
  kicker: "Amazon · Seattle",
  title: ["Built", "brick", "by brick."],
  line: "I build Amazon A to Z for web and mobile. I joined as an SDE I in 2024 and earned my promotion to SDE II two years later.",
  cta: "My journey",
}

export const stops: Stop[] = [
  {
    id: "chicago",
    step: 1,
    place: "Chicago, IL",
    title: "From Chicago to Seattle.",
    line: "I started coding in Chicago. Today I work on the systems behind Amazon A to Z, from the sign-in screen to the infrastructure that serves it.",
    stats: [],
    photo: { src: "/journey/chicago.webp", alt: "Brick-built Chicago from the lake: Willis Tower, the Aon Center, the Hancock and Navy Pier with its Ferris wheel", caption: "Chicago, in bricks" },
    card: "right",
  },
  {
    id: "lane-tech",
    step: 2,
    place: "Lane Tech · Chicago",
    title: "Learning Python.",
    line: "A summer Python bootcamp at Lane Tech gave me my first experience writing code. I went on to study computer science in Indiana.",
    stats: [],
    photo: { src: "/journey/lane-tech.webp", alt: "Brick-built Lane Tech with its clock tower and football field", caption: "Lane Tech, in bricks" },
    card: "left",
  },
  {
    id: "crown-point",
    step: 3,
    place: "Crown Point, IN",
    title: "My first cloud role.",
    line: "I worked on Azure networks and access controls, then built a React site and a PostgreSQL data layer during a software engineering internship.",
    stats: [{ value: "2023", label: "Cloud administration" }, { value: "2024", label: "Software engineering" }],
    photo: { src: "/journey/crown-point.webp", alt: "Brick-built Lake County Courthouse on the Crown Point square", caption: "Crown Point, in bricks" },
    card: "right",
  },
  {
    id: "pnw",
    step: 4,
    place: "Purdue Northwest · Hammond",
    title: "Computer science at Purdue Northwest.",
    line: "I built a 3D renderer in graphics class and researched algorithms with a professor. This site puts that graphics work back on screen.",
    stats: [{ value: "3.87", label: "GPA · High honors" }, { value: "2024", label: "B.S. Computer Science" }],
    photo: { src: "/journey/pnw.webp", alt: "Brick-built Purdue Northwest campus with a commencement stage", caption: "CS 45500, in bricks" },
    card: "left",
  },
  {
    id: "seattle",
    step: 5,
    place: "Seattle · Amazon",
    title: "One sign-in for two platforms.",
    line: "I joined Amazon as an SDE I in November 2024. I rebuilt sign-in in React Native so engineers could make each change once for iOS and Android.",
    stats: [{ value: "8", label: "sign-in screens" }, { value: "2 weeks", label: "between releases" }],
    photo: { src: "/journey/seattle.webp", alt: "Brick-built Seattle towers and three glass spheres", caption: "Day 1, in bricks" },
    link: { label: "How sign-in was rebuilt", href: "/work/react-native" },
    card: "right",
  },
  {
    id: "brazil",
    step: 6,
    place: "Shared builds · Amazon",
    title: "Keeping builds moving.",
    line: "A broken test or conflicting change could stall the frontend, renderer and backend router together. I repaired workflows and fixed failures in their shared pipeline.",
    stats: [{ value: "300+", label: "tenants on the signed-in site" }],
    photo: { src: "/journey/brazil.webp", alt: "A brick factory stamping bricks on a conveyor, labelled Brazil", caption: "Brazil, artist’s impression" },
    link: { label: "How I handled release blockers", href: "#operations" },
    card: "left",
  },
  {
    id: "apollo",
    step: 7,
    place: "Releases · Amazon",
    title: "Taking A to Z public.",
    line: "I helped launch the public site. One frontend now selects the right modules for guests and employees, while guests share cached pages.",
    stats: [{ value: "2", label: "web experiences" }, { value: "1", label: "shared frontend" }],
    photo: { src: "/journey/apollo.webp", alt: "A brick rocket on its launch pad next to a red lattice tower, labelled Apollo", caption: "Apollo, artist’s impression" },
    link: { label: "Explore public A to Z", href: "/work/platform" },
    card: "right",
  },
  {
    id: "coffee",
    step: 8,
    place: "Seattle · Coffee break",
    title: "One stop before the Needle.",
    line: "I’ve passed Day 1, Doppler and the Spheres. Next up is a coffee to go and an elevator ride over Seattle.",
    stats: [],
    card: "right",
  },
  {
    id: "needle",
    step: 9,
    place: "Space Needle · Seattle",
    title: "Promoted to SDE II.",
    line: "In November 2026, two years after joining Amazon, I became a Software Development Engineer II. My work spans web infrastructure, mobile sign-in and tools for on-call engineers.",
    stats: [],
    music: true,
    card: "left",
  },
]

export const summit = {
  step: 10,
  place: "Top of the Space Needle",
  title: "What I work on now.",
  line: "I turn recurring engineering problems into shared tools, from drafting routine code changes to finding the right team during an incident.",
}
