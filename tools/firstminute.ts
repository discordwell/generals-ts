// Who has the browser's memory in each tenth of a second from its start through the menu and the loading of a game to a minute into it. A browser that runs out of memory ends the page, so what counts for somebody with 8 GB is the highest
// moment. tools/laptop.ts says what a game holds when it stands still, and has the browser look for garbage before, which no player's browser does.
//
//   node tools/firstminute.ts FOLDER [options]        Linux. FOLDER as for tools/play.ts
//
//   --map NAME          for a skirmish of two. More with a comma between: one after the other on the same page, and between two he is in the menu
//   --mission 'CAMPAIGN MISSION'    by the names in Campaign.ini, in lower case, in place of it. Its film is ended at once
//   --match ADDRESS,TICKET    a match that another machine plays and this page only shows (docs/hosted.md), from its link on, and --many: it has more than eight players
//   --slots LIST, --size 1440x900, --settings original, --rust 4    as for tools/play.ts
//   --folder            the page reads the files of a folder that the player has chosen. Without it it gets them from the server of the tools, as with the download
//   --menu 10           so many seconds the player looks at the menu, and --seconds 60: so many he plays before the next one
//   --films             he sees the films of the start to their end. Without it he ends them with Escape
//   --line 1            a line for each so many seconds, and with 0 only the highest moments
//   --limit 1300        more megabytes than these at any moment, and it ends with 1
//   --out FILE          all looks, for a program
//
// DEVICE_MEMORY=8 in front of it: the page of a machine with 8 GB, as for tools/laptop.ts. The card draws nothing (tools/idlecard.ts), so what a real one holds comes on top.

import { writeFileSync } from 'node:fs'
import { loadavg } from 'node:os'
import { parseArgs } from 'node:util'
import { RULES_LARGE_BATTLES } from '../src/engine/large.ts'
import { BEST } from '../src/browser/page/settings.ts'
import type { startSkirmish as StartSkirmish, Skirmish } from '../src/browser/page/skirmish.ts'
import { sharesOf } from './laptop/inside.ts'
import { below, megabytesOf } from './laptop/processes.ts'
import { matchOf, openGame } from './play.ts'

declare const Engine: typeof import('../src/engine/all.ts')
declare const startSkirmish: typeof StartSkirmish
/** In the engine's worker: when something began, by the clock of the world */
declare const marks: [what: string, at: number][]

const { values, positionals: [folder] } = parseArgs({
  allowPositionals: true,
  options: {
    map: { type: 'string' }, mission: { type: 'string' }, match: { type: 'string' }, many: { type: 'boolean', default: false }, slots: { type: 'string', default: 'HPlayer,0,0,TT,-1,-1,-1,-1,1:CM,-1,-1,-1,-1' }, size: { type: 'string', default: '1440x900' }, settings: { type: 'string', default: 'upscaled' }, rust: { type: 'string', default: '4' },
    menu: { type: 'string', default: '10' }, seconds: { type: 'string', default: '60' }, films: { type: 'boolean', default: false }, folder: { type: 'boolean', default: false }, line: { type: 'string', default: '1' }, limit: { type: 'string' }, out: { type: 'string' },
  },
})
if (!folder) throw new Error('usage: node tools/firstminute.ts FOLDER [options], see the head of this file')
const [width, height] = values.size.split('x').map(Number)
const sleep = (milliseconds: number): Promise<void> => new Promise(done => setTimeout(done, milliseconds))

