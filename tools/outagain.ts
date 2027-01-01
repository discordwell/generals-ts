/**
 * What somebody meets with who is out of a match long before its end, or comes when it has begun, with real pages (docs/multiplayer.md, "Beside a large match" and "Whoever comes late").
 *
 *   node tools/outagain.ts <folder of Zero Hour, with Generals in ZH_Generals> [--guests 3] [--lost 3] [--players 6]
 *       so many of the guests are out. They play another match beside it, but for one who watches. The large one ends, one of them goes back at once and the others when theirs is over, and all begin the next one at their places
 *   node tools/outagain.ts <folder> --late [--players 12]
 *       somebody opens the link in the middle, takes the army of a computer, gives an order, loads his page again, and sits in this slot when the match is over
 *
 *   node tools/outagain.ts <folder> --stops
 *       the map stops the engine of everybody in the room, twice. Then the match is over, all read it in the room, it does not begin there again, and another map does
 *   node tools/outagain.ts <folder> --crowd 30 --out-of 20 [--players 32]
 *       one page hosts, and so many people without one come by the link (tools/crowd.ts), so many of whom are out within two minutes, or within --out-within SECONDS, and play beside the match. It is over after --seconds, and the next one begins with all of them
 *
 * --beaten         they are not out by giving up: each sells all that he has, and is beaten when the last building is gone
 * --program FILE   rust/host, built before (rust/x run host where): a machine plays the first match for all
 *                  MACHINES and MACHINES_KEY before it instead, as tools/relay.ts reads them: machines that stand already (tools/machine.ts up A --beside)
 * --beside         and a second one plays matches of more than eight beside it
 * REFEREE=8200     before it, and `rust/x run line referee port=8200` beside it: one more plays along where all compute, and says so when it has come to something else than all the players
 * --watching 180   whoever watches sees it so many seconds later
 * --engine ts      without the one in Rust: for up to eight, and nobody who comes late
 * --draws 2        so many of the guests draw. The others cost nothing but their engine
 * --seconds 60     of the match, before somebody comes late
 * --out FOLDER     for pictures: .audit/outagain
 *
 * 'rust/x wasm web' has to have made the engine before. The first thing that is not as it should be ends it with NO.
 */
