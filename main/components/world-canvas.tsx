"use client"

import { useEffect, useRef, useState } from "react"
import type { World } from "@/lib/world/engine"

// The 3D world behind the journey. It reads scroll position from the `[data-stop]` sections on the page:
// when a section's middle crosses the middle of the viewport, the camera arrives at that stop.
// The canvas is decorative; every word is in the HTML. A loader covers the first seconds with real
// progress while the world is built piece by piece.

// Start downloading the engine as soon as this module runs, not after the first render.
const engine = typeof window === "undefined" ? null : import("@/lib/world/engine")

export function WorldCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [state, setState] = useState<"loading" | "ready" | "fallback">("loading")
  const [load, setLoad] = useState({ p: 0.04, label: "Unboxing the bricks" })
  const [skipped, setSkipped] = useState(false)
  const booting = state === "loading" && !skipped

  // Keep the page at the start while the loader is up; give up waiting after 15 seconds.
  useEffect(() => {
    if (window.location.hash) setSkipped(true)
    if (!booting || window.location.hash) return
    const html = document.documentElement
    html.style.overflow = "hidden"
    const timer = window.setTimeout(() => setSkipped(true), 15000)
    return () => {
      html.style.overflow = ""
      window.clearTimeout(timer)
    }
  }, [booting])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    if (!engine || !("WebGLRenderingContext" in window)) {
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

    engine
      .then(async ({ World }) => {
        if (disposed) return
        const w = new World(canvas, { quality, reducedMotion, fixedQuality: !!forced, onFirstFrame: () => setState("ready") })
        world = w
        if (process.env.NODE_ENV !== "production") (window as unknown as { __world: World }).__world = w
        onResize()
        await w.load((p, label) => {
          if (!disposed) setLoad({ p: 0.08 + p * 0.92, label })
        })
        if (disposed) return
        onResize()
        w.start()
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

  const pct = Math.round(load.p * 100)
  return (
    <>
      <div className="world" data-state={state} aria-hidden>
        <canvas ref={canvasRef} className="world-canvas" />
        <div className="world-fallback" />
      </div>
      <div className="boot" data-done={!booting} role="progressbar" aria-label="Loading the 3D world" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-hidden={!booting}>
        <div className="boot-inner">
          <p className="label">Kenneth Atchon · SDE II at Amazon</p>
          <div className="boot-brick" style={{ ["--p" as string]: load.p }} aria-hidden>
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className="boot-stud" data-on={load.p > (i + 1) / 5} />
            ))}
          </div>
          <p className="boot-label">{load.label}…</p>
          <p className="boot-pct">{pct}%</p>
          <button type="button" className="boot-skip" onClick={() => setSkipped(true)} tabIndex={booting ? 0 : -1}>
            Skip to portfolio
          </button>
        </div>
      </div>
      <noscript>
        <style>{".boot{display:none}.rise,.snap{animation-play-state:running!important}"}</style>
      </noscript>
    </>
  )
}
