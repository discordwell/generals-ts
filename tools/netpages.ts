// Two pages and more, in browsers of their own, meet in a room and play against each other, as players do: room, link, ready, orders by the mouse. Says how long a click takes until something moves, and whether all have the same game.
//
//   node tools/netpages.ts FOLDER [--in chromium,firefox] [--seconds 60] [--idle-card] [--size 1024x768] [--shots FOLDER]
//
// FOLDER as for tools/play.ts. --idle-card draws nothing, as on a machine whose graphics card costs no time. Firefox has no WebGL without a screen: xvfb-run -a node tools/netpages.ts ...

import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { parseArgs } from 'node:util'
import { type Game, openGame } from './play.ts'
import type { Client } from '../src/net/client.ts'
import { BEST } from '../src/browser/page/settings.ts'

type EngineType = typeof import('../src/engine/all.ts')
declare const Engine: EngineType
/** Of the worker of each page: what `measure` keeps. */
declare const seen: { clicks: Click[]; sums: Record<number, number>; differs: number | null }

/** Moments of one click, by the clock of the machine. */
interface Click { heard: number; ordered: number; came: number; frame: number; moved: number; shown: number }

const { values, positionals: [folder] } = parseArgs({
  allowPositionals: true,
  options: { in: { type: 'string', default: 'chromium,chromium' }, seconds: { type: 'string', default: '60' }, 'idle-card': { type: 'boolean', default: false }, size: { type: 'string', default: '1024x768' }, shots: { type: 'string' } },
})
if (!folder) throw new Error('usage: node tools/netpages.ts FOLDER [--in chromium,firefox] [--seconds 60] [--idle-card]')
const [width, height] = values.size.split('x').map(Number) as [number, number]
const sleep = (ms: number): Promise<void> => new Promise(done => setTimeout(done, ms))

async function until(what: string, is: () => Promise<boolean>, seconds = 90): Promise<void> {
  for (const end = performance.now() + seconds * 1000; !(await is()); await sleep(100)) if (performance.now() > end) throw new Error(`no ${what} after ${seconds} s`)
}

/** Runs in the worker: watches the way of each order that moves the player's unit. */
function measure(): void {
  const { G } = Engine
  const kept = { clicks: [] as Click[], sums: {} as Record<number, number>, differs: null as number | null }
  const now = (): number => performance.timeOrigin + performance.now()
  const logic = G.TheGameLogic!, network = G.TheNetwork!, update = logic.UPDATE.bind(logic), draw = G.TheDisplay!.DRAW.bind(G.TheDisplay!)
  const { m_line } = network, send = m_line.send.bind(m_line), take = m_line.take.bind(m_line)
  let last: Click | null = null, from = { x: 0, y: 0 }
  const place = (): { x: number; y: number } | null => {
    const object = logic.findObjectByID((self as unknown as { unit: number }).unit)
    return object ? { x: object.getPosition()!.x, y: object.getPosition()!.y } : null
  }
  // The line of a page is a Client. When a frame comes it goes into this map.
  const frames = (m_line as Client)['frames'], set = frames.set.bind(frames)
  frames.set = (frame, entries) => {
    if (last && !last.came && entries.some(entry => 'bytes' in entry && entry.slot === m_line.slot)) last.came = now()
    return set(frame, entries)
  }
  let heard = 0
  self.addEventListener('message', ({ data }) => {
    if (data[0] === 'input' && data[1].action === 'up') heard = now()
  })
  m_line.send = bytes => {
    if (last === null || now() - last.ordered > 1000) {
      kept.clicks.push(last = { heard, ordered: now(), came: 0, frame: 0, moved: 0, shown: 0 })
      from = place() ?? from
    }
    send(bytes)
  }
  m_line.take = frame => {
    const entries = take(frame)
    if (last && !last.frame && entries?.some(entry => 'bytes' in entry && entry.slot === m_line.slot)) last.frame = now()
    return entries
  }
  logic.UPDATE = () => {
    update()
    if (last?.frame && !last.moved) {
      const at = place()
      if (at && Math.hypot(at.x - from.x, at.y - from.y) > 0.01) last.moved = now()
    }
  }
  G.TheDisplay!.DRAW = () => {
    draw()
    if (last?.moved && !last.shown) last.shown = now()
  }
  const { onEvent } = network
  network.onEvent = event => {
    if (event.kind === 'differs') kept.differs ??= event.frame
    onEvent?.(event)
  }
  Object.assign(self, { seen: kept })
}

/** Runs in the worker: a unit of the player that can go, in the middle of the picture, and chosen. */
function chooseUnit(): boolean {
  const { G, GameMessage_Type, KindOfType } = Engine
  const me = G.ThePlayerList!.getLocalPlayer()!
  for (let object = G.TheGameLogic!.getFirstObject(); object; object = object.getNextObject()) {
    if (object.getControllingPlayer() !== me || !object.isMobile() || !object.isSelectable() || object.isKindOf(KindOfType.KINDOF_STRUCTURE)) continue
    Object.assign(self, { unit: object.getID() })
    G.TheInGameUI!.deselectAllDrawables()
    const message = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_CREATE_SELECTED_GROUP)
    message.appendBooleanArgument(true)
    message.appendObjectIDArgument(object.getID())
    G.TheInGameUI!.selectDrawable(object.getDrawable()!)
    G.TheTacticalView!.lookAt(object.getPosition()!)
    return true
  }
  return false
}

