/**
 * Two people in a room with Anti-maphack, with the page, the relay and the machine that plays (docs/hosted.md): they choose armies, play, one gives up, both see the score, and the next match begins in the same room. Robots do all of it with mouse and keys.
 *
 *   node tools/hostedroom.ts <folder of Zero Hour, with Generals in ZH_Generals> [--matches 2] [--minutes 2]
 *
 * --twins          the page comes from two relays that stand by for each other, as players get it from a service (tools/relay/twin.ts). The first one is killed in the middle of the first match and stays dead: the match goes on,
 *                  the guest loads his page again, and the next one is played at the second relay. Is there a machine for it, 'rust/x wasm web' has to have made the engine before
 * --named          the same, and the page comes by a name, from a web server that only leads to the first relay (--own in tools/relay.ts). It is that server which is killed: nobody may notice, and the guest loads his page again all the same
 * --page           no machine is there, and the page of the host plays the match for both (src/host/machine.ts), after 'rust/x wasm hostpage'
 * --each           each of the two pages works the match out itself, as is usual in a room for two
 * --original       by the original's rules
 * --one            with ONE_RUNS (src/net/runs.ts) as the lead will turn it on: the room says who runs the game. For more than eight, who do not choose it, there is tools/evening.ts
 * --over           each page works the match out, as usual, and while it runs one bit of the guest's game is turned twice (src/net/goesover.ts): the second time the match goes over to the machine, and is played there to its end. It says how long
 *                  each page had nothing new to show. 'rust/x wasm web' has to have made the engine before
 * --computers N    so many hard computers play too, on the first map with starts for eight: then it is a war into which --over falls
 * --dies           two machines stand by for each other. In the middle of the first match both ask for a pause, and in it the one that plays is killed: the match goes on at the other one, nobody reads that it is paused, and the orders of both count
 * --buttons        a match before the others, in which the host does with his own buttons what he can do: 'Back to 1:00' when there is such a state, and 'End match' a while later
 * --at https://A   at the address of an evening that stands already (tools/evening-side.ts), with its relays and machines. The pages get the game as guests do, who choose its folder
 * --pass WORD      with --at: that with which the host gets a machine for his room there. Only he has it
 * --browser WORDS  more words for Chromium
 * --crowd N        so many more come who have no page (tools/crowd.ts), on the first map with starts for eight. Who finds no seat watches. What they have met with is told at the end
 * --pulse FILE     five times a second a line with how far each page is, its newest letter and what stands at its upper edge, for tools/side/breaks.ts
 * --program FILE   the host, built before. Without it this builds it
 * --pictures       draws, and keeps a picture of each place in --out .audit/hostedroom. Without it nothing is drawn
 */
