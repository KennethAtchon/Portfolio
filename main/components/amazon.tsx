import { Arrow, SectionHead } from "@/components/brick-ui"
import { person } from "@/data/profile"

const decisions = [
  ["User preferences", "I extended the profile service and added a GraphQL field for the theme preference. Existing clients could keep their queries unchanged."],
  ["Mobile compatibility", "While building web dark mode, I noticed the mobile app reused our frontend. I checked for the app token supplied to WebViews so web preferences wouldn’t override the app’s appearance."],
  ["Cache behavior", "CloudFront cached the settings for 15 minutes. I designed cookie rotation at Lambda@Edge to pick up a new theme when someone toggled it. The cache hit rate rose from 8% to 9.3%."],
]

const operations = [
  ["Incident triage", "Which team owns the failing code?", "I built a map of package ownership for my own investigations, then integrated it into our team’s AI tools. The agent uses it to narrow down likely sources of a failure and post a short summary in the ticket."],
  ["Tenant requests", "Which changes can we automate?", "I wrote AI skills that read routine onboarding and module removal tickets and prepare code changes for review. A developer approves the change. Engineers or SREs decide when to close the ticket."],
  ["Release recovery", "What if rolling back breaks newer work?", "I fixed merge conflicts, failing integration tests and broken workflows. When a rollback put other releases at risk, I worked directly with the team that owned the affected package to resolve the issue."],
]

export function Amazon() {
  return (
    <section id="amazon" className="mx-auto max-w-[1440px] scroll-mt-20 px-4 pt-16 md:px-8 md:pt-24">
      <SectionHead kicker="Amazon · Seattle" tone="blue" title="Software Development Engineer II" />
      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_auto] lg:items-center">
        <p className="max-w-[62ch] text-pretty text-xl leading-relaxed">I work on Amazon A to Z. I helped launch the public site, rebuilt mobile sign-in and maintained the shared delivery pipeline for the signed-in platform serving 300+ tenants.</p>
        <div className="flex flex-wrap items-center gap-4">
          <div className="plate px-5 py-4"><p className="label">Nov 2024</p><strong className="text-2xl">SDE I</strong></div>
          <Arrow />
          <div className="plate bg-yellow px-5 py-4"><p className="label">Nov 2026</p><strong className="text-2xl">SDE II</strong></div>
        </div>
      </div>
      <div className="mt-8 flex flex-wrap gap-4">
        <a className="brick" href="#sets">Case studies <Arrow dir="down" /></a>
        <a className="brick brick-white" href="#operations">On-call work <Arrow dir="down" /></a>
        <a className="brick brick-red" href={person.resume} target="_blank" rel="noreferrer">Résumé PDF <Arrow /></a>
      </div>
      <section id="dark-mode" className="plate mt-16 grid overflow-hidden lg:grid-cols-5">
        <div className="bg-night p-6 text-white md:p-10 lg:col-span-2">
          <p className="label text-yellow">Web · GraphQL · Lambda@Edge</p>
          <h2 className="mt-6 text-4xl font-extrabold leading-none tracking-tight md:text-5xl">Dark mode for 89 tenants</h2>
          <p className="mt-5 text-lg leading-relaxed">I owned half of my team’s rollout, from saving a preference in the backend to applying it in the browser.</p>
          <div className="mt-8 grid grid-cols-2 gap-3" aria-hidden="true">
            {["Light","Dark"].map((mode,i) => (
              <div key={mode} className={i ? "rounded-xl border-2 border-white/50 bg-ink p-4" : "rounded-xl border-2 border-white bg-white p-4 text-ink"}>
                <div className="flex flex-wrap items-center justify-between gap-2 font-bold">{mode}
                  <span className={i ? "flex w-10 justify-end rounded-full bg-yellow p-1" : "flex w-10 rounded-full bg-ink/20 p-1"}><span className="size-3 rounded-full bg-ink" /></span>
                </div>
                <div className="mt-6 h-2 w-3/4 rounded bg-current opacity-70" /><div className="mt-2 h-2 rounded bg-current opacity-30" />
              </div>
            ))}
          </div>
        </div>
        <dl className="divide-y-2 divide-ink/15 px-6 py-2 md:px-10 lg:col-span-3">
          {decisions.map(([title, text]) => <div key={title} className="py-5"><dt className="text-xl font-bold">{title}</dt><dd className="mt-1.5 leading-relaxed text-ink-2">{text}</dd></div>)}
        </dl>
      </section>
    </section>
  )
}

export function Operations() {
  return (
    <section id="operations" className="mx-auto max-w-[1440px] scroll-mt-20 px-4 pt-20 md:px-8 md:pt-28">
      <SectionHead kicker="Amazon · Engineering operations" tone="green" title="On call at A to Z" aside="I resolved hundreds of tenant issues and turned recurring work into tools and debugging guides my teammates could use." />
      <div className="mt-10 grid gap-6 lg:grid-cols-3">
        {operations.map(([topic,title,body],i) => (
          <article key={topic} className="plate p-6 md:p-7">
            <div className="flex items-center gap-3"><span className="step">{i+1}</span><p className="label">{topic}</p></div>
            <h3 className="mt-5 text-2xl font-extrabold leading-tight">{title}</h3>
            <p className="mt-4 leading-relaxed text-ink-2">{body}</p>
          </article>
        ))}
      </div>
    </section>
  )
}
