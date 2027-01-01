// Looks at a match of many armies (src/rust/match) as somebody does who has opened its address: http://localhost:8000/?rust&armies=64
//
//   node tools/match.ts FOLDER [--armies 8] [--map NAME] [--seed 1] [--play] [--threads 4] [--size 1440x900] [--at 20,60,120] [--steps 'wheel,follow'] [--out .audit/match] [--profile 10] [--blind] [--card]
//
// --row 10,3: ten pictures instead of one each time, three seconds of the game from one to the next. --at: a picture after so many seconds of the game, and with --profile which functions took the most in so many seconds from there. --blind draws nothing, goes as fast as it can, and says every minute of the game who lives and what a frame costs.

import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { describeProfile, openGame } from './play.ts'

type EngineType = typeof import('../src/engine/all.ts')
declare const Engine: EngineType
declare const times: import('../src/browser/page/worker.ts').Times

const { values: options, positionals: [folder] } = parseArgs({
  allowPositionals: true,
  options: {
    armies: { type: 'string', default: '8' }, map: { type: 'string' }, seed: { type: 'string', default: '1' }, play: { type: 'boolean', default: false }, threads: { type: 'string', default: '4' }, size: { type: 'string', default: '1440x900' }, at: { type: 'string', default: '20,60,120' }, row: { type: 'string', default: '1,0' },
    out: { type: 'string', default: '.audit/match' }, profile: { type: 'string', default: '0' }, blind: { type: 'boolean', default: false }, card: { type: 'boolean', default: false },
  },
})
if (!folder) throw new Error('usage: node tools/match.ts FOLDER [options], see the head of this file')
mkdirSync(options.out, { recursive: true })
const [width, height] = options.size.split('x').map(Number) as [number, number]
const game = await openGame(folder, {
  width, height, rust: options.threads, asked: { armies: options.armies, seed: options.seed, ...(options.map && { map: options.map }), ...(options.play && { play: '1' }) }, hasCard: options.card, isCardIdle: options.blind, fast: options.blind, isUnlimited: options.blind,
  settings: {}, onMessage: text => console.log(`[page] ${text.slice(0, 1000)}`),
})
const begun = performance.now()
const list = (): Promise<string> => game.page.evaluate(() => {
  const head = document.querySelector('.armies header')?.textContent ?? 'no list yet', rows = [...document.querySelectorAll<HTMLElement>('.armies li')].sort((a, b) => Number(a.dataset.rank) - Number(b.dataset.rank))
  return `${head} | ${rows.slice(0, 12).map(row => [...row.children].map(it => it.textContent || '-').join(' ')).join(' | ')}${document.querySelector('.won')?.textContent ? ` | ${document.querySelector('.won')!.textContent}` : ''} | not there yet: ${document.querySelector<HTMLElement>('#missing')?.dataset.all ?? ''}`
})
const now = (): Promise<string> => game.ask(() => {
  const at = Engine.G.TheTacticalView!.getPosition_void(), middle = (all: number[]): string => all.toSorted((a, b) => a - b)[all.length >> 1]?.toFixed(1) ?? '-'
  let things = 0
  for (let it = Engine.G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) things++
  return `frame ${Engine.G.TheGameLogic!.getFrame()}, ${things} things, camera ${at.x.toFixed()},${at.y.toFixed()}, ms of a frame of the logic ${middle(times.logic)}, of a picture ${middle(times.pictures)}, of a round ${middle(times.frames)}`
})
for (const second of options.at.split(',').map(Number)) {
  await game.until(second * 30)
  console.log(`${second} s, ${((performance.now() - begun) / 1000).toFixed()} s here: ${await now()}\n    ${await list()}`)
  const [count, apart] = options.row.split(',').map(Number) as [number, number]
  for (let at = 0; at < count && !options.blind; at++) {
    await game.until((second + at * apart) * 30)
    await game.shot(join(options.out, `${String(second).padStart(4, '0')}${count > 1 ? `-${at}` : ''}.png`))
  }
  const profile = Number(options.profile) > 0 ? await game.profile(Number(options.profile)) : null
  if (profile) console.log(describeProfile(profile, Number(options.profile), 30))
}
await game.close()
