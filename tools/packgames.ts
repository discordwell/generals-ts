// The example packs (packs/) played to their end in the page by robots who give the orders that a player gives (tools/packs/robots.ts): alone, in a room of two, and in a room that a machine plays. Says who has won and when, whether both
// have had the same all along, and leaves pictures of the game as it goes.
//
//   node tools/packgames.ts FOLDER [--packs packs] [--pack towers] [--only alone,room,hosted] [--rust 1] [--skill 1] [--minutes 20] [--every 60] [--size 1280x800] [--out .audit/packgames]        FOLDER as for tools/play.ts
//
// --seed N: the dice of the first robot. With the same ones he builds in the same places.
// --every N: a picture each N seconds of the game. --fast: alone as fast as it goes. --idle-card: nothing is drawn, for a quick look at the rules.

import { type ChildProcess, spawn, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { parseArgs } from 'node:util'
import type { MatchFile } from '../src/net/record.ts'
import { robotFor } from './packs/robots.ts'
import { serve } from './page.ts'
import { type Game, openGame } from './play.ts'

declare const Engine: typeof import('../src/engine/all.ts')
declare const robot: import('./packs/robots.ts').Robot

const { values, positionals: [folder = ''] } = parseArgs({
  allowPositionals: true, options: {
    packs: { type: 'string', default: 'packs' }, pack: { type: 'string', default: 'towers' }, only: { type: 'string', default: 'alone' }, rust: { type: 'string', default: '1' }, skill: { type: 'string', default: '1' }, seed: { type: 'string', default: '1' }, minutes: { type: 'string', default: '20' },
    every: { type: 'string', default: '60' }, size: { type: 'string', default: '1280x800' }, out: { type: 'string', default: '.audit/packgames' }, fast: { type: 'boolean', default: false }, 'idle-card': { type: 'boolean', default: false }, enhance: { type: 'string' },
  },
})
if (!folder) throw new Error('usage: node tools/packgames.ts FOLDER [--pack towers]')
mkdirSync(values.out, { recursive: true })
const [width, height] = values.size.split('x').map(Number) as [number, number]
let failures = 0
const check = (is: boolean, what: string): void => {
  console.log(`${is ? 'yes' : 'NO '} ${what}`)
  if (!is) failures++
}
const sleep = (ms: number): Promise<void> => new Promise(done => setTimeout(done, ms))
async function until(what: string, is: () => Promise<boolean>, seconds = 120): Promise<void> {
  for (const end = performance.now() + seconds * 1000; !(await is()); await sleep(200)) if (performance.now() > end) throw new Error(`no ${what} after ${seconds} s`)
}
const say = (text: string): void => { if (!/swiftshader|GPU stall/i.test(text)) console.log(`  ${text.slice(0, 400)}`) }
const plain = await serve(0, folder, undefined, [], undefined, resolve(values.packs))
const page = `${plain.address}?pack=examples/${values.pack}`

async function press(game: Game, name: string): Promise<void> {
  for (let tries = 0; ; tries++) {
    const window = (await game.windows()).find(it => it.name === name)
    if (window) {
      await sleep(1500) // It slides in first.
      return game.page.mouse.click(window.x + window.width / 2, window.y + window.height / 2)
    }
    if (tries === 120) throw new Error(`${name} does not come`)
    await game.page.mouse.move(300 + (tries % 2) * 100, 300) // The main menu waits for it.
    await sleep(1000)
  }
}
const isPlaying = (game: Game): Promise<boolean> => game.ask(() => Engine.G.TheGameLogic!.isInGame() && !Engine.G.TheGameLogic!.isInShellGame() && !Engine.G.TheGameLogic!.isLoadingMap() && Engine.G.TheGameLogic!.getFrame() > 30)
/** His orders go the way of a click: into the stream of messages, from there over the line and to whoever has the logic. */
const begin = (game: Game, seed: number): Promise<unknown> => game.evaluate(`void (self.robot = (${robotFor})(Engine, ${JSON.stringify(values.pack)}, (player, order, words) => {
  const message = Engine.G.TheMessageStream.appendMessage_GameMessage_Type(order)
  for (const word of words) typeof word === 'number' ? message.appendIntegerArgument(word | 0) : typeof word === 'boolean' ? message.appendBooleanArgument(word)
    : word instanceof Engine.Coord3D ? message.appendLocationArgument(word) : 'real' in word ? message.appendRealArgument(Math.fround(word.real)) : message.appendObjectIDArgument(word.id)
}, ${Number(values.skill)}, ${seed}))`)
/** How often each voice of the pack is played, by the thing and what it does: what a player would hear */
const listen = (game: Game): Promise<void> => game.ask(() => {
  const heard: Record<string, number> = {}, audio = Engine.G.TheAudio!, play = audio.addAudioEvent.bind(audio)
  Object.assign(self, { heard })
  audio.addAudioEvent = event => {
    const [, name] = /^PACK \w+ (?:Pack_)?(.+)$/.exec(event?.getEventName() ?? '') ?? [], handle = play(event)
    if (name !== undefined) heard[name] = (heard[name] ?? 0) + 1
    return handle
  }
})
const heardBy = (game: Game): Promise<string> => game.ask(() => JSON.stringify((self as unknown as { heard: object }).heard))
/** What the scripts say at the end, each player of his own page: won or lost */
const hearEnd = (game: Game): Promise<void> => game.ask(() => {
  const kept = Object.assign(self, { said: '' }), actions = Engine.G.TheScriptActions as unknown as Record<string, () => void>
  for (const [name, word] of [['doVictory', 'won'], ['doQuickVictory', 'won'], ['doDefeat', 'lost'], ['doLocalDefeat', 'lost']] as const) {
    const act = actions[name]!
    actions[name] = function (this: unknown) {
      kept.said ||= word
      act.call(this)
    }
  }
})
interface Stand { frame: number; said: string; text: string }
const look = (game: Game): Promise<Stand> => game.ask(() => {
  const { G } = Engine, logic = G.TheGameLogic!, me = G.ThePlayerList!.getLocalPlayer()!
  if (!logic.isInGame() || logic.isInShellGame()) return { frame: 0, said: (self as unknown as { said: string }).said || 'left', text: 'the game is over' }
  robot.look(me)
  const kinds = new Map<string, number>()
  for (let it = logic.getFirstObject(); it; it = it.getNextObject()) if (it.getControllingPlayer() === me) {
    const title = `${it.testStatus(Engine.ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION) ? 'unfinished ' : ''}${it.getTemplate()!.getDisplayName()}`
    kinds.set(title, (kinds.get(title) ?? 0) + 1)
  }
  const shown = [...G.TheInGameUI!.m_namedTimers].map(([name, { timerText }]) => `${timerText} ${G.TheScriptEngine!.getCounter(name)?.value ?? '?'}`).join(', ')
  return {
    frame: logic.getFrame(), said: (self as unknown as { said: string }).said,
    text: `$${me.getMoney()!.countMoney()} ${[...kinds].sort().map(([title, count]) => `${count} ${title}`).join(', ')}; ${shown}; ${JSON.stringify(robot.did)}`,
  }
})
const time = (frame: number): string => `${Math.floor(frame / 1800)}:${String(Math.floor(frame / 30) % 60).padStart(2, '0')}`

/** Everybody plays until somebody has won, or the minutes are over. */
async function play(name: string, games: readonly Game[]): Promise<void> {
  for (const [i, game] of games.entries()) {
    await listen(game)
    await hearEnd(game)
    await begin(game, Number(values.seed) + i)
  }
  // A build that is missing lets the page fall back on the engine in TypeScript, and then a good game proves nothing of the other one. With Anti-maphack the page has none: a machine plays.
  const inRust = await Promise.all(games.map(game => game.ask(() => Boolean((Engine.G.TheGameEngine as unknown as { m_logicElsewhere: unknown }).m_logicElsewhere))))
  if (name !== 'hosted') check(inRust.every(is => is === (values.rust !== '0')), `${name}: played by the engine in ${inRust.map(is => (is ? 'Rust' : 'TypeScript')).join(' and ')}`)
  const last = Number(values.minutes) * 1800, every = Number(values.every) * 30
  let next = 150, latest = 0, stands: Stand[] = []
  for (;;) {
    stands = await Promise.all(games.map(look))
    const { frame } = stands[0]!
    // Fast games are at their score before somebody looks, and have no clock any more.
    latest = Math.max(latest, ...stands.map(({ frame }) => frame))
    if (frame >= next) {
      next = frame + every
      for (const [i, { text }] of stands.entries()) console.log(`${time(frame)} ${i + 1}: ${text.slice(0, 260)}`)
      if (!values['idle-card']) for (const [i, game] of games.entries()) await game.page.screenshot({ path: join(values.out, `${name}-${i + 1}-${time(frame).replace(':', 'm')}.png`) })
    }
    if (stands.every(({ said }) => said !== '') || frame > last) break
    await sleep(400 / Math.max(0.2, Number(values.skill)))
  }
  check(stands.every(({ said }) => said !== ''), `${name}: it ends by itself at ${time(latest)}: ${stands.map(({ said }, i) => `${i + 1} has ${said || 'heard nothing'}`).join(', ')}`)
  for (const [i, game] of games.entries()) console.log(`${i + 1} has heard of the pack: ${await heardBy(game).catch(String)}`)
  await sleep(4000)
  if (!values['idle-card']) for (const [i, game] of games.entries()) await game.page.screenshot({ path: join(values.out, `${name}-${i + 1}-end.png`) })
}

async function alone(): Promise<void> {
  const game = await openGame(folder, { link: `${page}#${plain.ticket}`, width, height, rust: values.rust, isCardIdle: values['idle-card'], fast: values.fast, isUnlimited: values.fast, ...(values.enhance && { enhance: values.enhance }), words: ['-nologo', '-noshellmap'], settings: {}, onMessage: say })
  try {
    for (const name of ['MainMenu.wnd:ButtonSinglePlayer', 'MainMenu.wnd:ButtonSkirmish', 'SkirmishGameOptionsMenu.wnd:ButtonStart']) await press(game, name)
    await until('game', () => isPlaying(game), 240)
    await play('alone', [game])
  } finally {
    await game.close()
  }
}

/** A machine that plays rooms with Anti-maphack. Whoever is started behind it finds it in the environment. */
async function machine(): Promise<ChildProcess> {
  const generals = join(folder, 'ZH_Generals'), root = resolve(import.meta.dirname, '..'), port = 8200 + Math.floor(Math.random() * 700), key = randomBytes(32).toString('hex'), file = resolve(values.out, 'key')
  const env = { ...process.env, ZEROHOUR: resolve(folder), GENERALS: existsSync(generals) ? resolve(generals) : '', FAST: '1' }
  const built = spawnSync(join(root, 'rust/x'), ['run', 'host', 'where'], { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] })
  if (built.status !== 0) throw new Error('rust/host cannot be built')
  writeFileSync(file, key)
  const program = spawn(built.stdout.trim().split('\n').at(-1)!, ['stand', `port=${port}`, `key=${file}`, `save=${resolve(values.out, 'host')}`], { cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'] })
  for (const stream of [program.stdout, program.stderr]) createInterface(stream).on('line', line => say(`[host] ${line}`))
  Object.assign(process.env, { MACHINES: `ws://127.0.0.1:${port}`, MACHINES_KEY: key })
  return program
}
async function room(isHosted = false): Promise<void> {
  const started: ChildProcess[] = isHosted ? [await machine()] : [], games: Game[] = []
  const run = (words: string[]): Promise<string> => new Promise(done => {
    const program = spawn(process.execPath, words, { stdio: ['ignore', 'pipe', 'inherit'] })
    started.push(program)
    createInterface(program.stdout).once('line', done)
  })
  const isInRoom = (game: Game): Promise<boolean> => game.ask(() => typeof Engine !== 'undefined' && Engine.LANGameOptionsMenuFile.parentLanGameOptions !== null && Engine.G.TheLAN !== null)
  const ready = (game: Game): Promise<void> => game.ask(() => (Engine.G.TheLAN!.AmIHost() ? Engine.G.TheLAN!.RequestGameStart() : Engine.G.TheLAN!.RequestAccept()))
  try {
    // A page's server looks for machines when it begins.
    const own = isHosted ? await serve(0, folder, undefined, [], undefined, resolve(values.packs)) : null, { address, ticket } = own ?? plain
    const line = isHosted ? {} : { rust: values.rust, line: `ws://127.0.0.1:${await run([join(import.meta.dirname, 'netpages.ts'), '--relay', '0'])}/line` }
    for (const i of [0, 1]) {
      const code = i === 0 ? '' : await games[0]!.ask(() => Engine.G.TheLAN!.m_lobby.room!.code)
      const link = `${address}${code}?pack=examples/${values.pack}#${ticket}`
      const game = await openGame(folder, { width, height, isCardIdle: values['idle-card'], settings: {}, words: ['-noshellmap', '-quickstart'], link, ...line, onMessage: say })
      games.push(game)
      await until('engine', () => game.ask(() => typeof Engine !== 'undefined' && (Engine.G.TheShell?.isShellActive() ?? false)))
      if (i === 0) await game.ask(() => Engine.enterRoom(''))
      await until('room', () => isInRoom(game))
      if (i === 0) await until('map', () => game.ask(() => Engine.G.TheLAN!.hasSettings()))
    }
    const [host, guest] = games as [Game, Game], name = isHosted ? 'hosted' : 'room'
    if (isHosted) {
      if (!(await host.page.locator('.shield input').isVisible())) await host.page.locator('.fold > summary').click()
      await host.page.locator('.shield input').check({ timeout: 20_000 })
      await until('word that a machine plays', () => guest.ask(() => Engine.G.TheLAN!.isHosted()), 20)
    }
    await until('pack and map at the guest', () => guest.ask(() => Engine.G.TheLAN!.GetMyGame()!.getBalance() !== '' && Engine.G.TheLAN!.GetMyGame()!.getConstSlot(1)!.hasMap()))
    check(await host.ask(() => Engine.G.TheLAN!.GetMyGame()!.getBalance()) === await guest.ask(() => Engine.G.TheLAN!.GetMyGame()!.getBalance()), 'both have the same rules before the start')
    await sleep(1000)
    for (const [i, game] of games.entries()) if (!values['idle-card']) await game.page.screenshot({ path: join(values.out, `${name}-${i + 1}-before.png`) })
    await ready(guest)
    await sleep(1000)
    await ready(host)
    await Promise.all(games.map(game => until('game', () => isPlaying(game), 240)))
    if (!isHosted) await Promise.all(games.map(game => game.ask(() => {
      const network = Engine.G.TheNetwork!, { onEvent } = network, kept = Object.assign(self, { differs: null as number | null })
      network.onEvent = event => {
        if (event.kind === 'differs') kept.differs ??= event.frame
        onEvent?.(event)
      }
    })))
    await play(name, games)
    // What the host can save of it: src/net/record.ts
    const resultsOf = (): Promise<MatchFile[]> => host.page.evaluate(() => JSON.parse(localStorage.getItem('results') ?? '[]') as MatchFile[])
    await until('result', async () => (await resultsOf()).length > 0, 90)
    const said = await Promise.all(games.map(game => game.ask(() => (self as unknown as { said: string }).said))), [result] = await resultsOf()
    check(result!.ended === 'won' && result!.seconds > 30 && result!.players.every(({ won }, i) => won === (said[i] === 'won')), `the host's result is that of the match: ${result!.ended} after ${result!.seconds} s, ${result!.players.map(({ won, out }) => `${won ? 'won' : 'lost'}${out === null ? '' : `, out after ${out} s`}`).join('; ')}; said by ${result!.saidBy.who}, ${result!.saidBy.same}:${result!.saidBy.otherwise}`)
    if (isHosted) return
    const differs = await Promise.all(games.map(game => game.ask(() => (self as unknown as { differs: number | null }).differs)))
    check(differs.every(it => it === null), `both have had the same all along${differs.some(it => it !== null) ? `: not from ${differs.join(' and ')}` : ''}`)
  } finally {
    for (const game of games) await game.close()
    for (const program of started) program.kill()
  }
}

try {
  for (const [name, act] of Object.entries({ alone, room, hosted: () => room(true) })) if (values.only.split(',').includes(name)) {
    console.log(`-- ${values.pack}, ${name}`)
    await act()
  }
} finally {
  plain.server.close()
}
console.log(failures === 0 ? 'all as it should be' : `${failures} things are not as they should be`)
process.exit(failures === 0 ? 0 : 1)
