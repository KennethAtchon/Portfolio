// The scroll journey: one stop per section, in the same order as STOPS in lib/world/layout.ts.
// Facts come from data/profile.ts (which mirrors the résumé) and KENNETH_ATCHON_INFO.md.

export type Photo = {
  src: string
  alt: string
  caption: string
  credit?: { name: string; url: string; license: string }
}

export type Stop = {
  id: string
  step: number
  place: string
  when: string
  title: string
  body: string[]
  parts: { qty: string; name: string }[]
  photos: Photo[]
  link?: { label: string; href: string }
  /** Where the card sits on wide screens; the 3D picture slides the other way. */
  card: "left" | "right"
}

export const hero = {
  kicker: "Kenneth Atchon · Software Engineer at Amazon",
  title: ["Built", "brick", "by brick."],
  lead: "Chicago kid, Indiana-built, Seattle-shipped. I write the software people only notice when it breaks: sign-in, sessions and the edge platforms in front of them.",
  cta: "Start the build",
  hint: "Scroll to build",
  stats: [
    { value: "300+", label: "tenants on a platform I sped up" },
    { value: "13", label: "countries unlocked by one package" },
    { value: "211", label: "code reviews authored" },
  ],
}

export const stops: Stop[] = [
  {
    id: "chicago",
    step: 1,
    place: "Chicago, Illinois",
    when: "The baseplate",
    title: "Every build needs a baseplate.",
    body: [
      "Mine is Chicago: elevated trains rattling over the Loop, a skyline that looks like somebody stacked 2×4s until they ran out of sky, and a chrome bean that reflects all of it back.",
      "It’s where the instructions start. Everything after this is one more step.",
    ],
    parts: [
      { qty: "1×", name: "skyline (mostly black bricks)" },
      { qty: "1×", name: "elevated train, looping" },
      { qty: "1×", name: "beanie for the wind off the lake" },
    ],
    photos: [{ src: "/journey/chicago.webp", alt: "Brick-built Chicago: Willis Tower, the Bean and the L", caption: "Chicago, in bricks" }],
    card: "right",
  },
  {
    id: "lane-tech",
    step: 2,
    place: "Lane Tech College Prep · Chicago",
    when: "Class of 2020",
    title: "The first program.",
    body: [
      "High school at Lane Tech, the Chicago school with “tech” right there in the name. I graduated in 2020, the year everything went remote.",
      "That summer I took a Python bootcamp: data types, inheritance, the standard libraries, and the first program that did exactly what I told it to. By the end of the summer the decision was made. This is the thing I build a career on.",
    ],
    parts: [
      { qty: "1×", name: "diploma, Class of 2020" },
      { qty: "1×", name: "Python bootcamp" },
      { qty: "1×", name: "career decision, final answer" },
    ],
    photos: [{ src: "/journey/lane-tech.webp", alt: "Brick-built Lane Tech with its clock tower and football field", caption: "Lane Tech, in bricks" }],
    card: "left",
  },
  {
    id: "crown-point",
    step: 3,
    place: "Crown Point, Indiana",
    when: "Home base",
    title: "Small town. Remote everything.",
    body: [
      "Crown Point has a courthouse square that looks like it came out of a model-railroad catalog, and it was home base while the first real jobs stacked up, every one of them remote.",
      "As a cloud administrator intern at Arpa-Cloud I configured Azure virtual networks, subnets, peering and IAM. At DataAnnotation I graded LLM-written backend code for correctness. At the Prognostic Optimization Group I turned Figma designs into React and designed a PostgreSQL schema behind a Flask API.",
    ],
    parts: [
      { qty: "1×", name: "Azure Administrator Associate" },
      { qty: "1×", name: "Azure Data Fundamentals" },
      { qty: "3×", name: "remote roles" },
      { qty: "1×", name: "laptop, always open" },
    ],
    photos: [{ src: "/journey/crown-point.webp", alt: "Brick-built Lake County Courthouse on the Crown Point square", caption: "The courthouse square, in bricks" }],
    card: "right",
  },
  {
    id: "pnw",
    step: 4,
    place: "Purdue University Northwest · Hammond",
    when: "Aug 2021 – May 2024",
    title: "Level up: computer science.",
    body: [
      "A B.S. in Computer Science with a 3.87 GPA and high honors. Pointers and recursion in C++, objects in Java, operating systems, databases, and a capstone team building a Node server behind a React store.",
      "Plus research with a professor on sublinear-time algorithms for summing n integers, measured in Python with pandas and NumPy. Then the caps went up, and the build pointed west.",
    ],
    parts: [
      { qty: "1×", name: "B.S. Computer Science" },
      { qty: "3.87", name: "GPA, high honors" },
      { qty: "1×", name: "research project" },
      { qty: "9×", name: "mortarboards, airborne" },
    ],
    photos: [{ src: "/journey/pnw.webp", alt: "Brick-built Purdue Northwest campus with a commencement stage", caption: "Purdue Northwest, in bricks" }],
    card: "left",
  },
  {
    id: "seattle",
    step: 5,
    place: "Seattle, Washington · Amazon",
    when: "Nov 2024 – now",
    title: "1,700 miles west: Day\u00a01.",
    body: [
      "New city, new badge: Software Development Engineer at Amazon. First assignment was the front door. I helped move Amazon A to Z’s employee sign-in, used by hundreds of thousands of people, from two native apps to one React Native package, and owned 8 accessible screens and a typed wrapper for 100+ metrics. Releases got 4x faster.",
      "Since then: users who stay signed in across domains without third-party cookies, and a brand-new edge platform on CloudFront, Lambda@Edge and AWS WAF.",
    ],
    parts: [
      { qty: "1×", name: "badge on a lanyard" },
      { qty: "8×", name: "accessible sign-in screens" },
      { qty: "100+", name: "metrics, now typed" },
      { qty: "2→1", name: "codebases" },
    ],
    photos: [{ src: "/journey/seattle.webp", alt: "Brick-built Seattle towers and three glass spheres", caption: "Day 1, in bricks" }],
    link: { label: "How the sign-in rebuild worked", href: "/work/react-native" },
    card: "right",
  },
  {
    id: "brazil",
    step: 6,
    place: "Brazil · Amazon’s build system",
    when: "Where the bricks get made",
    title: "The brick factory.",
    body: [
      "Nothing ships at Amazon until Brazil builds it. Every package is compiled, versioned and checked against its dependencies before it goes anywhere. I’ve authored 211 code reviews across 46 packages and reviewed 465+ from 30+ engineers.",
      "Favorite builds off this line: a two-person review package that closed the security finding blocking demo mode in 13 countries, chunk consolidation that sped up a 300+ tenant micro-frontend platform, and dark mode for 89 tenants, with theme changes that land in seconds instead of 15 minutes.",
    ],
    parts: [
      { qty: "211×", name: "code reviews authored" },
      { qty: "46×", name: "packages" },
      { qty: "1×", name: "two-person review package" },
      { qty: "89×", name: "tenants in dark mode" },
    ],
    photos: [{ src: "/journey/brazil.webp", alt: "A brick factory stamping bricks on a conveyor, labelled Brazil", caption: "Brazil, artist’s impression" }],
    link: { label: "Inside the 300+ tenant speed-up", href: "/work/federation" },
    card: "left",
  },
  {
    id: "apollo",
    step: 7,
    place: "Apollo · Amazon’s deployment system",
    when: "T-minus zero",
    title: "Then Apollo launches it.",
    body: [
      "Built bricks go to Apollo, which flies them to production. I’ve run 18 production deployments, I carry the pager as primary on-call for SEV-2 incidents, and I led Secrets Manager remediation for 25+ tenants.",
      "Right now I’m leading low-level design of a new external-facing web platform, built from scratch on CloudFront, Lambda@Edge, AWS WAF and a reverse proxy, for a 40x traffic scale-out. Identity for a 59-country expansion shipped in 27 languages with zero launch incidents. Keep scrolling: ignition.",
    ],
    parts: [
      { qty: "18×", name: "production deployments" },
      { qty: "59", name: "countries, 27 languages" },
      { qty: "0", name: "launch incidents" },
      { qty: "1×", name: "pager (primary)" },
    ],
    photos: [{ src: "/journey/apollo.webp", alt: "A brick rocket on its launch pad next to a red lattice tower, labelled Apollo", caption: "Apollo, artist’s impression" }],
    link: { label: "The edge platform, built from zero", href: "/work/platform" },
    card: "right",
  },
]

export const summit = {
  step: 8,
  place: "The top of the Space Needle",
  title: "The view from the top (so far).",
  body: "From the Chicago grid to the top of the Needle, one step at a time. The set isn’t finished. The next step is whatever we build together.",
}
