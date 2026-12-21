import { existsSync } from "node:fs"
import { join } from "node:path"
import type { CSSProperties } from "react"
import { Arrow, step } from "@/components/brick-ui"
import { MusicButton } from "@/components/music-button"
import { hero, stops, summit, type Photo, type Stat, type Stop } from "@/data/journey"
import { person } from "@/data/profile"

// The journey is a stack of tall sections. Each has `data-stop`, which the 3D world reads to place the
// camera, and a small card that pins beside the scene while the camera holds still. Sections let clicks
// through to the 3D world; only the cards and their links take them.

const exists = (src: string) => existsSync(join(process.cwd(), "public", src))
const mailto = `mailto:${person.email}?subject=${encodeURIComponent("Let’s build something")}`
const TONES = ["bg-yellow", "bg-azure", "bg-white"]

function Stats({ stats }: { stats: Stat[] }) {
  if (!stats.length) return null
  return (
    <dl className="mt-5 grid gap-2.5" style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}>
      {stats.map((s, i) => (
        <div
          key={s.label}
          className={`relative rounded-lg border-2 border-ink px-3 pb-2 pt-2.5 shadow-[0_3px_0_var(--ink)] ${TONES[i % TONES.length]} before:absolute before:-top-[7px] before:left-2.5 before:h-[6px] before:w-4 before:rounded-t-[4px] before:border-2 before:border-b-0 before:border-ink before:bg-inherit after:absolute after:-top-[7px] after:right-2.5 after:h-[6px] after:w-4 after:rounded-t-[4px] after:border-2 after:border-b-0 after:border-ink after:bg-inherit`}
        >
          <dd className="font-display text-[clamp(1.4rem,2.4vw,2rem)] font-extrabold leading-none tracking-[-0.03em]">{s.value}</dd>
          <dt className="mt-1 text-[12px] font-semibold leading-tight">{s.label}</dt>
        </div>
      ))}
    </dl>
  )
}

/** A small photo clipped to the card's corner, on wide screens only. */
function Snapshot({ photo, side }: { photo?: Photo; side: Stop["card"] }) {
  if (!photo || !exists(photo.src)) return null
  return (
    <figure
      className={`polaroid absolute -top-[72px] -z-10 hidden w-[150px] lg:block ${side === "left" ? "-right-12" : "-left-12"}`}
      style={{ "--tilt": side === "left" ? "8deg" : "-8deg" } as CSSProperties}
    >
      <img src={photo.src} alt={photo.alt} loading="lazy" className="aspect-[4/3] w-full object-cover" />
      <figcaption className="px-0.5 pb-2 pt-1.5 font-display text-[12px] font-semibold leading-tight">{photo.caption}</figcaption>
    </figure>
  )
}

function StopCard({ stop }: { stop: Stop }) {
  return (
    <article className="stop-card plate pointer-events-auto relative w-full max-w-[400px] p-5 pt-4 md:p-6">
      <Snapshot photo={stop.photo} side={stop.card} />
      <div className="flex items-center gap-3">
        <span className="step !h-11 !min-w-11 !text-[21px]" aria-label={`Step ${stop.step}`}>
          {stop.step}
        </span>
        <p className="label text-ink-3">{stop.place}</p>
      </div>
      <h2 className="mt-4 text-[clamp(1.9rem,3vw,40px)] font-extrabold leading-[0.98] tracking-[-0.03em]">{stop.title}</h2>
      <p className="mt-2 text-[17px] font-medium leading-snug text-ink-2">{stop.line}</p>
      <Stats stats={stop.stats} />
      {stop.music && <MusicButton />}
      {stop.link && (
        <a href={stop.link.href} className="mt-5 inline-flex items-center gap-2 font-display text-[15px] font-bold text-blue hover:underline">
          {stop.link.label}
          <Arrow />
        </a>
      )}
    </article>
  )
}

