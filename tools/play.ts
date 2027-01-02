// Plays the page in a browser without a window, for tests: the game's files come from a folder of this machine, and a skirmish begins at once.
//
//   node tools/play.ts FOLDER [options] [step ...]
//
// FOLDER holds Zero Hour and Generals, wherever they lie in it.
//   --generals        plays Generals, the first game
//   --map NAME        the folder of a map. Without it the game begins with its menu
//   --maps FOLDER     instead of the maps of this repository those in that folder (tools/maps.ts --to FOLDER)
//   --models FOLDER   instead of our own models in this repository those in that folder (docs/own-models.md)
//   --art FOLDER      with the set of enlarged pictures in that folder (tools/art/pack.ts), or at that address. Without it there is none, and the page makes them itself
//   --kept FOLDER     where the larger pictures that the page makes stay for the next game, since each game has a browser with an empty storage. ~/.cache/generals-ts-kept if it is not said, and with --kept '' nowhere
//   --reliefs FOLDER  real faces for what stands out of a picture (rust/draw/src/enhance_relief.rs): a file for each, CHECKSUM.relief, by the checksum of the picture's own file. Seen from --enhance 030 on
//   --seed 1 --cash 10000 --speed 30
//   --large           by the rules for large battles
//   --pro NAME,NAME2  with rules of src/engine/prorules.ts
//   --reach 150       the camera may go so many hundredths of its usual height (src/engine/reach.ts)
//   --slots LIST      one for each player with : between them, H = the player, C = computer. See src/browser/page/skirmish.ts
//   --size 1024x768   of the picture
//   --ratio 2         points of the screen in one pixel of the page, as on a screen with small ones. The picture has the points of --size
//   --browser NAME    chromium, firefox or webkit. Firefox has no WebGL without a screen: xvfb-run -a node tools/play.ts ... --browser firefox
//   --fast            as fast as it goes
//   --pictures 60     pictures a second, so that some come between the frames of the logic
//   --screen 120      the page believes that its screen shows so many pictures a second: no machine without a screen has more than 60
//   --card            Chromium with the graphics card of this machine, still without a window and never the player's own browser: for whoever measures. Without a real card it refuses
//   --idle-card       draws nothing: WebGL takes everything, does nothing and counts (tools/idlecard.ts). So `times` says what our own code costs, also without a graphics card
//   --drawn           draws each picture with the processor. Without it only those are drawn that somebody asks for: `shot` and `both`, and all of them with pace, times, profile or there among the steps.
//                     Where no step asks for one nothing is drawn, as with --idle-card. What the pictures before one leave in it, such as tracks in snow, needs --drawn. DRAWN=1 does the same for all tools
//   --draw old        with ?draw=old behind the address of the page: the engine's worker draws, and none of its own (src/browser/page/picture.ts)
//   --rust 1          the logic is the engine in Rust, on so many threads (src/rust/logic.ts). 0: the one in TypeScript. Without it the usual one (src/browser/page/which.ts)
//   --match ws://127.0.0.1:8123,1    shows a match that another machine plays (src/guest/match.ts): where that is, and the ticket
//   --enhance 213     with ?enhance=213 there: what of the better graphics is on (src/rust/enhance.ts)
//   --settings best   the settings of a player who has changed none, or some as JSON: src/browser/page/settings.ts. Without it all is as in the original
//   --words=-quickstart    words of the game's command line, with a space between them
//   --out FOLDER      where pictures go, .audit/play if it is not said
//
// Steps, one after the other. Places are pixels of the picture. Without steps: wait 60, state, shot end.
//   wait N            until the logic has done N more frames          sleep SECONDS
//   until N           until the logic stands at frame N
//   shot NAME         saves the picture as NAME.png
//   both NAME         this moment, for which the game stands still, as in the original and, on the right, with the better graphics that --enhance says, or with those a player gets
//   both NAME 000 | both NAME 000,213,324 10    the same with what one wants to see, and no more than 10 seconds of waiting for the next of the larger pictures. Where a processor draws, `shot` is some moments behind, and this is not
//   state             writes what the engine says of itself           times     milliseconds of frames and pictures
//   fight             the camera to where the most units of two enemies are near each other
//   pace SECONDS      how fast the game goes meanwhile, how many pictures it shows and how many units are on them. pace SECONDS fight: the camera stays in the thick of it, wherever the fight goes
//   profile SECONDS   which functions of the worker take the most time, and play.cpuprofile for Chrome's developer tools
//   click X,Y         also rclick, dclick, move, drag X,Y,X,Y, rdrag, wheel X,Y,STEPS
//   windows           the windows that can be seen, with their places and texts
//   press NAME        clicks in the middle of a window, such as MainMenu.wnd:ButtonSkirmish, or its name without the file, as soon as it is there
//   key NAME          as Playwright names it: Escape, Control+1       type TEXT
//   armies N          puts N units of each player into the middle of the map, who attack each other, and the camera there
//   hackers N         puts N who sit and earn around the middle of the map, and the camera there
//   men N             puts N of our own men (docs/men.md) into the middle, half of them for each of two players. men run, men fight: what they do from now on
//   sums N            the sums over all of the logic at the next N frames that are a multiple of 500: the same game with --models EMPTYFOLDER has to come to the same
//   many SCENE N K,K  the same with orders as many units get them: tools/many.ts has the scenes. K is a kind by its number in the list that judge/many.ts --kinds prints
//   look              what has become of them
//   fault NAME        saves the file of a fault as NAME.fault, for tools/fault.ts
//   eval CODE         in the worker, where Engine is all of src/engine/all.ts and G its globals. A promise is waited for, here and in `there`
//   there CODE        in the worker that draws, where player is what plays the tapes
//
// How large battles go on a machine with a graphics card, 1,000 and 1,500 a side, seen from the thick of them:
//
//   for n in 1000 1500; do node tools/play.ts FOLDER --card --large --map "Tournament Desert" --settings best --pictures 60 --size 1440x900 "armies $n" 'wait 200' 'pace 20 fight' times "shot $n"; done
//
// Other tools take openGame() from here.

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { chromium, firefox, webkit, type CDPSession, type Page, type Worker } from 'playwright'
import { RULES_LARGE_BATTLES, RULES_ORIGINAL } from '../src/engine/large.ts'
import { enhanceFrom, USUAL } from '../src/rust/enhance.ts'
import { askedFor, USUAL as USUAL_ENGINE } from '../src/browser/page/which.ts'
import { BEST, type Settings } from '../src/browser/page/settings.ts'
import type { PageModels } from '../src/browser/page/pagemodels.ts'
import type { Skirmish } from '../src/browser/page/skirmish.ts'
import type { Start, Times } from '../src/browser/page/worker.ts'
import { lookAtFight, middleOfMap, orderMen, placeArmies, placeHackers, placeMen, sumsOf, unitsInSight } from './armies.ts'
import { kindsOf, lookAtMany, type Many, orderMany, placeMany } from './many.ts'
import { Kept } from './kept.ts'
import { Snapshot } from './laptop/heap.ts'
import { keepNoAnswers } from './noanswers.ts'
import { serve } from './page.ts'

