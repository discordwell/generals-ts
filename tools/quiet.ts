// What the page takes of a machine while little happens: milliseconds of a processor in each second for each of its threads, and what the graphics card is given. docs/two-threads.md, "A quiet machine"
//
//   node tools/quiet.ts FOLDER [--only start,menu,left,lobby,rest,tanks,paused,fight,covered,hidden] [--graphics upscaled,original] [--seconds 20] [--times 1]
//
//   start     the start page, with the folder chosen             menu     the menu with its map behind it        lobby    the settings of a skirmish, which has that map behind it too
//   rest      a skirmish of two, whose player does nothing        tanks    the same with ten tanks that stand     paused   the same behind Escape
//   left      the menu, a minute after somebody has touched something last. In all others that is twelve seconds ago
//   fight     two armies of --army 60 in the middle of the map, in sight
//   covered   the game behind another window, where the browser asks for no pictures but says nothing     hidden   in a tab that is not in front
//
//   --turns 3         each scene so many times with the rest and without it by turns, and of each the middle: what the rest brings is the difference, also where others are at work on this machine
//   --restless        only without it: each tape is drawn, as if somebody played
//   --threads 4       of the engine in Rust. 0: the one in TypeScript. Without it the usual one, as a player has it
//   --card            the graphics card of this machine draws. Without it nothing does: then it says what our own code costs, and counts what the card would get
//   --window          with a window, on the screen of this machine, or of xvfb-run
//   --map NAME  --size 1440x900  --ratio 1  --hertz 120   --note FILE   a line with tabs for each scene, for whoever compares two commits in turns (--name says which)
//   --profile         which functions of the engine's worker and of the one that draws take the most of it
//
// A processor of a rented machine does more in one second and less in the next. So behind the milliseconds stands what they would be on a quiet one (laptop/speed.ts).
// Linux says it for each thread. macOS only for each process, and there the card's own word is beside it: how busy it was, in percent.

import { execFileSync } from 'node:child_process'
import { appendFileSync } from 'node:fs'
import { homedir, loadavg } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright'
import { BEST, ORIGINAL } from '../src/browser/page/settings.ts'
import { RULES_LARGE_BATTLES } from '../src/engine/large.ts'
import { middleOfMap, placeArmies } from './armies.ts'
import type { PictureCounts } from './idlecard.ts'
import { below, threadsOf } from './laptop/processes.ts'
import { speedNow } from './laptop/speed.ts'
import { describeProfile, type Game, openGame } from './play.ts'
import { serve } from './page.ts'

type EngineType = typeof import('../src/engine/all.ts')

const { values, positionals: [folder] } = parseArgs({ allowPositionals: true, options: {
  only: { type: 'string', default: 'start,menu,lobby,rest,tanks,paused,fight' }, graphics: { type: 'string', default: 'upscaled,original' }, seconds: { type: 'string', default: '20' }, times: { type: 'string', default: '1' }, threads: { type: 'string' },
  card: { type: 'boolean', default: false }, window: { type: 'boolean', default: false }, map: { type: 'string', default: 'Tournament Desert' }, size: { type: 'string', default: '1440x900' }, ratio: { type: 'string', default: '1' }, hertz: { type: 'string' },
  army: { type: 'string', default: '60' }, note: { type: 'string' }, name: { type: 'string', default: '' }, profile: { type: 'boolean', default: false }, patience: { type: 'string', default: '150' }, turns: { type: 'string', default: '0' }, restless: { type: 'boolean', default: false },
} })
if (!folder) throw new Error('usage: node tools/quiet.ts FOLDER [options], see the head of this file')
const [width, height] = values.size.split('x').map(Number) as [number, number], seconds = Number(values.seconds)
const sleep = (milliseconds: number): Promise<void> => new Promise(done => setTimeout(done, milliseconds))
const isMac = process.platform === 'darwin'