/** Megabytes by process, and of the page's process by what it has them for */
interface Look { at: number; all: number; processes: Record<string, number>; page: Record<string, number> }
const looks: Look[] = []
let isOver = false
/** From now on, each tenth of a second: to look takes some 10 ms. */
async function watch(): Promise<void> {
  let processes = below(process.pid), lookedAt = 0
  while (!isOver) {
    const at = Date.now()
    if (at - lookedAt > 1000) [processes, lookedAt] = [below(process.pid), at]
    const each = processes.map(({ id, kind }) => ({ id, kind, megabytes: megabytesOf(id) })), look: Look = { at, all: 0, processes: {}, page: {} }
    for (const { kind, megabytes } of each) [look.all, look.processes[kind]] = [look.all + megabytes, (look.processes[kind] ?? 0) + megabytes]
    const page = each.filter(({ kind }) => kind === 'renderer').sort((a, b) => b.megabytes - a.megabytes)[0]
    if (page) for (const [what, bytes] of sharesOf(page.id)) look.page[what] = bytes / 1e6
    looks.push(look)
    await sleep(Math.max(20, 100 - (Date.now() - at)))
  }
}
let watching: Promise<void> | null = null
const CARD = 'ANGLE (Apple, ANGLE Metal Renderer: Apple M3, Unspecified Version)'
const game = await openGame(folder, {
  onBrowser: async () => void (watching = watch()),
  isAsPlayed: true, isFolderChosen: values.folder, width, height, rust: values.match ? undefined : values.rust, match: matchOf(values.match), isForMany: values.many, isCardIdle: true, isCardCounted: true, cardName: CARD, cardTakes: 5, pictures: 60, kept: '', settings: { ...BEST, graphics: values.settings === 'original' ? 'original' : 'upscaled' },
  onMessage: text => console.log(`[page] ${text.slice(0, 300)}`),
})

/** Workers that come and go, by the names of their scripts. picture is the one that draws, and those that paint our own grounds and puffs for it. */
const workers: { name: string; from: number; until: number }[] = []
game.page.on('worker', worker => {
  const one = { name: /\/(\w+)[^/]*$/.exec(new URL(worker.url()).pathname)?.[1] ?? '?', from: Date.now(), until: Infinity }
  workers.push(one)
  worker.on('close', () => void (one.until = Date.now()))
})

/** In the engine's worker: each step of loading, and the first picture of a game */
function note(): void {
  const { G } = Engine, logic = G.TheGameLogic!, display = G.TheDisplay!, { updateLoadProgress } = logic, { draw } = display, marks: [string, number][] = []
  const mark = (what: string): void => { if (marks.at(-1)?.[0] !== what) marks.push([what, performance.timeOrigin + performance.now()]) }
  Object.assign(self, { marks })
  logic.updateLoadProgress = function (progress) {
    mark(`step ${Math.floor(progress)}`)
    updateLoadProgress.call(this, progress)
  }
  display.draw = function () {
    draw.call(this)
    if (marks.at(-1)?.[0].startsWith('step') && !logic.isLoadingMap() && logic.isInGame() && !logic.isInShellGame() && logic.getFrame() > 0) mark('the first picture')
  }
}
/** In the same: the click. When it was */
function begin({ skirmish, mission }: { skirmish?: Skirmish; mission?: string }): number {
  const { G } = Engine, logic = G.TheGameLogic!
  Engine.GameClient.isMovieAbortRequested = () => true
  marks.length = 0
  if (logic.isInGame()) logic.clearGameData(false)
  if (skirmish) startSkirmish(skirmish)
  else {
    const [campaign, name] = mission!.split(' '), manager = G.TheCampaignManager!
    manager.setCampaignAndMission(campaign!, name!)
    if (!manager.getCurrentMission()) throw new Error('there is no such mission')
    G.TheWritableGlobalData!.m_pendingFile = manager.getCurrentMap()
    const message = G.TheMessageStream!.appendMessage_GameMessage_Type(Engine.GameMessage_Type.MSG_NEW_GAME)!
    for (const argument of [Engine.GAME_SINGLE_PLAYER, 1, 0]) message.appendIntegerArgument(argument)
  }
  return performance.timeOrigin + performance.now()
}

