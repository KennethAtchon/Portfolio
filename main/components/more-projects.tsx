import { Arrow, SectionHead } from "@/components/brick-ui"
import { archive, otherProjects } from "@/data/profile"

const stripe = ["bg-red", "bg-blue", "bg-yellow", "bg-green", "bg-orange"]

export function MoreProjects() {
  return (
    <section id="mocs" className="mx-auto max-w-[1440px] scroll-mt-24 px-4 pt-28 md:px-8 md:pt-40">
      <SectionHead
        kicker="Independent projects"
        tone="green"
        title="More projects"
        aside="Explore the code, published packages and desktop tools."
      />
      <ul className="-mx-4 mt-10 flex snap-x snap-mandatory gap-5 overflow-x-auto px-4 pb-6 pt-2 [scrollbar-width:none] md:mx-0 md:mt-14 md:grid md:snap-none md:grid-cols-2 md:gap-6 md:overflow-visible md:px-0 md:pb-0 lg:grid-cols-6">
        {otherProjects.map((p, i) => (
          <li key={p.slug} className={`plate relative flex w-[82%] shrink-0 snap-center flex-col overflow-hidden p-6 pl-9 md:w-auto md:p-7 md:pl-10 ${i < 2 ? "lg:col-span-3" : "lg:col-span-2"} ${i === otherProjects.length - 1 ? "md:col-span-2" : ""}`}>
            <span className={`absolute inset-y-0 left-0 w-3 border-r-[2.5px] border-ink ${stripe[i % stripe.length]}`} aria-hidden />
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h3 className="break-words text-[25px] font-extrabold tracking-[-0.02em]">{p.name}</h3>
              <span className="label text-ink-3">{p.status}</span>
            </div>
            <p className="label mt-2 font-bold text-red">{p.kind}</p>
            <p className="mt-3 flex-1 text-pretty text-[16px] leading-[1.55] text-ink-2">{p.summary}</p>
            <p className="mt-4 font-mono text-[12.5px] leading-relaxed text-ink-3">{p.stack.join(" · ")}</p>
            {p.links?.length ? (
              <div className="mt-5 flex flex-wrap gap-x-4 gap-y-4">
                {p.links.map((l) => (
                  <a key={l.href} href={l.href} target="_blank" rel="noreferrer" className="brick brick-white brick-sm">
                    {l.label}
                    <Arrow />
                  </a>
                ))}
              </div>
            ) : null}
          </li>
        ))}
      </ul>
      <p className="mt-10 text-[17px] text-ink-2">
        <span className="label mr-3 font-bold text-ink">From the bottom of the bin</span>
        {archive.map((a, i) => (
          <span key={a.href}>
            <a href={a.href} target="_blank" rel="noreferrer" className="font-semibold underline decoration-yellow decoration-[3px] underline-offset-4 hover:text-blue">
              {a.name}
            </a>
            {i < archive.length - 1 ? ", " : "."}
          </span>
        ))}
      </p>
    </section>
  )
}