type EngineType = typeof import('../src/engine/all.ts')
/** What the worker of a served page has in its global object. */
declare const Engine: EngineType
declare const times: Times

/** Where the larger pictures that pages have made stay for the next one. GENERALS_KEPT says another folder. */
export const KEPT = process.env.GENERALS_KEPT ?? join(homedir(), '.cache/generals-ts-kept')

export interface GameOptions extends Partial<Omit<Start, 'zeroHour' | 'generals'>> {
  /** Points of the screen in one pixel of the page. */
  ratio?: number
  browser?: 'chromium' | 'firefox' | 'webkit'
  /** With ?rust nobody has a twin of a unit of the others that he does not see (src/rust/eyes.ts). Without this a tool finds all of them, and the page has more to do than a player's. */
  isAsPlayed?: boolean
  /** Chromium alone: the graphics card of this machine draws. */
  hasCard?: boolean
  /** Each picture is drawn, also with the processor: for whoever measures pictures or looks into the worker that draws. Without it Chromium draws those alone that are asked for, by shot(), page.screenshot() or lit(). */
  isDrawn?: boolean
  /** So many pictures a second has the screen that the page believes in. Without it the browser's own, 60 where there is none. */
  hertz?: number | undefined
  /** With a window, which needs a screen, or xvfb-run: only there a tab behind another one is hidden. */
  hasWindow?: boolean
  /** Chromium alone: more pictures than the screen shows, where each is drawn. Else it is left out: with `fast` the engine fills the time between two pictures anyway, and a browser that turns without end takes more than the game. */
  isUnlimited?: boolean
  /** Chooses the folder on the start page and presses Play there, as a player does. The options of the game then do not count. */
  isByHand?: boolean
  /** The page gets the folder as a player chooses it, and reads the files itself. Without it Chromium's gets them from the server of the tools, as with the download: for whoever measures what reading costs. */
  isFolderChosen?: boolean
  /** By hand alone: Graphics in the settings of the start page. */
  graphics?: Settings['graphics'] | undefined
  /** The link of a room, or the page, from a server that is there already (tools/page.ts, or the download), with its ticket behind the #. */
  link?: string | undefined
  /** The address of its relay, when that is not beside the page. */
  line?: string
  /** A folder with maps of our own instead of those of the repository. */
  maps?: string
  /** A folder with models of our own instead of those of the repository. */
  models?: string
  /** A folder with a set of enlarged pictures, or its address. */
  art?: string
  /** A folder in which larger pictures that the page has made stay for the next one. */
  kept?: string | undefined
  /** A folder with other packs than those of the repository: with `asked: { pack: 'examples/NAME' }` the page is the game of one of them. */
  packs?: string | undefined
  /** Who draws, a word of the page's address: 'old' is the engine's worker, all else src/browser/page/picture.ts. */
  draw?: string | undefined
  /** The logic is the engine in Rust, on so many threads. '0': the one in TypeScript. Nothing: the usual one. */
  rust?: string | undefined
  /** More words of the address, such as { armies: '64' }. */
  asked?: Record<string, string>
  /** With room for 64 players (src/browser/page/many.ts) */
  isForMany?: boolean
  /** What of the better graphics is on, as in src/rust/enhance.ts: 213 */
  enhance?: string | undefined
  /** 16 bytes, by which the relay knows this player again. */
  token?: number[]
  /** What the page and the worker say. */
  onMessage?: (text: string) => void
  /** Chromium alone: more words behind its command. */
  browserWords?: readonly string[]
  /** When the browser has begun, and nothing of the page yet. */
  onBrowser?: () => Promise<void>
}

/** In the page, before its own code: a screen with so many pictures a second. As with a real one the time that it says is that of the picture, and whoever is not ready for one waits for the next. */
function showAt(hertz: number): void {
  const step = 1000 / hertz, waiting = new Map<number, FrameRequestCallback>()
  let last = 0, turn = 0, isAsked = false
  const show = (): void => {
    if (performance.now() < turn * step) return void setTimeout(show, 0)
    isAsked = false
    turn = Math.floor(performance.now() / step)
    const all = [...waiting.values()]
    waiting.clear()
    for (const call of all) call(turn * step)
  }
  window.requestAnimationFrame = call => {
    waiting.set(++last, call)
    if (!isAsked) {
      isAsked = true
      turn = Math.max(turn, Math.floor(performance.now() / step)) + 1
      setTimeout(show, Math.max(0, turn * step - performance.now() - 1.5))
    }
    return last
  }
  window.cancelAnimationFrame = number => void waiting.delete(number)
}

/** The worker that draws, by its address */
const SCREEN = /\/picture\b/

/** What Playwright tells Chromium so that a page behind others goes on as if it were in front. */
const NEVER_BEHIND = ['--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling']

/** By which way Chromium comes to the card, by the name of the system. */
export const CARD_WAYS: { [platform: string]: string[] } = { darwin: ['--use-angle=metal'], win32: ['--use-angle=d3d11'], linux: ['--use-angle=vulkan', '--disable-vulkan-surface', '--ignore-gpu-blocklist'] }

/** What Chrome's debugger writes down: every 200 microseconds the function that runs. */
export interface Profile {
  nodes: { id: number; callFrame: { functionName: string; lineNumber: number }; children?: number[] }[]
  samples: number[]
  timeDeltas: number[]
}

/** A window that can be seen, in pixels of the picture. */
export interface WindowPlace {
  name: string
  x: number
  y: number
  width: number
  height: number
  isEnabled: boolean
  text: string
  /** How deep it lies in others. */
  depth: number
}

export interface Game {
  readonly ratio: number
  readonly page: Page
  readonly worker: Worker
  /** The worker that draws, once the game has begun. Null when the engine's worker does it. */
  screen(): Worker | null
  /** What a piece of code gives in the worker, where Engine is all of src/engine/all.ts. In every browser, unlike worker.evaluate. */
  evaluate<T>(code: string): Promise<T>
  frame(): Promise<number>
  /** Waits until the logic stands at this frame or behind it. */
  until(frame: number): Promise<void>
  state(): Promise<string>
  windows(): Promise<WindowPlace[]>
  times(): Promise<string>
  /** Megabytes behind a garbage collection: objects of the worker, or of the one that draws, the buffers of its typed arrays, and both of the page. Chromium alone. */
  memory(isScreen?: boolean): Promise<{ objects: number; buffers: number; page: number } | null>
  /** Of the worker, or of the one that draws, for so many seconds or as long as this work takes. Only from Chromium. */
  profile(time: number | (() => Promise<unknown>), isScreen?: boolean): Promise<Profile | null>
  /** All that the worker holds, one by one. Only from Chromium. */
  heap(isScreen?: boolean): Promise<Snapshot | null>
  /** Bytes that each function of the worker, or of the one that draws, makes in so many seconds, by its name and its line, without what it calls: what the garbage collector has to clear away. Only from Chromium. */
  allocations(seconds: number, isScreen?: boolean): Promise<Map<string, number> | null>
  shot(file: string): Promise<void>
  /** Does this while the pictures are drawn, beginning with the one of this moment. Without GameOptions.isDrawn nobody draws them else. */
  lit<T>(work: () => Promise<T>): Promise<T>
  /** Asks the worker, and throws if the engine stops meanwhile. */
  ask<T>(question: () => T | Promise<T>): Promise<T>
  ask<T, A>(question: (argument: A) => T | Promise<T>, argument: A): Promise<T>
  /** Throws what stopped the engine, if something did. */
  check(): Promise<void>
  close(): Promise<void>
}

