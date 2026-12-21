// Every word on the site comes from here.
// The résumé PDF (public/Kenneth-Atchon-Resume.pdf) is compiled from Ken's Overleaf project, its source of
// truth: https://www.overleaf.com/project/6402857541203dfd475eb084. `roles` and `education` mirror it word
// for word, so change them together. Titles and dates were checked against Ken's LinkedIn on 2026-10-17.
// To change the résumé, follow /RESUME.md (Overleaf -> PDF -> this file -> Netlify).
// Other sources: KENNETH_ATCHON_INFO.md, Ken's own descriptions of his Amazon work, and the repo READMEs.

export const person = {
  name: "Kenneth Atchon",
  first: "Kenneth",
  last: "Atchon",
  initials: "KA",
  role: "Software Development Engineer II",
  title: "Software Development Engineer II",
  company: "Amazon",
  location: "Seattle, WA",
  timeZone: "America/Los_Angeles",
  workAuth: "U.S. citizen, no sponsorship needed",
  status: "Open to new roles",
  email: "katchon.career@gmail.com",
  phone: "+1 (219) 386-6604",
  site: "https://atchonk.netlify.app",
  resume: "/Kenneth-Atchon-Resume.pdf",
  links: {
    github: "https://github.com/KennethAtchon",
    linkedin: "https://www.linkedin.com/in/kenneth-atchon-488b81214/",
    leetcode: "https://leetcode.com/u/kennethatchon/",
  },
}

export type Work = {
  id: string
  title: string
  short: string
  period?: string
  context: string
  did: string[]
  outcome: string
  metrics: { value: string; label: string }[]
  stack: string[]
  figure: "edge" | null | "federation" | "migration" | "two-person" | "locales"
  caption: string
}