/** Milliseconds of a processor so far, by thread or, on macOS, by process. */
type Spent = Map<number, { name: string; milliseconds: number }>
function spent(names = new Map<number, string>()): Spent {
  if (!isMac) {
    return new Map(below(process.pid).flatMap(({ id, kind }) => [...threadsOf(id)].map(([thread, { name, milliseconds }]) => [thread, { name: names.get(thread) ?? `${kind} ${name.replace(/[\d/#:]+.*$/, '').trim()}`, milliseconds }] as const)))
  }
  const all = execFileSync('ps', ['-axo', 'pid=,ppid=,time=,command='], { encoding: 'utf8', maxBuffer: 1 << 26 }).split('\n').flatMap(line => {
    const [, id, above, time, command] = /^\s*(\d+)\s+(\d+)\s+([\d:.-]+)\s+(.*)$/.exec(line) ?? []
    return time === undefined ? [] : [{ id: Number(id), above: Number(above), milliseconds: 1000 * time.split(/[:-]/).reduce((sum, part) => 60 * sum + Number(part), 0), kind: /--utility-sub-type=(\w+)/.exec(command!)?.[1] ?? /--type=([\w-]+)/.exec(command!)?.[1] ?? 'browser' }]
  })
  const ours = new Set([process.pid])
  for (let size = 0; size !== ours.size;) {
    size = ours.size
    for (const { id, above } of all) if (ours.has(above)) ours.add(id)
  }
  ours.delete(process.pid)
  return new Map(all.filter(({ id }) => ours.has(id)).map(({ id, kind, milliseconds }) => [id, { name: kind, milliseconds }]))
}
/** Percent, as macOS says it without asking for a password. */
function cardNow(): number | null {
  if (!isMac) return null
  const said = /"Device Utilization %"=(\d+)/.exec(execFileSync('ioreg', ['-r', '-d', '1', '-w', '0', '-c', 'IOAccelerator'], { encoding: 'utf8', maxBuffer: 1 << 26 }))
  return said ? Number(said[1]) : null
}

/** Chromium calls the threads of all workers alike, and they begin one after the other. */
function namesOfThreads(game: Game): Map<number, string> {
  const threads = [...spent()].filter(([, { name }]) => /DedicatedWorker/.test(name)).map(([thread]) => thread).sort((a, b) => a - b), workers = game.page.workers().map(worker => new URL(worker.url()).pathname.split('/').at(-1)!.replace(/\.js$/, ''))
  if (threads.length !== workers.length) return (console.log(`  ${threads.length} threads of workers, and ${workers.length} workers: ${workers.join(', ')}`), new Map())
  return new Map(threads.map((thread, i) => [thread, { worker: 'engine', picture: 'draws', helper: 'rules and their threads' }[workers[i]!] ?? workers[i]!]))
}

interface Found { way: string; speed: number; scene: string; graphics: string; threads: Map<string, number>; pictures: number; card: PictureCounts | null; busy: number | null; frames: number }

/** What moves in a game at rest still has to be there: ten tanks around the place that the camera looks at. Runs in the worker. */
function placeTanks(Engine: EngineType, count: number): string {
  ;(globalThis as { rust?: { rest?(): void } }).rust?.rest?.()
  const { BuildableStatus, Coord3D, G, KindOfType } = Engine, logic = G.TheGameLogic!, was = logic.m_isInUpdate, me = G.ThePlayerList!.getLocalPlayer()!, here = new Coord3D()
  G.TheTacticalView!.getPosition(here)
  let template = G.TheThingFactory!.firstTemplate()
  while (template && !(template.isKindOf(KindOfType.KINDOF_VEHICLE) && template.isKindOf(KindOfType.KINDOF_CAN_ATTACK) && !template.isKindOf(KindOfType.KINDOF_AIRCRAFT) && template.isBuildableItem() && template.getBuildable() === BuildableStatus.BSTATUS_YES && template.getDefaultOwningSide() === me.getSide())) template = template.friend_getNextTemplate()
  logic.m_isInUpdate = true
  for (let i = 0; i < count; i++) {
    const it = G.TheThingFactory!.newObject(template!, me.getDefaultTeam()), x = Math.fround(here.x + 30 * (i % 5 - 2)), y = Math.fround(here.y + 40 * (Math.floor(i / 5) - 0.5))
    it.setPosition(new Coord3D(x, y, G.TheTerrainLogic!.getGroundHeight(x, y)))
  }
  logic.m_isInUpdate = was
  ;(globalThis as { rust?: { again(): void } }).rust?.again()
  return `${count} ${template!.getName()}`
}

async function waitFor(game: Game, name: string): Promise<{ x: number; y: number }> {
  for (let tries = 0; tries < 200; tries++) {
    const window = (await game.windows()).find(window => window.name === name)
    if (window) return { x: (window.x + window.width / 2) / game.ratio, y: (window.y + window.height / 2) / game.ratio }
    await game.page.mouse.move(300 + (tries % 2) * 100, 300) // The main menu waits for it.
    await sleep(500)
  }
  throw new Error(`There is no window ${name} to be seen.`)
}
async function press(game: Game, name: string): Promise<void> {
  const { x, y } = await waitFor(game, name)
  await sleep(1500) // It slides in first.
  await game.page.mouse.click(x, y, { delay: 80 })
}

