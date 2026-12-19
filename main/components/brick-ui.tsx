import type { CSSProperties, ReactNode } from "react"

// Small pieces shared across the site: the logo brick, arrows, section headings.

export function LogoBrick({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 44 34" width="44" height="34" className={className} aria-hidden>
      <rect x="6" y="1.5" width="12" height="7" rx="2.5" fill="#d01012" stroke="#15191d" strokeWidth="2.2" />
      <rect x="26" y="1.5" width="12" height="7" rx="2.5" fill="#d01012" stroke="#15191d" strokeWidth="2.2" />
      <rect x="1.5" y="7" width="41" height="25.5" rx="4" fill="#d01012" stroke="#15191d" strokeWidth="2.4" />
      <text x="22" y="25.5" textAnchor="middle" fontFamily="var(--font-bricolage), sans-serif" fontWeight="800" fontSize="15" fill="#fff">
        KA
      </text>
    </svg>
  )
}

export function Arrow({ className = "", dir = "right" }: { className?: string; dir?: "right" | "down" | "left" | "up" }) {
  const r = { right: 0, down: 90, left: 180, up: -90 }[dir]
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className={className} style={{ transform: `rotate(${r}deg)` }} aria-hidden>
      <path d="M2 8h11M9 3.5 13.5 8 9 12.5" />
    </svg>
  )
}

/** Section heading styled like the cover of a booklet section. */
export function SectionHead({ kicker, title, aside, tone = "red" }: { kicker: string; title: ReactNode; aside?: ReactNode; tone?: "red" | "blue" | "yellow" | "green" }) {
  const bg = { red: "bg-red text-white", blue: "bg-blue text-white", yellow: "bg-yellow text-ink", green: "bg-green text-white" }[tone]
  return (
    <div className="flex flex-wrap items-end justify-between gap-6">
      <div>
        <p className={`label inline-block rounded-md border-2 border-ink px-2.5 py-1.5 ${bg}`}>{kicker}</p>
        <h2 className="mt-5 text-[clamp(2.4rem,6vw,84px)] font-extrabold leading-[0.92] tracking-[-0.035em]">{title}</h2>
      </div>
      {aside && <div className="max-w-[44ch] text-[17px] leading-[1.55] text-ink-2">{aside}</div>}
    </div>
  )
}

export const step = (i: number) => ({ "--i": i }) as CSSProperties

/** A row of studs, used as a divider along the top of a section. */
export function StudRow({ className = "", color }: { className?: string; color?: string }) {
  return <div className={`studs ${className}`} style={color ? ({ "--stud": color, "--stud-o": 1 } as CSSProperties) : undefined} aria-hidden />
}
