// Two pages and more, in browsers of their own, meet in a room and play against each other, as players do: room, link, ready, orders by the mouse. Says how long a click takes until something moves, and whether all have the same game.
//
//   node tools/netpages.ts FOLDER [--lines 125/1] [--in chromium,firefox] [--seconds 60] [--drawn] [--size 1024x768] [--shots FOLDER]
//   node tools/netpages.ts FOLDER --table [--only 125/1,230/1] [--seconds 90]
//   node tools/netpages.ts --write
//
// FOLDER as for tools/play.ts. --lines makes the line of each player as bad as this: milliseconds there and back / packets lost of a hundred. The last one goes for the rest too. Linux alone, with sudo (tools/netns.ts).
// --rust 1: with ?rust, on so many threads. --rust 1,0: the second page has only the engine in TypeScript, as an old browser, and then that one has to play in the whole room. --rules optimized: or original, and without it what a room has from the start. --net N, eight apart, for several runs on one machine at once. --table plays the lines of the table in docs/multiplayer.md and --write puts it there. Without --shots nothing is drawn, as on a machine whose graphics card
// costs no time. --drawn: each picture with the processor, as the table had it. --draw new,old,new: in which pages a worker of its own draws, and in which the engine's (?draw=old). What is said of pictures is when they were made, not when that worker showed them. Firefox has no WebGL without a screen: xvfb-run -a node tools/netpages.ts ... WebKit has none in a worker on Linux, so its pages play only on a Mac.

import { spawn, type ChildProcess } from 'node:child_process'
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { type Game, openGame } from './play.ts'
import { Network } from './netns.ts'
import { Rooms } from './relay/rooms.ts'
import type { Client } from '../src/net/client.ts'
import { Game as RelayGame } from '../src/net/game.ts'
import { BEST } from '../src/browser/page/settings.ts'

type EngineType = typeof import('../src/engine/all.ts')
declare const Engine: EngineType
/** Of the worker of each page: what `measure` keeps. */
declare const seen: { clicks: Click[]; differs: number | null }
declare const unit: number, base: { x: number; y: number }

/** Moments of one click, by the clock of the machine. `shown` is the first picture in which the unit has moved at all, `full` the first that shows what the logic had at `moved`. */
interface Click { ordered: number; back: number; cushion: number; ran: number; moved: number; shown: number; full: number }
/** What the relay says of an order. */
interface Passed { slot: number; came: number; closed: number }
type Way = Click & Omit<Passed, 'slot'> & { pressed: number }
/** `lost`: what has become of the clicks that are not among `ways`. */
interface Result { line: string; ways: Way[]; lost: string; up: number; down: number }

const { values, positionals: [folder = ''] } = parseArgs({
  allowPositionals: true,
  options: {
    rust: { type: 'string' }, rules: { type: 'string' }, in: { type: 'string', default: 'chromium,chromium' }, seconds: { type: 'string', default: '60' }, 'idle-card': { type: 'boolean', default: false }, drawn: { type: 'boolean', default: false }, size: { type: 'string', default: '1024x768' }, shots: { type: 'string' },
    lines: { type: 'string' }, net: { type: 'string', default: '0' }, table: { type: 'boolean', default: false }, only: { type: 'string', default: '25/0,25/1,125/0,125/1,230/0,230/1' }, write: { type: 'boolean', default: false }, relay: { type: 'string' }, draw: { type: 'string', default: '' },
  },
})
if (!folder && !values.write && !values.relay) throw new Error('usage: node tools/netpages.ts FOLDER [--lines 125/1] [--in chromium,firefox] [--seconds 60] [--drawn]')
const [width, height] = values.size.split('x').map(Number) as [number, number]
const root = fileURLToPath(new URL('..', import.meta.url))
const out = join(root, 'build/netpages')
const PORT = 8000
const sleep = (ms: number): Promise<void> => new Promise(done => setTimeout(done, ms))
const time = (): number => performance.timeOrigin + performance.now()

async function until(what: string, is: () => Promise<boolean>, seconds = 90): Promise<void> {
  for (const end = performance.now() + seconds * 1000; !(await is()); await sleep(100)) if (performance.now() > end) throw new Error(`no ${what} after ${seconds} s`)
}

