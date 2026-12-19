"use client"

import { useEffect } from "react"

// Marks the journey card nearest the middle of the screen as active so it can snap in.
// Without JavaScript nothing is marked and every card simply shows.
export function StopObserver() {
  useEffect(() => {
    const stops = Array.from(document.querySelectorAll<HTMLElement>(".stop"))
    const update = () => {
      const mid = window.innerHeight / 2
      for (const el of stops) {
        const r = el.getBoundingClientRect()
        const active = r.top < mid + window.innerHeight * 0.25 && r.bottom > mid - window.innerHeight * 0.25
        el.dataset.active = String(active)
      }
    }
    update()
    window.addEventListener("scroll", update, { passive: true })
    window.addEventListener("resize", update)
    return () => {
      window.removeEventListener("scroll", update)
      window.removeEventListener("resize", update)
    }
  }, [])
  return null
}
