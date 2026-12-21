import type { ReactNode } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Arrow } from "@/components/brick-ui"
import { figures } from "@/components/figures"
import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"
import { cards, featuredProjects, work } from "@/data/profile"

type Params = { slug: string }

// Same colours as the set boxes on the home page, in the same order.
const BOX = [
  { bg: "#d01012", fg: "#fff" },
  { bg: "#006cb7", fg: "#fff" },
  { bg: "#ffcd03", fg: "#15191d" },
  { bg: "#00852b", fg: "#fff" },
  { bg: "#fe8a18", fg: "#15191d" },
  { bg: "#36aebf", fg: "#15191d" },
  { bg: "#15191d", fg: "#ffcd03" },
  { bg: "#a0bcac", fg: "#15191d" },
]
const chip = ["bg-red text-white", "bg-blue text-white", "bg-yellow", "bg-green text-white", "bg-orange", "bg-azure", "bg-white"]

export function generateStaticParams(): Params[] {
  return cards.map((c) => ({ slug: c.slug }))
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params
  const card = cards.find((c) => c.slug === slug)
  return card ? { title: card.title, description: card.blurb } : {}
}

function Section({ label, title, children }: { label: string; title: string; children: ReactNode }) {
  return (
    <section className="grid gap-6 border-t-[2.5px] border-dashed border-ink/20 py-12 lg:grid-cols-12 lg:gap-x-10">
      <div className="lg:col-span-3">
        <div className="lg:sticky lg:top-28">
          <p className="label text-ink-3">{label}</p>
          <h2 className="mt-2 text-[30px] font-extrabold leading-none tracking-[-0.025em]">{title}</h2>
        </div>
      </div>
      <div className="min-w-0 lg:col-span-9">{children}</div>
    </section>
  )
}