/** The relay in a process of its own, so that its clock does not wait for this program. It says its port, and then of each order when it came and when its frame was closed. */
if (values.relay) {
  const say = (passed: Passed): void => void process.stdout.write(`${JSON.stringify(passed)}\n`)
  const { prototype } = RelayGame
  const order = prototype.order, close = prototype['close']
  let waiting: Omit<Passed, 'closed'>[] = []
  prototype.order = function (player, bytes) {
    waiting.push({ slot: player.seat.place, came: time() })
    order.call(this, player, bytes)
  }
  prototype['close'] = function (...how) {
    close.apply(this, how)
    for (const one of waiting) say({ ...one, closed: time() })
    waiting = []
  }
  const server = createServer()
  server.on('upgrade', request => delete request.headers.origin) // The page comes from another server here.
  new Rooms().take(server)
  server.listen(Number(values.relay), '0.0.0.0', () => console.log((server.address() as AddressInfo).port))
}

/** Runs in the worker: watches the way of each order that moves the player's unit. */
function measure(): void {
  const { G, W3DModelDraw } = Engine
  const kept: typeof seen = { clicks: [], differs: null }
  const now = (): number => performance.timeOrigin + performance.now()
  // With ?rust that engine has the frames.
  const { rust } = globalThis as { rust?: { UPDATE(): void; onRan(): void } }, logic = G.TheGameLogic!, ticks = rust ?? logic, network = G.TheNetwork!, pacer = G.TheFramePacer!, display = G.TheDisplay!
  const update = ticks.UPDATE.bind(ticks), moveOut = pacer.moveOut.bind(pacer), draw = display.DRAW.bind(display), drawBetween = display.drawBetween.bind(display)
  const { m_line } = network, send = m_line.send.bind(m_line), take = m_line.take.bind(m_line)
  /** Where something stands and where it looks, in units of the map: a turn of a radian is worth ten. */
  type Place = [x: number, y: number, angle: number]
  let last: Click | null = null, stood: Place | null = null, drawnThen: Place | null = null, drawn: Place | null = null, way: Place | null = null
  const placeOf = ({ Row }: { Row: ArrayLike<number> }): Place => [Row[3]!, Row[7]!, Math.atan2(Row[4]!, Row[0]!) * 10]
  const wayOf = (from: Place, to: Place): Place => [to[0] - from[0], to[1] - from[1], Math.atan2(Math.sin((to[2] - from[2]) / 10), Math.cos((to[2] - from[2]) / 10)) * 10]
  const drawable = () => logic.findObjectByID((self as unknown as { unit: number }).unit)?.getDrawable() ?? null
  const place = (): Place | null => drawable() && placeOf(drawable()!.getTransformMatrix())
  // The line of a page is a Client. When a frame comes it goes into this map.
  const client = m_line as Client, frames = client['frames'], set = frames.set.bind(frames)
  frames.set = (frame, entries) => {
    if (last && !last.back && entries.some(entry => 'bytes' in entry && entry.slot === m_line.slot)) Object.assign(last, { back: now(), cushion: client['pace'].cushion })
    return set(frame, entries)
  }
  m_line.send = (...orders) => {
    if (last === null || now() - last.ordered > 1000) kept.clicks.push(last = { ordered: now(), back: 0, cushion: 0, ran: 0, moved: 0, shown: 0, full: 0 })
    send(...orders)
  }
  m_line.take = frame => {
    const entries = take(frame)
    if (last && !last.ran && entries?.some(entry => 'bytes' in entry && entry.slot === m_line.slot)) {
      last.ran = now()
      stood = place()
      drawnThen = drawn
    }
    return entries
  }
  const hasRun = (): void => {
    if (!last?.ran || last.moved || !stood) return
    const at = place()
    way = at && wayOf(stood, at)
    if (way && Math.hypot(...way) > 0.01) last.moved = now()
  }
  ticks.UPDATE = () => {
    update()
    hasRun()
  }
  if (rust) rust.onRan = hasRun // The rules go by themselves.
  // The models stand where they are shown from here to the end of the picture.
  pacer.moveOut = () => {
    moveOut()
    const model = drawable()?.getDrawModules().find(module => module instanceof W3DModelDraw)?.getRenderObject()
    drawn = model ? placeOf(model.Get_Transform()) : null
  }
  const look = (): void => {
    if (!last?.moved || last.full || !drawn || !drawnThen || !way) return
    const [x, y, angle] = wayOf(drawnThen, drawn)
    const part = (x * way[0] + y * way[1] + angle * way[2]) / (way[0] ** 2 + way[1] ** 2 + way[2] ** 2)
    if (part > 0.02 && !last.shown) last.shown = now()
    if (part > 0.95) last.full = now()
  }
  display.DRAW = () => {
    draw()
    look()
  }
  display.drawBetween = () => {
    drawBetween()
    look()
  }
  const { onEvent } = network
  network.onEvent = event => {
    if (event.kind === 'differs') kept.differs ??= event.frame
    onEvent?.(event)
  }
  Object.assign(self, { seen: kept })
}