import { type ChildProcess, spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { parseArgs } from 'node:util'
import { type Browser, chromium, type Page, type Worker } from 'playwright'
import { withOurMaps } from '../judge/ourmaps.ts'
import type { Room } from '../src/net/protocol.ts'
import { serve } from './page.ts'

const { values, positionals: [given] } = parseArgs({ allowPositionals: true, options: {
  late: { type: 'boolean', default: false }, stops: { type: 'boolean', default: false }, beaten: { type: 'boolean', default: false }, guests: { type: 'string', default: '3' }, lost: { type: 'string', default: '3' }, crowd: { type: 'string' }, 'out-of': { type: 'string', default: '0' }, 'out-within': { type: 'string', default: '100' }, players: { type: 'string', default: '' }, draws: { type: 'string', default: '2' }, seconds: { type: 'string', default: '60' }, watching: { type: 'string' }, program: { type: 'string' }, beside: { type: 'boolean', default: false }, engine: { type: 'string', default: 'rust' }, out: { type: 'string', default: '.audit/outagain' },
} })
if (!given) throw new Error('usage: node tools/outagain.ts <folder of Zero Hour> [--late], see the head of this file')
const folder = withOurMaps(resolve(given)), out = resolve(values.out)
mkdirSync(out, { recursive: true })
declare const Engine: typeof import('../src/engine/all.ts')
const begun = performance.now(), sleep = (ms: number): Promise<void> => new Promise(done => setTimeout(done, ms))
const say = (text: string): void => console.log(`${((performance.now() - begun) / 1000).toFixed(1).padStart(6)}  ${text}`)

const machines: ChildProcess[] = [], havePlayed = new Set<string>()
if (values.program) {
  const port = 8200 + Math.floor(Math.random() * 700), key = randomBytes(32).toString('hex')
  writeFileSync(join(out, 'key'), key)
  for (const [i, name] of (values.beside ? ['machine', 'machine beside'] : ['machine']).entries()) {
    const machine = spawn(resolve(values.program), ['stand', `port=${port + 2 * i}`, `key=${join(out, 'key')}`, `save=${join(out, `host-${i}`)}`], { env: { ...process.env, ZEROHOUR: folder, GENERALS: join(folder, 'ZH_Generals') }, stdio: ['ignore', 'pipe', 'pipe'] })
    for (const stream of [machine.stdout!, machine.stderr!]) createInterface(stream).on('line', line => {
      say(`[${name}] ${line.slice(0, 200)}`)
      if (line.includes('the match begins')) havePlayed.add(name)
    })
    machines.push(machine)
  }
  Object.assign(process.env, { MACHINES: `ws://127.0.0.1:${port}${values.beside ? `,beside=ws://127.0.0.1:${port + 2}` : ''}`, MACHINES_KEY: key })
}
const { address, ticket, server } = await serve(0, folder)

const START = 'LanGameOptionsMenu.wnd:ButtonStart', OK = 'ScoreScreen.wnd:ButtonOk'
/** What of a room this looks at */
type Seen = Pick<Room, 'code' | 'me' | 'phase' | 'beside' | 'main' | 'host'> & { people: { place: number; name: string; isBeside: boolean; isReady: boolean }[] }
interface Army { slot: number; isActive: boolean; units: number; buildings: number; frame: number }

class Visitor {
  readonly name: string
  private readonly page: Page
  private readonly draws: boolean
  private constructor(name: string, page: Page, draws: boolean) {
    this.name = name
    this.page = page
    this.draws = draws
  }
  static async open(browser: Browser, name: string, code: string, draws: boolean): Promise<Visitor> {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } }), page = await context.newPage()
    if (!draws) await context.addInitScript(() => void Object.assign(window, { isBlind: true }))
    page.on('console', message => { if (message.type() === 'error') say(`[${name}'s page] ${message.text().slice(0, 300)}`) })
    page.on('pageerror', error => say(`[${name}'s page] ${String(error).slice(0, 300)}`))
    await page.goto(`${address}${code}?engine=${values.engine}#${ticket}`)
    await page.locator('#play').click({ timeout: 60_000 })
    return new Visitor(name, page, draws)
  }
  say(text: string): void { say(`${this.name} ${text}`) }

  /** The last one is that of the engine: another match may have brought a new one. */
  private get worker(): Worker | undefined { return this.page.workers().findLast(one => /\/worker\.js/.test(one.url())) }
  async ask<T, A>(question: (argument: A) => T, argument?: A): Promise<T> {
    if (!this.worker) throw new Error(`${this.name} has no engine`)
    return Promise.race([this.worker.evaluate(question as never, argument as never) as Promise<T>, sleep(20_000).then(() => { throw new Error('no answer') })])
  }
  /** Seconds until it is so */
  async until(what: string, is: () => Promise<unknown>, seconds = 120): Promise<string> {
    const from = performance.now()
    while (!(await is().catch(() => false))) {
      if (performance.now() - from > seconds * 1000) {
        await this.page.screenshot({ path: join(out, `no-${this.name}.png`) }).catch(() => {})
        throw new Error(`${this.name}: ${what} does not come. In the corner stands: ${await this.reads('.beside')}`)
      }
      await sleep(100)
    }
    return `${((performance.now() - from) / 1000).toFixed(1)} s`
  }
  /** From now on each engine of this page stops with an error when it begins a match on the map that is chosen now. */
  async stopsOnThisMap(): Promise<void> {
    const map = await this.ask(() => Engine.G.TheLAN!.GetMyGame().getMap())
    const plant = (worker: Worker): Promise<void> => worker.evaluate(async map => {
      while (typeof Engine === 'undefined') await new Promise(done => setTimeout(done, 20))
      const logic = Engine.GameLogic.prototype, begin = logic.startNewGame
      logic.startNewGame = function (isLoading) {
        if (Engine.G.TheLAN?.GetMyGame().isGameInProgress() && Engine.G.TheLAN.GetMyGame().getMap() === map) throw new Error('this map stops the engine')
        begin.call(this, isLoading)
      }
    }, map).catch(() => {})
    for (const worker of this.page.workers()) if (/\/worker\.js/.test(worker.url())) void plant(worker)
    this.page.on('worker', worker => { if (/\/worker\.js/.test(worker.url())) void plant(worker) })
  }
  async shot(name: string): Promise<void> { if (this.draws) await this.page.screenshot({ path: join(out, `${name}-${this.name}.png`) }) }

  sees(selector: string): Promise<boolean> { return this.page.locator(selector).isVisible() }
  reads(selector: string): Promise<string> { return this.page.locator(selector).innerText({ timeout: 2000 }).then(text => text.replace(/\n+/g, ' | '), () => '') }
  clicks(selector: string, text?: string): Promise<void> { return this.page.locator(selector, text === undefined ? {} : { hasText: text }).first().click() }
  chooses(selector: string, value: string): Promise<unknown> { return this.page.locator(selector).selectOption(value) }
  async loadsAgain(): Promise<void> { await this.page.reload() }

  room(): Promise<Seen> {
    return this.ask(() => {
      const { code, me, phase, beside, main, host, seats } = Engine.G.TheLAN!.m_lobby.room!
      return { code, me, phase, beside, main, host, people: seats.filter(({ kind }) => kind === 'player').map(({ place, name, isBeside, isReady }) => ({ place, name, isBeside, isReady })) }
    })
  }
  isInRoom = (): Promise<boolean> => this.ask(() => Engine.G.TheLAN?.m_lobby.room != null && Engine.LANGameOptionsMenuFile.parentLanGameOptions !== null)
  isBeside = async (): Promise<boolean> => await this.isInRoom() && (await this.room()).main !== null
  isInFirst = async (): Promise<boolean> => await this.isInRoom() && (await this.room()).main === null
  plays = (): Promise<boolean> => this.ask(() => Engine.G.TheGameLogic!.isInGame() && !Engine.G.TheGameLogic!.isInShellGame() && Engine.G.TheGameLogic!.getFrame() > 30)
  army(): Promise<Army> {
    return this.ask(() => {
      const { G, KindOfType } = Engine, me = G.ThePlayerList!.getLocalPlayer()!
      let units = 0, buildings = 0
      for (let it = G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) if (it.getControllingPlayer() === me && !it.isEffectivelyDead()) it.isKindOf(KindOfType.KINDOF_STRUCTURE) ? ++buildings : ++units
      return { slot: G.TheNetwork!.getLocalPlayerID(), isActive: me.isPlayerActive(), units, buildings, frame: G.TheGameLogic!.getFrame() }
    })
  }
  hasArmy = async (): Promise<boolean> => {
    // Until he has come as far as the others the computer leads it on.
    const isHis = await this.ask(() => { const { seats, me } = Engine.G.TheLAN!.m_lobby.room!; return seats.some(({ place, isLetGo, kind }) => place === me && kind === 'player' && !isLetGo) && Engine.G.TheLAN!.getWithout() === '' })
    const { slot, isActive, units, buildings, frame } = await this.army()
    return isHis && slot >= 0 && isActive && units + buildings > 0 && frame > 30
  }
  /** A button of a window of the game, as soon as it is there */
  presses(window: string, seconds = 60): Promise<string> {
    return this.until(window, () => this.ask(window => {
      const { G, NAMEKEY, GadgetGameMessage } = Engine, id = NAMEKEY(window), button = G.TheWindowManager!.winGetWindowFromId(null, id)
      if (!button || button.winIsHidden() || !G.TheShell!.isAnimFinished()) return false
      G.TheWindowManager!.winSendSystemMsg(button.winGetOwner(), GadgetGameMessage.GBM_SELECTED, button, id)
      return true
    }, window), seconds)
  }
  /** What the room has said to him since he was asked last */
  hears(): Promise<string[]> {
    return this.ask(() => {
      const lan = Engine.G.TheLAN! as unknown as { say(text: string): void; heard?: string[] }
      if (!lan.heard) {
        const all: string[] = lan.heard = [], say = lan.say
        lan.say = text => {
          all.push(text)
          say.call(lan, text)
        }
      }
      return lan.heard.splice(0)
    })
  }
  givesUp(): Promise<void> { return this.ask(() => void Engine.G.TheMessageStream!.appendMessage_GameMessage_Type(Engine.GameMessage_Type.MSG_SELF_DESTRUCT).appendBooleanArgument(true)) }
  /** All his buildings. Whether he is beaten. */
  sellsAll = (): Promise<boolean> => this.ask(() => {
    const { G, KindOfType, GameMessage_Type } = Engine, me = G.ThePlayerList!.getLocalPlayer()!
    if (!me.isPlayerActive()) return true
    for (let it = G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) {
      if (it.getControllingPlayer() !== me || !it.isKindOf(KindOfType.KINDOF_STRUCTURE) || it.isEffectivelyDead() || it.testStatus(Engine.ObjectStatusTypes.OBJECT_STATUS_SOLD)) continue
      const chosen = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_CREATE_SELECTED_GROUP)
      chosen.appendBooleanArgument(true)
      chosen.appendObjectIDArgument(it.getID())
      G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_SELL)
    }
    return false
  })
}

