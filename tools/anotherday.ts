/**
 * A battle that is saved and goes on another day, with real pages (docs/multiplayer.md, "Another day"): two people play, the host saves it by his button, and everything ends. Then there is another relay, another machine and new browsers. The host opens
 * the file, whoever comes has his army by his name, and a third one, who had played too, comes only when the match is on and is let in by the host.
 *
 *   node tools/anotherday.ts <folder of Zero Hour, with Generals in ZH_Generals> [--minutes 2] [--hosted] [--watch] [--older 60] [--program FILE] [--engine ts] [--pictures]
 *
 * --hosted    a machine plays the match for all (rust/host), which this builds, or FILE. Else each page works it out: with the engine in Rust where 'rust/x wasm web' has made it, or with --engine ts
 * --older N   without --hosted: between the two days 'rust/x run line' plays the battle on to its minute N, with computers in the place of all three, and that is what the second day goes on with: how long does it take with so much of it?
 * --open FILE in the place of the first day: one that was saved by this version
 * --watch     with --hosted: on the second day somebody watches too, a minute later than it happens
 * --pictures  draws, and keeps a picture of each place in --out .audit/anotherday
 */
import { type ChildProcess, spawn, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { parseArgs } from 'node:util'
import { withOurMaps } from '../judge/ourmaps.ts'
import { BEST } from '../src/browser/page/settings.ts'
import { type Battle, fromFile, toFile } from '../src/net/battle.ts'
import { joined, withLength } from '../src/net/bytes.ts'
import { anew, Pack } from '../src/net/pack.ts'
import { slotsIn } from '../src/net/protocol.ts'
import { makeEyes } from './eyes.ts'
import { serve } from './page.ts'
import { type Game, openGame } from './play.ts'
import { Robot } from './robot.ts'

const { values, positionals: [given] } = parseArgs({ allowPositionals: true, options: {
  minutes: { type: 'string', default: '2' }, hosted: { type: 'boolean', default: false }, watch: { type: 'boolean', default: false }, older: { type: 'string', default: '0' }, open: { type: 'string' }, program: { type: 'string' }, engine: { type: 'string', default: 'rust' }, pictures: { type: 'boolean', default: false }, out: { type: 'string', default: '.audit/anotherday' },
} })
if (!given) throw new Error('usage: node tools/anotherday.ts <folder of Zero Hour> [--minutes 2] [--hosted], see the head of this file')
const root = resolve(import.meta.dirname, '..'), folder = withOurMaps(given), generals = join(folder, 'ZH_Generals'), out = resolve(values.out), [width, height] = [800, 600], file = join(out, 'saved.generals')
rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })
const env = { ...process.env, ZEROHOUR: folder, GENERALS: existsSync(generals) ? generals : '', FAST: '1' }
const sleep = (milliseconds: number): Promise<void> => new Promise(done => setTimeout(done, milliseconds))
function build(): string {
  const built = spawnSync(join(root, 'rust/x'), ['run', 'host', 'where'], { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] })
  if (built.status !== 0) throw new Error('rust/host cannot be built')
  return built.stdout.trim().split('\n').at(-1)!
}
const program = values.hosted ? values.program ? resolve(values.program) : build() : ''

declare const Engine: typeof import('../src/engine/all.ts')
declare const eyes: import('./eyes.ts').Eyes

