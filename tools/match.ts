// Looks at a match of many armies (src/rust/match) as somebody does who has opened its address: http://localhost:8000/?rust&armies=64
//
//   node tools/match.ts FOLDER [--armies 8] [--map NAME] [--seed 1] [--play] [--threads 4] [--size 1440x900] [--at 20,60,120] [--steps 'wheel,follow'] [--out .audit/match] [--profile 10] [--blind] [--card]
//
// --menu Watch, or Play: comes to it by the button in the menu of a skirmish, and says whether it begins. --quick 90: draws every 90th picture only and goes as fast as it can, until few are left. --end 60: behind that a line for each minute of the game, until one is left or so many minutes are over, with four pictures of the last minute before that, and one of who has won. --row 10,3: ten pictures instead of one each time, three seconds of the game from one to the next. --at: a picture after so many seconds of the game, and with --profile which functions took the most in so many seconds from there. --blind draws nothing, goes as fast as it can, and says every minute of the game who lives and what a frame costs.

import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { type Eyes, makeEyes } from './eyes.ts'
import { describeProfile, openGame } from './play.ts'

type EngineType = typeof import('../src/engine/all.ts')
declare const Engine: EngineType
declare const eyes: Eyes
declare const times: import('../src/browser/page/worker.ts').Times

const { values: options, positionals: [folder] } = parseArgs({
  allowPositionals: true,
  options: {
    armies: { type: 'string', default: '8' }, map: { type: 'string' }, seed: { type: 'string', default: '1' }, play: { type: 'boolean', default: false }, threads: { type: 'string', default: '4' }, size: { type: 'string', default: '1440x900' }, at: { type: 'string', default: '20,60,120' }, row: { type: 'string', default: '1,0' }, end: { type: 'string', default: '0' }, quick: { type: 'string', default: '0' },
    out: { type: 'string', default: '.audit/match' }, profile: { type: 'string', default: '0' }, menu: { type: 'string' }, blind: { type: 'boolean', default: false }, card: { type: 'boolean', default: false },
  },
})
if (!folder) throw new Error('usage: node tools/match.ts FOLDER [options], see the head of this file')
mkdirSync(options.out, { recursive: true })
const [width, height] = options.size.split('x').map(Number) as [number, number]
const game = await openGame(folder, {
  width, height, rust: options.threads, ...(options.menu ? { asked: { offer: '' } } : { asked: { armies: options.armies, seed: options.seed, ...(options.map && { map: options.map }), ...(options.play && { play: '1' }) } }), hasCard: options.card, isCardIdle: options.blind, fast: options.blind || Number(options.quick) > 0, isUnlimited: options.blind || Number(options.quick) > 0,
  settings: {}, onMessage: text => console.log(`[page] ${text.slice(0, 1000)}`),
})
const begun = performance.now()
if (options.menu) {
  const { page } = game, pause = (milliseconds: number): Promise<void> => new Promise(done => setTimeout(done, milliseconds))
  for (const name of ['MainMenu.wnd:ButtonSinglePlayer', 'MainMenu.wnd:ButtonSkirmish', '']) {
    for (let tries = 0; tries < 200; tries++) {
      const window = (await game.windows()).find(it => it.name === (name || 'SkirmishGameOptionsMenu.wnd:ButtonStart'))
      if (window) {
        await pause(2000) // It slides in first.
        if (name) await page.mouse.click(window.x + window.width / 2, window.y + window.height / 2)
        break
      }
      // The main menu waits for a move of the mouse.
      await page.mouse.move(300 + (tries % 2) * 100, 300)
      await pause(1000)
    }
  }
  await page.locator('.fold summary').click()
  if (!options.blind) await game.shot(join(options.out, 'menu.png'))
  await page.getByRole('button', { name: options.menu, exact: true }).click()
  const head = page.locator('.armies header')
  await head.waitFor({ timeout: 240_000 })
  await pause(10_000)
  if (!options.blind) await game.shot(join(options.out, 'begun.png'))
  console.log(`by the menu: ${await head.textContent()}`)
  await game.close()
  process.exit()
}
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
/** Of so few it may be over in the next minute. Then a picture every so many frames, and the last ones are kept. */
const FEW = 3, EACH = 450, LAST = 4
const left = (): Promise<number> => game.page.evaluate(() => Number.parseInt(document.querySelector('.armies header')?.textContent ?? '99'))
if (Number(options.quick) > 0) {
  await game.evaluate(`void (self.eyes = (${makeEyes})())`)
  await game.ask(every => eyes.drawEvery(every), Number(options.quick))
}
let shots = 0, shotAt = 0
async function look(): Promise<void> {
  if (options.blind || (await game.frame()) < shotAt + EACH || (await left()) > FEW) return
  if (shots === 0 && Number(options.quick) > 0) await game.ask(() => eyes.drawEvery(5))
  shotAt = await game.frame()
  await game.shot(join(options.out, `last-${shots++ % LAST}.png`))
}
for (let minute = Math.ceil((await game.frame()) / 1800); minute <= Number(options.end); minute++) {
  const won = game.page.locator('.won')
  while ((await game.frame()) < minute * 1800 && !(await won.count())) {
    await new Promise(done => setTimeout(done, 200))
    await look()
  }
  console.log(`${minute} min: ${await now()}\n    ${await list()}`)
  if (!(await won.count())) continue
  console.log(`won: ${await won.textContent()}; the last picture before it is last-${(shots + LAST - 1) % LAST}.png`)
  if (!options.blind) await game.shot(join(options.out, 'won.png'))
  // The game goes on to its numbers, and there it stands still.
  await new Promise(done => setTimeout(done, 30_000))
  if (!options.blind) await game.shot(join(options.out, 'won-later.png'))
  console.log(`30 s later: ${(await won.count()) ? await won.textContent() : 'nothing'}, ${await now()}`)
  await game.page.mouse.click(700, 300)
  console.log(`behind a click: ${(await won.count()) ? await won.textContent() : 'nothing'}`)
  break
}
await game.close()