async function ready(game: Game): Promise<void> {
  // Without a card no picture comes to the page, and the line that says that it loads would stand there and move for ever: 60 pictures of the page a second that no player has.
  await game.page.evaluate(() => void (document.querySelector<HTMLElement>('#progress')!.hidden = true))
  await restless(game, values.restless)
}
/** Whether each tape is drawn from now on. An older commit has nothing else. */
const restless = (game: Game, is: boolean): Promise<void> => game.evaluate(`void (globalThis.recorder?.rest && (recorder.rest.isShown = ${is}))`)

/** Larger pictures and rounder models are made in the first minute, and that is not the question. */
async function settle(game: Game): Promise<void> {
  const isMaking = (): Promise<boolean> => game.screen()!.evaluate(() => {
    const { player } = self as unknown as { player: { crate: { waiting: number } | null; larger: { hasWork: boolean; waiting: number } | null } }
    return (player.crate?.waiting ?? 0) > 0 || (player.larger?.waiting ?? 0) > 0 || player.larger?.hasWork === true
  })
  const end = performance.now() + 1000 * Number(values.patience)
  for (let calm = 0; calm < 4 && performance.now() < end; await sleep(1000)) calm = (await isMaking()) ? 0 : calm + 1
  if (performance.now() >= end) console.log('  the page still makes larger pictures: what the processors do counts for little')
}

const median = (list: number[]): number => list.toSorted((a, b) => a - b)[list.length >> 1] ?? 0
async function measure(scene: string, graphics: string, game: Game | null, names = new Map<number, string>()): Promise<Found> {
  // As if nobody had touched anything for so long
  await game?.evaluate(`void (globalThis.recorder?.rest && (recorder.rest.touched = performance.now() - ${scene === 'left' ? 1e6 : 12_000}))`)
  if (game) await sleep(3000)
  const quick = speedNow()
  const screen = game?.screen() ?? null
  await screen?.evaluate(() => { const { card, times } = self as unknown as { card: { pictures: object[] } | null; times: { draws: number[] } }; if (card) card.pictures.length = 0; Object.assign(self, { drawnBefore: (self as unknown as { asks(is: boolean): number }).asks(true) }); times.draws.length = 0 })
  // Of a tape and the one before: nothing new, only what goes on by itself, or more, and what that was (src/browser/rest.ts).
  await game?.evaluate('void (() => { const { rest } = globalThis.recorder ?? {}; if (!rest || globalThis.restNews) return; globalThis.restNews = {}; const { look } = rest; rest.look = function (...words) { if (rest.isShown) return (rest.touched = performance.now(), "much"); const news = look.apply(this, words), key = news === "much" && rest.why ? `much: ${rest.why}` : news; restNews[key] = (restNews[key] ?? 0) + 1; rest.why = ""; return news } })()')
  await game?.evaluate('void (globalThis.restNews && Object.keys(restNews).forEach(key => delete restNews[key]))')
  const before = spent(), frame = game ? await game.frame() : 0, begun = performance.now(), busy: number[] = []
  const profiles = values.profile && game ? await Promise.all([game.profile(seconds - 1), game.profile(seconds - 1, true)]) : null
  for (let left = 0; (left = begun + 1000 * seconds - performance.now()) > 0; await sleep(Math.min(left, 1000))) {
    const now = cardNow()
    if (now !== null) busy.push(now)
  }
  const news = await game?.evaluate<Record<string, number> | undefined>('globalThis.restNews')
  const after = spent(), span = (performance.now() - begun) / 1000, frames = game ? (await game.frame()) - frame : 0
  const seen = await screen?.evaluate(() => { const { card, asks, drawnBefore } = self as unknown as { card: { pictures: PictureCounts[] } | null; asks(is: boolean): number; drawnBefore: number }; return { pictures: asks(true) - drawnBefore, counts: card?.pictures ?? [] } })
  const threads = new Map<string, number>()
  for (const [id, { name, milliseconds }] of after) {
    const key = names.get(id) ?? name
    threads.set(key, (threads.get(key) ?? 0) + (milliseconds - (before.get(id)?.milliseconds ?? 0)) / span)
  }
  const counts = seen?.counts ?? [], keys = Object.keys(counts[0] ?? {}) as (keyof PictureCounts)[]
  const found: Found = { way: values.restless ? 'restless' : '', speed: (quick + speedNow()) / 2, scene, graphics, threads, pictures: (seen?.pictures ?? 0) / span, card: counts.length > 0 ? Object.fromEntries(keys.map(key => [key, median(counts.map(count => count[key]))])) as unknown as PictureCounts : null, busy: busy.length > 0 ? busy.reduce((sum, one) => sum + one, 0) / busy.length : null, frames: frames / span }
  if (news) console.log(`  tapes: ${Object.entries(news).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([what, times]) => `${times} ${what}`).join(', ')}`)
  if (profiles) for (const [i, profile] of profiles.entries()) if (profile) console.log(['THE ENGINE', 'THE ONE THAT DRAWS'][i], describeProfile(profile, seconds - 1, 45))
  return found
}

