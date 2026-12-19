"use client"

import { useEffect, useRef, useState } from "react"
import type { ElevatorMusic } from "@/lib/music"

// "Listening to something": optional elevator music for the Space Needle ride. Off until pressed, and it
// fades out on its own once the Needle scrolls out of view.
export function MusicButton() {
  const music = useRef<ElevatorMusic | null>(null)
  const [on, setOn] = useState(false)

  useEffect(() => {
    if (!on) return
    const els = ["needle", "summit"].map((id) => document.getElementById(id)).filter(Boolean) as HTMLElement[]
    const seen = new Map<Element, boolean>()
    // Only the middle half of the screen counts, so a sliver of the Needle behind the header doesn't.
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) seen.set(e.target, e.isIntersecting)
        if (![...seen.values()].some(Boolean)) {
          music.current?.stop()
          setOn(false)
        }
      },
      { rootMargin: "-25% 0px -25% 0px" },
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [on])

  useEffect(() => () => music.current?.stop(), [])

  const toggle = async () => {
    if (on) {
      music.current?.stop()
      setOn(false)
      return
    }
    if (!music.current) {
      const { ElevatorMusic } = await import("@/lib/music")
      music.current = new ElevatorMusic()
    }
    music.current.start()
    setOn(true)
  }

  return (
    <button type="button" data-music onClick={toggle} aria-pressed={on} className="brick brick-sm brick-white mt-6">
      <span aria-hidden>{on ? "■" : "♪"}</span>
      <span>{on ? "Stop the elevator music" : "Play the elevator music"}</span>
    </button>
  )
}
