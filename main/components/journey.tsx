import { existsSync } from "node:fs"
import { join } from "node:path"
import type { CSSProperties } from "react"
import { Arrow, step } from "@/components/brick-ui"
import { hero, stops, summit, type Photo, type Stop } from "@/data/journey"
import { person } from "@/data/profile"

// The journey is a stack of tall sections. Each has `data-stop`, which the 3D world reads to place the
// camera, and a card that pins in the middle of the screen while the camera holds still.

const exists = (src: string) => existsSync(join(process.cwd(), "public", src))
const mailto = `mailto:${person.email}?subject=${encodeURIComponent("Let’s build something")}`

function Polaroids({ photos }: { photos: Photo[] }) {
  const shown = photos.filter((p) => exists(p.src)).slice(0, 2)
  if (!shown.length) return null
  return (
    <div className="relative mx-auto w-[200px] shrink-0 pt-3 sm:mx-0 sm:w-[176px]">
      {shown.map((p, i) => (
        <figure
          key={p.src}
          className={`polaroid relative ${i > 0 ? "absolute inset-x-0 top-3 -z-10 translate-x-3 translate-y-3" : ""}`}
          style={{ "--tilt": i ? "7deg" : "-4deg" } as CSSProperties}
        >
          <img src={p.src} alt={p.alt} loading="lazy" className="aspect-[4/3] w-full object-cover" />
          <figcaption className="px-0.5 pb-2.5 pt-2 font-display text-[13.5px] font-semibold leading-tight">
            {p.caption}
            {p.credit && (
              <span className="mt-1 block font-mono text-[9.5px] font-normal leading-snug text-ink-3">
                Photo:{" "}
                <a href={p.credit.url} target="_blank" rel="noreferrer" className="underline">
                  {p.credit.name}
                </a>
                , {p.credit.license}
              </span>
            )}
          </figcaption>
        </figure>
      ))}
    </div>
  )
}