/** The same scene so many times, with the rest and without */
async function look(scene: string, graphics: string, game: Game, names: Map<number, string>): Promise<void> {
  if (Number(values.turns) === 0) return say(await measure(scene, graphics, game, names))
  const ways = ['', 'restless'].map(way => ({ way, found: [] as Found[] }))
  for (let turn = 0; turn < Number(values.turns); turn++) for (const { way, found } of ways) {
    await restless(game, way !== '')
    found.push(await measure(scene, graphics, game, names))
  }
  await restless(game, false)
  for (const { way, found } of ways) {
    const middle = (of: (found: Found) => number): number => median(found.map(of)), quiet = found.map(({ speed, threads }) => new Map([...threads].map(([name, ms]) => [name, ms * speed]))), speed = middle(({ speed }) => speed)
    const threads = new Map([...new Set(quiet.flatMap(threads => [...threads.keys()]))].map(name => [name, median(quiet.map(threads => threads.get(name) ?? 0)) / speed]))
    say({ ...found[0]!, way, speed, threads, pictures: middle(({ pictures }) => pictures), frames: middle(({ frames }) => frames), busy: found[0]!.busy === null ? null : middle(({ busy }) => busy ?? 0) })
  }
}

const all = ({ threads }: Found): number => [...threads.values()].reduce((sum, one) => sum + one, 0)
function say(found: Found): void {
  const { way, speed, scene, graphics, threads, pictures, card, busy, frames } = found, name = [values.name, way].filter(Boolean).join(' '), most = [...threads].filter(([, ms]) => ms >= 1).sort((a, b) => b[1] - a[1])
  console.log(`${name && `${name}, `}${scene}, ${graphics}: ${all(found).toFixed(0)} ms of a processor in a second, ${(all(found) * speed).toFixed(0)} of a quiet one (${most.map(([name, ms]) => `${name} ${ms.toFixed(0)}`).join(', ')}); ${pictures.toFixed(1)} pictures and ${frames.toFixed(0)} frames a second${card ? `, each ${card.draws} draws, ${card.calls} calls, ${(card.triangles / 1000).toFixed(0)},000 triangles, ${card.kilobytes.toFixed(0)} KB of buffers, ${card.uploadKilobytes.toFixed(0)} of textures` : ''}${busy !== null ? `; the card was busy for ${busy.toFixed(0)} %` : ''}; load ${loadavg()[0]!.toFixed(1)}`)
  const of = (name: string): string => (threads.get(name) ?? 0).toFixed(1)
  const rest = all(found) - ['engine', 'draws', 'rules and their threads'].reduce((sum, name) => sum + (threads.get(name) ?? 0), 0)
  if (values.note) appendFileSync(values.note, [name, scene, graphics, all(found).toFixed(1), of('engine'), of('draws'), of('rules and their threads'), rest.toFixed(1), pictures.toFixed(1), frames.toFixed(1), card?.draws, card?.calls, card?.triangles.toFixed(0), card?.kilobytes.toFixed(0), card?.uploadKilobytes.toFixed(0), busy?.toFixed(1), loadavg()[0]!.toFixed(1), speed.toFixed(3)].join('\t') + '\n')
}

