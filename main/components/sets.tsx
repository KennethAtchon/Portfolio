import type { CSSProperties } from "react"
import { Arrow, SectionHead } from "@/components/brick-ui"
import { cards, featuredProjects, work, type Card } from "@/data/profile"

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
  const stack = work.find((w) => w.id === card.slug)?.stack ?? featuredProjects.find((p) => p.slug === card.slug)?.stack ?? []
  const href = `/work/${card.slug}`
  return (
    <article className="group plate flex w-full flex-col overflow-hidden transition-transform duration-300 hover:-translate-y-1.5" style={{ "--box": c.bg } as CSSProperties}>
      <a href={href} className="relative block aspect-[16/11] overflow-hidden border-b-[2.5px] border-ink" style={{ background: c.bg, color: c.fg }} aria-label={`${card.title}: open the case study`}>
        <div className="absolute inset-[14px] top-[52px] overflow-hidden rounded-xl border-[2.5px] border-ink bg-[#e6f1fa]">
          <img
            src={card.image.src}
            alt={card.image.alt}
            loading="lazy"
            className="absolute inset-0 size-full object-cover transition-transform duration-700 group-hover:scale-105"
          />
        </div>
        <div className="absolute inset-x-[14px] top-[12px] flex items-center justify-between">
          <span className="label rounded-md border-2 border-ink bg-white px-2 py-1 font-bold text-ink">Set {String(i + 1).padStart(2, "0")}</span>
          <span className="label font-bold">{card.category}</span>
        </div>
        {b && (
          <span className="absolute -bottom-[2px] right-[6px] grid size-[84px] rotate-[8deg] place-items-center rounded-full border-[2.5px] border-ink bg-yellow p-1.5 text-center text-ink shadow-[0_3px_0_var(--ink)] transition-transform group-hover:rotate-[-4deg]">
            <span>
              <span className="block font-display text-[19px] font-extrabold leading-none tracking-[-0.03em]">{b.value}</span>
              <span className="mt-0.5 block text-[9px] font-bold leading-tight">{b.label}</span>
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
        <p className="mt-2 flex-1 text-pretty text-[16px] leading-[1.45] text-ink-2">{card.blurb}</p>
        <p className="mt-4 border-t border-ink/20 pt-3 text-sm font-semibold text-ink-2">{stack.slice(0, 3).join(" · ")}</p>
        <a href={href} className="mt-3 inline-flex min-h-11 items-center gap-2 self-start font-display text-[15px] font-bold text-blue">
          Read case study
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
        kicker="Selected work"
        title={
          <>
            Case studies
          </>
        }
        aside="Five projects at Amazon and two independent products."
      />
      {/* Phones swipe through the shelf; wider screens get a grid. */}
      <div className="-mx-4 mt-10 flex snap-x snap-mandatory gap-5 overflow-x-auto px-4 pb-6 pt-2 [scrollbar-width:none] sm:mx-0 sm:mt-14 sm:grid sm:snap-none sm:grid-cols-2 sm:gap-x-7 sm:gap-y-10 sm:overflow-visible sm:px-0 sm:pb-0 xl:grid-cols-4">
        {cards.map((card, i) => (
          <div key={card.slug} className="flex w-[82%] shrink-0 snap-center sm:w-auto">
            <SetBox card={card} i={i} />
          </div>
        ))}
      </div>
      <p className="label mt-2 text-center text-ink-3 sm:hidden">Swipe for more projects →</p>
    </section>
  )
}