/** Runs in the worker: the player's builder, chosen, and on its way out of the base, where a click would choose something else. */
function chooseUnit(): boolean {
  const { Coord3D, G, GameMessage_Type, KindOfType, Region3D } = Engine
  const me = G.ThePlayerList!.getLocalPlayer()!
  for (let object = G.TheGameLogic!.getFirstObject(); object; object = object.getNextObject()) {
    if (object.getControllingPlayer() !== me || !object.isKindOf(KindOfType.KINDOF_DOZER)) continue
    Object.assign(self, { unit: object.getID() })
    G.TheInGameUI!.deselectAllDrawables()
    const message = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_CREATE_SELECTED_GROUP)
    message.appendBooleanArgument(true)
    message.appendObjectIDArgument(object.getID())
    G.TheInGameUI!.selectDrawable(object.getDrawable()!)
    const map = new Region3D(), { x, y } = object.getPosition()!
    G.TheTerrainLogic!.getExtent(map)
    const left = (map.lo.x + map.hi.x) / 2 - x, up = (map.lo.y + map.hi.y) / 2 - y, far = 250 / Math.hypot(left, up)
    const goal = new Coord3D(x + left * far, y + up * far, 0)
    Object.assign(self, { base: { x, y } })
    goal.z = G.TheTerrainLogic!.getGroundHeight(goal.x, goal.y)
    G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_DO_MOVETO).appendLocationArgument(goal)
    return true
  }
  return false
}
const lookAtUnit = (): void => Engine.G.TheTacticalView!.lookAt(Engine.G.TheGameLogic!.findObjectByID(unit)!.getPosition()!)
/** On a busy machine the order may not even have been carried out when the unit is asked first. Beside the base the clicks would choose houses. */
const isInPlace = (): boolean => {
  const thing = Engine.G.TheGameLogic!.findObjectByID(unit)!, { x, y } = thing.getPosition()!
  return !thing.getAIUpdateInterface()!.isMoving() && Math.hypot(x - base.x, y - base.y) > 100
}
const isStanding = (): boolean => !Engine.G.TheGameLogic!.findObjectByID(unit)?.getAIUpdateInterface()?.isMoving()

const isInRoom = (game: Game): Promise<boolean> => game.ask(() => typeof Engine !== 'undefined' && Engine.LANGameOptionsMenuFile.parentLanGameOptions !== null && Engine.G.TheLAN !== null)
/** The same army for all, so that each run has the same unit on its way. */
const chooseArmy = (game: Game): Promise<void> => game.ask(() => {
  const { G } = Engine, store = G.ThePlayerTemplateStore!, { room } = G.TheLAN!.m_lobby
  let side = 0
  while (!store.getNthPlayerTemplate(side)!.isPlayableSide()) side++
  if (room!.me < 8) G.TheLAN!.RequestChoice(room!.me, 'side', side)
})
/** There are no more places on the map. */
const isWatching = (): boolean => Engine.G.TheNetwork!.getLocalPlayerID() < 0
/** The button of the room. */
const pressStart = (game: Game): Promise<void> => game.ask(() => {
  const { G } = Engine
  if (G.TheLAN!.AmIHost()) G.TheLAN!.RequestGameStart()
  else G.TheLAN!.RequestAccept()
})

const middle = (list: number[], part = 0.5): number => Math.round(list.toSorted((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * part))] ?? NaN)
/** The parts of the way, from the button to the picture. */
const PARTS: [string, (way: Way) => number][] = [
  ['Click until it is on the line', w => w.ordered - w.pressed], ['up', w => w.came - w.ordered], ['until the frame closes', w => w.closed - w.came], ['down', w => w.back - w.closed], ['until it runs', w => w.ran - w.back],
  ['until the unit moves', w => w.moved - w.ran], ['until a picture shows it', w => w.shown - w.moved], ['All', w => w.shown - w.pressed], ['until the picture is where the logic was', w => w.full - w.pressed],
]