const parts = (sums: Record<string, number>, least: number): string => Object.entries(sums).filter(([, megabytes]) => megabytes >= least).sort(([, a], [, b]) => b - a).map(([what, megabytes]) => `${what} ${megabytes.toFixed(0)}`).join(', ')
const describe = ({ at, all, processes, page }: Look, from: number): string => `${((at - from) / 1000).toFixed(1).padStart(6)} s ${all.toFixed(0).padStart(5)} MB: ${parts(processes, 20)} | the page: ${parts(page, 5)}`
let most = 0
/** What was between two moments, and the highest one */
function say(what: string, from: number, until = Date.now()): void {
  const span = looks.filter(({ at }) => at >= from && at <= until), highest = span.reduce((a, b) => (b.all > a.all ? b : a)), step = 1000 * Number(values.line)
  console.log(`\n== ${what}`)
  let next = from
  for (const look of step > 0 ? span : []) if (look.at >= next) {
    console.log(describe(look, from))
    next = Math.max(next + step, look.at)
  }
  console.log(`AT MOST ${describe(highest, from)}`)
  const guests = workers.filter(one => one.until >= from && one.from <= until && one.until < Infinity || one.from >= from && one.from <= until), second = (at: number): string => ((at - from) / 1000).toFixed(1)
  if (guests.length > 0) console.log(`workers that came or went: ${guests.map(one => `${one.name} ${second(one.from)} to ${one.until < Infinity ? second(one.until) : 'the end'}`).join(', ')}`)
  most = Math.max(most, highest.all)
}

/** From the link on */
async function watchMatch(begun: number): Promise<void> {
  while (!(await game.evaluate<boolean>('typeof guest !== "undefined" && guest?.times.shown > 0').catch(() => false))) await sleep(100)
  const first = Date.now()
  say(`from the link to the first frame after ${((first - begun) / 1000).toFixed(1)} s, on ${loadavg()[0]!.toFixed(1)} of load`, begun, first)
  await sleep(1000 * Number(values.seconds))
  say(`${values.seconds} s from there`, first)
}
/** From the start on */
async function playGames(begun: number): Promise<void> {
  while (!(await game.ask(() => !!Engine.G.TheShell?.top() && Engine.G.TheGameLogic!.isInShellGame() && Engine.G.TheGameLogic!.getFrame() > 30))) {
    if (!values.films) await game.ask(() => void (Engine.G.TheDisplay?.isMoviePlaying() && Engine.G.TheDisplay.stopMovie()))
    await sleep(200)
  }
  await game.ask(note)
  const menu = Date.now()
  say(`until the menu, on ${loadavg()[0]!.toFixed(1)} of load`, begun)
  await sleep(1000 * Number(values.menu))
  say('in the menu', menu)
  const games = [...(values.map ?? (values.mission ? '' : 'Tournament Desert')).split(',').filter(map => map !== '').map(map => ({ name: map, skirmish: { map, seed: 1, slots: values.slots, cash: 10000, speed: 30, rules: RULES_LARGE_BATTLES } })), ...(values.mission ? [{ name: values.mission, mission: values.mission }] : [])]
  for (const [number, { name, ...what }] of games.entries()) {
    if (number > 0) {
      const back = Date.now()
      await game.ask(() => void Engine.G.TheGameLogic!.clearGameData(false))
      await sleep(1000 * Number(values.menu))
      say('in the menu again', back)
    }
    const clicked = await game.ask(begin, what)
    while (!(await game.evaluate<boolean>(`marks.some(([what]) => what === 'the first picture')`))) await sleep(100)
    const steps = await game.evaluate<typeof marks>('marks'), first = steps.find(([what]) => what === 'the first picture')![1]
    say(`${name}, from the click to the first picture after ${((first - clicked) / 1000).toFixed(2)} s`, clicked, first)
    console.log(steps.map(([what, at]) => `${((at - clicked) / 1000).toFixed(2)} ${what}`).join(', '))
    await sleep(1000 * Number(values.seconds))
    say(`${name}, ${values.seconds} s from there`, first)
  }
}

try {
  await (values.match ? watchMatch : playGames)(looks[0]!.at)
} finally {
  isOver = true
  await watching
  if (values.out) writeFileSync(values.out, JSON.stringify(looks))
  await game.close()
}
if (values.limit && most > Number(values.limit)) {
  console.log(`NO: ${most.toFixed(0)} MB, and ${values.limit} are allowed`)
  process.exitCode = 1
}