function check(is: boolean, what: string): void {
  if (!is) throw new Error(what)
}
async function makeRoom(browser: Browser, players: number, draws: boolean): Promise<Visitor> {
  const host = await Visitor.open(browser, 'host', '', draws)
  await host.until('the menu', () => host.ask(() => typeof Engine !== 'undefined' && (Engine.G.TheShell?.isShellActive() ?? false)))
  await host.ask(() => Engine.enterRoom(''))
  await host.until('the room', () => host.ask(() => Engine.G.TheLAN!.m_lobby.room !== null && Engine.G.TheLAN!.hasSettings()))
  await sleep(1000)
  if (players > 8) {
    await host.clicks('.fold summary')
    await host.chooses('.fold select[aria-label=Players]', String(players))
    await host.until('the list', () => host.sees('.many'))
    await sleep(1500)
  } else await host.ask(people => {
    const [map] = [...Engine.G.TheMapCache!].filter(([, it]) => it.m_isMultiplayer && it.m_isOfficial && it.m_numStarts >= people).sort((a, b) => a[1].m_numStarts - b[1].m_numStarts)[0]!
    Engine.G.TheLAN!.RequestMap(map, 8)
  }, players)
  // For more than eight there may be nothing to choose: src/net/runs.ts.
  if ((values.program || process.env.MACHINES) && !(await host.ask(() => Engine.G.TheLAN!.isHosted()))) await host.clicks('.shield input')
  if (values.watching) await host.ask(seconds => Engine.G.TheLAN!.RequestWatchDelay(seconds), Number(values.watching))
  await sleep(1500)
  return host
}
/** Computers in all places that are free. Else the last one of the guests would have won when the others are out. */
async function fill(host: Visitor): Promise<void> {
  if (await host.sees('.many')) await host.clicks('.many button', 'Medium')
  else await host.ask(() => { for (const { place, kind } of Engine.G.TheLAN!.getRoom()!.seats) if (kind === 'open') Engine.G.TheLAN!.RequestSlotState(place, Engine.SlotState.SLOT_EASY_AI) })
  await sleep(1500)
}
/** When all are ready. */
async function begin(host: Visitor, guests: readonly Visitor[]): Promise<void> {
  for (const guest of guests) await guest.presses(START)
  await host.until('the last one to be ready', async () => (await host.room()).people.every(({ place, isReady }) => isReady || place === 0))
  // The host is told why it does not begin yet, such as that somebody has only just come back and still looks up the map, and presses again.
  for (let times = 0; times < 10 && (await host.room()).phase === 'room'; times++) {
    await host.hears()
    await host.presses(START)
    await sleep(7000) // Up to eight count down first.
    const heard = await host.hears()
    if ((await host.room()).phase === 'room') host.say(`has pressed the button, and it does not begin: ${heard.join(' / ')}`)
  }
  await Promise.all([host, ...guests].map(async it => it.say(`plays after ${await it.until('the match', it.plays, 240)}`)))
}