import { type ChildProcess, spawn, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { appendFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { connect, createServer, type Socket } from 'node:net'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { parseArgs } from 'node:util'
import { withOurMaps } from '../judge/ourmaps.ts'
import { findGames } from '../src/browser/page/folders.ts'
import { BEST } from '../src/browser/page/settings.ts'
import type { MatchFile } from '../src/net/record.ts'
import { makeEyes } from './eyes.ts'
import { shareFiles } from './host/files.ts'
import { filesIn, serve, writeDist } from './page.ts'
import { type Game, openGame } from './play.ts'
import { Robot } from './robot.ts'

const { values, positionals: [given] } = parseArgs({ allowPositionals: true, options: {
  computers: { type: 'string', default: '0' }, page: { type: 'boolean', default: false }, each: { type: 'boolean', default: false }, dies: { type: 'boolean', default: false }, matches: { type: 'string', default: '2' }, minutes: { type: 'string', default: '2' }, program: { type: 'string' }, pictures: { type: 'boolean', default: false }, twins: { type: 'boolean', default: false }, one: { type: 'boolean', default: false }, over: { type: 'boolean', default: false }, named: { type: 'boolean', default: false }, original: { type: 'boolean', default: false }, buttons: { type: 'boolean', default: false }, size: { type: 'string', default: '1024x768' }, at: { type: 'string', default: '' }, pass: { type: 'string', default: '' }, browser: { type: 'string', default: '' }, pulse: { type: 'string', default: '' }, crowd: { type: 'string', default: '0' }, out: { type: 'string', default: '.audit/hostedroom' },
} })
if (!given) throw new Error('usage: node tools/hostedroom.ts <folder of Zero Hour> [--matches 2] [--minutes 2], see the head of this file')
const { at } = values, root = resolve(import.meta.dirname, '..'), folder = at ? resolve(given) : withOurMaps(given), generals = join(folder, 'ZH_Generals'), out = resolve(values.out), [width, height] = values.size.split('x').map(Number) as [number, number]
mkdirSync(out, { recursive: true })
const env = { ...process.env, ZEROHOUR: folder, GENERALS: existsSync(generals) ? generals : '', FAST: '1' }
const sleep = (milliseconds: number): Promise<void> => new Promise(done => setTimeout(done, milliseconds))

function build(): string {
  const built = spawnSync(join(root, 'rust/x'), ['run', 'host', 'where'], { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] })
  if (built.status !== 0) throw new Error('rust/host cannot be built')
  return built.stdout.trim().split('\n').at(-1)!
}
const program = at || values.page ? '' : values.program ? resolve(values.program) : build(), port = 8200 + Math.floor(Math.random() * 700), key = randomBytes(32).toString('hex')
writeFileSync(join(out, 'key'), key)
const saidByHost: string[] = []
function startHost(which: number): ChildProcess {
  const other = values.dies ? [`other=127.0.0.1:${port + 1 - which}`] : [], host = spawn(program, ['stand', `port=${port + which}`, `key=${join(out, 'key')}`, `save=${join(out, `host-${port}-${which}`)}`, ...other], { cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'] })
  for (const stream of [host.stdout!, host.stderr!]) createInterface(stream).on('line', line => {
    saidByHost.push(line)
    console.log(`[host${values.dies ? ` ${which + 1}` : ''}] ${line}`)
  })
  return host
}
const hosts = at || values.page ? [] : values.dies ? [startHost(0), startHost(1)] : [startHost(0)]

declare const Engine: typeof import('../src/engine/all.ts')
declare const eyes: import('./eyes.ts').Eyes
declare const guest: import('../src/guest/match.ts').GuestMatch | null

class Player {
  readonly game: Game
  readonly robot: Robot
  readonly name: string
  constructor(game: Game, name: string) {
    this.game = game
    this.robot = new Robot(game)
    this.name = name
  }
  say(text: string): void { console.log(`${this.name}: ${text}`) }
  async until(what: string, is: () => Promise<unknown>, seconds: number): Promise<void> {
    for (const end = performance.now() + seconds * 1000; !(await is().catch(() => false)); await sleep(200)) if (performance.now() > end) throw new Error(`${this.name}: ${what} does not come. He sees ${JSON.stringify(await this.game.ask(() => ({ windows: eyes.layouts(), frame: Engine.G.TheGameLogic!.getFrame(), ends: Engine.G.TheScriptEngine!.m_endGameTimer, letters: guest?.letters && { ran: guest.letters.ran, newest: guest.letters.newest, isOver: guest.letters.isOver } })).catch(String))}`)
  }
  async shot(name: string): Promise<void> {
    if (values.pictures) await this.game.shot(join(out, `${name}-${this.name}.png`)).catch(() => {})
  }
  /** From the room to the end of a match. `givesUp`: he does, after the minutes, which begin behind `before`. */
  async play(match: number, army: number, givesUp: boolean, runs = (): void => {}, before: Promise<void> | null = null): Promise<void> {
    const { game, robot } = this
    await robot.sit(army, Math.min(8, 2 + Number(values.crowd)))
    const isShown = values.over || values.each ? await game.ask(() => Engine.PlayedBy.engine !== '' && Engine.G.TheGameEngine!.m_logicElsewhere !== null) : await game.evaluate('guest !== null && guest.twins.count > 0')
    this.say(`match ${match} runs, ${isShown ? values.over || values.each ? 'and each page works it out' : 'and a machine plays it' : 'AND NOT AS IT SHOULD'}`)
    if (!isShown) process.exitCode = 1
    runs()
    await this.shot(`${match}-begins`)
    let isOver = false
    const end = robot.play().then(({ how, frame }) => {
      isOver = true
      this.say(`${how} at frame ${frame}`)
    })
    if (givesUp) {
      await before
      await Promise.race([end, sleep(Number(values.minutes) * 60_000)])
      if (!isOver) {
        // As somebody does it who has had enough, and in the middle of what the robot does: it plays with the same mouse until it sees that it has lost.
        await this.shot(`${match}-middle`)
        await game.ask(() => Engine.G.TheMessageStream!.appendMessage_GameMessage_Type(Engine.GameMessage_Type.MSG_SELF_DESTRUCT).appendBooleanArgument(true))
        this.say('gives up')
      }
    }
    await end.catch(error => this.say(String(error)))
    await this.until('the score', () => robot.shows('ScoreScreen.wnd:ButtonOk'), 60)
    await sleep(2000)
    await this.shot(`${match}-score`)
    await robot.checkTexts()
    await robot.press('ScoreScreen.wnd:ButtonOk', 20)
  }
}
/** A bit of the guest's game is another one than the host's, twice, and from then on both only show what the machine says. */
async function goesOver(players: readonly Player[]): Promise<void> {
  const [, second] = players as [Player, Player]
  // What each page shows: how far its game is, and by whom, five times as often as a picture stands.
  for (const { game } of players) await game.evaluate(`void (globalThis.seen = [], setInterval(() => {
    seen.push([performance.now(), self.guest?.letters?.ran > 0 ? 1 : 0, Engine.G.TheGameLogic.getFrame()])
  }, 10))`)
  // Not each bit counts: what is written anew in the next step nobody ever finds.
  let seed = 7
  const spoil = async (): Promise<void> => {
    for (const before = partings; partings === before; seed += 2) {
      if (seed > 60) throw new Error('no bit is noticed')
      second.say(`another bit: ${await second.game.ask(seed => (self as unknown as { rust: { spoil(seed: number): string } }).rust.spoil(seed), seed)}`)
      for (const until = performance.now() + 15_000; partings === before && performance.now() < until;) await sleep(100)
    }
  }
  await sleep(Number(values.minutes) * 60_000)
  await spoil()
  await sleep(20_000)
  if (await second.game.evaluate('self.guest != null')) throw new Error('it went over the first time')
  second.say('has healed once')
  await spoil()
  const many = await Promise.all(players.map(({ game }) => game.ask(() => {
    let count = 0
    for (let object = Engine.G.TheGameLogic!.getFirstObject(); object; object = object.getNextObject()) count++
    return count
  })))
  console.log(`so many things are on the pages when it goes over: ${many.join(' and ')}`)
  for (const player of players) await player.until('the first frame that the machine says', () => player.game.evaluate('self.guest?.letters?.ran > 30'), 90)
  for (const { game, name } of players) {
    const seen = await game.evaluate<[number, number, number][]>('seen'), at = seen.findIndex(([, by]) => by === 1), from = seen.findLastIndex(([,, frame], i) => i < at && frame !== seen[at - 1]![2]) + 1
    const news = seen.filter(([,, frame], i) => i === 0 || frame !== seen[i - 1]![2]).map(([time]) => time), [longest] = news.slice(1).map((time, i) => time - news[i]!).sort((a, b) => b - a)
    console.log(`${name}: nothing new for ${Math.round(seen[at]![0] - seen[from]![0])} ms when it went over, and ${Math.round(longest!)} ms at the longest in all`)
  }
}
/** The one that plays is killed while the match is paused. */
async function dies(players: readonly Player[]): Promise<void> {
  await sleep(Number(values.minutes) * 30_000)
  for (const { game } of players) await game.evaluate('guest.line.askPause(true)')
  for (const player of players) await player.until('the pause', () => player.game.evaluate("guest.line.stands?.why === 'pause'"), 10)
  // What somebody orders in a pause has come, and is told him to have come, before a step has run.
  for (const { game } of players) await game.ask(() => Engine.G.TheMessageStream!.appendMessage_GameMessage_Type(Engine.GameMessage_Type.MSG_DO_STOP))
  await sleep(2000)
  const which = saidByHost.filter(line => line.startsWith('follows match')).length, leads = (await Promise.all([0, 1].map(async i => (await fetch(`http://127.0.0.1:${port + i}/health`)).ok))).indexOf(true), from = performance.now()
  if (which === 0 || leads < 0) throw new Error('the second machine does not stand by')
  hosts[leads]!.kill('SIGKILL')
  for (const player of players) await player.until('the match at the other machine', () => player.game.evaluate('guest.line.stands === null && !guest.hosted.isLost'), 20)
  console.log(`the machine that played is dead, and both go on at the other one after ${((performance.now() - from) / 1000).toFixed(1)} s`)
  hosts[leads] = startHost(leads)
}
interface Served { address: string; ticket: string; kill(): void; end(): void }
/** A web server that leads everybody on to this port, and how it dies. */
async function leadTo(to: number, port: number): Promise<() => void> {
  const lines = new Set<Socket>(), server = createServer(line => {
    const on = connect(to, '127.0.0.1')
    for (const [one, other] of [[line, on], [on, line]] as const) lines.add(one.on('error', () => {}).on('close', () => other.destroy()))
    line.pipe(on).pipe(line)
  }).listen(port, '127.0.0.1')
  await once(server, 'listening')
  return () => {
    server.close()
    for (const line of lines) line.destroy()
  }
}
/** The page as players get it, from two relays. The second one has another origin, as in life, and the first one too where the page comes by a name. */
async function serveByTwins(): Promise<Served> {
  const dist = join(out, 'page'), ports = [port + 1000, port + 1001], name = values.named ? `http://localhost:${port + 1002}` : '', [first, second] = [`http://${name ? '127.0.0.1' : 'localhost'}:${ports[0]}`, `http://127.0.0.1:${ports[1]}`]
  await writeDist(dist, true)
  const share = await shareFiles(findGames(filesIn(resolve(folder))), name || first), named = (own: string): string[] => (name ? [`own=${own}`, `name=${name}`] : [])
  const start = async (which: number, ...words: string[]): Promise<ChildProcess> => {
    const relay = spawn(process.execPath, [join(root, 'tools/evening/rooms.ts'), dist, String(ports[which]), join(out, `rooms-${which}-${port}`), `ws://127.0.0.1:${port}`, join(out, 'key'), ...words], { stdio: ['ignore', 'pipe', 'inherit'] })
    createInterface(relay.stdout!).on('line', line => console.log(`[relay ${which + 1}] ${line}`))
    await once(relay.stdout!, 'data')
    return relay
  }
  const two = await start(1, `first=${first}`, ...named(second)), one = await start(0, `second=${second}`, `files=${share.address}`, ...named(first)), killName = name ? await leadTo(ports[0]!, port + 1002) : null
  return { address: `${name || first}/`, ticket: share.ticket(true), kill: killName ?? (() => void one.kill('SIGKILL')), end: () => void (one.kill('SIGKILL'), two.kill('SIGKILL'), share.close()) }
}
async function serveHere(): Promise<Served> {
  const { address, ticket, server } = await serve(0, resolve(folder))
  return { address, ticket, kill() {}, end: () => void server.close() }
}
/** At the address of the evening. */
const servedThere = (): Served => ({ address: new URL('/', at).href, ticket: '', kill() {}, end() {} })
values.twins ||= values.named
Object.assign(process.env, values.page ? { ONE_RUNS: '1' } : { MACHINES: [port, ...(values.dies ? [port + 1] : [])].map(port => `ws://127.0.0.1:${port}`).join('+'), MACHINES_KEY: key, ...((values.one || values.over) && { ONE_RUNS: '1' }) })
const { address, ticket, kill, end } = at ? servedThere() : values.twins ? await serveByTwins() : await serveHere()
const players: Player[] = []
/** So often a page has said that it had parted from the others. */
let partings = 0
/** So often the page that plays a match along has come to something else than the one that leads. */
let parted = 0
try {
  for (const name of ['host', 'guest']) {
    const code = players[0] ? await players[0].game.ask(() => Engine.G.TheLAN!.m_lobby.room!.code) : ''
    const game = await openGame(folder, { width, height, link: `${address}${code}#${ticket || (values.pass && !players[0] ? `pass=${values.pass}` : '')}`, words: ['-noshellmap', '-quickstart'], settings: { ...BEST, graphics: 'original' }, isCardIdle: !values.pictures, rust: values.over ? '1' : undefined, isByHand: values.twins || at !== '', browserWords: values.browser.split(' ').filter(Boolean), onMessage: text => { if (/another state than the one that leads/.test(text)) ++parted; if (/This machine had parted/.test(text)) ++partings; if (!/swiftshader|GPU stall/i.test(text)) console.log(`[${name}'s page] ${text.slice(0, 600)}`) } })
    const player = new Player(game, name)
    await player.until('the menu', () => game.ask(() => typeof Engine !== 'undefined' && (Engine.G.TheShell?.isShellActive() ?? false)), 120)
    await game.evaluate(`void (self.eyes = (${makeEyes})())`)
    await game.page.mouse.move(width / 2, height / 2)
    if (!players[0]) await game.ask(() => Engine.enterRoom(''))
    await player.until('the room', () => game.ask(() => Engine.G.TheLAN!.m_lobby.room !== null && Engine.G.TheLAN!.hasSettings()), 60)
    await game.page.evaluate(() => {
      // All that has stood at the upper edge, without its seconds.
      const read = new Set<string>(), look = (): void => {
        const line = document.querySelector<HTMLElement>('.gone:not([hidden])')
        if (line) read.add(line.innerText.replace(/\d+:\d\d/g, 'M:SS'))
      }
      Object.assign(window, { read })
      new MutationObserver(look).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true })
    })
    players.push(player)
    if (values.pulse) void (async () => {
      for (;; await sleep(200)) {
        const [[ran, heard], edge] = await Promise.all([game.evaluate<[number, number]>('[guest?.letters?.ran ?? 0, guest?.letters?.newest ?? 0]'), game.page.evaluate(() => document.querySelector<HTMLElement>('.gone:not([hidden])')?.innerText ?? '')]).catch(() => [[0, 0], ''] as const)
        appendFileSync(values.pulse, `${JSON.stringify({ at: Date.now(), name, ran, heard, edge })}\n`)
      }
    })()
  }
  if (Number(values.crowd) > 0) {
    await players[0]!.game.ask(() => Engine.G.TheLAN!.RequestMap([...Engine.G.TheMapCache!].find(([, { m_numPlayers, m_isMultiplayer }]) => m_isMultiplayer && m_numPlayers === 8)![0]))
    const crowd = spawn(process.execPath, [join(root, 'tools/crowd.ts'), `${address}${await players[0]!.game.ask(() => Engine.G.TheLAN!.m_lobby.room!.code)}`, '--people', values.crowd, '--within', '10', '--minutes', values.minutes, '--matches', values.matches], { stdio: ['ignore', 'pipe', 'inherit'] })
    createInterface(crowd.stdout!).on('line', line => console.log(`[the others] ${line}`))
    process.on('exit', () => crowd.kill())
  }
  const [first, second] = players as [Player, Player], box = first.game.page.locator('.shield input')
  // It shows what the room says, so it is ticked only when the relay has answered, and that may take a moment.
  for (let tries = 0; !values.over && !values.each && !(await first.game.ask(() => Engine.G.TheLAN!.isHosted())); ++tries) {
    if (tries > 4) throw new Error('the box Anti-maphack does not stay ticked')
    await box.click({ timeout: 20_000 })
    await sleep(4000)
  }
  if (!values.over && !values.each) await second.until('the word that a machine plays', () => second.game.ask(() => Engine.G.TheLAN!.isHosted()), 20)
  if (values.over || values.each) await first.game.ask(() => Engine.G.TheLAN!.RequestGameSetting('rules', Engine.RULES_LARGE_BATTLES))
  else if (!values.one) console.log('the box Anti-maphack is ticked, and both see it')
  else for (const player of players) {
    const { game, name } = player
    const line = await game.page.locator('.shield').innerText()
    console.log(`${name} reads: ${line.replaceAll('\n', ' / ')}`)
    await player.shot('room')
    if (!line.startsWith('Runs on ')) process.exitCode = 1
  }
  if (values.original) await first.game.ask(() => Engine.G.TheLAN!.RequestGameSetting('rules', Engine.RULES_ORIGINAL))
  if (Number(values.computers) > 0) {
    await first.game.ask(() => Engine.G.TheLAN!.RequestMap([...Engine.G.TheMapCache!].find(([, { m_numPlayers, m_isMultiplayer }]) => m_isMultiplayer && m_numPlayers === 8)![0]))
    await sleep(3000)
    await first.game.ask(count => {
      const lan = Engine.G.TheLAN!
      lan.RequestFill('computer', 'hard')
      for (let slot = 2 + count; slot < 8; slot++) lan.m_lobby.tell({ kind: 'slot', slot, becomes: 'closed' })
    }, Number(values.computers))
    await sleep(3000)
    console.log(`in the room: ${await first.game.ask(() => Engine.G.TheLAN!.m_lobby.room!.seats.filter(({ place }) => place < 8).map(({ kind, values }) => `${kind} ${values.get('level') ?? ''}`.trim()).join(', '))}`)
  }
  if (values.buttons) {
    await Promise.all([first.robot.sit(1, 2), second.robot.sit(2, 2)])
    const { page } = first.game
    /** In the Escape menu, and then he is asked whether he is sure. */
    const press = async (name: RegExp): Promise<void> => {
      const button = page.getByRole('button', { name })
      // The key that opens it closes it too.
      for (let tries = 0; tries < 4 && !(await button.isVisible()); ++tries) await first.robot.openMenu()
      await button.click({ timeout: 10_000 })
      await page.getByRole('button', { name: /Sure/ }).click({ timeout: 10_000 })
      await first.robot.press('QuitMenu.wnd:ButtonReturn', 10).catch(() => {}) // It may have gone by itself.
    }
    await first.until('a minute to which he could go back', () => page.evaluate(() => [...document.querySelectorAll('button')].some(({ textContent }) => /^Back to \d/.test(textContent ?? ''))), 180)
    const before = await Promise.all(players.map(({ game }) => game.evaluate('guest.letters.before + guest.letters.ran')))
    await press(/^Back to/)
    await first.until('the word of the machine that it has gone back', async () => saidByHost.some(line => /goes back to second 60/.test(line)), 20)
    for (const [i, player] of players.entries()) await player.until('the earlier moment', async () => Number(await player.game.evaluate('guest.letters.before + guest.letters.ran')) < Number(before[i]) - 300, 30)
    console.log('the host has gone back to 1:00 by his button, and both pages are there')
    await sleep(15_000)
    await press(/^End match/)
    for (const player of players) {
      await player.until('the score', () => player.robot.shows('ScoreScreen.wnd:ButtonOk'), 60)
      await player.shot('ended-by-the-host')
      await sleep(1000)
      await player.robot.press('ScoreScreen.wnd:ButtonOk', 20)
    }
    console.log('the host has ended the match by his button, and both have seen the score')
  }
  for (let match = 1; match <= Number(values.matches); match++) {
    const runs = (): void => void (match === 1 && values.twins && setTimeout(() => {
      kill()
      console.log(values.named ? 'the server of the name is dead' : 'the first relay is dead')
    }, Number(values.minutes) * 30_000))
    let begun = (): void => {}
    const hasBegun = new Promise<void>(done => (begun = done)), over = match > 1 ? null : values.over ? hasBegun.then(() => goesOver(players)) : values.dies ? hasBegun.then(() => dies(players)) : null
    const plays = Promise.all([first.play(match, 1 + match, false, () => void (runs(), begun())), second.play(match, 2 + match, true, () => {}, over), over])
    if (Number(values.computers) > 0 && values.over) {
      // The computers fight on for an hour after both have lost. What counts is that it goes on.
      plays.catch(() => {})
      await over
      const ran = (): Promise<number[]> => Promise.all(players.map(({ game }) => game.evaluate<number>('guest.letters.ran'))), before = await ran()
      await sleep(60_000)
      const frames = (await ran()).map((now, i) => now - before[i]!)
      console.log(`${frames.every(count => count > 1500) ? 'yes' : 'NO'}: in the minute behind it the pages have shown ${frames.join(' and ')} frames`)
      for (const host of hosts) host.kill()
      process.exit(frames.every(count => count > 1500) ? 0 : 1)
    }
    await plays
    for (const player of players) for (const [what, { count, first }] of player.robot.faults) player.say(`${count} times: ${what} (first: ${first})`)
  }
  if (values.twins) {
    for (const { game, name } of players) if (!(await game.page.getByText('New guests need another link').isVisible()) === (name === 'host' && !values.named)) throw new Error(`${name}: who reads that there is another link?`)
    const { page } = second.game, isThere = (): Promise<boolean> => first.game.ask(() => Engine.G.TheLAN!.m_lobby.room!.seats[1]!.isHere)
    await page.reload()
    await first.until('the guest gone', async () => !(await isThere()), 20)
    await page.locator('#play').click({ timeout: 10_000 }).catch(() => {}) // Mostly he is on his way by himself.
    await first.until('the guest back', isThere, 120)
    console.log('the guest has loaded his page again from a dead address, and is back in his place')
  }
  // What the host can save of his evening: each match once, won by who did not give up.
  const resultsOf = ({ game }: Player): Promise<MatchFile[]> => game.page.evaluate(() => JSON.parse(localStorage.getItem('results') ?? '[]') as MatchFile[])
  const played = Number(values.matches) + Number(values.buttons)
  await first.until(`a result of each of ${played} matches`, async () => (await resultsOf(first)).length >= played, 60)
  for (const { number, map, seconds, ended, players, saidBy, recording } of await resultsOf(first)) console.log(`result ${number}: ${map}, ${seconds} s, ${ended}, ${players.map(({ name, computer, army, won, out }) => `${name ?? computer} (${army}) ${won ? 'won' : out === null ? 'lost' : `out after ${out} s`}`).join(', ')}; said by ${saidBy.who}, ${saidBy.same}:${saidBy.otherwise}; ${recording ? `recording ${recording.name}, ${recording.bytes} bytes` : 'no recording'}`)
  if ((await resultsOf(first)).some(({ ended, players }) => ended === 'won' && !players[0]!.won) || (await resultsOf(second)).length > 0 || (await resultsOf(first)).length !== played) throw new Error('these are not the results of these matches')
  for (const player of players) player.say(`he has read at the upper edge: ${(await player.game.page.evaluate(() => [...(window as unknown as { read?: Set<string> }).read ?? []])).join(' | ') || 'nothing'}`)
  if (parted > 0) throw new Error(`the page that plays along has come to another state, ${parted} times`)
  console.log('yes: all matches were played to the score, in one room')
} catch (error) {
  console.log(`NO: ${String(error)}`)
  process.exitCode = 1
  for (const player of players) await player.shot('stuck')
} finally {
  await Promise.all(players.map(({ game }) => game.close().catch(() => {})))
  for (const host of hosts) host.kill()
  end()
}
process.exit()
