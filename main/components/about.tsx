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
            Also known as the résumé: every step in order, with the numbers.{" "}
            <a href={person.resume} target="_blank" rel="noreferrer" className="font-semibold text-blue underline decoration-2 underline-offset-4">
              Get the PDF
            </a>
            .
          </>
        }
      />
      <ol className="relative mt-14 grid gap-8">
        {roles.map((r, i) => (
          <li key={`${r.org}-${r.start}`} className="plate grid gap-6 p-6 md:p-8 lg:grid-cols-[300px_1fr] lg:gap-10">
            <div>
              <div className="flex items-center gap-4">
                <span className={`step ${i === 0 ? "" : "!bg-white"}`}>{roles.length - i + 1}</span>
                <p className="label text-ink-3">
                  {r.start} – {r.end}
                </p>
              </div>
              <h3 className="mt-5 text-[28px] font-extrabold leading-[1.05] tracking-[-0.02em]">{r.title}</h3>
              <p className="mt-2 text-[16.5px] font-semibold text-ink-2">
                {r.org} · <span className="font-normal">{r.place}</span>
              </p>
              {r.current && <p className="label mt-4 inline-block rounded-md border-2 border-ink bg-green px-2 py-1 font-bold text-white">Building now</p>}
            </div>
            <ul className="grid content-start gap-3">
              {r.points.map((p) => (
                <li key={p} className="flex gap-3 text-pretty text-[16px] leading-[1.6] text-ink-2">
                  <span className="mt-[9px] size-2.5 shrink-0 rounded-[3px] border-2 border-ink bg-yellow" aria-hidden />
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          </li>
        ))}
        <li className="plate grid gap-6 p-6 md:p-8 lg:grid-cols-[300px_1fr] lg:gap-10">
          <div>
            <div className="flex items-center gap-4">
              <span className="step !bg-white">1</span>
              <p className="label text-ink-3">
                {education.start} – {education.end}
              </p>
            </div>
            <h3 className="mt-5 text-[28px] font-extrabold leading-[1.05] tracking-[-0.02em]">{education.degree}</h3>
            <p className="mt-2 text-[16.5px] font-semibold text-ink-2">
              {education.school} · <span className="font-normal">{education.place}</span>
            </p>
            <p className="label mt-4 inline-block rounded-md border-2 border-ink bg-yellow px-2 py-1 font-bold">
              {education.gpa} GPA · {education.honors}
            </p>
          </div>
          <ul className="grid content-start gap-3">
            {[...education.notes, `Certified: ${certificates.map((c) => `${c.name} (${c.date})`).join("; ")}.`].map((n) => (
              <li key={n} className="flex gap-3 text-pretty text-[16px] leading-[1.6] text-ink-2">
                <span className="mt-[9px] size-2.5 shrink-0 rounded-[3px] border-2 border-ink bg-yellow" aria-hidden />
                <span>{n}</span>
              </li>
            ))}
          </ul>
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
        aside="Every part here has been used on something real. The note on each bag says where."
      />
      <div className="mt-14 grid gap-6 md:grid-cols-2 xl:grid-cols-4">
        {toolbox.map((g, i) => (
          <div key={g.group} className="callout flex flex-col p-5 shadow-[4px_5px_0_var(--ink)]">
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