async function someAreOut(browser: Browser): Promise<void> {
  const count = Math.max(3, Number(values.guests)), lost = Math.min(count, Math.max(3, Number(values.lost))), host = await makeRoom(browser, Number(values.players) || count + 3, false), { code } = await host.room(), guests: Visitor[] = []
  for (let i = 1; i <= count; i++) {
    const guest = await Visitor.open(browser, `guest ${i}`, code, i <= Number(values.draws))
    await guest.until('the room', guest.isInRoom)
    guests.push(guest)
  }
  await fill(host)
  await begin(host, guests)
  await sleep(8000)
  const PANEL = '.lasted', beaten = guests.slice(0, lost), beside = beaten.slice(0, -1), watcher = beaten.at(-1)!, [first, ...others] = beside as [Visitor, ...Visitor[]]
  if (values.beaten) await Promise.all(beaten.map(async guest => guest.say(`is beaten after ${await guest.until('the end of his army', guest.sellsAll, 60)}`)))
  else for (const guest of beaten) await guest.givesUp()
  for (const guest of beaten) guest.say(`is out, and reads after ${await guest.until('the line for whoever is out', () => guest.sees(PANEL), 60)}: ${await guest.reads(PANEL)}`)
  await sleep(1500)
  await first.shot('1-out')
  await watcher.clicks(`${PANEL} button`, 'Watch')
  if (values.engine === 'rust') watcher.say(`watches, and has the list after ${await watcher.until('the list beside the picture', () => watcher.sees('.armies header'), 20)}: ${await watcher.reads('.armies header')}`)
  for (const guest of beside) await guest.clicks(`${PANEL} button.main`)
  for (const guest of beside) guest.say(`is beside it after ${await guest.until('the room beside it', guest.isBeside)}`)
  await sleep(4000)
  await first.shot('2-beside')
  first.say(`reads: ${await first.reads('.aside')}`)
  const side = await first.room()
  for (const guest of beside) check((await guest.room()).code === side.code, 'they are not in the same room')
  check((await host.room()).beside === beside.length, 'the host does not see that they play beside')
  for (const guest of beside) guest.say(`plays beside it after ${await guest.until('the match beside it', guest.plays, 200)}`)
  await sleep(5000)
  await first.shot('3-plays')
  check(!values.beside || beside.length <= 8 || havePlayed.has('machine beside'), 'the second machine does not play their match')
  await host.ask(() => Engine.G.TheLAN!.RequestEnd())
  say('the large match is over')
  for (const guest of beside) {
    await guest.until('the word that it is over', () => guest.sees('.first'), 60)
    guest.say(`reads: ${await guest.reads('.first')}`)
  }
  await first.shot('4-over')
  for (const guest of others) check(await guest.plays(), 'somebody was taken out of his match')
  for (const it of [host, watcher, ...guests.slice(lost)]) {
    await it.presses(OK)
    await it.until('the room', it.isInFirst, 60)
  }
  await first.clicks('.first button')
  first.say(`is back after ${await first.until('the first room', first.isInFirst, 60)}`)
  // The last one of them wins there, but not where a machine plays: a computer leads the army of the one who has gone back, and the others leave in the middle.
  const isHosted = beside.length > 8
  if (!isHosted) for (const guest of others.slice(0, -1)) await guest.givesUp()
  for (const guest of others) {
    if (isHosted) {
      await guest.clicks('.first button')
      guest.say(`is back after ${await guest.until('the first room', guest.isInFirst, 60)}`)
      continue
    }
    await guest.presses(OK, 120)
    guest.say(`goes back by himself after ${await guest.until('the first room', guest.isInFirst, 90)}`)
  }
  await begin(host, guests)
  for (const [i, guest] of guests.entries()) check((await guest.army()).slot === i + 1, `${guest.name} has another place than before`)
}

