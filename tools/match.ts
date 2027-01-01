// Looks at a match of many armies (src/rust/match) as somebody does who has opened its address: http://localhost:8000/?rust&armies=64
//
//   node tools/match.ts FOLDER [--armies 8] [--map NAME] [--seed 1] [--play] [--threads 4] [--size 1440x900] [--at 20,60,120] [--steps 'wheel,follow'] [--out .audit/match] [--profile 10] [--shots] [--blind] [--card]
//
// Pictures are drawn for --at, --row, --menu, --hands, --quick, --card and --shots, and only those that are kept; without any of these, and with --blind, nothing is drawn and it goes as fast as it can. --profile draws all of them.
// --menu Watch, or Play: comes to it by the button in the menu of a skirmish, and says whether it begins (only where src/rust/match/offer.ts shows it). --hands: what whoever watches can do with mouse and keys, each with yes or NO. --quick 90: draws every 90th picture only and goes as fast as it can, until few are left. --end 60: behind that a line for each minute of the game, until one is left or so many minutes are over, with four pictures of the last minute before that, and one of who has won. --row 10,3: ten pictures instead of one each time, three seconds of the game from one to the next. --at: a picture after so many seconds of the game, and with --profile which functions took the most in so many seconds from there. --blind draws nothing, goes as fast as it can, and says every minute of the game who lives and what a frame costs.