export const work: Work[] = [
  {
    id: "platform",
    title: "One frontend for public and signed-in A to Z",
    short: "I helped launch the public site while keeping the existing signed-in experience working.",
    context: "Amazon A to Z needed to serve visitors before they signed in. Both sites used the same frontend shell, but each had its own set of modules. The challenge was deciding which ones to load without maintaining two frontends.",
    did: [
      "I designed how requests would reach the public site through Lambda@Edge and a reverse proxy. I planned to run AWS WAF rules in count mode first so we could see which requests they would flag without blocking visitors.",
      "I created new packages and adapted shared ones. Our frontend selected the right configuration using the visitor type supplied by the server. If that value was missing, it used the domain.",
      "Every guest saw the same content. Adding a guest ID to the cache key would have forced us to cache identical pages separately. We kept the ID in browser storage so guests could share cached responses.",
      "I built both sites locally with all their packages and deployed the changes to my development stack. I checked that each domain served the expected experience.",
    ],
    outcome: "Public A to Z launched. Visitors can explore jobs, learning and life at Amazon without signing in, while employees continue to use the same frontend for their signed-in experience.",
    metrics: [
      { value: "2", label: "experiences" },
      { value: "1", label: "shared frontend" },
    ],
    stack: ["CloudFront", "Lambda@Edge", "AWS WAF", "Reverse proxy"],
    figure: "edge",
    caption: "Edge routing directs requests to the frontend and backend. The shared frontend selects the modules for each experience.",
  },
  {
    id: "sessions",
    title: "Could a sign-in redirect work across two domains?",
    short: "A design study on the limits of third-party cookies.",
    context: "We wanted to direct signed-in users to the right site without an extra prompt. The two sites used different domains, so one could not simply read the other’s cookies.",
    did: [
      "I investigated whether an embedded page from the second domain could set a cookie to guide a later redirect.",
      "I compared browser privacy restrictions and reviewed the design with senior frontend and security engineers.",
    ],
    outcome: "A cookie-based redirect could only work for some visitors. The design review clarified where browser restrictions would prevent a seamless handoff.",
    metrics: [{ value: "2", label: "domains studied" }],
    stack: ["Cookies", "SameSite", "iframes", "Redirects"],
    figure: null,
    caption: "",
  },
  {
    id: "federation",
    title: "Restoring page load latency on signed-in A to Z",
    short: "Sharing code across the site made pages slower. I tested what each tenant actually needed to load.",
    period: "2026",
    context:
      "The signed-in site serves 300+ tenants. Sharing a large library through the application shell meant downloading the entire library even when a tenant used only a small part of it.",
    did: [
      "I benchmarked sharing the library against tree shaking, a build step that removes unused code. Tree shaking performed better for this workload.",
      "I grouped smaller JavaScript chunks into a few larger ones so tenants could load the code they needed without fetching the entire library.",
    ],
    outcome:
      "The change recovered the time lost to the regression. Pages loaded as quickly as they had before we introduced sharing.",
    metrics: [{ value: "300+", label: "signed-in tenants" }],
    stack: ["JavaScript", "Tree shaking", "Code splitting", "Performance testing"],
    figure: "federation",
    caption: "Tree shaking removed unused code. Grouping the remaining code into chunks let tenants load only the parts they needed.",
  },
  {
    id: "react-native",
    title: "Rebuilt the A to Z sign-in experience in React Native",
    short: "I rebuilt sign-in for iOS and Android in one codebase, from the screens and session logic to logging and metrics.",
    period: "Q4 2024 – Q2 2025",
    context:
      "A to Z is the app Amazon associates use to manage their work. Most of it already ran on React Native, but sign-in was still two native codebases, Swift / Objective-C and Java, so every change was built twice and kept in sync by hand.",
    did: [
      "Rebuilt 8 authentication screens from Figma and the legacy designs, accessible from day one: screen-reader labels throughout and layouts that hold up at every screen size.",
      "I used React Context to share sign-in state across screens, handled session expiration and built a mobile demo mode for Apple’s App Review team.",
      "I built the logging system and migrated 100+ metrics from the native apps, removing redundant metrics along the way.",
    ],
    outcome:
      "Engineers could implement a sign-in change once for both iOS and Android. We merged those changes into JavaScript releases every two weeks instead of waiting for the monthly native release.",
    metrics: [
      { value: "8", label: "screens rebuilt" },
      { value: "100+", label: "metrics migrated" },
      { value: "2 weeks", label: "between releases" },
    ],
    stack: ["React Native", "TypeScript", "Swift", "Objective-C", "Java", "Accessibility"],
    figure: "migration",
    caption: "Two native sign-in stacks collapse into one React Native package inside the app.",
  },
  {
    id: "two-person",
    title: "Mobile 2PR demo mode for managers",
    short: "I designed the first version of the approval flow and built the complete mobile interface for managers and associates.",
    period: "Q3 – Q4 2025",
    context:
      "The manager-facing mobile demo mode required two-person review (2PR). This feature needed approval before release. The separate demo mode for Apple App Review was outside the scope of that requirement.",
    did: [
      "Before our first UX consultation, I mapped out what the manager and the approving associate would each see. The UX team used that work to finalize the design.",
      "I implemented every screen in the final design, including the manager’s request and waiting screens and the associate’s approval screen. A teammate handled the backend changes.",
    ],
    outcome: "After release approval, the mobile 2PR feature launched in the US and 12 EU countries.",
    metrics: [
      { value: "13", label: "countries launched" },
      { value: "2", label: "user roles" },
    ],
    stack: ["React Native", "Deep links", "Polling", "iOS", "Android"],
    figure: "two-person",
    caption: "A second person must approve before a demo session starts.",
  },
  {
    id: "alumni",
    title: "Launched Alumni Lite globally, in 27 languages",
    short: "A feature-gated launch with localized email for people leaving Amazon or changing roles.",
    period: "Q3 2025",
    context:
      "People leaving Amazon or moving between roles needed a lighter Alumni account, rolled out gradually and in 27 languages.",
    did: [
      "Put the launch behind a feature gate for a controlled rollout.",
      "Built 4 HTML email templates and shipped each in 27 languages: 108 files.",
      "Updated the trigger that listens for access-revoked events, so people in transition could sign up for Alumni Lite.",
    ],
    outcome: "Launched globally.",
    metrics: [
      { value: "108", label: "email files" },
      { value: "27", label: "languages" },
    ],
    stack: ["Feature gates", "HTML email", "Localization", "Event consumers"],
    figure: "locales",
    caption: "4 templates × 27 languages = 108 files.",
  },
]

export type Role = {
  start: string
  end: string
  title: string
  org: string
  place: string
  current?: boolean
  progression?: string
  highlight?: { title: string; body: string }
  points: string[]
}