/** What the worker that draws has for tools (src/browser/page/picture.ts). */
interface Painter { asks(is: boolean): number; player: { larger?: { waiting: number; hasWork: boolean } | null; crate?: { waiting: number } | null } }

/** In the worker that draws: from now on the pictures are drawn. Ends when one is there, and the larger pictures that it wants, but these have only so many milliseconds. */
async function drawAgain(patience: number): Promise<void> {
  const { asks, player } = self as unknown as Painter, begun = performance.now(), before = asks(true)
  const waits = (): boolean => (player.larger?.waiting ?? 0) + (player.crate?.waiting ?? 0) > 0 || player.larger?.hasWork === true
  for (let took = 0; asks(true) === before ? took < 30_000 : waits() && took < patience; took = performance.now() - begun) await new Promise(resolve => setTimeout(resolve, 20))
}

/** And this stops it, but not before the first picture: until that one is there the page says that it loads. */
async function drawNoMore(): Promise<void> {
  const painter = self as unknown as Partial<Painter>
  for (const end = performance.now() + 60_000; performance.now() < end && !painter.asks?.(true); ) await new Promise(resolve => setTimeout(resolve, 20))
  painter.asks?.(false)
}

/** ADDRESS,TICKET. A short ticket has zeros before it. */
export function matchOf(words: string | undefined): Start['match'] {
  const [address, ticket = '0'] = words?.split(',') ?? []
  return address ? { addresses: [address], ticket: ticket.padStart(32, '0') } : undefined
}

const sleep = (milliseconds: number): Promise<void> => new Promise(resolve => setTimeout(resolve, milliseconds))

/** What the engine says of itself. Runs in the worker. */
function describe(): string {
  const { G, KindOfType } = Engine
  const lines: string[] = []
  const logic = G.TheGameLogic!
  lines.push(`frame ${logic.getFrame()}, mode ${logic.getGameMode()}, in game ${logic.isInGame()}, paused ${logic.isGamePaused()}, map ${G.TheWritableGlobalData!.m_mapName}`)
  if (!logic.isInGame()) return lines.join('\n')
  for (let index = 0; index < G.ThePlayerList!.getPlayerCount(); index++) {
    const player = G.ThePlayerList!.getNthPlayer(index)!
    const kinds = new Map<string, number>()
    let buildings = 0
    for (let object = logic.getFirstObject(); object; object = object.getNextObject()) {
      if (object.getControllingPlayer() !== player) continue
      const name = object.getTemplate()!.getName()
      kinds.set(name, (kinds.get(name) ?? 0) + 1)
      if (object.isKindOf(KindOfType.KINDOF_STRUCTURE)) buildings++
    }
    if (kinds.size === 0) continue
    const isLocal = player === G.ThePlayerList!.getLocalPlayer() ? ' (here)' : ''
    const all = [...kinds].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([name, count]) => (count > 1 ? `${count} ${name}` : name)).join(', ')
    lines.push(`player ${index}${isLocal}: money ${player.getMoney().countMoney()}, power ${player.getEnergy().getProduction()} of ${player.getEnergy().getConsumption()}, ${buildings} buildings: ${all}`)
  }
  const place = G.TheTacticalView?.getPosition ? new Engine.Coord3D() : null
  if (place) {
    G.TheTacticalView!.getPosition(place)
    lines.push(`camera at ${place.x.toFixed(0)}, ${place.y.toFixed(0)}, zoom ${G.TheTacticalView!.getZoom().toFixed(2)}, angle ${G.TheTacticalView!.getAngle().toFixed(2)}`)
  }
  const selected = G.TheInGameUI!.getAllSelectedDrawables().map(drawable => drawable.getTemplate()!.getName())
  if (selected.length > 0) lines.push(`selected: ${selected.join(', ')}`)
  return lines.join('\n')
}

/** In the order of the lists, the one in front first. Runs in the worker. */
function listWindows(): WindowPlace[] {
  type Window = import('../src/engine/all.ts').GameWindow
  const places: WindowPlace[] = []
  const walk = (first: Window | null, depth: number): void => {
    for (let window = first; window; window = window.winGetNext()) {
      if (window.winIsHidden()) continue
      const [x, y, width, height] = [Engine.ref(0), Engine.ref(0), Engine.ref(0), Engine.ref(0)]
      window.winGetScreenPosition(x, y)
      window.winGetSize(width, height)
      places.push({
        name: window.winGetInstanceData()!.m_decoratedNameString, x: x.value, y: y.value, width: width.value, height: height.value, isEnabled: window.winGetEnabled(), depth,
        text: window.winGetStyle() & Engine.GWS_STATIC_TEXT ? Engine.GadgetStaticTextGetText(window) : window.winGetText(),
      })
      walk(window.winGetChild(), depth + 1)
    }
  }
  walk(Engine.G.TheWindowManager?.winGetWindowList() ?? null, 0)
  return places
}

function describeTimes(): string {
  const of = (list: number[]): string => {
    if (list.length === 0) return 'none'
    const sorted = list.toSorted((a, b) => a - b)
    const at = (part: number): string => sorted[Math.min(sorted.length - 1, Math.floor(part * sorted.length))]!.toFixed(1)
    return `middle ${at(0.5)}, 95 of 100 below ${at(0.95)}, longest ${at(1)} (${list.length})`
  }
  return [
    `engine ready after ${(times.ready / 1000).toFixed(2)} s`, `milliseconds of a round: ${of(times.frames)}`, `of the logic in it: ${of(times.logic)}`, `of the picture in it: ${of(times.pictures)}`,
  ].join('\n')
}

/** What the step pace needs in the worker beside the engine. */
declare const fight: { look: typeof lookAtFight; seen: typeof unitsInSight }