async function manyAreOut(browser: Browser): Promise<void> {
  const people = Number(values.crowd), host = await makeRoom(browser, Number(values.players) || people + 1, false), { code } = await host.room()
  const crowd = spawn(process.execPath, [join(import.meta.dirname, 'crowd.ts'), `${address}${code}`, '--people', String(people), '--within', '30', '--out', values['out-of'], '--out-within', values['out-within'], '--minutes', '0', '--matches', '2'], { stdio: ['ignore', 'pipe', 'inherit'] })
  const isOver = new Promise(done => crowd.once('exit', done))
  createInterface(crowd.stdout!).on('line', line => say(`[crowd] ${line}`))
  await host.until('the last of them', async () => (await host.room()).people.length === people + 1)
  for (const match of [1, 2]) {
    await begin(host, [])
    if (match === 2) break
    let most = 0
    for (const end = performance.now() + Number(values.seconds) * 1000; performance.now() < end; await sleep(2000)) most = Math.max(most, (await host.room()).beside ?? 0)
    say(`so many played beside it at once: ${most}`)
    check(most === Number(values['out-of']), 'not all who are out have found a room beside it')
    if (values.beside) say(`the second machine ${havePlayed.has('machine beside') ? 'has played for more than eight of them' : 'was not needed: no eight of them waited at once'}`)
    await host.ask(() => Engine.G.TheLAN!.RequestEnd())
    await host.presses(OK, 90)
    await host.until('the room', host.isInFirst, 60)
    say(`behind it ${(await host.room()).beside} are still beside it`)
    await host.until('the last of them to be back', async () => { const { beside, people: all } = await host.room(); return beside === 0 && all.length === people + 1 }, 60)
  }
  await sleep(10_000)
  await host.ask(() => Engine.G.TheLAN!.RequestEnd())
  await Promise.race([isOver, sleep(60_000)])
  check(crowd.exitCode === 0, 'the crowd is still there')
}

