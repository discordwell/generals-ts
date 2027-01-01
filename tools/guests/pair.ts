// Players with different copies of the game in one room: what the room says to it before the game, and whether those whom it lets play have the same game.
//
//   node tools/guests/pair.ts FOLDER "HOST'S SHAPE" "GUEST'S SHAPE" ...     the shapes of shapes.ts. More guests: more names
//   --texts FOLDER   the texts of other languages
//   --rust 1         the logic is the engine in Rust
//   --seconds 120    so long they play, each with a computer's hand in his place
//   --place FOLDER   where the copies are made: on the same disk as the games
//
// It needs a real copy, so it runs at home and never at GitHub.

import { type ChildProcess, spawn } from 'node:child_process'
import { mkdirSync, realpathSync, rmSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { parseArgs } from 'node:util'
import { type Game, openGame } from '../play.ts'
import { Copy, SHAPES } from './shapes.ts'

declare const Engine: typeof import('../../src/engine/all.ts')
declare const differs: number | null
/** With --rust: the sums of each part of the state behind a frame that all have. */
declare const rust: import('../../src/rust/logic.ts').RustLogic | undefined
declare const sumsThen: string[]
/** That frame. */
const THEN = 200

const { values: options, positionals: [from, ...names] } = parseArgs({ allowPositionals: true, options: { texts: { type: 'string' }, rust: { type: 'string' }, seconds: { type: 'string', default: '120' }, place: { type: 'string' } } })
if (!from || names.length < 2) throw new Error('usage: node tools/guests/pair.ts FOLDER SHAPE SHAPE ..., see the head of this file')
const place = join(resolve(options.place ?? dirname(realpathSync(from))), `pair-${process.pid}`), pictures = 'build/pairs'
mkdirSync(pictures, { recursive: true })
const sleep = (ms: number): Promise<void> => new Promise(done => setTimeout(done, ms))
async function until(what: string, is: () => Promise<boolean>, seconds = 200): Promise<void> {
  for (const end = performance.now() + seconds * 1000; !(await is().catch(() => false)); await sleep(200)) if (performance.now() > end) throw new Error(`no ${what} after ${seconds} s`)
}

/** Asks whichever engine the page has now. */
const inPage = <T, A>({ page }: Game, question: (argument: A) => T, argument?: A): Promise<T> =>
  page.evaluate(code => (window as unknown as { ask(code: string): Promise<unknown> }).ask(code), `(${question})(${JSON.stringify(argument) ?? ''})`) as Promise<T>

const started: ChildProcess[] = []
/** Starts a program, and gives the first line that it says. */
const run = (...words: string[]): Promise<string> => new Promise(done => {
  const program = spawn(process.execPath, words, { stdio: ['ignore', 'pipe', 'inherit'] })
  started.push(program)
  createInterface(program.stdout).once('line', done)
})

const games: Game[] = []
/** How many times each has heard that its state is another one than that of the others. */
const faults: number[] = []
try {
  const port = await run('tools/netpages.ts', '--relay', '0')
  for (const [i, name] of names.entries()) {
    const folder = join(place, String(i))
    SHAPES[name]!.make(new Copy(from, folder), options.texts && resolve(options.texts))
    const [address, ticket] = (await run('tools/page.ts', 'serve', '0', folder)).split('#'), code = i === 0 ? '' : await inPage(games[0]!, () => Engine.G.TheLAN!.m_lobby.room!.code)
    faults.push(0)
    const game = await openGame(folder, {
      width: 800, height: 600, words: ['-noshellmap', '-quickstart'], rust: options.rust, link: `${address}${code}#${ticket}`, line: `ws://127.0.0.1:${port}/line`, withMods: SHAPES[name]!.presses !== undefined,
      onMessage: text => {
        if (/The states differ|state of another/.test(text) && faults[i]!++ > 0) return
        if (!/swiftshader|GPU stall/i.test(text)) console.log(`  [${name}] ${text.slice(0, 300)}`)
      },
    })
    games.push(game)
    await until('engine', () => inPage(game, () => typeof Engine !== 'undefined' && (Engine.G.TheShell?.isShellActive() ?? false)))
    if (i === 0) await game.ask(() => Engine.enterRoom(''))
    await until('room', () => inPage(game, () => Engine.LANGameOptionsMenuFile.parentLanGameOptions !== null && Engine.G.TheLAN !== null))
    if (i === 0) await until('map', () => inPage(game, () => Engine.G.TheLAN!.hasSettings()))
  }
  await sleep(3000)
  // Whoever has a mod leaves it out when he sees the others, and his engine begins anew: the page knows the new one, and Playwright's handle the old.
  await Promise.all(games.map(game => until('room', () => inPage(game, (): boolean => Engine.LANGameOptionsMenuFile.parentLanGameOptions !== null && (Engine.G.TheLAN?.m_lobby.room?.seats.filter(({ kind }) => kind === 'player').length ?? 0) > 1))))
  await sleep(3000)
  const isSame = await Promise.all(games.map(game => inPage(game, () => Engine.G.TheLAN!.isSame())))
  for (const [i, game] of games.entries()) await game.shot(join(pictures, `${names.join('-and-').replaceAll(/[^a-z]+/gi, '-')}-${i}.png`))
  console.log(`${names.join(' | ')}: ${isSame.every(Boolean) ? 'the room takes them' : 'the room does not let them begin, and says so'}`)
  if (isSame.every(Boolean)) {
    for (const game of games) await inPage(game, THEN => {
      Object.assign(self, { sumsThen: [] })
      const engine = typeof rust === 'undefined' ? undefined : rust, update = engine?.UPDATE.bind(engine)
      if (engine) engine.UPDATE = () => {
        update!()
        if (Engine.G.TheGameLogic!.getFrame() === THEN && sumsThen.length === 0) Object.assign(self, { sumsThen: engine.sums() })
      }
    }, THEN)
    for (const game of games.toReversed()) {
      await inPage(game, () => {
        const lan = Engine.G.TheLAN!
        if (lan.AmIHost()) lan.RequestGameStart()
        else lan.RequestAccept()
      })
      await sleep(1000)
    }
    await Promise.all(games.map(game => until('game', () => inPage(game, () => (Engine.G.TheNetwork?.isInGame() ?? false) && Engine.G.TheGameLogic!.getFrame() > 60))))
    for (const game of games) await inPage(game, () => {
      const network = Engine.G.TheNetwork!, { onEvent } = network
      Object.assign(self, { differs: null })
      network.onEvent = event => {
        if (event.kind === 'differs') Object.assign(self, { differs: event.frame })
        onEvent?.(event)
      }
    })
    await sleep(Number(options.seconds) * 1000)
    const ends = await Promise.all(games.map(game => inPage(game, () => ({ frame: Engine.G.TheGameLogic!.getFrame(), differs, isIn: Engine.G.TheNetwork?.isInGame() ?? false }))))
    const sums = await Promise.all(games.map(game => inPage(game, () => sumsThen))), parts = sums[0]!.filter((part, i) => sums.some(other => other[i] !== part))
    const isOne = ends.every(({ differs, isIn }) => differs === null && isIn) && faults.every(count => count === 0) && parts.length === 0
    console.log(`  played to frame ${ends.map(({ frame }) => frame).join(' and ')}: ${isOne ? 'the same game for all' : `DIFFERENT: ${JSON.stringify(ends)}, told ${faults.join(' and ')} times, and behind frame ${THEN} in ${parts.join(', ') || 'no part'}`}`)
    for (const [i, game] of games.entries()) await game.shot(join(pictures, `${names.join('-and-').replaceAll(/[^a-z]+/gi, '-')}-${i}-played.png`))
    if (!isOne) process.exitCode = 1
  }
} finally {
  for (const game of games) await game.close()
  for (const program of started) program.kill()
  rmSync(place, { recursive: true, force: true })
}
process.exit()
