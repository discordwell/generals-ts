// What a game keeps on the graphics card, minute by minute, while the camera flies from fight to fight: tools/cardcount.ts counts it in the page, and tools/cardguard.ts ends the browser when the card has more than the limit.
//
//   node tools/cardmemory.ts FOLDER [--armies 64 | --map NAME --slots LIST] [--rust 4] [--enhance 324] [--at 0,1,2,4,6,10,20] [--idle | --card] [--fast] [--limit 4] [--size 1440x900]      FOLDER as for tools/play.ts
//
// --inside: with each minute also what Chromium's own count says of the process that draws, and on Linux its maps (laptop/inside.ts). --at: minutes of the game at which it says what is there. --idle: nothing is drawn (tools/idlecard.ts), with all that a good card has. --card: this machine's own card. Without both the processor draws, and keeps everything in the
// memory of the browser's graphics process. --limit: gigabytes of all processes of the browser together; above it they are ended.

import { parseArgs } from 'node:util'
import { BEST } from '../src/browser/page/settings.ts'
import { RULES_LARGE_BATTLES } from '../src/engine/large.ts'
import { lookAtFight } from './armies.ts'
import { CardGuard, inside } from './cardguard.ts'
import type { CardCount, CardLook } from './cardcount.ts'
import { describeLook } from './cardcount.ts'
import { mapsOf, partsOf, treeOf } from './laptop/inside.ts'
import { openGame } from './play.ts'

type EngineType = typeof import('../src/engine/all.ts')
declare const Engine: EngineType
/** In the worker that draws */
declare const count: CardCount

const { values: options, positionals: [folder] } = parseArgs({
  allowPositionals: true,
  options: {
    armies: { type: 'string' }, play: { type: 'string' }, map: { type: 'string' }, seed: { type: 'string', default: '1' }, slots: { type: 'string', default: 'HPlayer,0,0,TT,-1,2,0,-1,1:CH,-1,3,1,-1' }, rust: { type: 'string', default: '4' }, enhance: { type: 'string' }, at: { type: 'string', default: '0,1,2,4,6,10,20' },
    idle: { type: 'boolean', default: false }, card: { type: 'boolean', default: false }, fast: { type: 'boolean', default: false }, limit: { type: 'string', default: '4' }, size: { type: 'string', default: '1440x900' }, original: { type: 'boolean', default: false }, inside: { type: 'boolean', default: false },
  },
})
if (!folder) throw new Error('usage: node tools/cardmemory.ts FOLDER [options], see the head of this file')
const [width, height] = options.size.split('x').map(Number) as [number, number], begun = performance.now()
const since = (): string => `${((performance.now() - begun) / 1000).toFixed(0)} s here`

let said = 'nothing yet', isOver = false
const guard = new CardGuard(Number(options.limit) * 1e9, why => {
  isOver = true
  console.log(`STOPPED after ${since()}: ${why}. The last count:\n${said}`)
  process.exit(3)
})
const words = { ...(options.armies && { armies: options.armies, seed: options.seed }), ...(options.armies && options.map && { map: options.map }), ...(options.play && { play: options.play }) }
const game = await openGame(folder, {
  width, height, rust: options.rust, asked: words, hasCard: options.card, isCardIdle: options.idle, isDrawn: true, isCardCounted: true, fast: options.fast, isUnlimited: options.fast, enhance: options.original ? '000' : options.enhance, pictures: 60, settings: BEST, words: ['-nologo', '-noshellmap'],
  ...(!options.armies && { skirmish: { map: options.map ?? 'Tournament Desert', seed: Number(options.seed), slots: options.slots, cash: 10000, speed: 30, rules: RULES_LARGE_BATTLES, proRules: '', reach: 100 } }),
  onMessage: text => console.log(`[page] ${text.slice(0, 600)}`),
})
const look = async (): Promise<CardLook | null> => (await game.screen()?.evaluate(() => (typeof count === 'undefined' || !count ? null : count.look()))) ?? null
/** Which models the crate has more than once, because things of one name have other sizes. Runs in the engine's worker. */
const copies = (): string => {
  const known = (Engine.Crate.rows as unknown as { models?: { known: Map<string, { look: number | null; animations: Map<unknown, number> }> } } | null)?.models?.known
  if (!known) return 'no models'
  const names = new Map<string, { sizes: Set<string>; animations: number }>()
  for (const [key, { look, animations }] of known) {
    if (look === null) continue
    const [name = '', size = ''] = key.split(' '), one = names.get(name) ?? { sizes: new Set<string>(), animations: 0 }
    one.sizes.add(size)
    one.animations += animations.size
    names.set(name, one)
  }
  const often = [...names].filter(([, { sizes }]) => sizes.size > 2).sort(([, a], [, b]) => b.sizes.size - a.sizes.size)
  return `the crate knows ${known.size} models of ${names.size} names; ${often.length} names have more than two sizes, together ${often.reduce((sum, [, { sizes }]) => sum + sizes.size, 0)} models with ${often.reduce((sum, [, { animations }]) => sum + animations, 0)} animations; the most of one name ${often.slice(0, 5).map(([, { sizes }]) => sizes.size).join(', ')}`
}
const tell = async (when: string): Promise<void> => {
  const now = await look()
  said = now ? describeLook(now) : 'nobody draws yet'
  console.log(`${when}, ${since()}, ${guard.text}\n${said}\n  ${await game.ask(copies)}`)
  const parts = await inside()
  if (parts) console.log(`  ${parts}`)
  if (!options.inside) return
  const [pid, one] = [...await partsOf(game.page.context().browser()!, false)].find(([, { kind }]) => /gpu/i.test(kind)) ?? [], mb = (bytes: number): string => `${(bytes / 1e6).toFixed()} MB`
  if (!pid || !one) return
  console.log(`  the process that draws, by Chromium's own count: ${treeOf(one.parts, 5, 4e6).filter(([way]) => !way.startsWith('shared_memory/') && !way.startsWith('malloc/')).map(([way, bytes]) => `${way} ${mb(bytes)}`).join(', ')}`)
  if (process.platform === 'linux') console.log(`  and by its maps: ${mapsOf(pid).slice(0, 8).map(map => `${map.name} ${mb(map.private + map.shared + map.swapped)} in ${map.count}`).join(', ')}`)
}
// While it loads: each two seconds a line, since all of it may come there.
let isLoading = true
const watch = (async () => {
  while (isLoading && !isOver) {
    await new Promise(done => setTimeout(done, 2000))
    const now = await look().catch(() => null)
    if (now && isLoading) console.log(`  loading, ${since()}, ${guard.text}; ${(said = describeLook(now)).split('\n').slice(0, 2).join('\n  ')}`)
  }
})()
await game.until(2)
isLoading = false
await watch
const flies = options.armies === undefined ? setInterval(() => void game.evaluate(`void (${lookAtFight})(Engine)`).catch(() => {}), options.fast ? 2000 : 8000) : null
for (const minute of options.at.split(',').map(Number)) {
  await game.until(Math.round(minute * 1800) + 2)
  await tell(`minute ${minute} of the game`)
}
if (flies) clearInterval(flies)
guard.end()
await game.close()