import { existsSync, mkdirSync, readFileSync } from 'node:fs'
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
    armies: { type: 'string', default: '8' }, map: { type: 'string' }, seed: { type: 'string', default: '1' }, play: { type: 'boolean', default: false }, threads: { type: 'string', default: '4' }, size: { type: 'string', default: '1440x900' }, at: { type: 'string' }, row: { type: 'string' }, shots: { type: 'boolean', default: false }, end: { type: 'string', default: '0' }, quick: { type: 'string', default: '0' },
    out: { type: 'string', default: '.audit/match' }, profile: { type: 'string', default: '0' }, menu: { type: 'string' }, hands: { type: 'boolean', default: false }, blind: { type: 'boolean', default: false }, card: { type: 'boolean', default: false },
  },
})
if (!folder) throw new Error('usage: node tools/match.ts FOLDER [options], see the head of this file')
mkdirSync(options.out, { recursive: true })
const isDrawn = Number(options.profile) > 0, isBlind = options.blind || !(options.at || options.row || options.menu || options.hands || options.card || options.shots || isDrawn || Number(options.quick) > 0)
const [width, height] = options.size.split('x').map(Number) as [number, number]
const game = await openGame(folder, {
  width, height, rust: options.threads, ...(!options.menu && { asked: { armies: options.armies, seed: options.seed, ...(options.map && { map: options.map }), ...(options.play && { play: '1' }) } }), hasCard: options.card, isCardIdle: isBlind, ...(isDrawn && { isDrawn }), fast: isBlind || Number(options.quick) > 0, isUnlimited: isBlind || Number(options.quick) > 0,
  settings: {}, onMessage: text => console.log(`[page] ${text.slice(0, 1000)}`),
})
const left = (): Promise<number> => game.page.evaluate(() => Number.parseInt(document.querySelector('.armies header')?.textContent ?? '99'))
/** How many programs the system of this machine has ended since it started because its memory was full. Null where nobody counts them: only Linux does. */
const ended = (): number | null => (existsSync('/proc/vmstat') ? Number(/^oom_kill (\d+)$/m.exec(readFileSync('/proc/vmstat', 'utf8'))?.[1] ?? NaN) : null)
const endedBefore = ended()
// The browser only says that its page is gone. Whether the page is at fault or the machine was too full one sees by this.
game.page.on('crash', () => console.log(`THE PAGE'S PROCESS IS GONE. Programs that this machine has ended for want of memory: ${endedBefore} when the match began, ${ended()} now.`))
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
  if (!isBlind) await game.shot(join(options.out, 'menu.png'))
  await page.getByRole('button', { name: options.menu, exact: true }).click()
  const head = page.locator('.armies header')
  await head.waitFor({ timeout: 240_000 })
  await pause(10_000)
  if (!isBlind) await game.shot(join(options.out, 'begun.png'))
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
for (const second of (options.at ?? '20,60,120').split(',').map(Number)) {
  await game.until(second * 30)
  console.log(`${second} s, ${((performance.now() - begun) / 1000).toFixed()} s here: ${await now()}\n    ${await list()}`)
  const [count, apart] = (options.row ?? '1,0').split(',').map(Number) as [number, number]
  for (let at = 0; at < count && !isBlind; at++) {
    await game.until((second + at * apart) * 30)
    await game.shot(join(options.out, `${String(second).padStart(4, '0')}${count > 1 ? `-${at}` : ''}.png`))
  }
  const profile = Number(options.profile) > 0 ? await game.profile(Number(options.profile)) : null
  if (profile) console.log(describeProfile(profile, Number(options.profile), 30))
}
if (options.hands) {
  const { page } = game, { mouse, keyboard } = page, follow = page.getByRole('button', { name: /^Follow/ })
  const check = (is: boolean, what: string): void => {
    console.log(`${is ? 'yes' : 'NO '} ${what}`)
    if (!is) process.exitCode = 1
  }
  const wait = async (seconds: number): Promise<void> => void (await new Promise(done => setTimeout(done, seconds * 1000)))
  const at = (): Promise<{ x: number; y: number; height: number }> => game.ask(() => {
    const view = Engine.G.TheTacticalView!, { x, y } = view.getPosition_void()
    return { x, y, height: view.m_heightAboveGround }
  })
  const far = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.hypot(a.x - b.x, a.y - b.y)
  const rows = (): Promise<number> => page.locator('.armies li').evaluateAll(rows => rows.filter(row => row.getClientRects().length > 0).length)
  await mouse.move(width / 2, height / 3)
  await wait(2)
  check(!(await follow.isVisible()), 'at first nobody has touched the camera, and there is no button to give it back')
  const before = await at()
  await mouse.wheel(0, 300)
  await wait(2)
  const taken = await at()
  await wait(14)
  check(await follow.isVisible(), 'the wheel takes the camera')
  check(far(taken, await at()) < 1, `and it stays where it is for 14 s: ${far(taken, await at()).toFixed()} away, ${before.height.toFixed()} then ${taken.height.toFixed()} high`)
  const small = await rows()
  await keyboard.press('KeyL')
  await wait(0.5)
  const away = await rows()
  await keyboard.press('KeyL')
  await wait(1.5)
  check(small > 0 && away === 0 && (await rows()) === Number(options.armies), `L makes the list small, puts it away, and shows all of it: ${small}, ${away}, ${await rows()} rows`)
  // The largest fight of the three in the list
  const fight = page.locator('.armies .fights button').first()
  if (await fight.isVisible()) {
    const between = (await fight.locator('b').allTextContents()).map(Number)
    await fight.click()
    await wait(13)
    const met = await game.ask(numbers => numbers.map(number => {
      const { G, NAMEKEY } = Engine, player = G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${number - 1}`)), view = G.TheTacticalView!.getPosition_void()
      let count = 0
      for (let it = G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) if (it.getControllingPlayer() === player && Math.hypot(it.getPosition()!.x - view.x, it.getPosition()!.y - view.y) < 600) count++
      return count
    }), between)
    if (!isBlind) await game.shot(join(options.out, 'fight.png'))
    check(met.every(count => count > 0) && (await follow.isVisible()), `a click on a fight goes there: ${between.map((number, i) => `${met[i]} of number ${number}`).join(' and ')} stand around it after 13 s`)
  } else console.log('-   nobody fights yet: look later, as with --at 300')

  const last = page.locator('.armies li').last(), number = Number(await last.locator('b').textContent())
  await last.scrollIntoViewIfNeeded()
  await last.click()
  await wait(13)
  const base = await game.ask(number => {
    const player = Engine.G.ThePlayerList!.findPlayerWithNameKey(Engine.NAMEKEY(`player${number - 1}`)), all: { x: number; y: number }[] = []
    for (let it = Engine.G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) if (it.getControllingPlayer() === player && it.isKindOf(Engine.KindOfType.KINDOF_STRUCTURE)) all.push({ x: it.getPosition()!.x, y: it.getPosition()!.y })
    return all
  }, number)
  const there = await at()
  check(Math.min(...base.map(it => far(it, there))) < 200, `a click on number ${number} flies to his base: ${Math.min(...base.map(it => far(it, there))).toFixed()} from a building of his`)
  await keyboard.press('KeyF')
  await wait(1.5)
  check(!(await follow.isVisible()), 'F gives the camera back')
  const given = await at()
  await wait(20)
  check(far(given, await at()) > 5, `and it goes on by itself: ${far(given, await at()).toFixed()} from there after 20 s`)
  const radar = (await game.windows()).find(it => it.name === 'ControlBar.wnd:LeftHUD')!
  await mouse.click(radar.x + radar.width / 2, radar.y + radar.height / 2)
  await wait(2)
  const middle = await at(), extent = await game.ask(() => {
    const all = new Engine.Region3D()
    Engine.G.TheTerrainLogic!.getExtent(all)
    return { x: all.hi.x, y: all.hi.y }
  })
  check((await follow.isVisible()) && far(middle, { x: extent.x / 2, y: extent.y / 2 }) < extent.x / 8, `a click on the radar takes it there: ${middle.x.toFixed()},${middle.y.toFixed()} of ${extent.x},${extent.y}`)

  const units = (): Promise<string> => page.locator('.armies header span').first().textContent().then(text => text ?? '')
  const saved = await units(), frame = await game.ask(() => {
    const { G, SaveFileType } = Engine
    G.TheGameState!.saveGame('many.sav', 'many', SaveFileType.SAVE_FILE_TYPE_NORMAL)
    return G.TheGameLogic!.getFrame()
  })
  await wait(15)
  await game.ask(() => {
    const { G, AvailableGameInfo } = Engine, info = new AvailableGameInfo()
    info.filename = 'many.sav'
    G.TheGameState!.loadGame(info)
  })
  await wait(4)
  check((await page.locator('.armies').isVisible()) && (await left()) === Number(options.armies) && !(await follow.isVisible()), `behind a saved match that is loaded the list is there again, and the camera goes by itself: ${saved} when it was saved, ${await units()} now, frame ${frame} and ${await game.frame()}`)
  const loaded = await at()
  await wait(25)
  check(far(loaded, await at()) > 5, `and the camera goes on: ${far(loaded, await at()).toFixed()} from there after 25 s`)
}
/** Of so few it may be over in the next minute. Then a picture every so many frames, and the last ones are kept. */
const FEW = 3, EACH = 450, LAST = 4
if (Number(options.quick) > 0) {
  await game.evaluate(`void (self.eyes = (${makeEyes})())`)
  await game.ask(every => eyes.drawEvery(every), Number(options.quick))
}
let shots = 0, shotAt = 0
async function look(): Promise<void> {
  if (isBlind || (await game.frame()) < shotAt + EACH || (await left()) > FEW) return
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
  const memory = minute % 5 === 1 ? await game.memory() : null
  console.log(`${minute} min: ${await now()}${memory ? `, MB ${JSON.stringify(memory)}` : ''}\n    ${await list()}`)
  if (!(await won.count())) continue
  console.log(`won: ${await won.textContent()}; the last picture before it is last-${(shots + LAST - 1) % LAST}.png`)
  if (!isBlind) await game.shot(join(options.out, 'won.png'))
  // The game goes on to its numbers, and there it stands still.
  await new Promise(done => setTimeout(done, 30_000))
  if (!isBlind) await game.shot(join(options.out, 'won-later.png'))
  console.log(`30 s later: ${(await won.count()) ? await won.textContent() : 'nothing'}, ${await now()}`)
  await game.page.mouse.click(700, 300)
  console.log(`behind a click: ${(await won.count()) ? await won.textContent() : 'nothing'}`)
  break
}
await game.close()