export const roles: Role[] = [
  {
    start: "Nov 2024",
    end: "Present",
    title: "Software Development Engineer II",
    org: "Amazon",
    place: "Seattle, WA",
    current: true,
    highlight: {
      title: "Why web dark mode needed a mobile check",
      body: "I owned half of my team’s work on dark mode. I added the theme preference to the user profile service and exposed it through our existing GraphQL schema. Clients could request the new field without changing existing queries. While implementing the web interface, I noticed that mobile WebViews ran the same code. I used the app token passed by the mobile app to identify WebViews and leave their appearance unchanged when users switched themes on the web.",
    },
    progression: "SDE I · Nov 2024 – Oct 2026   /   SDE II · Nov 2026 – Present",
    points: [
      "Helped launch the public version of Amazon A to Z. Designed edge routing and request filtering with CloudFront, Lambda@Edge and AWS WAF, keeping guest IDs out of cache keys so visitors could share cached content.",
      "Adapted a shared micro-frontend shell to select tenant configurations using visitor type from the edge renderer or the domain as a fallback. Built both sites locally and tested both in a development stack.",
      "Co-owned the dark mode rollout across 89 tenants. Extended the user profile service and exposed the theme preference through GraphQL so clients could request the new field without changing existing queries.",
      "Implemented web theming and identified a compatibility risk in mobile WebViews running the same frontend code. Used the app token supplied by the mobile client to keep web theme changes from affecting in-app screens.",
      "Designed Lambda@Edge cookie rotation so theme changes took effect without waiting for the 15-minute CloudFront cache to expire. The cache hit rate rose from 8% to 9.3%.",
      "Built a package ownership map for incident triage and integrated it into team AI tooling to identify likely sources of failures and summarize findings in incident tickets.",
      "Automated code change requests for routine tenant onboarding and module removal with AI agents. Engineers retained responsibility for code approval and ticket closure.",
      "Built a multi-agent review workflow that ran independent checks on my changes and automatically applied fixes. Wrote debugging guides that teammates used to resolve issues in their own work.",
      "Maintained the shared CI/CD pipeline for frontend and backend services supporting 300+ tenants on the signed-in site. Resolved hundreds of tenant issues on call and unblocked releases by fixing merge conflicts, integration tests and deployment workflows.",
      "Restored page load latency to baseline on the signed-in site by benchmarking code sharing against tree shaking and consolidating JavaScript chunks.",
      "Rebuilt eight A to Z sign-in screens in React Native so one implementation served iOS and Android. Sign-in updates moved from monthly native releases to JavaScript releases every two weeks.",
      "Implemented shared sign-in state with React Context, session expiration and a demo mode for Apple App Review. Built the logging system and migrated 100+ metrics from the native apps.",
      "Designed the mobile two-person review (2PR) flow for managers. UX refined my design, and I built every screen. The 2PR feature received release approval and launched in 13 countries.",
    ],
  },
  {
    start: "May 2024",
    end: "Aug 2024",
    title: "Software Engineer Intern",
    org: "Prognostic Optimization Group",
    place: "Remote",
    points: ["Built a React site and designed the PostgreSQL data layer for a Flask backend."],
  },
  {
    start: "Jun 2023",
    end: "Oct 2024",
    title: "Software Developer – AI Trainer",
    org: "DataAnnotation",
    place: "Remote · contract",
    points: ["Reviewed AI-generated backend and visualization code for correctness."],
  },
  {
    start: "May 2023",
    end: "Aug 2023",
    title: "Cloud Administrator Intern",
    org: "Arpa-Cloud",
    place: "Remote",
    points: [
      "Supported senior Azure administrators running private and hybrid cloud infrastructure.",
      "Configured virtual networks, subnets and peering; deployed IaaS; managed IAM roles and resource policies.",
    ],
  },
]

export const education = {
  degree: "B.S. Computer Science",
  school: "Purdue University Northwest",
  place: "Hammond, IN",
  start: "Aug 2021",
  end: "May 2024",
  gpa: "3.87",
  honors: "High honors",
  notes: [
    "Coursework in data structures, algorithms, operating systems, databases and software engineering.",
    "Research with a professor on sublinear-time algorithms for summing n integers, in Python with pandas and NumPy.",
  ],
}

export const certificates = [
  { name: "Microsoft Azure Administrator Associate", date: "Jun 2023" },
  { name: "Microsoft Azure Data Fundamentals", date: "Jul 2023" },
]

