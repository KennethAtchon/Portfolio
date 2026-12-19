"use client"

import { useEffect, useState } from "react"

// A row of bricks that fills in as you travel: one per stop, tap one to jump there. Vertical on the right
// edge of wide screens, horizontal under the header on phones. Only shown during the journey.
export function BuildRail({ steps }: { steps: { id: string; label: string }[] }) {
  const [current, setCurrent] = useState(-1)
  const [shown, setShown] = useState(false)

  useEffect(() => {
    const els = steps.map((s) => document.getElementById(s.id))
    const update = () => {
      const mid = window.innerHeight / 2
      let idx = -1
      els.forEach((el, i) => {
        if (el && el.getBoundingClientRect().top < mid) idx = i
      })
      setCurrent(idx)
      const last = els[els.length - 1]?.getBoundingClientRect()
      setShown(idx >= 0 && !!last && last.bottom > mid * 0.6)
    }
    update()
    window.addEventListener("scroll", update, { passive: true })
    window.addEventListener("resize", update)
    return () => {
      window.removeEventListener("scroll", update)
      window.removeEventListener("resize", update)
    }
  }, [steps])

  return (
    <nav
      aria-label="Journey steps"
      className={`fixed z-40 flex gap-0.5 transition-opacity duration-500 print:hidden max-lg:left-1/2 max-lg:top-[66px] max-lg:-translate-x-1/2 lg:right-5 lg:top-1/2 lg:-translate-y-1/2 lg:flex-col lg:gap-1 ${shown ? "opacity-100" : "pointer-events-none opacity-0"}`}
    >
      {steps.map((s, i) => {
        const state = i === current ? "now" : i < current ? "done" : "todo"
        return (
          <a
            key={s.id}
            href={`#${s.id}`}
            aria-label={`Step ${i + 1}: ${s.label}`}
            aria-current={state === "now" ? "step" : undefined}
            title={s.label}
            className="group relative grid size-7 place-items-center lg:size-8"
          >
            <span
              className={`relative mt-[5px] block h-[11px] w-[20px] rounded-[3px] border-2 border-ink transition-all duration-300 before:absolute before:-top-[6px] before:left-[3px] before:h-[4px] before:w-[10px] before:rounded-t-[2px] before:border-2 before:border-b-0 before:border-ink before:bg-inherit lg:h-[14px] lg:w-[26px] lg:before:w-[14px] ${
                state === "now" ? "scale-125 bg-yellow" : state === "done" ? "bg-red" : "bg-white"
              }`}
              aria-hidden
            />
            <span className="label pointer-events-none absolute right-[calc(100%+8px)] top-1/2 hidden -translate-y-1/2 whitespace-nowrap rounded-md border-2 border-ink bg-white px-2 py-1 text-[11px] opacity-0 transition-opacity group-hover:opacity-100 lg:block">
              {s.label}
            </span>
          </a>
        )
      })}
    </nav>
  )
}
