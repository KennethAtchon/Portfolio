import { Arrow, SectionHead } from "@/components/brick-ui"
import { certificates, education, person, roles, toolbox } from "@/data/profile"

// The résumé as an instruction booklet, then the parts list. Role bullets are the résumé's words verbatim.

const tones = ["bg-red text-white", "bg-blue text-white", "bg-yellow", "bg-green text-white", "bg-orange", "bg-azure", "bg-white"]

export function Experience() {
  return (
    <section id="instructions" className="mx-auto max-w-[1440px] scroll-mt-24 px-4 pt-28 md:px-8 md:pt-40">
      <SectionHead
        kicker="Instructions"
        tone="blue"
        title="The full instructions."
        aside={
          <>
            Also known as the résumé.{" "}
            <a href={person.resume} target="_blank" rel="noreferrer" className="font-semibold text-blue underline decoration-2 underline-offset-4">
              Get the PDF
            </a>
          </>
        }
      />
      <ol className="relative mt-14 grid gap-6">
        {roles.map((r, i) => (
          <li key={`${r.org}-${r.start}`} className="plate p-6 md:p-7">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <div className="flex shrink-0 items-center gap-4 sm:w-[260px]">
                <span className={`step ${i === 0 ? "" : "!bg-white"}`}>{roles.length - i + 1}</span>
                <p className="label text-ink-3">
                  {r.start} – {r.end}
                </p>
              </div>
              <div className="min-w-0 basis-full sm:basis-0 sm:flex-1">
                <h3 className="text-[clamp(1.5rem,2.4vw,28px)] font-extrabold leading-[1.05] tracking-[-0.02em]">{r.title}</h3>
                {r.progression && <p className="mt-2 text-sm text-ink-2">{r.progression}</p>}
                <p className="mt-1 text-[16.5px] font-semibold text-ink-2">
                  {r.org} · <span className="font-normal">{r.place}</span>
                  {r.current && <span className="label ml-3 inline-block rounded-md border-2 border-ink bg-green px-2 py-1 align-middle font-bold text-white">Building now</span>}
                </p>
              </div>
            </div>
            <details className="group mt-5">
              <summary className="-my-1 flex min-h-11 cursor-pointer list-none items-center gap-3 font-display text-[16px] font-bold text-blue [&::-webkit-details-marker]:hidden">
                <span className="grid size-8 place-items-center rounded-md border-2 border-ink bg-yellow text-[18px] leading-none text-ink" aria-hidden><span className="transition-transform group-open:rotate-45">+</span></span>
                <span className="group-open:hidden">Show {r.points.length} build {r.points.length === 1 ? "step" : "steps"}</span>
                <span className="hidden group-open:inline">Hide the steps</span>
              </summary>
              <ul className="mt-5 grid gap-3">
                {r.points.map((p) => (
                  <li key={p} className="flex gap-3 text-pretty text-[16px] leading-[1.6] text-ink-2">
                    <span className="mt-[9px] size-2.5 shrink-0 rounded-[3px] border-2 border-ink bg-yellow" aria-hidden />
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
              {r.highlight && (
                <div className="mt-6 border-t-2 border-ink pt-5">
                  <h4 className="font-display text-xl font-bold">{r.highlight.title}</h4>
                  <p className="mt-2 text-pretty leading-relaxed text-ink-2">{r.highlight.body}</p>
                </div>
              )}
            </details>
          </li>
        ))}
        <li className="plate p-6 md:p-7">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <div className="flex shrink-0 items-center gap-4 sm:w-[260px]">
              <span className="step !bg-white">1</span>
              <p className="label text-ink-3">
                {education.start} – {education.end}
              </p>
            </div>
            <div className="min-w-0 basis-full sm:basis-0 sm:flex-1">
              <h3 className="text-[clamp(1.5rem,2.4vw,28px)] font-extrabold leading-[1.05] tracking-[-0.02em]">{education.degree}</h3>
              <p className="mt-1 text-[16.5px] font-semibold text-ink-2">
                {education.school} · <span className="font-normal">{education.place}</span>
                <span className="label ml-3 inline-block rounded-md border-2 border-ink bg-yellow px-2 py-1 align-middle font-bold text-ink">
                  {education.gpa} GPA · {education.honors}
                </span>
              </p>
            </div>
          </div>
          <details className="group mt-5">
            <summary className="-my-1 flex min-h-11 cursor-pointer list-none items-center gap-3 font-display text-[16px] font-bold text-blue [&::-webkit-details-marker]:hidden">
              <span className="grid size-8 place-items-center rounded-md border-2 border-ink bg-yellow text-[18px] leading-none text-ink" aria-hidden><span className="transition-transform group-open:rotate-45">+</span></span>
              <span className="group-open:hidden">Show coursework, research and certificates</span>
              <span className="hidden group-open:inline">Hide</span>
            </summary>
            <ul className="mt-5 grid gap-3">
              {[...education.notes, `Certified: ${certificates.map((c) => `${c.name} (${c.date})`).join("; ")}.`].map((n) => (
                <li key={n} className="flex gap-3 text-pretty text-[16px] leading-[1.6] text-ink-2">
                  <span className="mt-[9px] size-2.5 shrink-0 rounded-[3px] border-2 border-ink bg-yellow" aria-hidden />
                  <span>{n}</span>
                </li>
              ))}
            </ul>
          </details>
        </li>
      </ol>
      <a href={person.resume} target="_blank" rel="noreferrer" className="brick brick-red mt-12">
        Download the résumé (PDF)
        <Arrow dir="down" />
      </a>
    </section>
  )
}

export function Toolbox() {
  return (
    <section id="parts" className="mx-auto max-w-[1440px] scroll-mt-24 px-4 pt-28 md:px-8 md:pt-40">
      <SectionHead
        kicker="Parts list"
        tone="yellow"
        title="Pieces in the box."
        aside="Every part has been used on something real."
      />
      <div className="-mx-4 mt-10 flex snap-x snap-mandatory gap-5 overflow-x-auto px-4 pb-6 pt-2 [scrollbar-width:none] md:mx-0 md:mt-14 md:grid md:snap-none md:grid-cols-2 md:gap-6 md:overflow-visible md:px-0 md:pb-0 xl:grid-cols-4">
        {toolbox.map((g, i) => (
          <div key={g.group} className="callout flex w-[82%] shrink-0 snap-center flex-col p-5 shadow-[4px_5px_0_var(--ink)] md:w-auto">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-[22px] font-extrabold tracking-[-0.02em]">{g.group}</h3>
              <span className="label text-ink-3">Bag {i + 1}</span>
            </div>
            <ul className="mt-4 flex flex-wrap gap-x-2 gap-y-3.5">
              {g.items.map((item, k) => (
                <li
                  key={item}
                  className={`relative rounded-md border-2 border-ink px-2.5 py-1 text-[14px] font-semibold ${tones[(i + k) % tones.length]} before:absolute before:-top-[6px] before:left-2 before:h-[5px] before:w-3 before:rounded-t-[3px] before:border-2 before:border-b-0 before:border-ink before:bg-inherit`}
                >
                  {item}
                </li>
              ))}
            </ul>
            <p className="mt-5 border-t-2 border-dashed border-ink/25 pt-3 text-[14px] text-ink-2">
              <span className="label mr-2 font-bold text-ink">Used in</span>
              {g.proof}
            </p>
          </div>
        ))}
      </div>
    </section>
  )
}