// In a process of its own, so that the relay's clock does not wait for this program.
const server = spawn(process.execPath, [join(import.meta.dirname, 'page.ts'), 'serve', '0', folder], { stdio: ['ignore', 'pipe', 'inherit'] })
const address = await new Promise<string>(done => createInterface(server.stdout).once('line', done))
const games: Game[] = []
const pressed: number[][] = []
const options = { width, height, isCardIdle: values['idle-card'], settings: BEST, words: ['-noshellmap', '-quickstart'], onMessage: (text: string): void => { if (!/swiftshader|GPU stall/i.test(text)) console.log(`  ${text.slice(0, 200)}`) } }
const isInRoom = (game: Game): Promise<boolean> => game.ask(() => typeof Engine !== 'undefined' && Engine.LANGameOptionsMenuFile.parentLanGameOptions !== null && Engine.G.TheLAN !== null)
/** There are no more places on the map. */
const isWatching = (): boolean => Engine.G.TheNetwork!.getLocalPlayerID() < 0
/** The button of the room. */
const pressStart = (game: Game): Promise<void> => game.ask(() => {
  const { G } = Engine
  if (G.TheLAN!.AmIHost()) G.TheLAN!.RequestGameStart()
  else G.TheLAN!.RequestAccept()
})
try {
  const places = values.in.split(',') as ('chromium' | 'firefox' | 'webkit')[]
  for (const [i, browser] of places.entries()) {
    const link = i === 0 ? address : address + await games[0]!.ask(() => Engine.G.TheLAN!.m_lobby.room!.code)
    const game = await openGame(folder, { ...options, browser, link })
    games.push(game)
    await until('engine', () => game.ask(() => typeof Engine !== 'undefined' && (Engine.G.TheShell?.isShellActive() ?? false)))
    if (i === 0) await game.ask(() => Engine.enterRoom(''))
    await until('room', () => isInRoom(game))
    if (i === 0) await until('map', () => game.ask(() => Engine.G.TheLAN!.hasSettings()))
  }
  await sleep(1500)
  for (const game of games.slice(1)) await pressStart(game)
  await sleep(1000)
  await pressStart(games[0]!)
  await Promise.all(games.map(game => until('game', () => game.ask(() => Engine.G.TheNetwork !== null && Engine.G.TheGameLogic!.isInGame() && Engine.G.TheGameLogic!.getFrame() > 60))))
  const pageOf = (game: Game) => game.page
  await Promise.all(games.map(async (game, i) => {
    pressed[i] = []
    await pageOf(game).evaluate(() => {
      const clicks: number[] = []
      addEventListener('mouseup', () => clicks.push(performance.timeOrigin + performance.now()), true)
      Object.assign(window, { clicks })
    })
    await game.ask(measure)
    if (await game.ask(isWatching)) return
    if (!(await game.ask(chooseUnit))) throw new Error('nobody to move')
  }))
  await sleep(1500)
  const end = performance.now() + Number(values.seconds) * 1000
  await Promise.all(games.map(async (game, i) => {
    if (await game.ask(isWatching)) return
    for (let round = 0; performance.now() < end; round++) {
      const angle = round * 2.4 + i
      await pageOf(game).mouse.click(width / 2 + 180 * Math.cos(angle), height * 0.37 + 110 * Math.sin(angle), { delay: 40 })
      await sleep(1700 + 300 * (round % 3))
    }
  }))
  const middle = (list: number[], part = 0.5): number => Math.round(list.toSorted((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * part))] ?? NaN)
  console.log('| Player | Clicks | Click to worker, ms: middle, 95 of 100 | to the line | back in a frame | the frame runs | it moves | is drawn | All | A round | Delay shown |')
  console.log('|---|---|---|---|---|---|---|---|---|---|---|')
  for (const [i, game] of games.entries()) {
    const { clicks } = await game.ask(() => seen)
    const downs = (await pageOf(game).evaluate(() => (window as unknown as { clicks: number[] }).clicks))
    const ways = clicks.filter(click => click.shown > 0).map(click => ({ ...click, pressed: downs.filter(at => at <= click.ordered + 1).at(-1) ?? NaN }))
    const say = (of: (way: typeof ways[number]) => number): string => `${middle(ways.map(of))}, ${middle(ways.map(of), 0.95)}`
    const { rounds, delay, frame } = await game.ask(() => ({ rounds: (self as unknown as { times: { frames: number[] } }).times.frames.slice(-300), delay: Engine.G.TheNetwork!.m_line.delay, frame: Engine.G.TheGameLogic!.getFrame() }))
    console.log(`| ${i}: ${places[i]}, frame ${frame} | ${await game.ask(isWatching) ? 'watches' : ways.length} | ${say(w => w.heard - w.pressed)} | ${say(w => w.ordered - w.heard)} | ${say(w => w.came - w.ordered)} | ${say(w => w.frame - w.came)} | ${say(w => w.moved - w.frame)} | ${say(w => w.shown - w.moved)} | ${say(w => w.shown - w.pressed)} | ${middle(rounds)}, ${middle(rounds, 0.95)} | ${Math.round(delay)} |`)
  }
  const differs = await Promise.all(games.map(game => game.ask(() => seen.differs)))
  console.log(differs.some(frame => frame !== null) ? `DIFFERENT from frame ${differs.find(frame => frame !== null)}` : 'The relay has compared the checksums of all every 100 frames: no difference')
  if (values.shots) {
    mkdirSync(values.shots, { recursive: true })
    for (const [i, game] of games.entries()) await game.shot(join(values.shots, `player-${i}.png`))
  }
} finally {
  for (const game of games) await game.close()
  server.kill()
}
process.exit()