async function describePace({ seconds, isInFight }: { seconds: number; isInFight: boolean }): Promise<string> {
  const logic = Engine.G.TheGameLogic!, display = Engine.G.TheDisplay!
  const { DRAW, drawBetween } = display, frame = logic.getFrame(), begun = performance.now(), gaps: number[] = []
  let last = begun
  const seen = (draw: () => void) => function (this: typeof display): void {
    draw.call(this)
    const now = performance.now()
    gaps.push(now - last)
    last = now
  }
  Object.assign(display, { DRAW: seen(DRAW), drawBetween: seen(drawBetween) })
  const units: number[][] = [], end = begun + seconds * 1000
  for (let left = seconds * 1000; left > 0; left = end - performance.now()) {
    if (isInFight) fight.look(Engine)
    units.push(fight.seen(Engine))
    await new Promise(done => setTimeout(done, Math.min(left, 1000)))
  }
  Object.assign(display, { DRAW, drawBetween })
  const span = (performance.now() - begun) / 1000
  gaps.sort((a, b) => a - b)
  const sums = units.map(counts => counts.reduce((sum, count) => sum + count, 0)).sort((a, b) => a - b)
  const gap = (part: number): string => (gaps[Math.min(gaps.length - 1, Math.floor(part * gaps.length))] ?? NaN).toFixed(0)
  return `speed of the game ${((logic.getFrame() - frame) / span / 0.3).toFixed(0)} %, ${(gaps.length / span).toFixed(1)} pictures a second, ${gap(0.5)} ms from one to the next, ${gap(0.95)} for 95 of 100, ${gap(1)} at most
units in sight: ${sums[Math.floor(sums.length / 2)]} in the middle, ${sums[0]} to ${sums.at(-1)}; of each player at first ${units[0]!.join(' and ')}, at last ${units.at(-1)!.join(' and ')}`
}

/** In the worker that draws: what comes onto the screen. The engine's worker hands over one tape for each frame of the logic, and counts those. */
async function describeScreen(seconds: number): Promise<string> {
  const { player, times } = self as unknown as { player: { draw(phase: number): void; enhance: number }; times: Record<'pictures' | 'card' | 'takes' | 'megabytes' | 'draws', number[]> }
  const at = (list: number[], part: number): number => list.toSorted((a, b) => a - b)[Math.min(list.length - 1, Math.floor(part * list.length))] ?? NaN
  const gaps: number[] = [], begun = performance.now()
  let last = begun
  if (seconds > 0) {
    const draw = player.draw
    player.draw = function (phase) {
      draw.call(this, phase)
      const now = performance.now()
      gaps.push(now - last)
      last = now
    }
    await new Promise(done => setTimeout(done, seconds * 1000))
    player.draw = draw
    return `on the screen: ${(gaps.length / (performance.now() - begun) * 1000).toFixed(1)} pictures a second, ${at(gaps, 0.5).toFixed(0)} ms from one to the next, ${at(gaps, 0.95).toFixed(0)} for 95 of 100, ${at(gaps, 1).toFixed(0)} at most`
  }
  const of = (list: number[], digits = 1): string => `middle ${at(list, 0.5).toFixed(digits)}, 95 of 100 below ${at(list, 0.95).toFixed(digits)}`
  return `the worker that draws, milliseconds of a picture: ${of(times.pictures)}, of taking a tape: ${of(times.takes)}; the card took ${of(times.card)} for a picture with ${player.enhance.toString(16).padStart(3, '0')} (src/rust/enhance.ts); draws ${of(times.draws, 0)}; megabytes of a tape ${of(times.megabytes, 2)}`
}

/**
 * In the worker that draws: the newest tape once with each of these numbers of src/rust/enhance.ts, beside each other in a PNG. First all is made ready that the better graphics need, until nothing more has come for so many seconds:
 * models become round, and larger pictures come by and by. `waiting`: so many were not there yet. Meanwhile the worker draws nothing else.
 */
export async function drawBeside({ numbers, seconds }: { numbers: number[]; seconds: number }): Promise<{ png: string; waiting: number }> {
  const { player, choose } = self as unknown as { player: import('../src/browser/d3d8play.ts').Player; choose: (number: number | null) => void }
  const { draw } = Object.getPrototypeOf(player) as typeof player, sleep = (milliseconds: number): Promise<void> => new Promise(resolve => setTimeout(resolve, milliseconds))
  player.draw = () => player.skip()
  // What the engine was told last is on the newest tape some frames later.
  for (let tapes = 0, last = player.tape, end = performance.now() + 5000; tapes < 3 && performance.now() < end; await sleep(10)) if (player.tape !== last) (last = player.tape, tapes++)
  const { width, height } = player.d3d.screen.canvas, own = OffscreenCanvas.prototype.transferToImageBitmap, was = player.enhance
  const sheet = new OffscreenCanvas(width * numbers.length, height), paper = sheet.getContext('2d')!
  // Where pictures stay as they are nobody makes larger ones, and nobody waits for them.
  const most = Math.max(...numbers), waiting = (): number => (most >> 8 & 15 ? player.larger?.waiting ?? 0 : 0) + (player.crate?.waiting ?? 0)
  let which = 0
  OffscreenCanvas.prototype.transferToImageBitmap = function () {
    const picture = own.call(this)
    paper.drawImage(picture, width * which, 0)
    return picture
  }
  const paint = (index: number): void => {
    which = index
    player.enhance = numbers[index]!
    draw.call(player, 1)
  }
  if (most > 0) choose(most)
  // A picture asks for what it shows, and all of that comes without further ones: a card that is none draws one or two in a second. The next one may ask for more. The one that asks for nothing is the last, and what stays is drawn right behind it: then all show one moment.
  for (let drawn = 1, isLast = most === 0; ; drawn++) {
    paint(numbers.indexOf(most))
    if (isLast || (drawn > 1 && waiting() === 0 && !player.larger?.hasWork)) break
    let left = waiting(), came = performance.now()
    // What has come last is soft for a moment.
    for (let quiet = 0; quiet < 14 && performance.now() - came < 1000 * Math.max(1, seconds); quiet = left > 0 ? 0 : quiet + 1) {
      const { larger } = player
      if (larger?.hasWork) (player.device as import('../src/browser/d3d8.ts').Device).lendCard(() => { for (let i = 0; i < 100 && larger.hasWork; i++) larger.work() })
      for (let i = 0; i < 20; i++) player.skip()
      await sleep(50)
      if (waiting() !== left) [left, came] = [waiting(), performance.now()]
    }
    isLast = left > 0 || drawn === 20
  }
  const late = waiting()
  // Those with the most first: where a picture takes long, what the better graphics need is given back with one that has less of it (crateplay.ts), and would not be there for those behind it.
  for (const index of [...numbers.keys()].sort((a, b) => (numbers[b]! & 0xfff) - (numbers[a]! & 0xfff))) if (index !== numbers.indexOf(most)) paint(index)
  OffscreenCanvas.prototype.transferToImageBitmap = own
  delete (player as Partial<typeof player>).draw
  player.enhance = was
  player.skip() // The next frame of the logic shall not find the better graphics off: what lies on things would begin anew.
  choose(null)
  const bytes = new Uint8Array(await (await sheet.convertToBlob()).arrayBuffer())
  let text = ''
  for (let at = 0; at < bytes.length; at += 0x8000) text += String.fromCharCode(...bytes.subarray(at, at + 0x8000))
  return { png: btoa(text), waiting: late }
}

