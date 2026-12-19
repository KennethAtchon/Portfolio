import { LogoBrick } from "@/components/brick-ui"
import { cards, person } from "@/data/profile"

const credits = Array.from(new Map(cards.flatMap((c) => (c.image.credit ? [[c.image.credit.name, c.image.credit.url]] : []))).entries())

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
          The world is about 46,000 bricks and 38,000 studs, placed voxel by voxel in three.js. Set-box photography from Unsplash by{" "}
          {credits.map(([name, url], i) => (
            <span key={name}>
              <a href={url} target="_blank" rel="noreferrer" className="underline underline-offset-4 hover:text-yellow">
                {name}
              </a>
              {i < credits.length - 2 ? ", " : i === credits.length - 2 ? " and " : "."}
            </span>
          ))}{" "}
          LEGO® is a trademark of the LEGO Group, which does not sponsor or endorse this site.
        </p>
        <a href="#top" className="font-semibold hover:text-yellow">
          Back to the baseplate ↑
        </a>
      </div>
    </footer>
  )
}