/** Two pages play. The first `line` is that of the first player, and the last one goes for the rest too. */
async function play(lines: string[], seconds: number): Promise<Result[]> {
  const places = values.in.split(',') as ('chromium' | 'firefox' | 'webkit')[]
  const given = places.map((_, i) => lines[i] ?? lines.at(-1)!)
  const network = lines.length > 0 ? new Network(`feel${values.net}`, given.map(line => ({ delay: Number(line.split('/')[0]), loss: Number(line.split('/')[1]) })), Number(values.net)) : null
  const started: ChildProcess[] = []
  /** Starts a program, and gives the first line of what it says and then calls for each line. */
  const run = (words: string[], hear: (line: string) => void = () => {}): Promise<string> => new Promise(done => {
    const program = spawn(words[0]!, words.slice(1), { stdio: ['ignore', 'pipe', 'inherit'] })
    started.push(program)
    const said = createInterface(program.stdout)
    said.once('line', line => {
      done(line)
      said.on('line', hear)
    })
  })
  const passed: Passed[] = []
  const port = await run([...(network?.words('relay') ?? []), process.execPath, fileURLToPath(import.meta.url), '--relay', network ? String(PORT) : '0'], line => passed.push(JSON.parse(line) as Passed))
  const [address, ticket] = (await run([process.execPath, join(import.meta.dirname, 'page.ts'), 'serve', '0', folder])).split('#')
  const games: Game[] = []
  const options = { width, height, isCardIdle: values['idle-card'] || !(values.shots || values.drawn), ...(values.drawn && { isDrawn: true }), settings: BEST, words: ['-noshellmap', '-quickstart'], onMessage: (text: string): void => { if (!/swiftshader|GPU stall/i.test(text)) console.log(`  ${text.slice(0, 200)}`) } }
  try {
    for (const [i, browser] of places.entries()) {
      const link = `${address}${i === 0 ? '' : await games[0]!.ask(() => Engine.G.TheLAN!.m_lobby.room!.code)}#${ticket}`
      const game = await openGame(folder, { ...options, browser, draw: values.draw.split(',')[i], rust: values.rust?.split(',')[i] ?? values.rust, link, line: `ws://${network?.address(i) ?? '127.0.0.1'}:${port}/line` })
      games.push(game)
      await until('engine', () => game.ask(() => typeof Engine !== 'undefined' && (Engine.G.TheShell?.isShellActive() ?? false)))
      if (i === 0) await game.ask(() => Engine.enterRoom(''))
      await until('room', () => isInRoom(game))
      if (i === 0) await until('map', () => game.ask(() => Engine.G.TheLAN!.hasSettings()))
    }
    await sleep(1000)
    for (const game of games) await chooseArmy(game)
    if (values.rules) await games[0]!.ask(rules => Engine.G.TheLAN!.RequestGameSetting('rules', rules === 'optimized' ? Engine.RULES_LARGE_BATTLES : Engine.RULES_ORIGINAL), values.rules)
    await sleep(1000)
    for (const game of games.slice(1)) await pressStart(game)
    await sleep(1000)
    await pressStart(games[0]!)
    await Promise.all(games.map(game => until('game', () => game.ask(() => (Engine.G.TheNetwork?.isInGame() ?? false) && Engine.G.TheGameLogic!.getFrame() > 60))))
    await Promise.all(games.map(async game => {
      await game.page.evaluate(() => {
        const presses: number[] = []
        addEventListener('mouseup', () => presses.push(performance.timeOrigin + performance.now()), true)
        Object.assign(window, { presses })
      })
      await game.ask(measure)
      if (await game.ask(isWatching)) return
      if (!(await game.ask(chooseUnit))) throw new Error('nobody to move')
    }))
    if (values.rust && !values.rust.split(',').includes('0')) console.log(`  ${await games[0]!.ask(() => (globalThis as unknown as { rust: { steps: number } }).rust.steps)} steps a second`)
    await sleep(1500)
    for (const game of games) {
      if (await game.ask(isWatching)) continue
      await until('unit in its place', () => game.ask(isInPlace), 60)
      await game.ask(lookAtUnit)
    }
    await sleep(500)
    const traffic = games.map((_, i) => network?.traffic(i)), begun = performance.now()
    await Promise.all(games.map(async (game, i) => {
      if (await game.ask(isWatching)) return
      for (let round = 0; performance.now() < begun + seconds * 1000; round++) {
        const angle = round * 2.4 + i
        await game.page.mouse.click(width / 2 + 70 * Math.cos(angle), height * 0.37 + 45 * Math.sin(angle), { delay: 40 })
        await sleep(1100 + 73 * (round % 7))
        for (let wait = 0; wait < 40 && !(await game.ask(isStanding)); wait++) await sleep(100)
      }
    }))
    const span = (performance.now() - begun) / 1000
    const results = await Promise.all(games.map(async (game, i): Promise<Result> => {
      const { clicks } = await game.ask(() => seen)
      const presses = await game.page.evaluate(() => (window as unknown as { presses: number[] }).presses)
      const mine = passed.filter(({ slot }) => slot === i)
      const ways = clicks.filter(click => click.full > 0).flatMap(click => {
        const at = mine.find(({ came }) => came > click.ordered - 2)
        const pressed = presses.filter(at => at <= click.ordered + 5).at(-1)
        return at && pressed ? [{ ...click, pressed, came: at.came, closed: at.closed }] : []
      })
      const now = network?.traffic(i)
      const kilobytes = (of: 'up' | 'down'): number => now ? (now[of] - traffic[i]![of]) / span / 1000 : 0
      const none = { 'never on the line': presses.length - clicks.length, 'never back': clicks.filter(({ back }) => back === 0).length, 'never run': clicks.filter(({ back, ran }) => back > 0 && ran === 0).length, 'no unit moved': clicks.filter(({ ran, moved }) => ran > 0 && moved === 0).length, 'never in a picture': clicks.filter(({ moved, full }) => moved > 0 && full === 0).length }
      const lost = Object.entries(none).filter(([, count]) => count > 0).map(([what, count]) => `, ${count} ${what}`).join('')
      return { line: given[i] ?? '', ways, lost, up: kilobytes('up'), down: kilobytes('down') }
    }))
    const differs = (await Promise.all(games.map(game => game.ask(() => seen.differs)))).find(frame => frame !== null)
    if (differs !== undefined) process.exitCode = 1
    const played = await games[0]!.ask(() => `${Engine.Pro.repairs === 0 ? 'Original' : 'Optimized'}, ${(globalThis as { rust?: { steps: number } }).rust?.steps ?? 30} steps a second`)
    const engines = await Promise.all(games.map(game => game.ask(() => (Engine.G.TheGameEngine!.m_logicElsewhere as { isPlaying?: boolean } | null)?.isPlaying ? 'Rust' : 'TypeScript')))
    console.log(`${engines.join(' and ')}, by the rules ${played}`)
    const wanted = values.rust === undefined || values.rust.split(',').includes('0') ? 'TypeScript' : 'Rust'
    if (engines.some(engine => engine !== wanted)) {
      process.exitCode = 1
      console.log(`WRONG: in this room ${wanted} has to play`)
    }
    console.log(differs === undefined ? 'The relay has compared the checksums of all every 100 frames: no difference' : `DIFFERENT from frame ${differs}`)
    if (values.shots) {
      mkdirSync(values.shots, { recursive: true })
      for (const [i, game] of games.entries()) await game.shot(join(values.shots, `player-${i}.png`))
    }
    return results
  } finally {
    for (const game of games) await game.close()
    for (const program of started) program.kill()
    network?.close()
  }
}

