import type { CSSProperties } from "react"
import { Arrow, SectionHead } from "@/components/brick-ui"
import { cards, work, type Card } from "@/data/profile"

// Selected work as a shelf of set boxes. Each box opens to its case study at /work/[slug].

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

function badge(card: Card) {
  return card.badge ?? work.find((x) => x.id === card.slug)?.metrics[0] ?? null
}

function SetBox({ card, i }: { card: Card; i: number }) {
  const c = BOX[i % BOX.length]
  const b = badge(card)
  const href = `/work/${card.slug}`
  return (
    <article className="group plate flex flex-col overflow-hidden transition-transform duration-300 hover:-translate-y-1.5" style={{ "--box": c.bg } as CSSProperties}>
      <a href={href} className="relative block aspect-[16/11] overflow-hidden border-b-[2.5px] border-ink" style={{ background: c.bg, color: c.fg }} aria-label={`${card.title}: open the case study`}>
        <div className="absolute inset-[14px] top-[52px] overflow-hidden rounded-xl border-[2.5px] border-ink bg-ink">
          <img
            src={card.image.src}
            alt={card.image.alt}
            loading="lazy"
            className={`absolute inset-0 size-full object-cover transition-transform duration-700 group-hover:scale-105 ${card.image.frame === "device" ? "object-left-top" : ""}`}
          />
        </div>
        <div className="absolute inset-x-[14px] top-[12px] flex items-center justify-between">
          <span className="label rounded-md border-2 border-ink bg-white px-2 py-1 font-bold text-ink">Set {String(i + 1).padStart(2, "0")}</span>
          <span className="label font-bold">{card.category}</span>
        </div>
        {b && (
          <span className="absolute bottom-[26px] right-[26px] grid size-[94px] rotate-[8deg] place-items-center rounded-full border-[2.5px] border-ink bg-yellow p-2 text-center text-ink shadow-[0_4px_0_var(--ink)] transition-transform group-hover:rotate-[-4deg]">
            <span>
              <span className="block font-display text-[24px] font-extrabold leading-none tracking-[-0.03em]">{b.value}</span>
              <span className="mt-1 block text-[10px] font-bold leading-tight">{b.label}</span>
            </span>
          </span>
        )}
      </a>
      <div className="flex flex-1 flex-col p-5 md:p-6">
        <h3 className="text-[27px] font-extrabold leading-[1.05] tracking-[-0.025em]">
          <a href={href} className="hover:text-blue">
            {card.title}
          </a>
        </h3>
        <p className="mt-2.5 flex-1 text-pretty text-[16px] leading-[1.55] text-ink-2">{card.blurb}</p>
        <a href={href} className="mt-5 inline-flex items-center gap-2 self-start font-display text-[15px] font-bold text-blue">
          Open the instructions
          <Arrow className="transition-transform group-hover:translate-x-1" />
        </a>
      </div>
    </article>
  )
}

export function Sets() {
  return (
    <section id="sets" className="mx-auto max-w-[1440px] scroll-mt-24 px-4 pt-24 md:px-8 md:pt-32">
      <SectionHead
        kicker="The finished sets"
        title={
          <>
            Sets I’ve built.
          </>
        }
        aside="Eight builds: six from Amazon, two of my own. Each box opens to the instructions: the problem, what I built, and what changed."
      />
      <div className="mt-14 grid gap-x-7 gap-y-10 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card, i) => (
          <SetBox key={card.slug} card={card} i={i} />
        ))}
      </div>
    </section>
  )
}