const open = (graphics: string, more: Parameters<typeof openGame>[1] = {}): Promise<Game> => openGame(folder, {
  isAsPlayed: true, width, height, ratio: Number(values.ratio), kept: join(homedir(), '.cache/generals-ts-kept'), settings: graphics === 'original' ? { ...BEST, graphics: 'original' } : graphics === 'as in 2003' ? ORIGINAL : BEST, pictures: 60, ...(values.threads && { rust: values.threads }), ...(values.hertz && { hertz: Number(values.hertz) }),
  ...(values.card ? { hasCard: true } : { isCardIdle: true, isCardCounted: true, cardTakes: 4 }), hasWindow: values.window, onMessage: text => { if (!/15 seconds|404|GL Driver|^\s*$/.test(text)) console.log(`[page] ${text.slice(0, 300)}`) }, ...more,
})

const wanted = values.only.split(','), wants = (...names: string[]): boolean => names.some(name => wanted.includes(name))
for (let time = 0; time < Number(values.times); time++) for (const graphics of values.graphics.split(',')) {
  if (wants('start')) {
    const { address, server } = await serve(0), browser = await chromium.launch({ headless: !values.window }), page = await (await browser.newContext({ viewport: { width, height } })).newPage()
    await page.goto(address)
    await page.locator('#folder').setInputFiles(resolve(folder))
    await page.locator('#play').waitFor({ timeout: 120_000 })
    await sleep(8000)
    say(await measure('start', graphics, null))
    await browser.close()
    server.close()
  }
  if (wants('menu', 'left', 'lobby')) {
    const game = await open(graphics, { words: ['-nologo'] })
    try {
      await waitFor(game, 'MainMenu.wnd:ButtonSinglePlayer')
      await ready(game)
      await sleep(3000)
      await settle(game)
      const names = namesOfThreads(game)
      if (wants('menu')) await look('menu', graphics, game, names)
      if (wants('left')) await look('left', graphics, game, names)
      if (wants('lobby')) {
        for (const name of ['MainMenu.wnd:ButtonSinglePlayer', 'MainMenu.wnd:ButtonSkirmish']) await press(game, name)
        await sleep(4000)
        await look('lobby', graphics, game, names)
      }
      await game.check()
    } finally {
      await game.close()
    }
  }
  if (wants('rest', 'tanks', 'paused', 'covered', 'hidden', 'fight')) {
    const game = await open(graphics, { skirmish: { map: values.map, seed: 1, slots: 'HPlayer,0,0,TT,-1,-1,-1,-1,1:CE,-1,-1,-1,-1', cash: 10000, speed: 30, rules: RULES_LARGE_BATTLES } })
    try {
      await game.until(150)
      await ready(game)
      await settle(game)
      const names = namesOfThreads(game)
      if (wants('rest')) await look('rest', graphics, game, names)
      if (wants('tanks', 'paused', 'covered', 'hidden')) {
        console.log(`  ${await game.evaluate<string>(`(${placeTanks})(Engine, 10)`)}`)
        await game.until((await game.frame()) + 90)
        await settle(game)
      }
      if (wants('tanks')) await look('tanks', graphics, game, names)
      if (wants('paused')) {
        await game.page.keyboard.press('Escape', { delay: 60 })
        await sleep(2500)
        if (!(await game.evaluate<boolean>('Engine.G.TheGameLogic.isGamePaused()'))) console.log('  the game is not paused')
        await look('paused', graphics, game, names)
        await game.page.keyboard.press('Escape', { delay: 60 })
        await sleep(1500)
      }
      if (wants('fight')) {
        await game.evaluate(`void ((middle => ((${placeArmies})(Engine, ${values.army}, middle), Engine.G.TheTacticalView.lookAt(middle), globalThis.rust?.again()))((${middleOfMap})(Engine)), Engine.G.ThePartitionManager.revealMapForPlayerPermanently(Engine.G.ThePlayerList.getLocalPlayer().getPlayerIndex()))`)
        await sleep(5000)
        await look('fight', graphics, game, names)
      }
      // What a browser does then: it shows the page no more, and says so or not. Nobody asks for pictures from here on.
      for (const scene of ['covered', 'hidden'] as const) if (wants(scene)) {
        await game.page.evaluate(isHidden => {
          window.requestAnimationFrame = () => 0
          if (!isHidden) return
          Object.defineProperty(document, 'hidden', { get: () => true })
          document.dispatchEvent(new Event('visibilitychange'))
        }, scene === 'hidden')
        await look(scene, graphics, game, names)
      }
      await game.check()
    } finally {
      await game.close()
    }
  }
}