export function Hero() {
  return (
    <section id="top" data-stop={0} className="stop relative z-10 lg:min-h-[140vh]">
      <div data-stop-mobile={0} className="absolute inset-x-0 top-0 h-screen lg:hidden" aria-hidden />
      <div className="flex min-h-screen items-center px-4 pb-16 pt-28 md:px-8 lg:sticky lg:top-0 lg:h-screen lg:pb-6 lg:pt-24">
        <div className="mx-auto w-full max-w-[1440px]">
          <div className="max-w-[880px]">
            <p className="rise label inline-flex items-center gap-2 rounded-lg border-2 border-ink bg-white px-3 py-2 shadow-[2px_3px_0_var(--ink)]" style={step(0)}>
              <span className="size-2.5 rounded-full bg-green" aria-hidden />
              {hero.kicker}
            </p>
            <h1 className="mt-7 text-[clamp(3.4rem,min(9vw,14.5vh),128px)] font-extrabold leading-[0.9] tracking-[-0.05em] [text-shadow:0_2px_0_rgb(255_255_255/0.6)]">
              <span className="snap inline-block" style={step(1)}>
                {hero.title[0]}
              </span>{" "}
              <span className="snap relative mt-[0.12em] inline-block rounded-[0.12em] border-[3px] border-ink bg-red px-[0.12em] pb-[0.04em] text-white shadow-[0_7px_0_var(--ink)] [text-shadow:none]" style={step(2)}>
                {hero.title[1]}
                <span className="absolute -top-[0.11em] left-[14%] h-[0.1em] w-[17%] rounded-t-[0.05em] border-[3px] border-b-0 border-ink bg-red" aria-hidden />
                <span className="absolute -top-[0.11em] right-[14%] h-[0.1em] w-[17%] rounded-t-[0.05em] border-[3px] border-b-0 border-ink bg-red" aria-hidden />
              </span>
              <span className="snap block" style={step(3)}>
                {hero.title[2]}
              </span>
            </h1>
            <p className="rise mt-6 max-w-[40ch] rounded-2xl bg-white/80 px-4 py-3 text-[clamp(1.05rem,1.4vw,1.3rem)] font-medium leading-[1.5] text-ink backdrop-blur-sm" style={step(4)}>
              {hero.lead}
            </p>
            <div className="rise mt-7 flex flex-wrap items-center gap-x-4 gap-y-5" style={step(5)}>
              <a href="#chicago" className="brick">
                {hero.cta}
                <Arrow dir="down" />
              </a>
              <a href={person.resume} target="_blank" rel="noreferrer" className="brick brick-white">
                Résumé
              </a>
            </div>
            <dl className="rise mt-8 grid max-w-[620px] grid-cols-3 gap-3" style={step(6)}>
              {hero.stats.map((s, i) => (
                <div key={s.label} className={`rounded-xl border-2 border-ink px-3 py-2.5 shadow-[2px_3px_0_var(--ink)] ${["bg-yellow", "bg-white", "bg-azure"][i]}`}>
                  <dt className="sr-only">{s.label}</dt>
                  <dd>
                    <span className="block font-display text-[clamp(1.5rem,2.6vw,2.2rem)] font-extrabold leading-none tracking-[-0.03em]">{s.value}</span>
                    <span className="mt-1 block text-[12.5px] font-medium leading-snug">{s.label}</span>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
        <p className="label absolute bottom-6 right-8 hidden items-center gap-2 rounded-full border-2 border-ink bg-white px-4 py-2 xl:flex">
          <span className="bob inline-block">
            <Arrow dir="down" />
          </span>
          {hero.hint}
        </p>
      </div>
    </section>
  )
}

function StopCard({ stop }: { stop: Stop }) {
  return (
    <article className="stop-card plate pointer-events-auto relative w-full max-w-[580px] p-6 md:p-8">
      <div className="flex items-center gap-4">
        <span className="step" aria-label={`Step ${stop.step}`}>
          {stop.step}
        </span>
        <div className="min-w-0">
          <p className="label text-ink-3">{stop.place}</p>
          <p className="label mt-1.5 font-bold text-red">{stop.when}</p>
        </div>
      </div>
      <h2 className="mt-5 text-[clamp(2rem,3.4vw,46px)] font-extrabold leading-[0.98] tracking-[-0.03em]">{stop.title}</h2>
      {stop.body.map((p) => (
        <p key={p.slice(0, 24)} className="mt-4 text-pretty text-[16.5px] leading-[1.6] text-ink-2">
          {p}
        </p>
      ))}
      <div className="mt-6 flex flex-col gap-6 sm:flex-row sm:items-start">
        <div className="callout min-w-0 flex-1 p-4">
          <p className="label font-bold">Parts added this step</p>
          <ul className="mt-3 grid gap-y-1.5">
            {stop.parts.map((part) => (
              <li key={part.name} className="flex items-baseline gap-2.5 text-[14.5px] leading-snug">
                <span className="min-w-[2.6rem] font-display text-[17px] font-extrabold">{part.qty}</span>
                <span>{part.name}</span>
              </li>
            ))}
          </ul>
        </div>
        <Polaroids photos={stop.photos} />
      </div>
      {stop.link && (
        <a href={stop.link.href} className="brick brick-blue brick-sm mt-7">
          {stop.link.label}
          <Arrow />
        </a>
      )}
    </article>
  )
}

/** On phones the 3D gets a clear window before each card, and the camera arrives while it is in view. */
function Window({ stop }: { stop: number }) {
  return <div data-stop-mobile={stop} className="h-[78vh] lg:hidden" aria-hidden />
}

export function Journey() {
  return (
    <div id="journey">
      {stops.map((s, i) => (
        <section key={s.id} id={s.id} data-stop={i + 1} className="stop relative z-10 lg:min-h-[150vh] lg:scroll-mt-[-25vh]">
          <Window stop={i + 1} />
          <div className={`pointer-events-none px-3 pb-6 md:px-8 lg:sticky lg:top-0 lg:flex lg:h-screen lg:items-center lg:pb-0 lg:pt-16 ${s.card === "right" ? "lg:justify-end" : ""}`}>
            <div className={`mx-auto flex w-full max-w-[1440px] ${s.card === "right" ? "lg:justify-end lg:pr-[3vw]" : "lg:pl-[3vw]"}`}>
              <StopCard stop={s} />
            </div>
          </div>
        </section>
      ))}
    </div>
  )
}

export function Summit() {
  return (
    <section id="summit" data-stop={stops.length + 1} className="stop relative z-10 pb-[30vh] lg:min-h-[160vh] lg:scroll-mt-[-30vh] lg:pb-0">
      <Window stop={stops.length + 1} />
      <div className="pointer-events-none px-3 md:px-8 lg:sticky lg:top-0 lg:flex lg:h-screen lg:items-center lg:pt-16">
        <div className="mx-auto w-full max-w-[1440px] lg:pl-[3vw]">
          <article className="stop-card plate pointer-events-auto max-w-[560px] bg-night p-6 text-white shadow-[6px_7px_0_var(--yellow)] [border-color:var(--yellow)] md:p-9">
            <div className="flex items-center gap-4">
              <span className="step">{summit.step}</span>
              <p className="label text-yellow">{summit.place}</p>
            </div>
            <h2 className="mt-6 text-[clamp(2.3rem,4vw,58px)] font-extrabold leading-[0.95] tracking-[-0.035em]">{summit.title}</h2>
            <p className="mt-5 text-pretty text-[18px] leading-[1.6] text-white/85">{summit.body}</p>
            <div className="mt-8 flex flex-wrap gap-x-4 gap-y-5">
              <a href="#sets" className="brick">
                See the finished sets
                <Arrow dir="down" />
              </a>
              <a href={mailto} className="brick brick-white">
                Say hello
              </a>
            </div>
            <p className="label mt-7 text-white/60">
              {person.status} · {person.workAuth}
            </p>
          </article>
        </div>
      </div>
    </section>
  )
}
