// The page of show.ts, for check.ts and whoever else holds models beside the game's. A browser begins only when there is something to draw: the half of a sheet that shows the game's own model is the same each time, and so is all of it when nobody has
// changed ours. Both are kept by the checksum of everything that goes into them, the crate and show.ts among it. They are made from the player's files and stay on this machine.

import { build } from 'esbuild'
import { createHash } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { deflateRawSync, inflateRawSync } from 'node:zlib'
import { chromium, type Page } from 'playwright'
import type { Drawn, Shown, ShowOrder } from './show.ts'

/** Another folder, or '' for none: then all is drawn. */
const KEPT = process.env['GENERALS_KEPT'] ?? join(homedir(), '.cache/generals-ts-kept')
/** Bytes that may lie there */
const ROOM = 3e9

const read = (key: string): Drawn | null => {
  if (!KEPT) return null
  try {
    const file = join(KEPT, 'shown', key), drawn = JSON.parse(inflateRawSync(readFileSync(file)).toString()) as Drawn, now = new Date()
    utimesSync(file, now, now)
    return drawn
  } catch {
    return null // It is not there.
  }
}
function keep(key: string, drawn: Drawn): void {
  if (!KEPT) return
  const folder = join(KEPT, 'shown'), half = join(folder, `${key}.${process.pid}`)
  mkdirSync(folder, { recursive: true })
  writeFileSync(half, deflateRawSync(JSON.stringify(drawn), { level: 1 }))
  renameSync(half, join(folder, key))
  if (Math.random() < 0.02) tidy(folder)
}
function tidy(folder: string): void {
  const files = readdirSync(folder).flatMap(name => {
    const file = join(folder, name), stats = statSync(file, { throwIfNoEntry: false })
    return stats ? [{ file, size: stats.size, time: stats.mtimeMs }] : []
  }).sort((a, b) => b.time - a.time)
  let sum = 0
  for (const { file, size } of files) if ((sum += size) > ROOM) rmSync(file, { force: true })
}

let script: Promise<string> | null = null
/** One for all models, until this program ends: then Playwright ends the browser. */
let page: Promise<Page> | null = null
async function begin(): Promise<Page> {
  const page = await (await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-swiftshader'] })).newPage()
  page.on('pageerror', error => console.log(String(error)))
  await page.addScriptTag({ content: await script! })
  return page
}

export class ShowPage {
  /** How many sheets were there already, with ours in them as it is now. */
  asBefore = 0

  async show(order: ShowOrder): Promise<Shown> {
    script ??= build({ entryPoints: [fileURLToPath(new URL('show.ts', import.meta.url))], bundle: true, format: 'iife', target: 'es2023', write: false, logLevel: 'warning' }).then(({ outputFiles }) => outputFiles[0]!.text)
    const { file, men, wish, rows, ...both } = order, theirs = rows.map(cells => cells.map(cell => (cell.isOurs ? null : cell)))
    const sumOf = (...parts: unknown[]): string => parts.reduce<ReturnType<typeof createHash>>((sum, part) => sum.update(typeof part === 'string' ? part : JSON.stringify(part)).update('\n'), createHash('sha256')).digest('hex').slice(0, 32)
    const half = sumOf(await script, both, theirs), whole = sumOf(half, file, men, wish, rows), there = read(whole)
    if (there) {
      this.asBefore++
      return { picture: there.picture, cells: there.cells.map(cells => cells.map(cell => cell!)), said: there.said }
    }
    const kept = read(half), shown = await (await (page ??= begin())).evaluate(order => (globalThis as unknown as { show(order: ShowOrder): Promise<Shown & { half: Drawn | null }> }).show(order), { ...order, kept: kept?.picture ?? null })
    const cells = shown.cells.map((cells, y) => cells.map((cell, x) => kept?.cells[y]![x] ?? cell)), said = [...new Set([...kept?.said ?? [], ...shown.said])]
    if (shown.half) keep(half, { ...shown.half, cells: cells.map((cells, y) => cells.map((cell, x) => (rows[y]![x]!.isOurs ? null : cell))) })
    keep(whole, { picture: shown.picture, cells, said })
    return { picture: shown.picture, cells, said }
  }
}
