// Renders the box art for the "Sets I've built" shelf into public/sets/<slug>.webp.
//
//   node scripts/render-sets.mjs               every set
//   node scripts/render-sets.mjs exva azelify  just these
//
// The models live in lib/sets/models.ts. Needs Playwright's Chromium (npx playwright install chromium);
// esbuild is fetched with npx. Renders are 1600×1000 WebP.

import { execFileSync } from "node:child_process"
import { mkdtempSync, writeFileSync } from "node:fs"
import { createRequire } from "node:module"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const APP = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const tmp = mkdtempSync(join(tmpdir(), "sets-"))
const bundle = join(tmp, "harness.js")
execFileSync("npx", ["-y", "esbuild@0.25.0", join(APP, "lib/sets/harness.ts"), "--bundle", "--format=iife", `--outfile=${bundle}`], { cwd: APP, stdio: "inherit" })

const { chromium } = createRequire(import.meta.url)("playwright")
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--ignore-gpu-blocklist"] })
const page = await browser.newPage()
await page.setContent(
  '<html><head><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@600;800&display=swap"></head><body style="font-family:Bricolage Grotesque">Aa</body></html>',
  { waitUntil: "networkidle" },
)
await page.evaluate(() => Promise.all([document.fonts.load("800 40px 'Bricolage Grotesque'"), document.fonts.load("600 40px 'Bricolage Grotesque'")]))
await page.addScriptTag({ path: bundle })
const slugs = process.argv.slice(2).length ? process.argv.slice(2) : await page.evaluate(() => window.setSlugs)
for (const slug of slugs) {
  const url = await page.evaluate((s) => window.renderSet(s), slug)
  const out = join(APP, "public/sets", `${slug}.webp`)
  writeFileSync(out, Buffer.from(url.split(",")[1], "base64"))
  console.log(`✓ ${out}`)
}
await browser.close()