export function Hero() {
  return (
    <section id="top" data-stop={0} className="stop pointer-events-none relative z-10 lg:min-h-[130vh]">
      <div data-stop-mobile={0} className="absolute inset-x-0 top-0 h-screen lg:hidden" aria-hidden />
      <div className="flex min-h-[92vh] items-end px-4 pb-14 pt-28 md:px-8 lg:sticky lg:top-0 lg:h-screen lg:min-h-0 lg:items-center lg:pb-6">
        <div className="mx-auto w-full max-w-[1440px]">
          <p className="rise label inline-flex items-center gap-2 rounded-lg border-2 border-ink bg-white px-3 py-2 shadow-[2px_3px_0_var(--ink)]" style={step(0)}>
            <span className="size-2.5 shrink-0 rounded-full bg-green" aria-hidden />
            {person.title} · {hero.kicker}
          </p>
          <h1 className="mt-6 text-[clamp(3.6rem,min(10vw,15vh),136px)] font-extrabold leading-[0.9] tracking-[-0.05em] [text-shadow:0_2px_0_rgb(255_255_255/0.6)]">
            <span className="snap hero-word inline-block" style={step(1)}>
              {hero.title[0]}
            </span>{" "}
            <span
              className="snap relative mt-[0.12em] inline-block rounded-[0.12em] border-[3px] border-ink bg-red px-[0.12em] pb-[0.04em] text-white shadow-[0_7px_0_var(--ink)] [text-shadow:none]"
              style={step(2)}
            >
              {hero.title[1]}
              <span className="absolute -top-[0.11em] left-[14%] h-[0.1em] w-[17%] rounded-t-[0.05em] border-[3px] border-b-0 border-ink bg-red" aria-hidden />
              <span className="absolute -top-[0.11em] right-[14%] h-[0.1em] w-[17%] rounded-t-[0.05em] border-[3px] border-b-0 border-ink bg-red" aria-hidden />
            </span>{" "}
            <span className="snap hero-word block" style={step(3)}>
              {hero.title[2]}
            </span>
          </h1>
          <p className="rise mt-6 inline-block max-w-[490px] rounded-xl bg-white/85 px-4 py-2.5 text-[clamp(1.05rem,1.5vw,1.35rem)] font-semibold backdrop-blur-sm" style={step(4)}>
            {hero.line}
          </p>
          <div className="rise pointer-events-auto mt-5 flex flex-wrap gap-3" style={step(5)}>
            <a href="#amazon" className="brick">Amazon work <Arrow dir="down" /></a>
            <a href="#chicago" className="brick brick-white">
              {hero.cta}
              <Arrow dir="down" />
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}

/** On phones the 3D gets a clear window before each card, and the camera arrives while it is in view. */
function Window({ stop }: { stop: number }) {
  return <div data-stop-mobile={stop} className="h-[68vh] lg:hidden" aria-hidden />
}

export function Journey() {
  return (
    <div id="journey">
      {stops.map((s, i) => (
        <section key={s.id} id={s.id} data-stop={i + 1} className={`stop pointer-events-none relative z-10 lg:min-h-[130vh] lg:scroll-mt-[-25vh] ${s.id === "pnw" ? "mb-[85vh]" : ""}`}>
          <Window stop={i + 1} />
          <div className={`px-3 pb-6 md:px-8 lg:sticky lg:top-0 lg:flex lg:h-screen lg:items-center lg:pb-0 lg:pt-16 ${s.card === "right" ? "lg:justify-end" : ""}`}>
            <div className={`mx-auto flex w-full max-w-[1440px] ${s.card === "right" ? "lg:justify-end lg:pr-[5vw]" : "lg:pl-[5vw]"}`}>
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
    <section id="summit" data-stop={stops.length + 1} className="stop pointer-events-none relative z-10 pb-[24vh] lg:min-h-[130vh] lg:scroll-mt-[-30vh] lg:pb-0">
      <Window stop={stops.length + 1} />
      <div className="px-3 md:px-8 lg:sticky lg:top-0 lg:flex lg:h-screen lg:items-center lg:pt-16">
        <div className="mx-auto w-full max-w-[1440px] lg:pl-[5vw]">
          <article className="stop-card plate pointer-events-auto max-w-[440px] bg-night p-6 text-white shadow-[6px_7px_0_var(--yellow)] [border-color:var(--yellow)] md:p-7">
            <div className="flex items-center gap-3">
              <span className="step !h-11 !min-w-11 !text-[21px]">{summit.step}</span>
              <p className="label text-yellow">{summit.place}</p>
            </div>
            <h2 className="mt-4 text-[clamp(2rem,3.4vw,46px)] font-extrabold leading-[0.95] tracking-[-0.035em]">{summit.title}</h2>
            <p className="mt-2 text-[18px] font-semibold text-yellow">{summit.line}</p>
            <div className="mt-6 flex flex-wrap gap-x-4 gap-y-5">
              <a href="#operations" className="brick">
                On-call tools
                <Arrow dir="down" />
              </a>
              <a href={mailto} className="brick brick-white">
                Say hello
              </a>
            </div>
          </article>
        </div>
      </div>
    </section>
  )
}