export async function openGame(games: string, { browser = 'chromium', hasCard = false, hasWindow = false, isUnlimited = false, isByHand = false, isFolderChosen = browser !== 'chromium', isAsPlayed = false, hertz, isDrawn = process.env.DRAWN === '1', graphics, link, draw, rust, isForMany = false, enhance, asked = {}, maps, models, packs, art, kept, onMessage = () => {}, browserWords = [], onBrowser = async () => {}, width = 1024, height = 768, ratio = 1, ...more }: GameOptions = {}): Promise<Game> {
  const { address: plain, ticket: own, server } = link ? { address: link, ticket: null, server: null } : await serve(0, isFolderChosen ? null : resolve(games), maps && resolve(maps), !art ? [] : art.includes('://') ? [art] : resolve(art), models && resolve(models), packs && resolve(packs), kept ? new Kept(kept, { lays: !more.isCardIdle }) : undefined)
  const address = new URL(plain)
  const ticket = own ?? address.hash.slice(1)
  address.hash = ''
  if (draw) address.searchParams.set('draw', draw)
  if (isForMany) address.searchParams.set('many', '')
  const isRust = rust ? rust !== '0' : (askedFor(address.searchParams) ?? USUAL_ENGINE) === 'rust'
  address.searchParams.set('engine', isRust ? 'rust' : 'ts')
  if (isRust && rust) address.searchParams.set('threads', rust)
  if (enhance) address.searchParams.set('enhance', enhance)
  for (const [word, value] of Object.entries(asked)) address.searchParams.set(word, value)
  if (hasCard && browser !== 'chromium') throw new Error('Only Chromium is known to take the graphics card without a window.')
  const launched = await { chromium, firefox, webkit }[browser].launch({ headless: !hasWindow, ...{
    // Without `channel` it is a smaller Chromium, which never asks for a card.
    chromium: { ...(hasCard && { channel: 'chromium' }), ...(hasWindow && { ignoreDefaultArgs: NEVER_BEHIND }), args: [...(hasCard ? CARD_WAYS[process.platform] ?? [] : ['--enable-unsafe-swiftshader']), '--autoplay-policy=no-user-gesture-required', ...(isUnlimited && (hasCard || isDrawn) ? ['--disable-frame-rate-limit', '--disable-gpu-vsync'] : []), ...browserWords] },
    // Firefox gives no WebGL 2 on a machine without a graphics card, unless it is told to.
    firefox: { firefoxUserPrefs: { 'webgl.force-enabled': true }, env: { ...process.env, LIBGL_ALWAYS_SOFTWARE: '1' } as Record<string, string> },
    webkit: {},
  }[browser] })
  await onBrowser()
  const context = await launched.newContext({ viewport: { width: width / ratio, height: height / ratio }, deviceScaleFactor: ratio })
  const page = await context.newPage()
  if (browser === 'chromium') await keepNoAnswers(page)
  if (isByHand && more.withMods) await page.addInitScript(() => localStorage.setItem('mods', 'true')) // WITH_MODS of main.ts
  page.on('console', message => onMessage(message.text()))
  page.on('pageerror', error => onMessage(String(error)))
  if (hasCard) {
    const card = await page.evaluate(() => {
      const gl = document.createElement('canvas').getContext('webgl2'), named = gl?.getExtension('WEBGL_debug_renderer_info')
      return named ? String(gl!.getParameter(named.UNMASKED_RENDERER_WEBGL)) : 'none'
    })
    if (/^none$|swiftshader|llvmpipe|softpipe|software|basic render/i.test(card)) {
      await launched.close()
      server?.close()
      throw new Error(`Chromium finds no graphics card on this machine, and what is measured here says nothing of one. What draws: ${card}`)
    }
    onMessage(`graphics card: ${card}`)
  }
  const isLit = isDrawn || hasCard || more.isCardIdle || browser !== 'chromium' || draw === 'old'
  let lights = 0
  if (!isLit) page.on('worker', worker => { if (SCREEN.test(worker.url())) void worker.evaluate(drawNoMore).catch(() => {}) })
  /** A page or a worker that has stopped answers nothing, and just then somebody wants the picture that there is. */
  const answered = <T>(answer: Promise<T>, patience: number): Promise<T | undefined> => Promise.race([answer.catch(() => undefined), sleep(patience).then(() => undefined)])
  const lit = async <T>(work: () => Promise<T>): Promise<T> => {
    const painter = isLit ? undefined : page.workers().find(one => SCREEN.test(one.url()))
    if (!painter || !(await answered(painter.evaluate(() => 'asks' in self), 10_000))) return work()
    lights++
    try {
      await answered(painter.evaluate(drawAgain, 5000), 40_000)
      // The picture goes to the page as a letter.
      await answered(page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))), 5000)
      return await work()
    } finally {
      if (--lights === 0) void painter.evaluate(drawNoMore).catch(() => {})
    }
  }
  if (hertz) await page.addInitScript(showAt, hertz)
  const screenshot = page.screenshot.bind(page)
  page.screenshot = options => lit(() => screenshot(options))
  const begun = page.waitForEvent('worker')
  if (isByHand || more.isCardIdle) await page.addInitScript(more.isCardIdle ? () => void Object.assign(window, { hasEyes: true, isBlind: true }) : () => void Object.assign(window, { hasEyes: true }))
  const start: Partial<Start> & { line?: string } = { ...more, width, height }
  if (!isFolderChosen && !isByHand) await page.goto(`${address}#${encodeURIComponent(JSON.stringify(start))}${ticket}`)
  else {
    // Firefox crashes at a synchronous request for a part of a file. The way of a player has none: the folder is chosen, and the worker reads its files.
    // Behind a player's own link stands his place in the room, or the word for a machine, which says nothing of files.
    const isOwn = /^(seat|pass)=/.test(ticket), hasGames = !isFolderChosen && ticket !== '' && !isOwn
    await page.goto(`${address}${!link ? '' : hasGames || isOwn ? `#${ticket}` : more.isGenerals ? '#generals' : ''}`) // The link of a room says it when its game is the first one.
    if (!hasGames || !link) await page.locator('#folder').setInputFiles(resolve(games))
    const play = page.locator(more.isGenerals ? '#first' : '#play')
    await play.waitFor({ timeout: 120_000 })
    if (graphics) {
      await page.locator('#choices').click()
      await page.locator('select[name=graphics]').selectOption(graphics)
      await page.locator('#settings button.main').click()
    }
    if (isByHand) await play.click()
    else await page.evaluate(more => (window as unknown as { play(more: object): void }).play(JSON.parse(more) as object), JSON.stringify(start))
  }
  const worker = await begun
  // `engine-built` keeps only the newest builds: with an older commit the page has none, and a tool that wants to hold both engines against each other would see the one in TypeScript twice.
  if (isRust && !new URL(worker.url()).searchParams.has('rust')) {
    const why = 'This page has no engine in Rust, or the browser cannot take it: the one in TypeScript would play. FAST=1 rust/x wasm web builds it.'
    if (rust) {
      await launched.close()
      server?.close()
      throw new Error(why)
    }
    onMessage(why)
  }

  /** The page takes the worker away when the engine has stopped, and says why. */
  const check = async (): Promise<void> => {
    if (await page.locator('#start').isVisible()) throw new Error(await page.evaluate(() => (window as { failure?: string }).failure) ?? 'the game has ended')
  }
  // Firefox crashes when its debugger asks the worker something while that reads a file. So there the page asks, and the answer comes between two frames.
  const evaluate = <T>(code: string): Promise<T> =>
    browser === 'chromium' ? worker.evaluate(code) : page.evaluate(code => (window as unknown as { ask(code: string): Promise<T> }).ask(code), code)
  if (!isAsPlayed) void evaluate('void (globalThis.hasAllTwins = true)').catch(() => {})
  const ask = async <T, A>(question: (argument: A) => T | Promise<T>, argument?: A): Promise<T> => {
    let isAnswered = false
    const answer = evaluate<T>(`(${question})(${JSON.stringify(argument) ?? ''})`).catch(async (error: unknown) => {
      await check() // The page has taken the worker away.
      throw error
    }).finally(() => void (isAnswered = true))
    const isStopped = (async (): Promise<never> => {
      while (!isAnswered) {
        await sleep(500)
        await check()
      }
      return new Promise(() => {})
    })()
    return (await Promise.race([answer, isStopped])) as T
  }
  /** Asks Chromium's debugger about the worker, which is a target of its own that Playwright's session reaches only by letters. */
  const debug = async <T>(work: (letter: (method: string, params?: object) => Promise<any>, session: CDPSession) => Promise<T>, isScreen = false, hear: (method: string, data: unknown) => void = () => {}): Promise<T | null> => {
    if (browser !== 'chromium') return null
    const session = await context.newCDPSession(page)
    const attached = new Promise<string>(resolve => session.on('Target.attachedToTarget', ({ sessionId, targetInfo }) => targetInfo.type === 'worker' && SCREEN.test(targetInfo.url) === isScreen && resolve(sessionId)))
    await session.send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: false })
    const sessionId = await attached
    const waiting = new Map<number, (result: unknown) => void>()
    session.on('Target.receivedMessageFromTarget', ({ message }) => {
      const answer = JSON.parse(message)
      if (answer.method) hear(answer.method, answer.params)
      waiting.get(answer.id)?.(answer.result)
    })
    let last = 0
    const result = await work((method, params = {}) => new Promise(resolve => {
      waiting.set(++last, resolve)
      void session.send('Target.sendMessageToTarget', { sessionId, message: JSON.stringify({ id: last, method, params }) })
    }), session)
    await session.detach()
    return result
  }
  const memory = (isScreen = false): Promise<{ objects: number; buffers: number; page: number } | null> => debug(async (letter, session) => {
    await letter('HeapProfiler.collectGarbage')
    const { usedSize = 0, backingStorageSize = 0 } = await letter('Runtime.getHeapUsage')
    await session.send('HeapProfiler.collectGarbage')
    const own = (await session.send('Runtime.getHeapUsage')) as { usedSize: number; backingStorageSize?: number }
    const megabytes = (bytes: number): number => Math.round(bytes / 1e6)
    return { objects: megabytes(usedSize), buffers: megabytes(backingStorageSize), page: megabytes(own.usedSize + (own.backingStorageSize ?? 0)) }
  }, isScreen)
  const profile = (time: number | (() => Promise<unknown>), isScreen = false): Promise<Profile | null> => debug(async letter => {
    await letter('Profiler.enable')
    await letter('Profiler.setSamplingInterval', { interval: 200 })
    await letter('Profiler.start')
    await (typeof time === 'number' ? sleep(time * 1000) : time())
    return (await letter('Profiler.stop')).profile
  }, isScreen)
  const heap = async (isScreen = false): Promise<Snapshot | null> => {
    const snapshot = new Snapshot()
    return debug(async letter => {
      await letter('HeapProfiler.takeHeapSnapshot')
      return snapshot
    }, isScreen, (method, data) => { if (method === 'HeapProfiler.addHeapSnapshotChunk') snapshot.hear((data as { chunk: string }).chunk) })
  }
  const allocations = (seconds: number, isScreen = false): Promise<Map<string, number> | null> => debug(async letter => {
    await letter('HeapProfiler.enable')
    await letter('HeapProfiler.startSampling', { samplingInterval: 16384, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true })
    await sleep(seconds * 1000)
    interface Node { callFrame: { functionName: string; lineNumber: number }; selfSize: number; children: Node[] }
    const sums = new Map<string, number>(), add = ({ callFrame: { functionName, lineNumber }, selfSize, children }: Node): void => {
      const name = `${functionName || '(anonymous)'} ${lineNumber + 1}`
      sums.set(name, (sums.get(name) ?? 0) + selfSize)
      children.forEach(add)
    }
    add(((await letter('HeapProfiler.stopSampling')) as { profile: { head: Node } }).profile.head)
    return sums
  }, isScreen)
  const frame = (): Promise<number> => ask(() => (typeof Engine === 'undefined' ? -1 : (Engine.G.TheGameLogic?.getFrame() ?? -1)))
  return {
    ratio, page, worker, evaluate, frame, check, ask, memory, heap, profile, allocations, lit,
    async until(wanted) {
      while ((await frame()) < wanted) await sleep(50)
    },
    screen: () => page.workers().find(one => SCREEN.test(one.url())) ?? null,
    state: () => ask(describe),
    windows: () => ask(listWindows),
    times: () => ask(describeTimes),
    shot: async file => void (await page.screenshot({ path: file })),
    async close() {
      await launched.close()
      server?.close()
    },
  }
}