/** What somebody has, by his own page. */
interface Army { frame: number; money: number; things: number; buildings: number }
class Player {
  readonly game: Game
  readonly robot: Robot
  readonly name: string
  private hasEnough = false
  private playing: Promise<unknown> = Promise.resolve()
  constructor(game: Game, name: string) {
    this.game = game
    // Two cannot have the same mouse: he lets go of it when somebody else wants it.
    const check = async (): Promise<void> => { if (this.hasEnough) throw new Error('enough') }
    const ask: Game['ask'] = async (question: never, ...rest: never[]) => {
      await check()
      return (game.ask as (...words: never[]) => never)(question, ...rest)
    }
    this.robot = new Robot(Object.create(game, { check: { value: check }, ask: { value: ask } }) as Game)
    this.name = name
  }
  play(): void { this.playing = this.robot.play().catch(() => {}) }
  async letGo(): Promise<void> {
    this.hasEnough = true
    await this.playing
    this.hasEnough = false
  }
  async until(what: string, is: () => Promise<unknown>, seconds: number): Promise<void> {
    for (const end = performance.now() + seconds * 1000; !(await is().catch(() => false)); await sleep(200)) if (performance.now() > end) throw new Error(`${this.name}: ${what} does not come. He sees ${await this.game.ask(() => eyes.layouts().join()).catch(String)}, and the room is ${await this.game.ask(() => JSON.stringify([Engine.G.TheLAN?.m_lobby.room?.phase, Engine.G.TheLAN?.m_lobby.progress, Engine.G.TheLAN?.m_lobby.room?.held, Engine.G.TheLAN?.m_lobby.room?.me, Engine.G.TheLAN?.m_lobby.room?.seats.filter(({ kind }) => kind !== 'closed').map(({ place, kind, name, loaded, isHere, isLetGo }) => [place, kind, name, loaded, isHere, isLetGo])])).catch(String)}`)
  }
  async shot(name: string): Promise<void> {
    if (values.pictures) await this.game.shot(join(out, `${name}-${this.name}.png`)).catch(() => {})
  }
  async army(): Promise<Army> {
    const { frame, money, mine } = await this.game.ask(() => eyes.look())
    return { frame, money, things: mine.length, buildings: mine.filter(({ isBuilding }) => isBuilding).length }
  }
  async plays(): Promise<void> { await this.until('his army', async () => (await this.army()).things > 0, 180) }
  /** In the line that stands beside the window of the room, or over the picture. */
  reads(text: RegExp): Promise<void> { return this.until(`"${text.source}"`, () => this.game.page.getByText(text).first().isVisible(), 30) }
}

/** The same battle, as it is so many minutes after its beginning. `history`: what the page of one of them has of it up to the frame `until` (Game::history of rust/line). */
function older(saved: Battle, minutes: number, { history, until, players }: { history: string; until: number; players: readonly number[] }): Battle {
  const [first] = saved.states, frames = minutes * 1800, out = `${history}.state`, from = saved.mark.frame
  const play = (steps: number, ...words: string[]): number => {
    const { stdout, status } = spawnSync(join(root, 'rust/x'), ['run', 'line', 'again', history, `steps=${steps}`, 'threads=4', ...words], { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 1 << 28 })
    const line = stdout.split('\n').find(line => /^[0-9a-f]{8} behind frame/.test(line))
    if (status !== 0 || !line) throw new Error(`rust/line has ended with ${status}: ${stdout.slice(-500)}`)
    console.log(`[line] ${line}`)
    return parseInt(line, 16)
  }
  if (!first || play(from) !== first.state.sum) throw new Error('rust/line comes to another state than the pages')
  const sum = play(frames, `changes=${players.map(player => `take:${player}@${until + 30}:2`).join()}`, `state=${out}`), bytes = joined([first.bytes.subarray(0, 1 + first.bytes[0]!), readFileSync(out)]) // Before it stands what only the frames say of the players (src/rust/line.ts).
  // Frames in which nothing was ordered, but that the three are gone. Whoever has the state needs none of them.
  const slots = slotsIn(saved.room), pack = new Pack(slots), places = saved.people.map(({ place }) => place)
  const stream = joined([saved.stream, withLength(anew(null)), ...Array.from({ length: frames - from }, (_, i) => withLength(pack.write(i === 0 ? places.map(slot => ({ slot, change: 'computer' as const })) : [])))])
  return { ...saved, seconds: minutes * 60, stream, mark: { ...saved.mark, frame: frames, end: stream.length, isLetGo: places }, states: [{ state: { frame: frames, at: stream.length, sum, size: bytes.length, name: '' }, bytes }] }
}