async function aMapStopsAll(browser: Browser): Promise<void> {
  const host = await makeRoom(browser, 4, true), { code } = await host.room(), guests: Visitor[] = []
  for (let i = 1; i <= 2; i++) {
    const guest = await Visitor.open(browser, `guest ${i}`, code, false)
    await guest.until('the room', guest.isInRoom)
    guests.push(guest)
  }
  const all = [host, ...guests], isStopped = async (it: Visitor): Promise<boolean> => await it.isInRoom() && it.ask(() => { const { values, phase } = Engine.G.TheLAN!.getRoom()!; return values.has('stops') && phase === 'room' })
  for (const it of all) await it.stopsOnThisMap()
  for (const guest of guests) await guest.presses(START)
  await sleep(1500)
  await host.presses(START)
  for (const it of all) it.say(`is in the room again after ${await it.until('the room behind the match', () => isStopped(it), 240)}`)
  await sleep(3000)
  check((await host.room()).people.length === 3, 'somebody is not there any more')
  await host.shot('1-stopped')
  await host.hears()
  await host.presses(START)
  await sleep(1000)
  const said = (await host.hears()).join(' / ')
  host.say(`presses the button again, and reads: ${said}`)
  check(said.includes('has stopped the game twice') && (await host.room()).phase === 'room', 'it can begin once more')
  await host.ask(() => {
    const own = Engine.G.TheLAN!.GetMyGame().getMap(), [map] = [...Engine.G.TheMapCache!].find(([name, it]) => name !== own && it.m_isMultiplayer && it.m_isOfficial && it.m_numStarts === 4)!
    Engine.G.TheLAN!.RequestMap(map, 8)
  })
  await sleep(2000)
  await begin(host, guests)
}