export const toolbox: { group: string; items: string[]; proof: string }[] = [
  { group: "Languages", items: ["TypeScript", "JavaScript", "Python", "Java", "Swift", "Objective-C", "SQL", "C++"], proof: "TypeScript daily at Amazon and at home" },
  { group: "Web & platform", items: ["React", "Next.js", "Webpack 5", "Module Federation", "Node.js", "Bun", "Hono", "NestJS"], proof: "Signed-in A to Z site serving 300+ tenants" },
  { group: "Cloud & edge", items: ["CloudFront", "Lambda@Edge", "AWS WAF", "API Gateway", "ECS", "AWS Lambda", "Amplify", "Firebase", "Azure"], proof: "AWS at Amazon; Firebase in Azelify and DidiServices" },
  { group: "Auth & security", items: ["Sessions", "Cookies & SameSite", "JWT", "Two-person review", "WAF tuning"], proof: "Two years on Amazon sign-in and sessions" },
  { group: "Mobile", items: ["React Native", "iOS", "Android", "GraphQL", "Accessibility"], proof: "A to Z sign-in, rebuilt in React Native" },
  { group: "Data", items: ["PostgreSQL", "MySQL", "SQLite", "MongoDB", "Drizzle", "Prisma"], proof: "Schemas for Azelify, Exva and Loctelli" },
  { group: "Testing & AI", items: ["Playwright", "Vitest", "CI/CD", "LLM agents", "MCP"], proof: "Latency benchmarks at Amazon; AI tooling at home" },
  { group: "How I work", items: ["Low-level design", "Code review", "On-call", "Deployments", "Metrics"], proof: "211 code reviews, 18 deploys, primary on-call at Amazon" },
]

export type Project = {
  slug: string
  name: string
  kind: string
  summary: string
  stack: string[]
  status: string
  links?: { label: string; href: string }[]
  flow?: string[]
}

export const featuredProjects: Project[] = [
  {
    slug: "azelify",
    name: "Azelify",
    kind: "AI video editor",
    summary:
      "An AI video editor you direct by talking to it. Describe a short-form video or hand it a reference, and it plans the shots, builds them as editable clips on a real timeline, writes the caption, and publishes to TikTok, Instagram and YouTube.",
    stack: ["React 19", "Vite", "TanStack Router", "Bun", "Hono", "PostgreSQL", "Drizzle", "Firebase", "Stripe"],
    status: "In development · private",
    flow: ["Prompt or reference", "Shot plan", "Editable timeline", "Render", "Publish"],
  },
  {
    slug: "exva",
    name: "Exva",
    kind: "Trading-bot desktop app",
    summary:
      "A desktop app that runs paper-trading bots around the clock and explains itself. At every closed price bar each bot writes a receipt, BUY, SELL, HOLD or SKIP, with the exact numbers it compared, so “why didn’t it trade?” always has an answer. Backtests run the same code as live trading.",
    stack: ["Electron", "React", "TypeScript", "Bun", "SQLite", "Alpaca API"],
    status: "Working · private",
    flow: ["Bar closes", "Strategy runs", "Receipt: RSI(2) 8.4 < 10", "BUY on paper"],
  },
]

export const otherProjects: Project[] = [
  {
    slug: "ai-receptionist",
    name: "@atchonk/ai-receptionist",
    kind: "Open-source SDK on npm",
    summary: "An npm SDK for an AI receptionist: calls, texts, email and bookings.",
    stack: ["TypeScript", "OpenAI / OpenRouter", "Twilio", "Postmark", "Google Calendar"],
    status: "Published",
    links: [
      { label: "npm", href: "https://www.npmjs.com/package/@atchonk/ai-receptionist" },
      { label: "GitHub", href: "https://github.com/KennethAtchon/AI-receptionist" },
    ],
  },
  {
    slug: "recall",
    name: "Recall",
    kind: "Desktop learning app",
    summary: "Bite-size lessons, spaced repetition, and a design canvas that grades you.",
    stack: ["Electron", "JavaScript", "FSRS-5"],
    status: "Working",
    links: [{ label: "GitHub", href: "https://github.com/KennethAtchon/Tester" }],
  },
  {
    slug: "second-brain",
    name: "Second Brain",
    kind: "Memory for AI coding agents",
    summary: "Searchable memory for AI coding agents, served over MCP.",
    stack: ["Python", "SQLite FTS5", "Embeddings", "MCP"],
    status: "Daily driver · private",
  },
  {
    slug: "loctelli",
    name: "Loctelli",
    kind: "CRM for small businesses",
    summary: "A small-business CRM with AI-assisted chat.",
    stack: ["NestJS", "Prisma", "PostgreSQL", "Redis", "Next.js"],
    status: "Working",
    links: [{ label: "GitHub", href: "https://github.com/KennethAtchon/Loctelli" }],
  },
  {
    slug: "local-llm",
    name: "local-llm",
    kind: "Local inference lab",
    summary: "Open-weight models running locally on Apple silicon.",
    stack: ["Python", "llama.cpp", "llama-swap"],
    status: "Ongoing",
    links: [{ label: "GitHub", href: "https://github.com/KennethAtchon/local-llm" }],
  },
]

