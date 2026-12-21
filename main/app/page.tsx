import { Amazon, Operations } from "@/components/amazon"
import { Experience, Toolbox } from "@/components/about"
import { Contact } from "@/components/contact"
import { Hero, Journey, Summit } from "@/components/journey"
import { MoreProjects } from "@/components/more-projects"
import { Sets } from "@/components/sets"
import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"
import { StopObserver } from "@/components/stop-observer"
import { BuildRail } from "@/components/build-rail"
import { stops, summit } from "@/data/journey"
import { WorldCanvas } from "@/components/world-canvas"

export default function Home() {
  return (
    <>
      <WorldCanvas />
      <StopObserver />
      <SiteHeader />
      <BuildRail steps={[...stops.map((s) => ({ id: s.id, label: s.place })), { id: "summit", label: summit.place }]} />
      <main>
        <Hero />
        <Journey />
        <Summit />
        {/* Opaque pages of the booklet. The 3D world stops rendering while they fill the screen. */}
        <div data-cover className="relative z-10 border-t-[2.5px] border-ink bg-paper pb-32">
          <div className="stud-edge absolute inset-x-0 -top-[12px]" aria-hidden />
          <Amazon />
          <Sets />
          <Operations />
          <Experience />
          <Toolbox />
          <MoreProjects />
        </div>
        <Contact />
      </main>
      <SiteFooter />
    </>
  )
}