async function somebodyComesLate(browser: Browser): Promise<void> {
  const host = await makeRoom(browser, Number(values.players) || 12, false), { code } = await host.room()
  const guest = await Visitor.open(browser, 'guest', code, false)
  await guest.until('the room', guest.isInRoom)
  await fill(host)
  await begin(host, [guest])
  await sleep(Number(values.seconds) * 1000)
  const comer = await Visitor.open(browser, 'the late one', code, true)
  comer.say(`reads after ${await comer.until('the question', () => comer.sees('.come'))}: ${await comer.reads('.come')}`)
  await comer.shot('1-late')
  await comer.clicks('.come button.main')
  comer.say(`has it after ${await comer.until('his army', comer.hasArmy)}: ${JSON.stringify(await comer.army())}`)
  const { slot } = await comer.army()
  check((await host.room()).people.some(({ place }) => place === slot), 'the others do not see him')
  await sleep(6000)
  await comer.shot('2-has')
  // All computers stand near their bases after a minute, so this one has not gone there by itself.
  const order = await comer.ask(() => {
    const { G, KindOfType, GameMessage_Type, Coord3D } = Engine, me = G.ThePlayerList!.getLocalPlayer()!
    for (let it = G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) {
      if (it.getControllingPlayer() !== me || !it.isMobile() || !it.isKindOf(KindOfType.KINDOF_INFANTRY) || it.isKindOf(KindOfType.KINDOF_HARVESTER)) continue
      const { x, y, z } = it.getPosition()!, chosen = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_CREATE_SELECTED_GROUP)
      chosen.appendBooleanArgument(true)
      chosen.appendObjectIDArgument(it.getID())
      G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_DO_MOVETO).appendLocationArgument(new Coord3D(x + 250, y + 250, z))
      return { id: it.getID() as number, x, y }
    }
    return null
  })
  if (order) comer.say(`gives an order, and it is followed after ${await comer.until('the one whom he has sent', () => comer.ask(({ id, x, y }) => { const at = Engine.G.TheGameLogic!.findObjectByID(id as never)?.getPosition(); return at != null && at.x - x > 60 && at.y - y > 60 }, order), 60)}`)
  await comer.loadsAgain()
  comer.say(`loads his page again, and has it after ${await comer.until('his army again', comer.hasArmy)}`)
  check((await comer.army()).slot === slot, 'he has another one')
  await host.ask(() => Engine.G.TheLAN!.RequestEnd())
  await comer.presses(OK, 90)
  await comer.until('the room', comer.isInFirst, 60)
  check((await comer.room()).me === slot, 'he has lost his slot')
}

const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] })
try {
  await (values.crowd ? manyAreOut(browser) : values.stops ? aMapStopsAll(browser) : values.late ? somebodyComesLate(browser) : someAreOut(browser))
  say('yes: all of it was as it should be')
} catch (error) {
  say(`NO: ${String(error).slice(0, 1000)}`)
  process.exitCode = 1
} finally {
  await browser.close()
  for (const machine of machines) machine.kill()
  server.close()
  for (const left of ['host-0', 'host-1', 'host-0-past', 'host-1-past', 'key']) rmSync(join(out, left), { recursive: true, force: true })
}
process.exit()
