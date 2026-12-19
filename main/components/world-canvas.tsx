"use client"

import { useEffect, useRef, useState } from "react"
import type { World } from "@/lib/world/engine"

// The 3D world behind the journey. It reads scroll position from the `[data-stop]` sections on the page:
// when a section's middle crosses the middle of the viewport, the camera arrives at that stop.
// The canvas is decorative; every word is in the HTML.

function webglAvailable() {
  try {
    const c = document.createElement("canvas")
    return !!(c.getContext("webgl2") || c.getContext("webgl"))
  } catch {
    return false
  }
}

export function WorldCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [state, setState] = useState<"loading" | "ready" | "fallback">("loading")

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    if (!webglAvailable()) {
      setState("fallback")
      return
    }
    let world: World | null = null
    let disposed = false
    let anchors: number[] = []
    let covers: Element[] = []

    const measure = () => {
      // Phones anchor each stop on the clear window above its card; wide screens on the whole section.
      const wide = window.innerWidth >= 1024
      const stops = Array.from(document.querySelectorAll<HTMLElement>(wide ? "[data-stop]" : "[data-stop-mobile]"))
      anchors = stops.map((el) => {
        const r = el.getBoundingClientRect()
        return r.top + window.scrollY + r.height / 2
      })
      covers = Array.from(document.querySelectorAll("[data-cover]"))
    }

    const progress = () => {
      if (anchors.length < 2) return 0
      const c = window.scrollY + window.innerHeight / 2
      if (c <= anchors[0]) return 0
      for (let i = 0; i < anchors.length - 1; i++) {
        if (c < anchors[i + 1]) return i + (c - anchors[i]) / (anchors[i + 1] - anchors[i])
      }
      return anchors.length - 1
    }

    const onScroll = () => {
      if (!world) return
      world.setProgress(progress())
      // Skip rendering while an opaque section fills the screen.
      const hidden = covers.some((el) => {
        const r = el.getBoundingClientRect()
        return r.top <= 0 && r.bottom >= window.innerHeight
      })
      world.setPaused(hidden)
    }

    const onResize = () => {
      if (!world) return
      const w = window.innerWidth
      const h = window.innerHeight
      world.resize(w, h)
      // Wide screens: slide the picture away from the text card. Phones: the card scrolls past, no shift.
      if (w >= 1024) world.setShift(0.17, 0)
      else world.setShift(0, 0)
      measure()
      onScroll()
    }

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const coarse = window.matchMedia("(pointer: coarse)").matches
    // ?q=high or ?q=low forces a quality level (handy for testing and screenshots).
    const forced = new URLSearchParams(window.location.search).get("q")
    const quality = forced === "high" || forced === "low" ? forced : coarse || window.innerWidth < 900 || (navigator.hardwareConcurrency ?? 8) <= 4 ? "low" : "high"

    import("@/lib/world/engine")
      .then(({ World }) => {
        if (disposed) return
        world = new World(canvas, { quality, reducedMotion, fixedQuality: !!forced, onFirstFrame: () => setState("ready") })
        if (process.env.NODE_ENV !== "production") (window as unknown as { __world: World }).__world = world
        onResize()
        world.start()
      })
      .catch(() => setState("fallback"))

    const ro = new ResizeObserver(() => {
      measure()
      onScroll()
    })
    ro.observe(document.body)
    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", onResize)
    // The minifigure is clickable, and the scene leans a little toward the pointer.
    const ndc = (e: PointerEvent) => [(e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1] as const
    const onMove = (e: PointerEvent) => {
      if (!world || e.pointerType !== "mouse") return
      const [x, y] = ndc(e)
      world.setPointer(x, y)
      canvas.style.cursor = e.target === canvas && world.hits(x, y) ? "pointer" : ""
    }
    const onClick = (e: PointerEvent) => {
      if (!world) return
      const [x, y] = ndc(e)
      world.poke(x, y)
    }
    window.addEventListener("pointermove", onMove, { passive: true })
    canvas.addEventListener("pointerup", onClick)
    const onVisibility = () => (document.hidden ? world?.stop() : world?.start())
    document.addEventListener("visibilitychange", onVisibility)

    return () => {
      disposed = true
      ro.disconnect()
      window.removeEventListener("scroll", onScroll)
      window.removeEventListener("resize", onResize)
      window.removeEventListener("pointermove", onMove)
      canvas.removeEventListener("pointerup", onClick)
      document.removeEventListener("visibilitychange", onVisibility)
      world?.dispose()
    }
  }, [])

  return (
    <div className="world" data-state={state} aria-hidden>
      <canvas ref={canvasRef} className="world-canvas" />
      <div className="world-fallback" />
      <div className="world-loader">
        <span className="loader-brick" />
        <span className="loader-text">Snapping bricks together…</span>
      </div>
    </div>
  )
}