/** One evening: its own relay, and its own machine. */
class Day {
  readonly players: Player[] = []
  private readonly number: number
  private machine: ChildProcess | null = null
  private served: Awaited<ReturnType<typeof serve>> | null = null
  constructor(number: number) { this.number = number }
  async begin(): Promise<void> {
    if (values.hosted) {
      const port = 8200 + Math.floor(Math.random() * 700), key = randomBytes(32).toString('hex'), keyFile = join(out, 'key')
      writeFileSync(keyFile, key)
      this.machine = spawn(program, ['stand', `port=${port}`, `key=${keyFile}`, `save=${join(out, `host-${this.number}`)}`], { cwd: root, env, stdio: ['ignore', 'pipe', 'inherit'] })
      createInterface(this.machine.stdout!).on('line', line => console.log(`[machine ${this.number}] ${line.slice(0, 200)}`))
      Object.assign(process.env, { MACHINES: `ws://127.0.0.1:${port}`, MACHINES_KEY: key })
    }
    this.served = await serve(0, resolve(folder))
  }
  get code(): Promise<string> { return this.players[0]!.game.ask(() => Engine.G.TheLAN!.m_lobby.room!.code) }
  async come(name: string): Promise<Player> {
    const { address, ticket } = this.served!, code = this.players.length > 0 ? await this.code : '', words = `?engine=${values.engine}`
    const game = await openGame(folder, { width, height, link: `${address}${code}${words}#${ticket}`, words: ['-noshellmap', '-quickstart'], settings: { ...BEST, graphics: 'original' }, isCardIdle: !values.pictures, onMessage: text => { if (/rror|another machine/.test(text)) console.log(`${name}: ${text.slice(0, 200)}`) } })
    const player = new Player(game, name)
    await player.until('the menu', () => game.ask(() => typeof Engine !== 'undefined' && (Engine.G.TheShell?.isShellActive() ?? false)), 180)
    await game.evaluate(`void (self.eyes = (${makeEyes})())`)
    if (code === '') await game.ask(() => Engine.enterRoom(''))
    await player.until('the room', () => game.ask(() => Engine.G.TheLAN!.m_lobby.room !== null && Engine.G.TheLAN!.hasSettings()), 60)
    await game.ask(name => Engine.G.TheLAN!.RequestNameChange(name), name)
    this.players.push(player)
    return player
  }
  async end(): Promise<void> {
    await Promise.all(this.players.map(({ game }) => game.close().catch(() => {})))
    this.machine?.kill('SIGKILL')
    this.served?.server.close()
  }
}
const say = (text: string): void => console.log(text)
const days = [new Day(1), new Day(2)], minutes = Number(values.older)
/** Gives at which second it was saved, and what each had then. */
async function playFirst(first: Day): Promise<{ seconds: number; then: Army[] }> {
  await first.begin()
  const fred = await first.come('Fred')
  await fred.until('a map for three', () => fred.game.ask(() => {
    const four = [...Engine.G.TheMapCache!].find(([, { m_numPlayers, m_isMultiplayer }]) => m_isMultiplayer && m_numPlayers === 4)
    if (four) Engine.G.TheLAN!.RequestMap(four[0])
    return four !== undefined
  }), 30)
  const people = [fred, await first.come('Ann'), await first.come('Bob')]
  if (values.hosted) {
    await fred.game.page.locator('.shield input').click({ timeout: 20_000 })
    await fred.until('Anti-maphack', () => fred.game.ask(() => Engine.G.TheLAN!.isHosted()), 20)
  }
  await Promise.all(people.map((player, i) => player.robot.sit(i + 2, people.length)))
  say(`first day: the match runs, ${values.hosted ? 'played by a machine' : `by ${await fred.game.ask(() => Engine.PlayedBy.engine) || 'the engine in TypeScript'}`}`)
  for (const player of people) player.play()
  const { page } = fred.game, save = page.getByRole('button', { name: 'Save this battle' })
  /** What each has had, every two seconds. */
  const had = people.map((): Army[] => [])
  for (const end = performance.now() + Number(values.minutes) * 60_000; performance.now() < end; await sleep(2000)) await Promise.all(people.map(async (player, i) => had[i]!.push(await player.army())))
  await Promise.all(people.map(player => player.letGo()))
  for (let tries = 0; tries < 6 && !(await save.isVisible()); ++tries) await fred.robot.openMenu()
  await Promise.all(people.map(async (player, i) => had[i]!.push(await player.army())))
  const coming = page.waitForEvent('download', { timeout: 60_000 })
  await fred.shot('1-before')
  await save.click({ timeout: 20_000 })
  const download = await coming
  await download.saveAs(file)
  const given = fromFile(readFileSync(file))
  if (typeof given === 'string') throw new Error(`the file is ${given}`)
  let saved = given
  // Where a machine plays it is this moment, and else the last full minute.
  const then = had.map(all => all.reduce((best, army) => Math.abs(army.frame - saved.seconds * 30) < Math.abs(best.frame - saved.seconds * 30) ? army : best))
  say(`first day: saved as ${download.suggestedFilename()}, ${(statSync(file).size / 1000).toFixed(0)} KB, at second ${saved.seconds}, with ${saved.states.length} states. Then ${then.map((army, i) => `${people[i]!.name} had ${JSON.stringify(army)}`).join(', ')}`)
  if (minutes > 0) {
    const history = join(out, 'history.game')
    writeFileSync(history, Buffer.from(await fred.game.evaluate<string>('(() => { let text = ""; for (const byte of rust.history()) text += String.fromCharCode(byte); return btoa(text) })()'), 'base64'))
    const more = await fred.game.ask(() => ({ until: Engine.G.TheNetwork!.getLastFrame(), players: [0, 1, 2].map(slot => Engine.G.ThePlayerList!.findPlayerWithNameKey(Engine.NAMEKEY(`player${slot}`))!.getPlayerIndex()) }))
    await first.end()
    saved = older(saved, minutes, { history, ...more })
    writeFileSync(file, toFile(saved))
    say(`between the days: played on to minute ${minutes}, and the file has ${(statSync(file).size / 1000).toFixed(0)} KB, ${(saved.states[0]!.bytes.length / 1000).toFixed(0)} of them the state`)
  }
  await first.end()
  return { seconds: saved.seconds, then }
}
function readOnly(given: string): { seconds: number; then: Army[] } {
  const saved = fromFile(readFileSync(given))
  if (typeof saved === 'string') throw new Error(`${given} is ${saved}`)
  copyFileSync(given, file)
  return { seconds: saved.seconds, then: [] }
}
try {
  const [first, second] = days as [Day, Day], { seconds, then } = values.open ? readOnly(values.open) : await playFirst(first)
  await second.begin()
  // The guest is there before the host has opened the file.
  const host = await second.come('Fred')
  const open = host.game.page.getByRole('button', { name: 'Go on with a saved battle' }), chooser = host.game.page.waitForEvent('filechooser', { timeout: 60_000 })
  if (!(await open.isVisible())) await host.game.page.locator('.fold summary').click()
  await open.click({ timeout: 20_000 })
  await (await chooser).setFiles(file)
  await host.reads(/A saved battle goes on from \d+:\d\d/)
  // The field with his name in the window may have said the old one once more when he clicked elsewhere. He writes it again, and has his place.
  if (!await host.game.ask(() => Engine.G.TheLAN!.m_lobby.room!.me < 8)) await host.game.ask(() => Engine.G.TheLAN!.RequestNameChange('Fred'))
  const ann = await second.come('Ann')
  await host.reads(/Not here: Bob\. A computer plays/)
  if (values.watch) await host.game.ask(() => Engine.G.TheLAN!.RequestWatchDelay(60))
  const zed = values.watch ? await second.come('Zed') : null
  await host.shot('2-room')
  for (const player of [ann, host]) {
    await player.until('that he sits', () => player.game.ask(() => Engine.G.TheLAN!.m_lobby.room!.me < 8), 30)
    await player.robot.press('LanGameOptionsMenu.wnd:ButtonStart', 20)
    await sleep(2000)
  }
  const began = performance.now()
  const shows = setInterval(() => void Promise.all([host, ann].map(async player => say(`  ${((performance.now() - began) / 1000).toFixed(0)} s, ${player.name}: ${await player.game.ask(() => JSON.stringify(Engine.G.TheLAN?.m_lobby.progress)).catch(String)}`))), 10_000)
  await Promise.all([host, ann].map(async player => {
    await player.plays()
    // A page that works the match out begins it, and then takes the state of then.
    if (!values.hosted) await player.until('the moment of then', async () => (await player.army()).frame > seconds * 30, 240)
  }))
  clearInterval(shows)
  const after = await Promise.all([host.army(), ann.army()])
  say(`second day: the match runs after ${((performance.now() - began) / 1000).toFixed(0)} s. ${after.map((army, i) => `${[host, ann][i]!.name} ${JSON.stringify(army)}`).join(', ')}`)
  await host.shot('3-goes-on')
  // With computers in their place nobody knows what they should have.
  for (const [i, army] of then.length === 0 || minutes > 0 ? [] : after.entries()) {
    const before = then[i]!
    if (Math.abs(army.buildings - before.buildings) > 2 || Math.abs(army.things - before.things) > 4 || Math.abs(army.money - before.money) > 2000) throw new Error(`${[host, ann][i]!.name} has another army than on the first day`)
  }
  // Bob comes late. He is not known here, and the host lets him in.
  const code = await second.code, token = randomBytes(16), { address } = days[1]!['served']!
  const ask = async (): Promise<string> => (await fetch(new URL(`/${code.slice(0, 2)}/room/${code}`, address), { headers: { seat: token.toString('hex'), name: 'Bob' } })).text()
  if (await ask() !== 'asked') throw new Error(`Bob asks, and hears ${await ask()}`)
  await host.game.page.getByRole('button', { name: 'Yes, that is Bob' }).click({ timeout: 20_000 })
  await host.shot('4-after-bob')
  for (let tries = 0; await ask() !== 'yes'; ++tries, await sleep(500)) if (tries > 20) throw new Error('Bob is not let in')
  say('second day: Bob has his place')
  await sleep(10_000)
  const last = await Promise.all([host.army(), ann.army()])
  if (last.some(({ frame }, i) => frame < after[i]!.frame + 150)) throw new Error('the clock stands')
  if (zed) {
    const sees = (): Promise<[number, number]> => zed.game.evaluate<[number, number]>('[guest?.letters?.ran ?? 0, guest?.twins?.count ?? 0]')
    await zed.until('the battle a minute later', async () => (await sees())[0] > 60, 150)
    const [ran, things] = await sees()
    await sleep(5000)
    const [later] = await sees()
    if (things < 10 || later < ran + 60) throw new Error(`Zed sees ${things} things, and his picture goes from ${ran} to ${later}`)
    say(`second day: Zed watches a minute later, and sees ${things} things`)
  }
  say('yes: the battle went on another day, each with his own army')
} catch (error) {
  console.log(`NO: ${String(error)}`)
  process.exitCode = 1
  for (const player of days.flatMap(({ players }) => players)) await player.shot('stuck')
} finally {
  await Promise.all(days.map(day => day.end().catch(() => {})))
}
process.exit()
