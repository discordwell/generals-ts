/**
 * Two people in a room with Anti-maphack, with the page, the relay and the machine that plays (docs/hosted.md): they choose armies, play, one gives up, both see the score, and the next match begins in the same room. Robots do all of it with mouse and keys.
 *
 *   node tools/hostedroom.ts <folder of Zero Hour, with Generals in ZH_Generals> [--matches 2] [--minutes 2]
 *
 * --program FILE   the host, built before. Without it this builds it
 * --pictures       draws, and keeps a picture of each place in --out .audit/hostedroom. Without it nothing is drawn
 */
import { type ChildProcess, spawn, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { parseArgs } from 'node:util'
import { withOurMaps } from '../judge/ourmaps.ts'
import { BEST } from '../src/browser/page/settings.ts'
import { makeEyes } from './eyes.ts'
import { serve } from './page.ts'
import { type Game, openGame } from './play.ts'
import { Robot } from './robot.ts'

const { values, positionals: [given] } = parseArgs({ allowPositionals: true, options: {
  matches: { type: 'string', default: '2' }, minutes: { type: 'string', default: '2' }, program: { type: 'string' }, pictures: { type: 'boolean', default: false }, size: { type: 'string', default: '1024x768' }, out: { type: 'string', default: '.audit/hostedroom' },
} })
if (!given) throw new Error('usage: node tools/hostedroom.ts <folder of Zero Hour> [--matches 2] [--minutes 2], see the head of this file')
const root = resolve(import.meta.dirname, '..'), folder = withOurMaps(given), generals = join(folder, 'ZH_Generals'), out = resolve(values.out), [width, height] = values.size.split('x').map(Number) as [number, number]
mkdirSync(out, { recursive: true })
const env = { ...process.env, ZEROHOUR: folder, GENERALS: existsSync(generals) ? generals : '', FAST: '1' }
const sleep = (milliseconds: number): Promise<void> => new Promise(done => setTimeout(done, milliseconds))

function build(): string {
  const built = spawnSync(join(root, 'rust/x'), ['run', 'host', 'where'], { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] })
  if (built.status !== 0) throw new Error('rust/host cannot be built')
  return built.stdout.trim().split('\n').at(-1)!
}
const program = values.program ? resolve(values.program) : build(), port = 8200 + Math.floor(Math.random() * 700), key = randomBytes(32).toString('hex')
writeFileSync(join(out, 'key'), key)
const host: ChildProcess = spawn(program, ['stand', `port=${port}`, `key=${join(out, 'key')}`, `save=${join(out, 'host')}`], { cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'] })
for (const stream of [host.stdout!, host.stderr!]) createInterface(stream).on('line', line => console.log(`[host] ${line}`))

declare const Engine: typeof import('../src/engine/all.ts')
declare const eyes: import('./eyes.ts').Eyes
declare const guest: import('../src/guest/match.ts').GuestMatch | null

class Player {
  readonly game: Game
  readonly robot: Robot
  private readonly name: string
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
  /** From the room to the end of a match. `givesUp`: he does, after the minutes. */
  async play(match: number, army: number, givesUp: boolean): Promise<void> {
    const { game, robot } = this
    await robot.sit(army, 2)
    const isShown = await game.evaluate('guest !== null && guest.twins.count > 0')
    this.say(`match ${match} runs, ${isShown ? 'and a machine plays it' : 'AND NO MACHINE PLAYS IT'}`)
    if (!isShown) process.exitCode = 1
    await this.shot(`${match}-begins`)
    let isOver = false
    const end = robot.play().then(({ how, frame }) => {
      isOver = true
      this.say(`${how} at frame ${frame}`)
    })
    if (givesUp) {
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
Object.assign(process.env, { MACHINES: `ws://127.0.0.1:${port}`, MACHINES_KEY: key })
const { address, ticket, server } = await serve(0, resolve(folder))
const players: Player[] = []
try {
  for (const name of ['host', 'guest']) {
    const code = players[0] ? await players[0].game.ask(() => Engine.G.TheLAN!.m_lobby.room!.code) : ''
    const game = await openGame(folder, { width, height, link: `${address}${code}#${ticket}`, words: ['-noshellmap', '-quickstart'], settings: { ...BEST, graphics: 'original' }, isCardIdle: !values.pictures, onMessage: text => { if (!/swiftshader|GPU stall/i.test(text)) console.log(`[${name}'s page] ${text.slice(0, 600)}`) } })
    const player = new Player(game, name)
    await player.until('the menu', () => game.ask(() => typeof Engine !== 'undefined' && (Engine.G.TheShell?.isShellActive() ?? false)), 120)
    await game.evaluate(`void (self.eyes = (${makeEyes})())`)
    await game.page.mouse.move(width / 2, height / 2)
    if (!players[0]) await game.ask(() => Engine.enterRoom(''))
    await player.until('the room', () => game.ask(() => Engine.G.TheLAN!.m_lobby.room !== null && Engine.G.TheLAN!.hasSettings()), 60)
    players.push(player)
  }
  const [first, second] = players as [Player, Player], box = first.game.page.locator('.shield input')
  await box.check({ timeout: 20_000 })
  await second.until('the word that a machine plays', () => second.game.ask(() => Engine.G.TheLAN!.isHosted()), 20)
  console.log('the box Anti-maphack is ticked, and both see it')
  for (let match = 1; match <= Number(values.matches); match++) {
    await Promise.all([first.play(match, 1 + match, false), second.play(match, 2 + match, true)])
    for (const player of players) for (const [what, { count, first }] of player.robot.faults) player.say(`${count} times: ${what} (first: ${first})`)
  }
  console.log('yes: all matches were played to the score, in one room')
} catch (error) {
  console.log(`NO: ${String(error)}`)
  process.exitCode = 1
  for (const player of players) await player.shot('stuck')
} finally {
  await Promise.all(players.map(({ game }) => game.close().catch(() => {})))
  host.kill()
  server.close()
}
process.exit()
