import { Arrow } from "@/components/brick-ui"
import { person } from "@/data/profile"

const mailto = `mailto:${person.email}?subject=${encodeURIComponent("Let’s build something")}`

// The last section sits over the night view from the Needle, so it is transparent around a single card.
export function Contact() {
  const links = [
    { label: "LinkedIn", href: person.links.linkedin },
    { label: "GitHub", href: person.links.github },
    { label: "Résumé", href: person.resume },
  ]
  return (
    <section id="contact" className="relative z-10 flex min-h-screen scroll-mt-0 items-center px-4 py-28 md:px-8">
      <div className="mx-auto w-full max-w-[1440px] lg:pl-[3vw]">
        <div className="plate max-w-[640px] bg-yellow p-7 md:p-10">
          <p className="label inline-flex items-center gap-2 rounded-md border-2 border-ink bg-white px-2.5 py-1.5 font-bold">
            <span className="size-2.5 rounded-full bg-green" aria-hidden />
            {person.status}
          </p>
          <h2 className="mt-6 text-[clamp(2.8rem,6.5vw,96px)] font-extrabold leading-[0.88] tracking-[-0.045em]">
            Next step:
            <br />
            your team.
          </h2>
          <p className="mt-6 max-w-[38ch] text-pretty text-[19px] leading-[1.55]">
            I’m looking for a team that ships web platform, auth or product engineering work, and cares how it’s built. Bring the instructions, or don’t. I’m good either way.
          </p>
          <a href={mailto} className="mt-7 block break-all font-display text-[clamp(1.35rem,2.6vw,2rem)] font-extrabold tracking-[-0.02em] underline decoration-[3px] underline-offset-[6px] hover:text-blue">
            {person.email}
          </a>
          <div className="mt-8 flex flex-wrap gap-x-4 gap-y-5">
            <a href={mailto} className="brick brick-red">
              Email Kenneth
              <Arrow />
            </a>
            {links.map((l) => (
              <a key={l.label} href={l.href} target="_blank" rel="noreferrer" className="brick brick-white">
                {l.label}
              </a>
            ))}
          </div>
          <p className="label mt-8 leading-[1.8] text-ink-2">
            {person.location} · {person.workAuth} · {person.phone}
          </p>
        </div>
      </div>
    </section>
  )
}