/** Gives the worker that draws the reliefs of a folder. */
export async function raiseAll(game: Game, folder: string): Promise<void> {
  for (const file of readdirSync(folder).filter(file => file.endsWith('.relief'))) {
    await game.screen()!.evaluate(({ sum, bytes }) => {
      const { player } = self as unknown as { player: import('../src/browser/d3d8play.ts').Player }
      player.larger!.setRelief([parseInt(sum.slice(8, 16), 16), parseInt(sum.slice(0, 8), 16)], Uint8Array.from(atob(bytes), letter => letter.charCodeAt(0)))
    }, { sum: file.slice(0, 16), bytes: readFileSync(join(folder, file)).toString('base64') })
  }
}

/** Which functions have taken the most of a profile over so many seconds */
export function describeProfile(profile: Profile, seconds: number, count = 40): string {
  const names = new Map(profile.nodes.map(({ id, callFrame: { functionName, lineNumber } }) => [id, `${functionName || '(anonymous)'} ${lineNumber + 1}`])), own = new Map<string, number>()
  profile.samples.forEach((id, at) => own.set(names.get(id)!, (own.get(names.get(id)!) ?? 0) + (profile.timeDeltas[at + 1] ?? 0) / 1000))
  return ['milliseconds a second, by function and its line in worker.js:', ...[...own].sort((a, b) => b[1] - a[1]).slice(0, count).map(([name, time]) => `  ${(time / seconds).toFixed(1)} ${name}`)].join('\n')
}