export const archive = [
  { name: "Trivowear", href: "https://github.com/KennethAtchon/Trivowear" },
  { name: "Broovie", href: "https://github.com/KennethAtchon/Broovie" },
  { name: "E-commerce (CS442)", href: "https://github.com/KennethAtchon/Ecommerce-Website-CS442" },
  { name: "POG AI", href: "https://github.com/KennethAtchon/POGAI" },
  { name: "Unital", href: "https://github.com/KennethAtchon/Unital" },
  { name: "Bug Tracker", href: "https://github.com/KennethAtchon/Bug-Tracker" },
]

export type CardImage = {
  src: string
  alt: string
}

export type Card = {
  slug: string
  category: string
  title: string
  blurb: string
  /** Box art: a brick diorama rendered by scripts/render-sets.mjs from lib/sets/models.ts. */
  image: CardImage
  /** A real screenshot of the product, shown on its case study. */
  shot?: CardImage
  /** The starburst on the set box. Amazon sets use their first metric when this is missing. */
  badge?: { value: string; label: string }
}

export const cards: Card[] = [
  {
    slug: "platform",
    category: "Amazon · Platform",
    title: "Public A to Z",
    blurb: "How one frontend serves guests and signed-in employees.",
    image: { src: "/sets/platform.webp", alt: "A brick gatehouse: cars queue at a WAF gate under a CloudFront cloud, with frontend and backend buildings behind and a new tenant's house going up by crane" },
  },
  {
    slug: "exva",
    category: "Product · Desktop",
    title: "Exva",
    blurb: "Trading bots that show their work, every single bar.",
    badge: { value: "24/7", label: "bots, on paper" },
    image: { src: "/sets/exva.webp", alt: "A brick trading desk: a robot stands by a candlestick chart holding a receipt that reads RSI(2) 8.4 < 10, BUY on paper, beside BUY, HOLD, SKIP and SELL signs" },
    shot: { src: "/images/exva-home.webp", alt: "Exva home screen in demo mode: equity chart, journal and three bots with their latest receipts" },
  },
  {
    slug: "sessions",
    category: "Amazon · Auth",
    title: "Cross-Domain Redirects",
    blurb: "Why a cookie alone couldn’t reliably guide users across sites.",
    image: { src: "/sets/sessions.webp", alt: "Two brick islands, Site A and Site B: a minifigure carries a cookie across a bridge through an iframe arch while a cable car overhead links the two accounts" },
  },
  {
    slug: "federation",
    category: "Amazon · Performance",
    title: "Federated Frontend",
    blurb: "How I brought page load latency back to baseline.",
    image: { src: "/sets/chunks.svg", alt: "A stack of colored bricks splits into smaller groups that can load independently." },
  },
  {
    slug: "react-native",
    category: "Amazon · Mobile",
    title: "A to Z Sign-In",
    blurb: "One sign-in codebase for iOS and Android, with releases every two weeks.",
    image: { src: "/sets/react-native.webp", alt: "Two brick phones, one showing Swift and one Java, with arrows on the floor pointing to one larger phone showing the A to Z sign-in screen and an accessibility mark" },
  },
  {
    slug: "azelify",
    category: "Product · AI",
    title: "Azelify",
    blurb: "A video editor you direct by talking to it.",
    badge: { value: "AI", label: "video editor" },
    image: { src: "/sets/azelify.webp", alt: "A brick film set: a director minifigure with a megaphone says “Cut to the close-up” beside a camera, a clapperboard and a film-strip timeline of colored clips" },
  },
  {
    slug: "two-person",
    category: "Amazon · Security",
    title: "Two-Person Review",
    blurb: "The mobile 2PR feature for managers launched in 13 countries.",
    image: { src: "/sets/two-person.webp", alt: "Two minifigures each turn a key at a pedestal in front of a vault door, under a green light, a Demo Mode Unlocked sign and a row of flags" },
  },
  {
    slug: "alumni",
    category: "Amazon · Launch",
    title: "Alumni Lite",
    blurb: "Farewell mail, shipped in 27 languages.",
    image: { src: "/sets/alumni.webp", alt: "Envelopes that say Hello, Hola, Bonjour, Hallo and Ciao fly from a blue mailbox toward a brick globe while a minifigure with a suitcase waves goodbye" },
  },
]