export default async function WorkPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params
  const index = cards.findIndex((c) => c.slug === slug)
  if (index < 0) notFound()
  const card = cards[index]
  const box = BOX[index % BOX.length]
  const next = cards[(index + 1) % cards.length]
  const amazon = work.find((w) => w.id === slug)
  const project = featuredProjects.find((p) => p.slug === slug)
  const Figure = amazon?.figure ? figures[amazon.figure] : null
  const badge = card.badge ?? amazon?.metrics[0]
  const stack = amazon?.stack ?? project?.stack ?? []

  const meta = amazon
    ? [{ label: "Built at", value: "Amazon" }, ...(amazon.period ? [{ label: "When", value: amazon.period }] : []), { label: "Core technology", value: stack[0] }]
    : project
      ? [
          { label: "Type", value: project.kind },
          { label: "Status", value: project.status },
          { label: "Core technology", value: stack[0] },
        ]
      : []

  return (
    <div id="top" className="min-h-screen bg-paper">
      <SiteHeader />
      <main className="mx-auto max-w-[1280px] px-4 pt-28 md:px-8 md:pt-32">
        <a href="/#sets" className="brick brick-white brick-sm">
          <Arrow dir="left" />
          All case studies
        </a>

        {/* The box front. */}
        <div className="plate mt-10 min-w-0 overflow-hidden" style={{ background: box.bg, color: box.fg }}>
          <div className="grid grid-cols-1 gap-8 p-5 md:p-10 lg:grid-cols-12">
            <div className="flex min-w-0 flex-col lg:col-span-6">
              <div className="flex flex-wrap items-center gap-3">
                <span className="label rounded-md border-2 border-ink bg-white px-2 py-1 font-bold text-ink">Set {String(index + 1).padStart(2, "0")}</span>
                <span className="label font-bold">{card.category}</span>
              </div>
              <h1 className="mt-6 break-words text-[clamp(2.15rem,6vw,78px)] font-extrabold leading-[0.88] tracking-[-0.045em]">{card.title}</h1>
              <p className="mt-6 max-w-[30ch] text-balance text-[clamp(1.25rem,2vw,1.6rem)] font-semibold leading-[1.3]">{amazon ? amazon.title : card.blurb}</p>
              <dl className="mt-auto grid grid-cols-1 gap-3 pt-7 sm:grid-cols-3">
                {meta.map((m) => (
                  <div key={m.label} className="min-w-0 break-words rounded-xl border-2 border-ink bg-white p-3 text-ink">
                    <dt className="label text-ink-3">{m.label}</dt>
                    <dd className="mt-1.5 text-[15px] font-bold leading-snug">{m.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="relative min-w-0 self-center lg:col-span-6">
              <div className="relative aspect-[16/10] overflow-hidden rounded-2xl border-[2.5px] border-ink bg-[#e6f1fa]">
                <img src={card.image.src} alt={card.image.alt} className="absolute inset-0 size-full object-cover" />
              </div>
              {badge && (
                <span className="absolute bottom-1 left-1 grid size-[92px] sm:size-[112px] -rotate-6 place-items-center rounded-full border-[2.5px] border-ink bg-yellow p-3 text-center text-ink shadow-[0_5px_0_var(--ink)]">
                  <span>
                    <span className="block font-display text-[30px] font-extrabold leading-none tracking-[-0.03em]">{badge.value}</span>
                    <span className="mt-1 block text-[10px] font-bold leading-tight">{badge.label}</span>
                  </span>
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="mt-10">
          {amazon && (
            <>
              <Section label="Context" title="The problem">
                <p className="text-pretty text-[clamp(1.25rem,1.8vw,1.5rem)] font-medium leading-[1.5]">{amazon.context}</p>
              </Section>
              <Section label="Implementation" title="What I did">
                <ol className="grid gap-5">
                  {amazon.did.map((d, i) => (
                    <li key={d} className="plate flex gap-3 p-4 sm:gap-5 sm:p-5 shadow-[4px_5px_0_var(--ink)]">
                      <span className="step shrink-0">{i + 1}</span>
                      <p className="min-w-0 break-words self-center text-pretty text-[17px] leading-[1.6] text-ink-2">{d}</p>
                    </li>
                  ))}
                </ol>
              </Section>
              {Figure && (
                <Section label="Exploded view" title="How it works">
                  <figure>
                    <div className="plate overflow-x-auto p-5 md:p-8">
                      <Figure />
                    </div>
                    <figcaption className="mt-4 text-[15px] text-ink-3">
                      <span className="label mr-3 font-bold text-ink">Fig. 1</span>
                      {amazon.caption}
                    </figcaption>
                  </figure>
                </Section>
              )}
              <Section label={slug === "sessions" ? "Design review" : "Impact"} title={slug === "sessions" ? "What we learned" : "What changed"}>
                <p className="text-pretty text-[clamp(1.25rem,1.8vw,1.5rem)] font-medium leading-[1.5]">{amazon.outcome}</p>
                {slug === "platform" && <a className="brick brick-blue mt-8" href="https://atoz.amazon/en-us/home">Visit public A to Z <Arrow /></a>}
                <div className="mt-10 flex flex-wrap gap-5">
                  {amazon.metrics.map((m, i) => (
                    <div key={m.label} className={`rounded-2xl border-[2.5px] border-ink px-6 py-5 shadow-[4px_5px_0_var(--ink)] ${["bg-yellow", "bg-white", "bg-azure"][i % 3]}`}>
                      <p className="font-display text-[52px] font-extrabold leading-none tracking-[-0.04em]">{m.value}</p>
                      <p className="label mt-3 font-bold">{m.label}</p>
                    </div>
                  ))}
                </div>
              </Section>
            </>
          )}
          {project && (
            <>
              <Section label="Product" title="Overview">
                <p className="text-pretty text-[clamp(1.25rem,1.8vw,1.5rem)] font-medium leading-[1.5]">{project.summary}</p>
                {card.shot && (
                  <figure className="mt-10">
                    <div className="plate overflow-hidden bg-ink p-2.5">
                      <img src={card.shot.src} alt={card.shot.alt} loading="lazy" className="block w-full rounded-[10px]" />
                    </div>
                    <figcaption className="mt-4 text-[15px] text-ink-3">
                      <span className="label mr-3 font-bold text-ink">The real thing</span>
                      Screenshot of the app in demo mode, with a simulated market.
                    </figcaption>
                  </figure>
                )}
              </Section>
              {project.flow && (
                <Section label="Implementation" title="How it works">
                  <ol className="flex flex-wrap items-center gap-3">
                    {project.flow.map((s, i) => (
                      <li key={s} className="flex items-center gap-3">
                        <span className="plate flex items-center gap-3 px-4 py-3 shadow-[3px_4px_0_var(--ink)]">
                          <span className="step !h-9 !min-w-9 !text-[17px]">{i + 1}</span>
                          <span className="text-[17px] font-semibold">{s}</span>
                        </span>
                        {i < project.flow!.length - 1 && <Arrow className="text-ink-3" />}
                      </li>
                    ))}
                  </ol>
                </Section>
              )}
            </>
          )}
          <Section label="Technology" title="Stack">
            <ul className="flex flex-wrap gap-x-2.5 gap-y-4">
              {stack.map((s, i) => (
                <li
                  key={s}
                  className={`relative rounded-md border-2 border-ink px-3 py-1.5 text-[15px] font-semibold ${chip[i % chip.length]} before:absolute before:-top-[6px] before:left-2 before:h-[5px] before:w-3 before:rounded-t-[3px] before:border-2 before:border-b-0 before:border-ink before:bg-inherit`}
                >
                  {s}
                </li>
              ))}
            </ul>
          </Section>
        </div>

        <a href={`/work/${next.slug}`} className="group plate mt-6 flex flex-wrap items-center justify-between gap-6 p-6 md:p-8" style={{ background: BOX[(index + 1) % BOX.length].bg, color: BOX[(index + 1) % BOX.length].fg }}>
          <span>
            <span className="label font-bold">Next case study</span>
            <span className="mt-2 block break-words text-[clamp(1.75rem,5vw,64px)] font-extrabold leading-none tracking-[-0.04em]">{next.title}</span>
          </span>
          <span className="brick">
            Open it
            <Arrow className="transition-transform group-hover:translate-x-1" />
          </span>
        </a>
      </main>
      <div className="h-24" />
      <SiteFooter tone="night" />
    </div>
  )
}