async function runStep(game: Game, step: string, out: string, enhance: number): Promise<void> {
  const [, name, rest] = /^(\S+)\s*(.*)$/s.exec(step)!
  const numbers = rest!.split(',').map(Number)
  const { keyboard, mouse: hand } = game.page
  /** The worker that draws, but with --draw old */
  const screen = game.screen()
  /** Places are points of the picture, and the browser counts in pixels of the page. */
  const mouse = {
    move: (x: number, y: number, how?: { steps: number }) => hand.move(x / game.ratio, y / game.ratio, how),
    click: (x: number, y: number, how: { button: 'left' | 'right'; clickCount: number; delay: number }) => hand.click(x / game.ratio, y / game.ratio, how),
    down: hand.down.bind(hand), up: hand.up.bind(hand), wheel: hand.wheel.bind(hand),
  }
  const [x = 0, y = 0, x2 = 0, y2 = 0] = numbers
  const press = async (button: 'left' | 'right', clickCount = 1): Promise<void> => {
    await mouse.move(x, y)
    await sleep(80) // The engine looks at the mouse once in a frame.
    await mouse.click(x, y, { button, clickCount, delay: 60 })
  }
  const drag = async (button: 'left' | 'right'): Promise<void> => {
    await mouse.move(x, y)
    await sleep(80)
    await mouse.down({ button })
    await mouse.move(x2, y2, { steps: 8 })
    await sleep(80)
    await mouse.up({ button })
  }
  switch (name) {
    case 'wait': return game.until((await game.frame()) + x)
    case 'until': return game.until(x)
    case 'sleep': return sleep(x * 1000)
    case 'shot': return game.shot(join(out, `${rest}.png`))
    case 'both': {
      const [name, which, seconds = '120'] = rest!.split(' '), numbers = which?.split(',').map(enhanceFrom) ?? [0, enhance]
      // The game stands still meanwhile: as fast as it can go it is twenty thousand frames further when all has come, and the battle is over.
      const isHeld = await game.evaluate<boolean>('(logic => logic.isInGame() && !logic.isGamePaused() && (logic.setGamePaused(true, false), logic.isGamePaused()))(Engine.G.TheGameLogic)')
      const { png, waiting } = await screen!.evaluate(drawBeside, { numbers, seconds: Number(seconds) })
      if (isHeld) await game.evaluate('void Engine.G.TheGameLogic.setGamePaused(false, false)')
      console.log(`${name}: ${numbers.map(number => number.toString(16).padStart(3, '0')).join(' | ')}${waiting > 0 ? `, and ${waiting} larger pictures are not there yet` : ''}`)
      return writeFileSync(join(out, `${name}.png`), Buffer.from(png, 'base64'))
    }
    case 'state': return console.log(await game.state())
    case 'times': {
      console.log(`${await game.times()}\nmegabytes: ${JSON.stringify(await game.memory())}`)
      return void (screen && console.log(await screen.evaluate(describeScreen, 0)))
    }
    case 'fight': return void (await game.evaluate<boolean>(`(${lookAtFight})(Engine)`) || console.log('no two enemies are near each other'))
    case 'pace': {
      const [seconds, isInFight] = [parseFloat(rest!), rest!.endsWith('fight')]
      await game.evaluate(`void (globalThis.fight = { look: ${lookAtFight}, seen: ${unitsInSight} })`)
      const [ours, seen] = await Promise.all([game.ask(describePace, { seconds, isInFight }), screen?.evaluate(describeScreen, seconds)])
      return console.log(seen ? `${ours.replace('pictures', 'tapes')}\n${seen}` : ours)
    }
    case 'armies':
      await game.evaluate(`void (middle => ((${placeArmies})(Engine, ${x}, middle), Engine.G.TheTacticalView.lookAt(middle), globalThis.rust?.again()))((${middleOfMap})(Engine))`)
      return void (await game.evaluate(`Engine.G.ThePartitionManager.revealMapForPlayerPermanently(Engine.G.ThePlayerList.getLocalPlayer().getPlayerIndex())`))
    case 'hackers':
      console.log(await game.evaluate<string>(`(middle => { const said = (${placeHackers})(Engine, ${x}, middle); Engine.G.TheTacticalView.lookAt(middle); globalThis.rust?.again(); return said })((${middleOfMap})(Engine))`))
      return void (await game.evaluate(`Engine.G.ThePartitionManager.revealMapForPlayerPermanently(Engine.G.ThePlayerList.getLocalPlayer().getPlayerIndex())`))
    case 'men': {
      if (!x) return void (await game.evaluate(`void ((${orderMen})(Engine, ${JSON.stringify(rest)}), globalThis.rust?.again())`))
      const { models } = (await game.page.evaluate(() => fetch('models.json').then(answer => answer.json()))) as PageModels, names = models.filter(({ isMan }) => isMan).flatMap(({ replaces }) => replaces)
      const kinds = await game.evaluate<number>(`(made => (globalThis.rust?.again(), made))((${placeMen})(Engine, ${x}, (${middleOfMap})(Engine), ${JSON.stringify(names)}))`)
      return console.log(`${x} men of ${kinds} kinds`)
    }
    case 'sums': return console.log(await game.evaluate<string>(`(${sumsOf})(Engine, ${x})`))
    case 'many': {
      const [scene, count, kinds = ''] = rest!.split(' ')
      const many = { scene: scene as Many['scene'], count: Number(count), kinds: kinds.split(',').filter(Boolean).map(Number) } satisfies Many
      await game.evaluate(`void (globalThis.many = (${placeMany})(Engine, ${JSON.stringify(many)}, (${kindsOf})(Engine)), Engine.G.TheTacticalView.lookAt(new Engine.Coord3D(many.units[0].x, many.units[0].y, 0)))`)
      // They are put there in TypeScript, and the engine in Rust gets all anew.
      await game.evaluate(`void globalThis.rust?.again()`)
      await game.until((await game.frame()) + 30)
      return void (await game.evaluate(`void (${orderMany})(Engine, globalThis.many)`))
    }
    case 'look': return console.log(JSON.stringify(await game.evaluate(`(${lookAtMany})(Engine, globalThis.many)`)))
    case 'profile': {
      const profile = await game.profile(x)
      if (profile === null) return
      writeFileSync(join(out, 'play.cpuprofile'), JSON.stringify(profile))
      return console.log(describeProfile(profile, x))
    }
    case 'click': return press('left')
    case 'rclick': return press('right')
    case 'dclick': return press('left', 2)
    case 'move': return mouse.move(x, y)
    case 'drag': return drag('left')
    case 'rdrag': return drag('right')
    case 'wheel':
      await mouse.move(x, y)
      return mouse.wheel(0, x2 * 100)
    case 'windows':
      for (const { name, x, y, width, height, isEnabled, text, depth } of await game.windows()) {
        console.log(`${'  '.repeat(depth)}${name || '(no name)'} ${x},${y} ${width}x${height}${isEnabled ? '' : ' disabled'}${text ? ` "${text.slice(0, 60)}"` : ''}`)
      }
      return
    case 'press': {
      const look = async (): Promise<WindowPlace | undefined> => (await game.windows()).find(({ name }) => name === rest || name.endsWith(`:${rest}`))
      let window = await look()
      for (let tries = 0; !window && tries < 60; tries++) {
        await sleep(500)
        window = await look()
      }
      if (window === undefined) throw new Error(`There is no window ${rest} to be seen.`)
      return runStep(game, `click ${Math.round(window.x + window.width / 2)},${Math.round(window.y + window.height / 2)}`, out, enhance)
    }
    case 'key': return keyboard.press(rest!, { delay: 60 })
    case 'type': return keyboard.type(rest!, { delay: 60 })
    case 'fault': {
      const download = game.page.waitForEvent('download')
      await keyboard.press('F10')
      return (await download).saveAs(join(out, `${rest}.fault`))
    }
    case 'resize': return void (await game.page.setViewportSize({ width: x / game.ratio, height: y / game.ratio }))
    case 'there': return console.log(await screen!.evaluate<string>(`Promise.resolve(${rest}).then(String)`))
    case 'eval': return console.log(await game.evaluate<string>(`(async G => String(await (${rest})))(Engine.G)`))
  }
  throw new Error(`no such step: ${step}`)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      map: { type: 'string' }, maps: { type: 'string' }, models: { type: 'string' }, art: { type: 'string' }, reliefs: { type: 'string' }, seed: { type: 'string', default: '1' }, cash: { type: 'string', default: '10000' }, speed: { type: 'string', default: '30' },
      slots: { type: 'string', default: 'HPlayer,0,0,TT,-1,-1,-1,-1,1:CE,-1,-1,-1,-1' }, size: { type: 'string', default: '1024x768' }, ratio: { type: 'string', default: '1' }, browser: { type: 'string', default: 'chromium' },
      generals: { type: 'boolean', default: false },
      large: { type: 'boolean', default: false },
      pro: { type: 'string', default: '' },
      reach: { type: 'string', default: '100' },
      fast: { type: 'boolean', default: false },
      card: { type: 'boolean', default: false },
      'idle-card': { type: 'boolean', default: false },
      drawn: { type: 'boolean', default: false },
      draw: { type: 'string' }, rust: { type: 'string' }, match: { type: 'string' },
      enhance: { type: 'string' }, kept: { type: 'string', default: KEPT },
      pictures: { type: 'string', default: '30' }, screen: { type: 'string' },
      settings: { type: 'string', default: '{}' },
      words: { type: 'string', default: '' },
      out: { type: 'string', default: '.audit/play' },
    },
  })
  const [games, ...steps] = positionals, wants = (...names: string[]): boolean => steps.some(step => names.includes(step.split(' ')[0]!))
  if (!games) throw new Error('usage: node tools/play.ts FOLDER [options] [step ...], see the head of this file')
  const [width, height] = values.size.split('x').map(Number)
  const skirmish: Skirmish | undefined = values.map === undefined ? undefined : { map: values.map, seed: Number(values.seed), slots: values.slots, cash: Number(values.cash), speed: Number(values.speed), rules: values.large ? RULES_LARGE_BATTLES : RULES_ORIGINAL, proRules: values.pro, reach: Number(values.reach) }
  mkdirSync(values.out, { recursive: true })
  const said = new Map<string, number>()
  const isDrawn = values.drawn || wants('pace', 'times', 'profile', 'there'), isCardIdle = values['idle-card'] || !(isDrawn || values.card || steps.length === 0 || wants('shot', 'both', 'fault'))
  if (isCardIdle && !values['idle-card']) console.log('draws nothing, for no step asks for a picture (--drawn)')
  const game = await openGame(games, {
    browser: values.browser as NonNullable<GameOptions['browser']>, width, height, ratio: Number(values.ratio), hertz: values.screen ? Number(values.screen) : undefined, words: values.words.split(' ').filter(word => word !== ''), fast: values.fast, hasCard: values.card, isCardIdle, ...(isDrawn && { isDrawn }), draw: values.draw, rust: values.rust, match: matchOf(values.match), enhance: values.enhance, pictures: Number(values.pictures),
    ...(values.maps && { maps: values.maps }), ...(values.models && { models: values.models }), art: values.art, kept: values.kept, settings: values.settings === 'best' ? BEST : (JSON.parse(values.settings) as Partial<Settings>), ...(skirmish && { skirmish }), ...(values.generals && { isGenerals: true }),
    onMessage(text) {
      const count = (said.get(text) ?? 0) + 1
      said.set(text, count)
      if (count <= 3) console.log(`[page] ${text.slice(0, 2000)}`)
    },
  })
  try {
    await game.until(skirmish ? 2 : 0) // The menu's logic has one frame.
    if (values.reliefs) await raiseAll(game, values.reliefs)
    // Our own grounds are painted first: only with them sand and snow lie on what stands, and that is settled with a frame of the logic, which does not come when the game is stopped.
    if (!isDrawn && !isCardIdle && steps.length > 0) await game.screen()?.evaluate(async () => {
      const { player } = self as unknown as { player: import('../src/browser/d3d8play.ts').Player }
      player.skip()
      for (const end = performance.now() + 30_000; (player.crate?.waiting ?? 0) > 0 && performance.now() < end;) await new Promise(resolve => setTimeout(resolve, 50))
    })
    for (const step of steps.length > 0 ? steps : ['wait 60', 'state', 'shot end']) {
      await runStep(game, step, values.out, values.enhance ? enhanceFrom(values.enhance) : USUAL)
      await game.check()
    }
  } finally {
    console.log(await game.times().catch(() => 'the engine has stopped'))
    await game.close()
  }
}
