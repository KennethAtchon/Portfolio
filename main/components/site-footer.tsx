import { LogoBrick } from "@/components/brick-ui"
import { person } from "@/data/profile"

export function SiteFooter({ tone = "night" }: { tone?: "night" | "paper" }) {
  const dark = tone === "night"
  return (
    <footer className={`relative z-10 print:hidden ${dark ? "bg-night text-white/75" : "bg-paper text-ink-3"}`}>
      <div className={`studs ${dark ? "" : ""}`} style={dark ? { ["--stud" as string]: "#ffcd03", ["--stud-o" as string]: 0.5 } : undefined} aria-hidden />
      <div className="mx-auto grid max-w-[1440px] gap-8 px-4 pb-10 pt-10 text-[14.5px] leading-relaxed md:grid-cols-[auto_1fr_auto] md:gap-12 md:px-8">
        <div className="flex items-center gap-3">
          <LogoBrick className="h-7 w-auto" />
          <p className={dark ? "text-white" : "text-ink"}>
            © {new Date().getFullYear()} {person.name}
          </p>
        </div>
        <p className="text-pretty md:text-center">
          About 46,000 bricks of three.js. LEGO® is a trademark of the LEGO Group, which does not sponsor or endorse this site.
        </p>
        <a href="#top" className="font-semibold hover:text-yellow">
          Back to the baseplate ↑
        </a>
      </div>
    </footer>
  )
}
