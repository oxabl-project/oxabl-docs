// Keeps the oxabl CLI version that the pages show at the newest release.
//
// src/data/cli-version.json holds the version. The pages write it out in a few
// fixed forms (PINS below): a pinned install, a cache key, the output of
// `oxabl --version`. Only those forms are rewritten, so a page that names an
// older version on purpose ("oxabl 6.1.0 and later") is left alone.
//
//   node scripts/cli-version.mjs           set the newest release, rewrite the pages
//   node scripts/cli-version.mjs --check   offline: every pin equals the JSON (exit 1 if not)
//
// A release counts only when it has the Linux binary and its checksum, because
// the install script downloads both. GitHub's "latest" release is no use: the
// extension and the crates release from the same repository under other tags.
// Any failure to read the releases exits 2 and changes nothing.
import { readFileSync, readdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"

const root = join(import.meta.dirname, "..")
const dataFile = join(root, "src", "data", "cli-version.json")
const contentDir = join(root, "src", "content")
const repo = "oxabl-project/oxabl"
const asset = "oxabl-x86_64-unknown-linux-musl"

const V = "(\\d+\\.\\d+\\.\\d+)"
// Each form has the version as its one capture group.
export const PINS = [
  new RegExp(`cargo install oxabl --locked --version ${V}`, "g"),
  new RegExp(`OXABL_VERSION=${V}`, "g"),
  new RegExp(`key: oxabl-${V}-`, "g"),
  new RegExp("Installed package `oxabl v" + V + "`", "g"),
  new RegExp("Ignored package `oxabl v" + V + "`", "g"),
  new RegExp(`^oxabl ${V}$`, "gm"),
]

function pages(dir) {
  return readdirSync(dir, { recursive: true })
    .filter((name) => /\.mdx?$/.test(name))
    .map((name) => join(dir, name))
}

// Every pin on every page: [file, line, version].
export function findPins(files, read = (f) => readFileSync(f, "utf8")) {
  const found = []
  for (const file of files) {
    const text = read(file)
    for (const pattern of PINS) {
      for (const match of text.matchAll(pattern)) {
        const line = text.slice(0, match.index).split("\n").length
        found.push([file, line, match[1]])
      }
    }
  }
  return found
}

export function rewrite(text, version) {
  let out = text
  for (const pattern of PINS) {
    out = out.replace(pattern, (whole, old) => whole.replace(old, version))
  }
  return out
}

function readVersion() {
  const version = JSON.parse(readFileSync(dataFile, "utf8")).version
  if (!/^\d+\.\d+\.\d+$/.test(version ?? "")) {
    console.error(`${dataFile}: "version" is not x.y.z`)
    process.exit(2)
  }
  return version
}

function check() {
  const version = readVersion()
  const pins = findPins(pages(contentDir))
  // A check that finds nothing proves nothing.
  if (pins.length === 0) {
    console.error("no version pin found on any page")
    process.exit(2)
  }
  const wrong = pins.filter(([, , v]) => v !== version)
  for (const [file, line, v] of wrong) {
    console.error(`${file.slice(root.length + 1)}:${line}: ${v}, expected ${version}`)
  }
  if (wrong.length > 0) process.exit(1)
  console.log(`${pins.length} pins at ${version}`)
}

async function newestRelease() {
  const headers = { accept: "application/vnd.github+json" }
  if (process.env.GITHUB_TOKEN)
    headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`
  const releases = []
  for (let page = 1; page <= 10; page++) {
    const response = await fetch(
      `https://api.github.com/repos/${repo}/releases?per_page=100&page=${page}`,
      { headers }
    )
    if (!response.ok) {
      console.error(`GitHub answered ${response.status} for page ${page}`)
      process.exit(2)
    }
    const batch = await response.json()
    releases.push(...batch)
    if (batch.length < 100) break
  }
  const parse = (tag) => {
    const match = /^oxabl-v(\d+)\.(\d+)\.(\d+)$/.exec(tag)
    return match ? match.slice(1).map(Number) : null
  }
  const newer = (a, b) => {
    for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i]
    return false
  }
  let best = null
  for (const release of releases) {
    if (release.draft || release.prerelease) continue
    const version = parse(release.tag_name)
    if (!version) continue
    const names = new Set(release.assets.map((a) => a.name))
    if (!names.has(asset) || !names.has(`${asset}.sha256`)) continue
    if (!best || newer(version, best)) best = version
  }
  if (!best) {
    console.error(`no oxabl-v* release with ${asset} and its checksum`)
    process.exit(2)
  }
  return best.join(".")
}

async function update() {
  const current = readVersion()
  const latest = await newestRelease()
  let changed = 0
  for (const file of pages(contentDir)) {
    const text = readFileSync(file, "utf8")
    const next = rewrite(text, latest)
    if (next !== text) {
      writeFileSync(file, next)
      changed++
    }
  }
  if (current !== latest) {
    writeFileSync(dataFile, JSON.stringify({ version: latest }, null, 2) + "\n")
  }
  if (current === latest && changed === 0) console.log(`unchanged ${current}`)
  else if (current === latest) console.log(`set ${changed} pages to ${latest}`)
  else console.log(`updated ${current} -> ${latest} (${changed} pages)`)
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes("--check")) check()
  else await update()
}
