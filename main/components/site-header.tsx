import { LogoBrick } from "@/components/brick-ui"
import { person } from "@/data/profile"

const nav = [
  { href: "/#amazon", label: "Amazon" },
  { href: "/#journey", label: "Journey" },
  { href: "/#sets", label: "Work" },
  { href: "/#instructions", label: "Experience" },
  { href: "/#contact", label: "Contact" },
]

export function SiteHeader() {
  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-50 print:hidden">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-3 pt-3 md:px-6 md:pt-5">
        <a
          href="/"
          className="pointer-events-auto flex items-center gap-2.5 rounded-2xl border-[2.5px] border-ink bg-white py-1.5 pl-2 pr-3.5 shadow-[3px_4px_0_var(--ink)] transition-transform hover:-translate-y-0.5 sm:gap-3 sm:pr-4"
        >
          <LogoBrick className="h-7 w-auto" />
          <span className="whitespace-nowrap font-display text-[15px] font-extrabold tracking-[-0.01em] sm:text-[17px] md:text-[19px]">{person.name}</span>
        </a>
        <nav
          aria-label="Primary"
          className="pointer-events-auto flex items-center gap-1 rounded-2xl border-[2.5px] border-ink bg-white p-1.5 shadow-[3px_4px_0_var(--ink)]"
        >
          {nav.map((item) => (
            <a key={item.href} href={item.href} className="hidden rounded-[10px] px-2 lg:px-3 py-2 text-[15px] font-semibold transition-colors hover:bg-yellow md:block">
              {item.label}
            </a>
          ))}
          <a href="/#contact" className="hidden rounded-[10px] px-2 lg:px-3 py-2 text-[15px] font-semibold transition-colors hover:bg-yellow sm:block md:hidden">
            Contact
          </a>
          <a href={person.resume} target="_blank" rel="noreferrer" className="rounded-[10px] border-2 border-ink bg-red px-3 py-1.5 text-[15px] font-bold text-white transition-transform hover:-translate-y-0.5">
            Résumé
          </a>
        </nav>
      </div>
    </header>
  )
}