const HEAD = [`| Line | ${PARTS.map(([name]) => name).join(' | ')} | Cushion | KB a second up, down |`, `|---|${PARTS.map(() => '---|').join('')}---|---|`]
const say = (ways: Way[], of: (way: Way) => number): string => `${middle(ways.map(of))}, ${middle(ways.map(of), 0.95)}`
const row = (name: string, results: Result[]): string => {
  const ways = results.flatMap(({ ways }) => ways)
  const mean = (of: 'up' | 'down'): string => (results.reduce((sum, result) => sum + result[of], 0) / results.length).toFixed(1)
  return `| ${name} | ${PARTS.map(([, of]) => say(ways, of)).join(' | ')} | ${say(ways, w => w.cushion)} | ${mean('up')}, ${mean('down')} |`
}

if (folder) {
  mkdirSync(out, { recursive: true })
  const games = values.table ? values.only.split(',').map(line => [line]) : [values.lines?.split(',') ?? []]
  for (const lines of games) {
    const results = await play(lines, Number(values.seconds))
    console.log(HEAD.join('\n'))
    for (const [i, result] of results.entries()) console.log(row(`${i}: ${result.line} (${result.ways.length} clicks${result.lost})`, [result]))
    if (values.table) writeFileSync(join(out, `${lines[0]!.replace('/', '-')}.json`), JSON.stringify(results))
  }
}
if (values.write) {
  const results = readdirSync(out).filter(file => file.endsWith('.json')).map(file => JSON.parse(readFileSync(join(out, file), 'utf8')) as Result[])
  const order = values.only.split(',')
  const rows = results.toSorted((a, b) => order.indexOf(a[0]!.line) - order.indexOf(b[0]!.line)).map(result => row(result[0]!.line.replace('/', ' ms, ') + ' % lost', result))
  const file = join(root, 'docs/multiplayer.md')
  writeFileSync(file, readFileSync(file, 'utf8').replace(/(<!-- tools\/netpages.ts writes from here -->\n)[^]*(\n<!-- tools\/netpages.ts to here -->)/, (_, begin: string, end: string) => `${begin}\n${[...HEAD, ...rows].join('\n')}\n${end}`))
}
if (!values.relay) process.exit()
