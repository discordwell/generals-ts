// Robots play whole games against each other in real time through a real relay, over lines that the kernel makes bad (tools/netns.ts), and the state of all of them is compared frame by frame.
//
//   node tools/netrobot.ts FOLDER [--only 150/1,cut] [--seconds 120] [--write]
//   node tools/netrobot.ts FOLDER --lines 50/0,150/1/20 [--in node,firefox] [--computers 2] [--large] [--generals] [--watch 30] [--cut 1:40+20] [--reload 1:40+2] [--slower 1:2] [--least 1:50] [--patience 5]
//   node tools/netrobot.ts FOLDER --night 17 [--minutes 20] [--write]
//   node tools/netrobot.ts FOLDER --again build/netrobot/night-17 [--slot 3] [--last 600] [--detail 150-158] [--mouse]
//
// FOLDER holds Zero Hour, and Generals in ZH_Generals. Linux alone, with sudo. Several events of one kind stand side by side: --cut 1:40+20,3:90+5
//   --lines LIST      one for each player: milliseconds there and back / packets lost of a hundred / milliseconds by which a packet is late
//   --in LIST         where each plays: node, chromium, firefox, webkit, or light: without the engine, so that eight fit onto one machine, or page: the whole game in Chromium, with somebody at its mouse, but a graphics card
//                     that draws nothing, page-firefox and page-webkit: the same there. The last one goes for the rest too
//   --computers N     computer players beside them. When more than eight play, people or computers, the map is one of ours, the rules are Optimized and the engine is the one in Rust
//   --cash 50000      what each has at the start
//   --level easy      of all computer players. Without it one is easy, one is medium and one is hard
//   --large           by the rules for large battles
//   --pro RULES       with these pro rules (docs/pro-rules.md)
//   --set 17          with other numbers and events that follow from this number (docs/balance.md). Not on whole pages and not with --hosted
//   --generals        the first game
//   --sides 3,0,11    the armies, as they stand in the list of the original, one for each slot. Without it chance says
//   --sleep 1:40+30   the computer of player 1 is asleep from second 40 on, for 30: nothing runs there, and nothing reaches it
//   --cheat 1:40+20   player 1 sends for 20 seconds orders that nobody can give: for what is not his or that he may not have, in the name of the relay, and bytes that are no order at all
//   --room 17         with --rust: a whole game among 2 to 8 that follows from the number, people and computers, all armies, with one or several troubles. At its end a line says how it went
//   --referee FILE    with --rust: this program, `rust/x run line where` says it, plays along beside the relay and is right where two differ. It is a fault when it comes to something else than all of them: try it by both rules, with --large and without
//   --list 1-80       only says what the rooms of these numbers are
//   --flip 1:20,0:45  with --rust: after 20 seconds a bit of the state of player 1 is another one, and so on. It has to be noticed and healed, and at the end all have to be the same
//   --keep            what is kept when players differ is kept in any case, in build/netrobot: with --rust for each the whole game, which `rust/x run line again FILE` plays once more, and with --detail 83-83 his state then
//   --recording       the recording of each player is played afterwards, by a fresh engine, and the sums that stand in it have to come out again
//   --rust 1,4        the logic is the engine in Rust (after rust/x wasm web), on so many threads, in Node and on whole pages, and on one in the browsers. 0: the one in TypeScript. Without it the usual one (src/browser/page/which.ts). Of each frame all parts of the state are compared
//   --free            with --rust: on pages and in Node the rules have a thread and a clock of their own, as for a player, and only the sums that the relay compares count
//   --called 1,2      but not for these players, as on a page that may not share memory: there the page calls for each frame, and each part of the state is compared
//   --watch 30        somebody comes after so many seconds of the game and watches
//   --behind 60       those who watch see the game so many seconds later
//   --cut 1:40+20     the line of player 1 breaks off after 40 seconds, for 20
//   --reload 1:40+2   the program of player 1 is killed after 40 seconds, and 2 seconds later another one comes with nothing but the code of the room and his token
//   --leave 1:40      player 1 leaves the game after 40 seconds,
//   --close 1:40      or his program is killed for good
//   --ends 1:150      player 1 gives up after 150 seconds. Where one side alone is left all see the score
//   --team 0,0,1,1    the team of each slot, from 0 on. --teams: those with even numbers against the others
//   --chips ,sse      what the processor of each can do, in Node: sse is one from before 2011, baseline: with the compiler of WebAssembly that is quick and not good
//   --hosted PROGRAM  two machines that stand by for each other play the match for all (docs/hosted.md), with this program, `rust/x run host where` says it. Nobody is in a browser without a page. In place of the program `pages`: the computer of a player plays it (docs/hosted.md, after rust/x wasm web), on whole pages in their own worker, and beside up to three of those in Node in a program of its own, which ends when he does, and then another one has to go on. --flip spoils letters on their way then
//   --away 1:9401     player 1 sits at another machine, to which a tunnel leads from this port (tools/thousand/away.ts). His line is the same as if he were here
//   --miss 1:60       a planted fault, as the two that follow, for tools/thousand.ts: from second 60 on the engine of player 1 lacks an order of somebody else
//   --secret 1        player 1 says nothing of it when he has parted from the others and is healed
//   --mute 1:60       from second 60 on player 1 gives the relay no sums of his state
//   --old 1           player 1 has the engine in build/rust-old and says that it is the new one
//   --pause 40+10     all want a pause of 10 seconds
//   --crash 40+5      the relay's program is killed, and 5 seconds later it stands again with the rooms that it has on the disk
//   --another 60      when the game is over all play one of so many seconds in the same room, without a new program
//   --back 90,150     so many seconds after the start the host lets the game go on from a minute before, and again. At the end all have to be the same
//   --snip 1:5        every 5 seconds one of the TCP connections of player 1 is ended
//   --slower 1:2      each frame of the logic takes player 1 twice as long
//   --least 1:50      each frame takes player 1 at least 50 milliseconds, more than there is time for. With --rust that is so with 60 steps a second, and with 30 it is half: from 20 on all go on with 30
//   --tired 1:40+60   from second 40 on each frame takes player 1 at least 80 milliseconds, for 60 seconds. With --rust 28, and half of them with 30 steps a second: all go on with 30, and later with 60 again
//   --wait 30/180/computer   how long everybody waits for somebody each time and in the whole game, and what happens then: THEN in src/net/protocol.ts. Without it the usual
//   --patience 5      seconds after which the others want to go on without somebody who is gone
//   --war             computers lead the armies of all players from the first second on, as they do for somebody who is gone, but each machine is waited for as in a match of people (tools/laptop/relayclock.ts). It says how the clock goes
//   --in node,laptop  this one has a laptop of 2018: a whole page, two slow processors and a weak card (docs/old-laptop.md). At the end a table says how he keeps up and what the others have of it
//   --laptop 0.36x2   so much of a quiet processor of ours is one of his, and so many he has. --relay-on 1: the relay runs on the machine of this player too, as for somebody who hosts
//   --profile 200+120 what the laptop's page does from second 200 on, for 120: into profile.cpuprofile of build/netrobot, with the moment of its beginning
//   --pace 0.1        how often each does something, 3 times a second. Each time some orders
//   --single          over one WebSocket and not over several side by side
//   --map 1           a name, also of a map of ours, or the number of the map among all for so many
//   --only LIST       the games of the tables, by their names: SCENES and WAITS. '' plays none
//   --every 300       frames between two comparisons of the whole state, for which all stop a moment. Without it only the last frame is compared as a whole, and of the others the random numbers
//   --night 17        a whole game that follows from the number: map, rules, lines, computer players, who watches, and what happens to whom. So many can be played, on several machines at once
//   --minutes 20      how long the game of that night is. Else that follows from the number too
//   --again FOLDER    a page plays the orders of a game in which players differed, as the player of --slot, into again.txt of that folder, and who has drawn each random number into draws.txt. judge/netplay.ts does the same in Node: --seat and --out
//   --write           puts the table into docs/multiplayer.md, with the lines of earlier runs (build/netrobot) that this one has not played, and the sums of all nights

import { build, type Plugin } from 'esbuild'
import { type ChildProcess, spawn, spawnSync } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { copyFileSync, cpSync, createReadStream, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { availableParallelism, loadavg, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { setFlagsFromString } from 'node:v8'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { differences, differenceText, frameTexts, parseFrame } from '../judge/compare.ts'
import { Dice } from '../judge/dice.ts'
import { nodeFolder, textFile } from '../judge/disk.ts'
import type { PlayerOptions, Report, Saying, Sent, Taken } from '../judge/netplayer.ts'
import type { News, Stream } from '../judge/pagerobot.ts'
import { BEST } from '../src/browser/page/settings.ts'
import { USUAL } from '../src/browser/page/which.ts'
import { Network, type Line } from './netns.ts'
import { describeCourse, LAPTOP_PAGE, type Look, type Weight, watchPage } from './laptop/inroom.ts'
import { below, megabytesOf, threadsOf } from './laptop/processes.ts'
import { type Beat, tellClock } from './laptop/relayclock.ts'
import { SlowCores } from './laptop/slowcores.ts'
import { LAPTOP, partOfLaptop, taken, takenSince } from './laptop/speed.ts'
import { serve } from './page.ts'
import { type Game, openGame } from './play.ts'
import { PlayingMachines } from './relay/machines.ts'
import { NativeReferees } from './relay/referee.ts'
import { Rooms } from './relay/rooms.ts'
import { Disk } from './relay/shelf.ts'
import { THEN, USUAL_SLOTS, type Waiting } from '../src/net/protocol.ts'
import { withOurMaps } from '../judge/ourmaps.ts'
import { sitAway, TUNNEL } from './thousand/away.ts'
import type { Apart } from './thousand/verdict.ts'
import { type BrowserName, WorkerPages } from './workerpage.ts'

const root = fileURLToPath(new URL('..', import.meta.url))
const out = join(root, 'build/netrobot')
/** The dumps. They are kept when players differ, and the orders of each game always. */
const work = join(tmpdir(), `netrobot-${process.pid}`)
const PORT = 8000
const sleep = (ms: number): Promise<void> => new Promise(done => setTimeout(done, ms))

const OPTIONS = {
  lines: { type: 'string', default: '50/0,50/0' }, in: { type: 'string', default: 'node' }, computers: { type: 'string', default: '0' }, watch: { type: 'string' }, cut: { type: 'string' }, reload: { type: 'string' },
  free: { type: 'boolean', default: false }, called: { type: 'string', default: '' }, snip: { type: 'string' }, slower: { type: 'string' }, sides: { type: 'string' }, another: { type: 'string' }, sleep: { type: 'string' }, cheat: { type: 'string' }, room: { type: 'string' }, list: { type: 'string' }, least: { type: 'string' }, tired: { type: 'string' }, wait: { type: 'string' }, teams: { type: 'boolean', default: false }, patience: { type: 'string', default: '5' }, pace: { type: 'string', default: '0.1' }, map: { type: 'string', default: '1' }, seconds: { type: 'string', default: '120' },
  back: { type: 'string' }, crash: { type: 'string' }, shelf: { type: 'string' }, cash: { type: 'string', default: '50000' }, pro: { type: 'string', default: '' }, level: { type: 'string' }, again: { type: 'string' }, slot: { type: 'string', default: '0' }, last: { type: 'string' }, mouse: { type: 'boolean', default: false },
  leave: { type: 'string' }, close: { type: 'string' }, pause: { type: 'string' }, behind: { type: 'string', default: '0' }, large: { type: 'boolean', default: false }, generals: { type: 'boolean', default: false }, rust: { type: 'string' }, keep: { type: 'boolean', default: false }, recording: { type: 'boolean', default: false }, flip: { type: 'string' }, referee: { type: 'string' }, night: { type: 'string' }, minutes: { type: 'string' },
  every: { type: 'string' }, detail: { type: 'string' }, seed: { type: 'string', default: '1' }, name: { type: 'string', default: 'game' }, only: { type: 'string' }, write: { type: 'boolean', default: false }, player: { type: 'string' }, relay: { type: 'string' }, single: { type: 'boolean', default: false },
  away: { type: 'string' }, hosted: { type: 'string' }, machines: { type: 'string' }, plays: { type: 'string' }, set: { type: 'string' }, ends: { type: 'string' }, team: { type: 'string' }, chips: { type: 'string', default: '' }, miss: { type: 'string' }, secret: { type: 'string' }, mute: { type: 'string' }, old: { type: 'string' },
  war: { type: 'boolean', default: false }, laptop: { type: 'string', default: `${LAPTOP}x2` }, profile: { type: 'string' }, 'relay-on': { type: 'string' },
} as const
const { values, positionals: [given] } = parseArgs({ allowPositionals: true, options: OPTIONS })
if (!given) throw new Error('usage: node tools/netrobot.ts FOLDER [--only NAME] [--lines 50/0,150/1] [--write]')
const folder = resolve(given)
const isForMany = ({ people, computers }: Pick<PlayerOptions, 'people' | 'computers'>): boolean => people + computers > USUAL_SLOTS
values.rust ??= USUAL === 'rust' ? '1' : '0'
const isRust = values.rust !== '0'
// Seats in Node set their own engine and do not ask the room, as a page does (src/engine/room.ts): two different ones part from the first frame, and that says nothing.
if (new Set(values.rust.split(',').map(one => one === '0')).size > 1) throw new Error('a room in which one has the engine in Rust and another has it not: tools/netpages.ts --rust 1,0')

// One player, in a process of its own on his own line

/** A whole page on two slow processors */
const LAPTOP_PLACE = 'laptop'
const isPage = (place: string): boolean => place.startsWith('page') || place === LAPTOP_PLACE
/** `recording`: a file that he plays in the place of a room. `isOld`: his engine is another one than he says. `setNumber`: he makes the set of --set, for all. */
interface Seat { place: string; options: PlayerOptions; recording?: string; isOld?: boolean; setNumber?: number | undefined }
/** For --chips */
const CHIPS: Record<string, string[]> = { sse: ['avx', 'avx2', 'fma3', 'bmi1', 'bmi2', 'lzcnt', 'popcnt', 'f16c'].map(name => `--no-enable-${name}`), baseline: ['--liftoff-only'] }

async function playHere(player: PlayerOptions, say: (saying: Saying) => void, { recording, isOld = false, setNumber }: Partial<Seat> = {}): Promise<void> {
  if (isForMany(player)) Object.assign(globalThis, { isForMany: true }) // as src/browser/page/many.ts, before the engine is loaded
  const [{ G, HeadlessGameEngine, mountFolder, PlayedBy, playGenerals, setStringInRegistry, Version }, { playInRoom, playRecording }, { playHosted }] = await Promise.all([import('../src/engine/all.ts'), import('../judge/netplayer.ts'), import('../judge/hostedplayer.ts')])
  if (player.isLight) return playInRoom(player, say)
  if (player.isGenerals) {
    mountFolder('', nodeFolder(join(folder, 'ZH_Generals')))
    playGenerals()
  } else {
    mountFolder('', nodeFolder(folder))
    mountFolder('ZH_Generals', nodeFolder(join(folder, 'ZH_Generals')))
    setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'ZH_Generals\\')
  }
  G.TheVersion = new Version()
  G.TheVersion.setVersion(1, player.isGenerals ? 8 : 4, 0, 0, '', '', '', '')
  const engine = new HeadlessGameEngine()
  G.TheGameEngine = engine
  if (player.rust && player.rust !== '0' && !player.isHosted) {
    const [{ buildIn, rustLogic }, { nameEngine }] = await Promise.all([import('./rust/node-logic.ts'), import('../src/rust/line.ts')])
    const begin = (from: string): ReturnType<typeof rustLogic> => rustLogic(player.isGenerals ? [join(folder, 'ZH_Generals')] : [folder, join(folder, 'ZH_Generals')], Number(player.rust), () => {}, player.isFree, join(root, 'build', from))
    engine.m_logicElsewhere = await begin(isOld ? 'rust-old' : 'rust')
    say({ kind: 'engine', engine: PlayedBy.engine })
    if (isOld) nameEngine(buildIn(join(root, 'build/rust')))
  }
  engine.init_int_char(2, ['port', '-headless'])
  if (recording) return console.log(playRecording(new Uint8Array(readFileSync(recording))))
  if (setNumber !== undefined) say({ kind: 'set', set: player.set = (await import('../judge/balances.ts')).listByChance(setNumber) })
  await (player.isHosted ? playHosted : playInRoom)(player, say)
}
async function playInBrowser(name: BrowserName, player: PlayerOptions, say: (saying: Saying) => void): Promise<void> {
  const { isGenerals } = player
  const page = await new WorkerPages().open(name, isGenerals ? join(folder, 'ZH_Generals') : folder) // not over his line, which would take minutes for it
  process.on('SIGTERM', () => void page.close().finally(() => process.exit()))
  await page.run({ player, isGenerals, isForMany: isForMany(player), hasOurMaps: isForMany(player) || /\D/.test(player.map) }, answer => {
    if ('error' in answer) throw new Error(answer.error)
    if ('kind' in answer) say(answer)
  })
}
/** Lets the page's own engine stand where the robot has src/engine/all.ts. */
const enginesOwn: Plugin = {
  name: 'engine',
  setup({ onResolve, onLoad }) {
    onResolve({ filter: /engine\/all\.ts$/ }, () => ({ path: 'engine', namespace: 'engine' }))
    onLoad({ filter: /./, namespace: 'engine' }, () => ({ contents: 'module.exports = globalThis.Engine' }))
  },
}
declare const Engine: typeof import('../src/engine/all.ts')
declare const robot: { begin(player: PlayerOptions): () => News; news: () => News }

const width = 1024, height = 768
/** A page in its main menu, or in the room of `more.code`, and the robot for it. */
async function openPage(isGenerals: boolean, more: PlayerOptions | null, browser: BrowserName = 'chromium', isLaptop = false): Promise<{ game: Game; robot: string }> {
  const { address, ticket } = await serve(0, browser === 'chromium' ? folder : null)
  const { outputFiles } = await build({ entryPoints: [join(root, 'judge/pagerobot.ts')], bundle: true, format: 'iife', globalName: 'robot', target: 'es2023', write: false, logLevel: 'warning', plugins: [enginesOwn] })
  const open = (): Promise<Game> => openGame(folder, {
    browser, isForMany: more !== null && isForMany(more), link: `${address}${more?.code ?? ''}#${ticket}`, ...(more && { line: more.address, token: more.token }), rust: more ? more.rust : values.rust, width, height, isCardIdle: true, settings: BEST, words: ['-noshellmap', '-quickstart'], isGenerals, ...(isLaptop && LAPTOP_PAGE),
    // His page takes as many threads as it does for anybody with such a computer, and the rules have one of their own. With a number in its address it would call for each frame of them, and nothing would give way.
    ...(isLaptop && more?.rust !== '0' && { rust: undefined, asked: { ...LAPTOP_PAGE.asked, engine: 'rust' } }),
    onMessage: text => { if (!/swiftshader|GPU stall/i.test(text)) console.error(text.slice(0, 1000)) },
  })
  // Firefox breaks off the first way to a page now and then, before anything of ours is there. Who sits there presses the button once more.
  const game = await open().catch((error: unknown) => {
    if (!String(error).includes('NS_ERROR_ABORT')) throw error
    console.error('The browser has broken off the way to the page, and it is opened once more.')
    // The first one still waits for its worker, and nobody hears any more that it does not come.
    process.on('unhandledRejection', late => { if (!String(late).includes('waiting for event "worker"')) throw late })
    return open()
  })
  return { game, robot: outputFiles[0]!.text }
}
/** Somebody at the mouse: chooses, sends, looks around, and presses what the control bar has in its middle. What the page itself lays over the game he leaves alone: one of its buttons goes to another match. */
async function move({ page }: Game, dice: Dice): Promise<void> {
  const { mouse, keyboard } = page, what = dice.real()
  const at = (): [number, number] => [dice.between(0.05, 0.95) * width, dice.between(0.05, 0.7) * height]
  const isGame = (point: [number, number]): Promise<boolean> => page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.tagName === 'CANVAS', point)
  const click = async (point: [number, number], button: 'left' | 'right'): Promise<void> => {
    if (await isGame(point)) await mouse.click(...point, { delay: 40, button })
  }
  if (what < 0.35) await click(at(), 'left')
  else if (what < 0.55) await click(at(), 'right')
  else if (what < 0.75) {
    const from = at(), to = at()
    if (!await isGame(from) || !await isGame(to)) return
    await mouse.move(...from)
    await mouse.down()
    await mouse.move(...to, { steps: 5 })
    await mouse.up()
  } else if (what < 0.9) await click([dice.between(0.3, 0.7) * width, dice.between(0.8, 0.97) * height], 'left')
  else await keyboard.press(dice.one(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'h', 'e', 'q', '1', '2', 'Control+1', 'Control+2', 'x', 's', 'g']), { delay: dice.one([40, 400]) })
}

async function playOnPage(browser: BrowserName, player: PlayerOptions, say: (saying: Saying) => void, tell: ((look: Look) => void) | null): Promise<void> {
  const { game, robot: code } = await openPage(player.isGenerals, player, browser, tell !== null)
  process.on('SIGTERM', () => void game.close().finally(() => process.exit()))
  while (!(await game.ask(() => typeof Engine !== 'undefined' && Engine.G.TheLAN !== null))) await sleep(20) // Before the room is there: whoever comes back is in the game at once.
  await game.evaluate(`(() => { ${code}; globalThis.robot = { news: robot.${player.isHosted ? 'beginHosted' : 'begin'}(${JSON.stringify(player)}) } })()`) // One expression: a page in Firefox asks for it.
  let isKnown = false, isPlaying = false, isDone = false, hasReadIt = false, told = 0
  const dice = new Dice(player.seed + 1000 * player.people)
  /** When the game stops with an error the page begins anew by itself, without the robot. What it knows of the error it keeps (src/browser/page/main.ts). */
  const why = async (error: unknown): Promise<never> => {
    if (game.page.isClosed()) throw error
    const kept = await game.page.evaluate(() => `${(window as { failure?: string }).failure ?? 'no error is kept'}; on the page: ${document.body.innerText.slice(0, 400)}`).catch(String)
    throw new Error(`The page has begun anew: ${kept}`, { cause: error })
  }
  for (;;) {
    const news = await game.ask(() => robot.news()).catch(why)
    for (const saying of news.said ?? []) say(saying)
    if (news.isInRoom && !isKnown) say({ kind: 'in the room' })
    isKnown ||= news.isInRoom
    if (news.isPlaying && !isPlaying && !player.isHosted) {
      if (tell) void watchPage(game, 10, tell).catch(error => console.error(String(error)))
      if (player.profile) {
        const { from, seconds } = player.profile
        setTimeout(() => {
          const began = Date.now()
          void game.profile(seconds).then(profile => say({ kind: 'file', name: 'cpuprofile', data: Buffer.from(JSON.stringify({ ...profile, began })).toString('base64') }))
        }, from * 1000)
      }
      say({ kind: 'playing' })
      say({ kind: 'plays', settings: await game.ask(() => Engine.GameInfoToAsciiString(Engine.G.TheGameInfo)) })
      say({ kind: 'engine', engine: await game.ask(() => Engine.PlayedBy.engine) })
    }
    isPlaying ||= news.isPlaying
    if (news.frame > told) say({ kind: 'frame', frame: told = news.frame })
    // What src/browser/page/fault.ts shows him.
    if (!hasReadIt && await game.page.evaluate(() => document.body.innerText.includes('out of step with the others'))) {
      hasReadIt = true
      say({ kind: 'parted', parting: { frame: news.frame, how: 'as his page has told him', differences: '' } })
    }
    if (news.dump) say({ kind: 'dump', text: news.dump })
    for (const taken of news.orders) say({ kind: 'orders', ...taken })
    for (const [frame, sum] of news.sums ?? []) say({ kind: 'sum', frame, sum })
    for (const [name, data] of news.files) say({ kind: 'file', name, data })
    if (news.draws) say({ kind: 'draws', text: news.draws })
    if (news.report && !isDone) say({ kind: 'done', report: news.report })
    isDone ||= news.report !== null
    if (!news.isPlaying) {
      await sleep(300)
      continue
    }
    await move(game, dice)
    await sleep(dice.between(200, 1500))
  }
}
/** The orders of a game that is kept, in a page and without a relay: what happens there once more, as fast as it goes. */
async function playAgain(from: string): Promise<void> {
  const stream = JSON.parse(readFileSync(join(from, 'stream.json'), 'utf8')) as Stream, last = Number(values.last ?? stream.frames.length)
  const { game, robot: code } = await openPage(!stream.settings.startsWith('US='), null)
  while (!(await game.ask(() => typeof Engine !== 'undefined' && (Engine.G.TheShell?.isShellActive() ?? false)))) await sleep(200)
  await game.evaluate(`(() => { ${code}; globalThis.robot = { news: robot.playAgain(${JSON.stringify(stream)}, ${Number(values.slot)}, ${JSON.stringify({ last, detail: values.detail ?? `${last}-${last}`, every: Number(values.every ?? last) })}) } })()`)
  const write = textFile(join(from, 'again.txt')), writeDraws = textFile(join(from, 'draws.txt')), dice = new Dice(Number(values.seed))
  for (let isPlaying = true; isPlaying; await sleep(100)) {
    const news = await game.ask(() => robot.news())
    write(news.dump)
    writeDraws(news.draws ?? '')
    ;({ isPlaying } = news)
    if (values.mouse) await move(game, dice)
  }
  await game.close()
}
if (values.again) {
  await playAgain(resolve(values.again))
  process.exit()
}

if (values.player && values.away) await sitAway(Number(values.away), JSON.parse(values.player) as Seat, values.chips.split(' ').filter(Boolean), JSON.parse(process.env.AWAY_LEAD!) as string[], process.env.AWAY_KEY!)
if (values.player) {
  const seat = JSON.parse(values.player) as Seat, { place, options } = seat
  const say = (saying: Saying): void => void process.stdout.write(`${JSON.stringify(saying)}\n`)
  console.log(JSON.stringify({ pid: process.pid }))
  const tell = place === LAPTOP_PLACE ? (look: Look): void => void process.stdout.write(`${JSON.stringify({ look })}\n`) : null
  await (place === 'node' || place === 'light' ? playHere(options, say, seat) : isPage(place) ? playOnPage(tell ? 'chromium' : (place.split('-')[1] ?? 'chromium') as BrowserName, options, say, tell) : playInBrowser(place as BrowserName, options, say))
}

/** With --hosted pages, in the network of a player: his computer plays the match for all, if the relay asks it. */
if (values.plays) {
  const { address, code, token, threads } = JSON.parse(values.plays) as { address: string; code: string; token: number[]; threads: number }, [{ HostMachine }, { aroundInNode }] = await Promise.all([import('../src/host/machine.ts'), import('./rust/node-host.ts')])
  setFlagsFromString('--no-wasm-loop-unrolling')
  console.log(JSON.stringify({ pid: process.pid }))
  new HostMachine(aroundInNode(address, () => new WebAssembly.Module(readFileSync(join(root, 'build/rust/web-threads.wasm'))), { folders: [folder, join(folder, 'ZH_Generals')].filter(existsSync), maps: join(root, 'maps') }, threads), { code, token: Uint8Array.from(token), threads, loads: 0 })
}

/** Where the machines of --hosted listen, beside the relay */
const MACHINES = [8100, 8101]
/** The word for --hosted when no machine is there but those of the players, and beside how many of them a program goes */
const PAGES = 'pages', PLAYING = 3
/** The relay as it is */
if (values.relay) {
  if (values.war) tellClock(beat => console.log(JSON.stringify(beat)), true)
  const server = createServer()
  server.on('upgrade', request => delete request.headers.origin) // A page comes from another server here.
  const rooms = new Rooms({ addressOf: ({ headers, socket }) => String(headers['x-forwarded-for'] ?? socket.remoteAddress) }) // tools/relay/load.ts plays a crowd.
  if (values.shelf) rooms.keepIn(new Disk(values.shelf))
  if (values.referee) {
    const port = 8200, referee = spawn(values.referee, ['referee', `port=${port}`, `maps=${join(root, 'maps')}`], { stdio: ['ignore', 'ignore', 'inherit'] })
    for (const signal of ['SIGTERM', 'SIGINT'] as const) process.on(signal, () => process.exit())
    process.on('exit', () => referee.kill())
    rooms.letJudge(new NativeReferees(port, values.shelf ? join(values.shelf, '..') : null, console.error))
  }
  if (values.machines === PAGES) {
    rooms.relay.oneRuns = true
    rooms.letPagesPlay()
  } else if (values.machines) rooms.letPlay(new PlayingMachines(MACHINES.map(port => `ws://127.0.0.1:${port}`).join('+'), readFileSync(values.machines, 'utf8')))
  rooms.take(server)
  server.listen(Number(values.relay), '0.0.0.0', () => console.log(process.pid))
}

// A game

interface Scene {
  /** Else --seconds. */
  seconds?: number
  lines: string
  in?: string
  computers?: string
  watch?: string
  cut?: string
  reload?: string
  snip?: string
  slower?: string
  least?: string
  tired?: string
  wait?: string
  isTeams?: boolean
  team?: string
  ends?: string
  patience?: string
  map?: string
  leave?: string
  close?: string
  pause?: string
  crash?: string
  behind?: string
  sides?: string
  sleep?: string
  cheat?: string
  /** The host goes back to the last state that the relay keeps, in these seconds. */
  back?: string
  /** Seconds of a second game in the same room. */
  another?: string
  flip?: string
  cash?: string
  level?: string
  isLarge?: boolean
  isGenerals?: boolean
}
/** The machines after each minute: megabytes in memory, of each player with all of his browser, and the frame that he has reached. */
interface Minute { relay: { processor: number; memory: number }; memory: number[]; frames: number[] }
/** What is said of a game in the table. */
export interface Result {
  name: string
  scene: Scene
  /** Of the game, and of the clock on the wall. */
  seconds: number
  took?: number
  minutes?: Minute[]
  /** When this program itself stood still for half a second and more, by the clock of the machine: then it had no time or no memory for anybody. */
  stalls?: { at: number; ms: number }[]
  players: { place: string; line: string; report: Report | null; up: number; down: number; isWatching: boolean; isClosed?: boolean }[]
  /** Frames that all have, and what differed. */
  compared: number
  different: string[]
  /** With the engine in Rust: who had parted from the others, and what of his state was another one. */
  partings?: { who: number; frame: number; how: string; differences: string }[]
  /** How many programs wanted each processor of this machine, in the mean of the minutes. Above 1 all have waited for it, and a standstill says little of the game. */
  load?: number
  /** With --war: how the clock went, and how the laptop, minute by minute, and each second of it. */
  course?: string
  beats?: Beat[]
  looks?: Look[]
  /** Programs that ended by themselves, with their words. */
  ends?: string[]
  /** Whose state was another one than that of the most, or of the others, by what each has written down of it: also where nobody has said a word of it. */
  apart?: Apart[]
  /** Who has got other orders than the others, and in which frame for the first time. */
  otherOrders?: { who: number; frame: number }[]
  /** Sums that somebody has given to the relay and that were not those of the most, by what each has given at last, and from which frame to which somebody played on and gave none. */
  wrongSums?: { who: number; frames: number[] }[]
  silent?: { who: number; from: number; to: number; isToTheEnd: boolean }[]
  /** Who has gone on from the state of another machine, behind which frame, and in which one he was. */
  tookStates?: { who: number; frame: number; was: number }[]
  /** Who was told by the relay that the sums differ, and who has found the line closed. */
  heardDiffers?: { who: number; frame: number }[]
  closedLines?: { who: number; reason: string; frame: number }[]
  /** Which engine each has, by what he has loaded. */
  engines?: [who: number, engine: string][]
  /** What was done to whom (-1: to all), in the frame that the first one had reached, for so many seconds. The clock of the game is behind that on the wall wherever it has waited. */
  happened?: { what: string; who: number; frame: number; seconds: number }[]
  /** With --hosted: what the machines have said of trouble, who had to be told everything anew, who has given how many orders and how many of them have counted, and the score that each has seen. */
  machineSaid?: string[]
  anew?: { who: number; frame: number; why: string }[]
  sent?: ({ who: number } & Sent)[]
  scores?: [who: number, score: string][]
  relay: { processor: number; memory: number; atRest: number }
}

const SCENES: { [name: string]: Scene } = {
  '50/0': { lines: '50/0,50/0' },
  '50/1': { lines: '50/1,50/1' },
  '50/5': { lines: '50/5,50/5' },
  '150/0': { lines: '150/0,150/0' },
  '150/1': { lines: '150/1,150/1' },
  '150/5': { lines: '150/5,150/5' },
  '300/0': { lines: '300/0,300/0' },
  '300/1': { lines: '300/1,300/1' },
  '300/5': { lines: '300/5,300/5' },
  uneven: { lines: '50/0,300/1' },
  cut: { lines: '50/0,50/0', cut: '1:40+20' },
  'connections end': { lines: '50/0,50/0', snip: '1:5' },
  reload: { lines: '50/0,50/0', reload: '1:40+2' },
  'reload and wait': { lines: '50/0,50/0', reload: '1:40+2', patience: '600' },
  'half speed': { lines: '50/0,50/0', slower: '1:2' },
  'too slow': { lines: '50/0,50/0', least: '1:50' },
  eight: { lines: '50/0,50/1,150/0,150/1,50/0,50/1,150/0,300/1', in: 'node,light,light,light,light,light,light,node', watch: '30' },
  'eight engines': { lines: '50/0,50/1,150/0,150/1,50/0,50/1,150/0,300/1', watch: '30' },
  browsers: { lines: '50/1,50/1,50/1,50/1', in: 'chromium,firefox,webkit,node' },
}
/** The same for how long the others wait and what happens then. They have a table of their own. */
const WAITS: typeof SCENES = {
  'gone for 20 s': { lines: '50/0,50/0,50/0', cut: '1:30+20', patience: '600' },
  'gone for 40 s': { lines: '50/0,50/0,50/0', cut: '1:30+40', patience: '600' },
  'gone for 200 s': { lines: '50/0,50/0', cut: '1:30+200', patience: '600', seconds: 270 },
  'gone again and again': { lines: '50/0,50/0,50/0', cut: '1:20+20,1:50+20,1:80+20,1:110+20,1:140+20', patience: '600', wait: '30/60/computer', seconds: 180 },
  'back while the computer takes over': { lines: '50/0,50/0', cut: '1:20+34,1:65+35,1:110+36', patience: '600', seconds: 150 },
  'slow for a while': { lines: '50/0,50/0,50/0', tired: '1:30+70', patience: '600', seconds: 150 },
  'tournament and gone for 80 s': { lines: '50/0,50/0,50/0', cut: '1:20+80', patience: '30', wait: '60/300/lost' },
  'teams of two and gone for 40 s': { lines: '50/0,50/0,50/0,50/0', isTeams: true, cut: '1:30+40', patience: '600', wait: '30/180/allies' },
  'stands still for 40 s': { lines: '50/0,50/0', cut: '1:30+40', patience: '600', wait: '30/180/stands' },
  'eight in teams': { lines: '50/0,50/1,150/0,150/1,50/0,50/1,150/0,300/1', in: 'node,node,node,light', isTeams: true, cut: '1:30+45,3:90+45,2:140+20', patience: '600', seconds: 200 },
}

/** Milliseconds for a frame of a machine that is tired. */
const TIRED = 80
/** With --rust: too many for 60 steps a second, and with 30 it is half. */
const TIRED_OF_60 = 28
const waitOf = (text: string | undefined): Waiting | undefined => {
  if (!text) return undefined
  const [each, inAll, then] = text.split('/')
  return { each: Number(each), inAll: Number(inAll), then: THEN.find(name => name === then)! }
}
/** Whoever has run no frame for so many milliseconds, when all is over that was to happen, does not come back. */
const STANDS = 200_000
const fileName = (name: string): string => name.replace(/\W+/g, '-')
const lineOf = (text: string): Line => {
  const [delay = 50, loss = 0, uneven = 0] = text.split('/').map(Number)
  return { delay, loss, uneven }
}
interface Event { player: number; at: number; length: number }
/** "1:40+20" is player 1, at 40, for 20. */
const eventsOf = (text = ''): Event[] => text.split(',').filter(Boolean).map(one => {
  const [, player, at, length = 0] = /^(?:(\d+):)?([\d.]+)(?:\+([\d.]+))?$/.exec(one) ?? (() => { throw new Error(`${one} is not understood`) })()
  return { player: Number(player ?? -1), at: Number(at), length: Number(length) }
})
const eventsFor = (player: number, text: string | undefined): Event[] => eventsOf(text).filter(event => event.player === player)

/** A whole game as people play it, invented from a number, with all that may happen in an evening. */
function night(number: number): Scene & { seconds: number } {
  const dice = new Dice(number * 7919), isGenerals = dice.chance(0.25), isLarge = !isGenerals && dice.chance(0.4)
  const seconds = 60 * (Number(values.minutes) || dice.one([20, 20, 30, 40, 60]))
  const total = dice.chance(0.75) ? 8 : dice.one([4, 6]), computers = dice.below(total === 8 ? 4 : 2), people = total - computers, all = Array.from({ length: people }, (_, i) => i)
  const place = (): string => { const n = dice.real(); return n < 0.12 ? 'chromium' : n < 0.22 ? 'firefox' : n < 0.37 ? 'page' : 'node' }
  const time = (): number => Math.round(dice.between(60, seconds - 120))
  const others = dice.some(all.slice(1), people)
  const isTeams = dice.chance(0.5)
  const some = (chance: number, length: (() => number) | null): string => all.flatMap(i => (dice.chance(chance) ? [`${i}:${time()}${length ? `+${length()}` : ''}`] : [])).join(',')
  return {
    seconds, isGenerals, isLarge, map: String(1 + dice.below(60)), computers: String(computers), in: ['node', ...all.slice(1).map((_, i) => (i < 4 ? place() : 'light')), 'node'].join(','), // Eight engines are too much for one machine beside other work.
    lines: all.map(() => `${dice.one([25, 40, 60, 90, 125, 180, 230, 300])}/${dice.one([0, 0, 0.5, 1, 1, 2, 5])}/${dice.one([0, 0, 5, 15, 40])}`).join(','),
    cut: some(0.6, () => Math.round(5 * 12 ** dice.real())), reload: some(0.2, () => dice.one([1, 3, 10, 40])), snip: dice.chance(0.5) ? `${others[0]}:${dice.one([20, 60, 180])}` : '',
    slower: dice.chance(0.6) ? `${others[1]}:2` : '', least: dice.chance(0.15) ? `${others[2]}:40` : '', leave: people > 4 && dice.chance(0.5) ? `${others[3]}:${time()}` : '', close: people > 4 && dice.chance(0.3) ? `${others[0]}:${time()}` : '',
    pause: dice.chance(0.5) ? `${time()}+${dice.one([5, 20, 60])}` : '', patience: dice.one(['5', '20', '600']),
    cash: '100000', level: 'easy', // Else a game among people who only try things is over soon.
    isTeams, wait: dice.one(['', '', '10/60/computer', '10/60/stands', '20/120/lost', isTeams ? '10/60/allies' : '5/20/computer']), tired: dice.chance(0.3) ? `${others[1]}:${time()}+60` : '',
    watch: dice.one(['', '1', `${time()}`, `${time()},${time()}`]), behind: dice.one(['0', '0', '60', '180']), crash: dice.chance(0.3) ? `${time()}+${dice.one([1, 5, 20])}` : '',
  }
}

/** With the engine in Rust: an evening's game invented from a number, for whoever plays rooms until nothing breaks. Few troubles each time, so that one sees what has come of which. */
function roomOf(number: number): Scene & { seconds: number } {
  const dice = new Dice(number * 104729), total = dice.one([2, 2, 3, 4, 4, 6, 8]), people = Math.max(2, total - dice.one([0, 0, 1, 1, 2, 4])), all = Array.from({ length: people }, (_, i) => i)
  const seconds = 60 * (Number(values.minutes) || dice.one([5, 8, 8, 12, 20])), one = (): number => dice.below(people), time = (): number => Math.round(dice.between(20, seconds - 90))
  const often = (text: () => string): string => Array.from({ length: dice.one([1, 1, 2, 4]) }, text).join(',')
  const troubles: (() => Partial<Scene>)[] = [
    () => ({ cut: often(() => `${one()}:${time()}+${dice.one([2, 8, 20, 45])}`) }),
    () => ({ reload: often(() => `${one()}:${time()}+${dice.one([1, 3, 10, 40])}`) }),
    () => ({ reload: `${one()}:${dice.between(0, 3).toFixed(1)}+${dice.one([2, 15, 40])}` }), // His page is not there yet when the game begins.
    () => ({ sleep: often(() => `${one()}:${time()}+${dice.one([3, 15, 40, 80])}`) }),
    () => ({ leave: `${one()}:${time()}` }),
    () => ({ close: `${Math.max(1, one())}:${time()}` }),
    () => ({ watch: often(() => String(dice.one([1, time()]))), behind: dice.one(['0', '0', '60']) }),
    () => ({ slower: `${one()}:2` }),
    () => ({ least: `${one()}:${dice.one([40, 55])}` }),
    () => ({ tired: `${one()}:${time()}+60` }),
    () => ({ cheat: often(() => `${one()}:${time()}+${dice.one([10, 60])}`) }),
    () => ({ crash: `${time()}+${dice.one([1, 5, 20])}` }),
    () => ({ snip: `${one()}:${dice.one([5, 20, 60])}` }),
    () => ({ pause: `${time()}+${dice.one([5, 20])}` }),
    () => ({ back: String(Math.max(90, time())) }),
    () => ({ flip: often(() => `${one()}:${time()}`) }),
  ]
  const isTeams = total > 2 && dice.chance(0.4), another = people > 2 && dice.chance(0.4) ? '90' : undefined, perLine = dice.one([0, 1, 2])
  const line = (): string => perLine === 0 ? `${dice.one([20, 50, 80])}/0` : `${dice.one([25, 40, 60, 90, 125, 180, 230, 300])}/${dice.one([0, 0.5, 1, 2, 5])}/${dice.one([0, 5, 15, 40])}`
  return {
    seconds, another, computers: String(total - people), map: String(1 + dice.below(60)), lines: all.map(line).join(','), in: all.map(i => (i > 0 && another === undefined && dice.chance(0.15) ? 'page' : 'node')).join(','), isTeams, isLarge: dice.chance(0.7), sides: Array.from({ length: total }, () => dice.below(12)).join(','), cash: dice.one(['10000', '50000']),
    patience: dice.one(['5', '20', '600']), wait: dice.one(['', '', '', '10/60/computer', '10/60/stands', '20/120/lost', isTeams ? '10/60/allies' : '5/20/computer']), ...Object.assign({}, ...dice.some(troubles, dice.one([0, 1, 1, 1, 2, 2, 4])).map(trouble => trouble())),
  }
}

/** User and system time in milliseconds, and megabytes in memory. */
function costOf(pid: number): { processor: number; memory: number } {
  const stat = readFileSync(`/proc/${pid}/stat`, 'utf8').split(') ')[1]!.split(' ')
  return { processor: (Number(stat[11]) + Number(stat[12])) * 10, memory: Math.round(Number(/VmRSS:\s+(\d+)/.exec(readFileSync(`/proc/${pid}/status`, 'utf8'))![1]) / 1000) }
}
/** Megabytes of a program with all that it has started. */
function memoryOf(pid: number | undefined): number {
  if (pid === undefined) return 0
  try {
    return costOf(pid).memory + readFileSync(`/proc/${pid}/task/${pid}/children`, 'utf8').trim().split(' ').filter(Boolean).reduce((sum, child) => sum + memoryOf(Number(child)), 0)
  } catch {
    return 0
  }
}

const laptopOf = (): { of: number; cores: number } => {
  const [of, cores] = values.laptop.split('x').map(Number) as [number, number]
  return { of, cores }
}
/** These programs have a laptop's processors from now on, and not this machine's. */
function slowDown(programs: () => number[]): SlowCores {
  const { of, cores } = laptopOf()
  return new SlowCores(cores, partOfLaptop(of), programs)
}

/** On how many threads he has the engine in Rust */
const rustOf = (who: number): string => values.rust!.split(',')[who] ?? values.rust!.split(',').at(-1)!

async function play(name: string, scene: Scene, seconds = Number(values.seconds)): Promise<Result> {
  const last = seconds * 30, file = (who: number): string => join(work, `${who}.txt`), secondFile = (who: number): string => join(work, `${who}-second.txt`)
  const lines = scene.lines.split(','), people = lines.length
  const watchers = scene.watch?.split(',').filter(Boolean).map(Number) ?? []
  for (const _ of watchers) lines.push('50/0')
  const computers = Number(scene.computers ?? 0), map = scene.map ?? values.map, isMany = isForMany({ people, computers })
  if (isMany && (!isRust || scene.isGenerals)) throw new Error('more than eight play Zero Hour with the engine in Rust alone')
  const places = lines.map((_, i) => (scene.in ?? 'node').split(',')[i] ?? (scene.in ?? 'node').split(',').at(-1)!)
  if (isPage(places[0]!)) throw new Error('the first player makes the room, and a page does that here for nobody')
  const network = new Network(`nr${process.pid % 10000}`, lines.map(lineOf))
  /** With our own maps in it, where one is played by its name or so many play. A page has them by itself, and browsers leave out what is a link. */
  const games = isMany || /\D/.test(map) ? withOurMaps(folder) : folder
  const children: ChildProcess[] = [], words = new Map<number | 'relay', string>(), partings: NonNullable<Result['partings']> = [], lastWords: string[] = [], tookStates = new Set<number>(), settings = new Map<number, string>(), orders = new Map<number, Map<number, Taken>>(), sums = new Map<number, [frame: number, sum: number][]>(), progress = new Map<number, number[]>(), engines = new Map<number, string>(), statesTaken: NonNullable<Result['tookStates']> = [], heardDiffers: NonNullable<Result['heardDiffers']> = [], closedLines: NonNullable<Result['closedLines']> = [], machineSaid: string[] = [], anew: NonNullable<Result['anew']> = [], sent: NonNullable<Result['sent']> = [], scores = new Map<number, string>(), happened: NonNullable<Result['happened']> = []
  const enter = (who: number | 'relay', call: string[]): ChildProcess => {
    const [command, ...rest] = [...network.words(who), ...call]
    return hear(who, spawn(command!, rest, { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] }))
  }
  const hear = (who: number | 'relay', child: ChildProcess): ChildProcess => {
    child.stderr!.on('data', (piece: Buffer) => {
      console.error(`${name}, ${who}: ${String(piece).slice(0, 2000)}`)
      words.set(who, `${words.get(who) ?? ''}${String(piece)}`.slice(-3000))
    })
    children.push(child)
    return child
  }
  mkdirSync(work, { recursive: true })
  const pids = new Map<number, number>(), laptop = places.indexOf(LAPTOP_PLACE), beats: Beat[] = [], looks: Look[] = [], weights: Weight[] = []
  let slow: SlowCores | null = null
  /** With --hosted pages the programs beside the players that can play the match for all, by who sits there */
  const beside = new Map<number, number>()
  /** The programs of the players. One that ends by itself has failed. */
  const programs = new Map<number, ChildProcess>()
  try {
    const startRelay = (): Promise<number> => {
      const relay = enter('relay', [process.execPath, fileURLToPath(import.meta.url), folder, '--relay', String(PORT), '--shelf', join(work, 'shelf'), ...(values.referee ? ['--referee', values.referee] : []), ...(values.war ? ['--war'] : []), ...(values.hosted ? ['--machines', values.hosted === PAGES ? PAGES : join(work, 'key')] : [])]), lines = createInterface(relay.stdout!)
      return new Promise(done => lines.on('line', line => (line.startsWith('{') ? void beats.push(JSON.parse(line) as Beat) : done(Number(line)))))
    }
    const hearMachine = (who: string, machine: ChildProcess, hears?: (line: string) => boolean): void => {
      const write = textFile(join(work, `machine-${who}.log`))
      for (const stream of [machine.stdout!, machine.stderr!]) createInterface(stream).on('line', line => {
        if (hears?.(line)) return
        write(`${line}\n`)
        if (/differ|panicked|broken off|cannot|break off|begin anew|goes on with the match|no longer/.test(line)) machineSaid.push(`machine ${who}: ${line}`)
      })
    }
    if (values.hosted && values.hosted !== PAGES) {
      writeFileSync(join(work, 'key'), randomBytes(32).toString('hex'))
      for (const [i, port] of MACHINES.entries()) {
        const machine = enter('relay', ['env', `ZEROHOUR=${games}`, `GENERALS=${join(folder, 'ZH_Generals')}`, 'THREADS=2', values.hosted, 'keep', 'stand', `port=${port}`, `key=${join(work, 'key')}`, `save=${join(work, `machine-${i}`)}`, `other=127.0.0.1:${MACHINES[1 - i]}`, `maps=${join(root, 'maps')}`])
        hearMachine(String(i), machine)
      }
    }
    let relayPid = await startRelay(), spent = 0
    /** Of all programs of the relay, one after the other. */
    const relayCost = (): { processor: number; memory: number } => {
      const { processor, memory } = costOf(relayPid)
      return { processor: spent + processor, memory }
    }
    const atRest = relayCost().memory

    const tokens = lines.map(() => [...randomBytes(16)])
    const reports: (Report | null)[] = lines.map(() => null)
    let playsAt = 0, code = '', set = ''
    const waiting: [is: () => boolean, done: () => void][] = []
    let fail = (_: Error): void => {}
    const until = (is: () => boolean): Promise<void> => new Promise((done, failed) => {
      if (playsAt === 0) fail = failed // Later the table says who has not come to an end.
      if (is()) done()
      else waiting.push([is, done])
    })
    const look = (): void => { for (const wait of waiting.splice(0)) wait[0]() ? wait[1]() : waiting.push(wait) }
    const there = new Set<number>()
    /** Whose program has ended by itself. */
    const died = new Set<number>()
    /** How far each one is, and when he said it. */
    const told = lines.map(() => ({ frame: 0, at: performance.now() }))
    const stream = { settings: '', frames: [] as object[][] }
    const playBeside = (who: number): void => {
      if (values.hosted !== PAGES || who >= Math.min(people, PLAYING) || places[who] !== 'node') return
      hearMachine(String(who), enter(who, [process.execPath, fileURLToPath(import.meta.url), games, '--plays', JSON.stringify({ address: `ws://${network.address(who)}:${PORT}`, code, token: tokens[who]!, threads: 2 })]), line => {
        const [, pid] = /^\{"pid":(\d+)\}$/.exec(line) ?? []
        if (pid) beside.set(who, Number(pid))
        return pid !== undefined
      })
    }
    const start = (who: number): void => {
      if (code !== '') playBeside(who)
      const { patience = values.patience, behind = '0', isLarge = false, isGenerals = false, isTeams = false } = scene, [tired] = eventsFor(who, scene.tired)
      const of = (text: string | undefined): number | null => eventsFor(who, text)[0]?.at ?? null, leaves = of(scene.leave), gives = of(scene.ends), misses = of(values.miss), mute = of(values.mute)
      const options: PlayerOptions = {
        address: `ws://${network.address(who)}:${PORT}/line`, isSingle: values.single, isLight: places[who] === 'light', code, token: tokens[who]!, name: `robot ${who}`, people, computers, map, cash: Number(scene.cash || values.cash), proRules: values.pro, ...(set && { set }), ...(scene.level && { level: scene.level }), pace: values.war ? 0 : Number(values.pace), seed: Number(values.seed), last, every: Number(values.every ?? (isRust ? (values.war ? 300 : 1) : last)),
        ...(values.detail && { detail: values.detail }), ...(places[who] === LAPTOP_PLACE && values.profile && { profile: { from: eventsOf(values.profile)[0]!.at, seconds: eventsOf(values.profile)[0]!.length } }), slower: of(scene.slower) ?? 1, least: of(scene.least) ?? 0, patience: Number(patience),
        isLarge: isLarge || isMany, isHosted: values.hosted !== undefined, isGenerals, records: values.recording, sides: scene.sides, another: Number(scene.another ?? values.another ?? 0) * 30, isFree: (values.free || places[who] === LAPTOP_PLACE) && !values.called.split(',').includes(String(who)), cheats: eventsFor(who, scene.cheat).map(({ at, length }) => ({ from: at, until: at + length })), flips: eventsFor(who, scene.flip ?? values.flip).map(({ at }) => at * 30), ...(who === 0 && (scene.back || values.back) && { goesBack: (scene.back || values.back!).split(',').map(Number) }), rust: rustOf(who), isTeams, teams: scene.team || undefined, wait: waitOf(scene.wait), ...(tired && { tired: { from: tired.at, until: tired.at + tired.length, least: values.rust && values.rust !== '0' ? TIRED_OF_60 : TIRED } }), watch: Number(behind), keeps: who === 0, pauses: eventsOf(scene.pause).map(({ at, length }) => ({ from: at * 30, seconds: length })), ...(leaves !== null && { leaves: leaves * 30 }), ...(gives !== null && { givesUp: gives * 30 }), ...(misses !== null && { misses: misses * 30 }), isSecretive: values.secret === String(who), ...(mute !== null && { mute: mute * 30 }),
      }
      const chips = places[who] === 'node' ? CHIPS[values.chips.split(',')[who] ?? ''] ?? [] : [], seat = JSON.stringify({ place: places[who]!, options, isOld: values.old === String(who), setNumber: who === 0 && values.set && set === '' ? Number(values.set) : undefined } satisfies Seat), away = eventsFor(who, values.away)[0]?.at
      const child = away === undefined ? enter(who, [process.execPath, ...chips, fileURLToPath(import.meta.url), places[who] === 'node' || places[who] === 'light' ? games : folder, '--player', seat])
        : hear(who, spawn(process.execPath, [fileURLToPath(import.meta.url), folder, '--away', String(away), `--chips=${chips.join(' ')}`, '--player', seat], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, AWAY_LEAD: JSON.stringify(network.words(who)) } }))
      programs.set(who, child)
      told[who] = { frame: 0, at: performance.now() }
      child.on('exit', (code, signal) => {
        if (programs.get(who) !== child) return
        died.add(who)
        lastWords.push(`${who} in frame ${told[who]!.frame}: ${code ?? signal}, ${(words.get(who) ?? '').trim()}`)
        console.error(`${name}: the program of player ${who} has ended with ${code ?? signal}`)
        fail(new Error(`${name}: no player ${who}`))
        look()
      })
      let write = textFile(file(who))
      createInterface(child.stdout!).on('line', text => {
        if (!text.endsWith('}')) return // Half a line of a program that has ended
        const saying = JSON.parse(text) as Saying | { pid: number } | { look: Look }
        if ('pid' in saying) return void pids.set(who, saying.pid)
        if ('look' in saying) return void looks.push(saying.look)
        if (saying.kind === 'dump') write(saying.text)
        else if (saying.kind === 'flipped') console.log(`${name}: in frame ${saying.frame} a bit of ${who} is another one: ${saying.what}`)
        else if (saying.kind === 'match over') {
          write = textFile(secondFile(who))
          told[who] = { frame: 0, at: performance.now() }
        } else if (saying.kind === 'differs') heardDiffers.push({ who, frame: saying.frame }), console.log(`${name}: ${who} hears in frame ${saying.now} that the sums of frame ${saying.frame} differ: ${saying.sums}`)
        else if (saying.kind === 'took') {
          tookStates.add(who)
          statesTaken.push({ who, frame: saying.frame, was: saying.was })
          console.log(`${name}: ${who} has the state of another machine behind frame ${saying.frame}, and was in frame ${saying.was}`)
        } else if (saying.kind === 'goes on') console.log(`${name}: ${who} goes on from frame ${saying.from}, and was in frame ${saying.was}`)
        else if (saying.kind === 'parted') partings.push({ who, ...saying.parting }), console.log(`${name}: ${who} had parted from frame ${saying.parting.frame} on, and is back ${saying.parting.how}, now in frame ${told[who]!.frame} or later. What differed:\n${saying.parting.differences}`)
        else if (saying.kind === 'file') writeFileSync(join(work, `${who}.${saying.name}`), Buffer.from(saying.data, 'base64'))
        else if (saying.kind === 'draws') writeFileSync(join(work, `${who}-draws.txt`), saying.text)
        else if (saying.kind === 'code') {
          code = saying.code
          playBeside(who)
        }
        else if (saying.kind === 'in the room') there.add(who)
        else if (saying.kind === 'playing') playsAt ||= performance.now()
        else if (saying.kind === 'frame') {
          told[who] = { frame: saying.frame, at: performance.now() }
          ;(progress.get(who) ?? progress.set(who, []).get(who)!).push(saying.frame)
        }
        else if (saying.kind === 'plays') settings.set(who, saying.settings)
        else if (saying.kind === 'settings') stream.settings = saying.text
        else if (saying.kind === 'entries') stream.frames[saying.frame - 1] = saying.entries.map(entry => 'change' in entry ? entry : { slot: entry.slot, bytes: Buffer.from(entry.bytes).toString('base64') })
        else if (saying.kind === 'done') reports[who] = saying.report
        else if (saying.kind === 'orders') orders.set(who, (orders.get(who) ?? new Map<number, Taken>()).set(saying.frame, saying))
        else if (saying.kind === 'set') set = saying.set
        else if (saying.kind === 'sum') (sums.get(who) ?? sums.set(who, []).get(who)!).push([saying.frame, saying.sum])
        else if (saying.kind === 'stands') console.log(`${name}: ${who} stands in frame ${saying.frame}: ${saying.about}`)
        else if (saying.kind === 'engine') engines.set(who, saying.engine)
        else if (saying.kind === 'anew') anew.push({ who, frame: saying.frame, why: saying.why })
        else if (saying.kind === 'sent') sent.push({ who, given: saying.given, counted: saying.counted, all: saying.all, met: saying.met, last: saying.last })
        else if (saying.kind === 'score') scores.set(who, saying.score)
        else if (saying.kind === 'tunnel stood') {
          happened.push({ what: TUNNEL, who, frame: Math.max(0, Math.round(Math.max(...told.map(({ frame }) => frame)) - saying.ms * 30 / 1000)), seconds: saying.ms / 1000 })
          console.log(`${name}: the tunnel to the machine of ${who} let nothing through for ${saying.ms} ms`)
        }
        else if (saying.kind === 'closed') closedLines.push({ who, reason: saying.reason, frame: told[who]!.frame }), console.error(`${name}: the relay has closed the line of ${who}: ${saying.reason}`)
        look()
      })
    }
    start(0)
    await until(() => code !== '')
    for (let who = 1; who < people; who++) {
      start(who)
      if (who === laptop) slow = slowDown(() => [...(pids.has(who) ? below(pids.get(who)!).map(({ id }) => id) : []), ...(values['relay-on'] === String(who) ? [relayPid] : [])])
      await until(() => there.has(who)) // One after the other, so that each has the slot of his number.
    }
    await until(() => playsAt > 0)
    const before = relayCost().processor, traffic = lines.map((_, i) => network.traffic(i)), counted = performance.now()
    const at = async (second: number): Promise<void> => sleep(Math.max(0, playsAt + second * 1000 - performance.now()))
    let isOver = false
    const events: Promise<void>[] = []
    /** At its time, as long as the game is played. */
    const plan = (second: number, then: () => Promise<void> | void): void => void events.push(at(second).then(() => (isOver ? undefined : then())))
    for (const what of ['cut', 'sleep', 'reload', 'crash', 'tired', 'pause', 'close', 'leave'] as const) for (const { player, at, length } of eventsOf(scene[what])) plan(at, () => void happened.push({ what, who: player, frame: Math.max(...told.map(({ frame }) => frame)), seconds: length }))
    const kill = (who: number): void => {
      programs.delete(who)
      process.kill(pids.get(who)!, places[who] === 'node' ? 'SIGKILL' : 'SIGTERM')
      pids.delete(who)
      if (beside.has(who)) process.kill(beside.get(who)!, 'SIGKILL')
      beside.delete(who)
    }
    for (const [i, second] of watchers.entries()) plan(second, () => start(people + i))
    for (const { player, at: every } of eventsOf(scene.snip)) for (let second = every; second < seconds; second += every) plan(second, () => network.snip(player, PORT))
    for (const { player, at, length } of eventsOf(scene.cut)) {
      plan(at, () => network.set(player, { delay: 0, loss: 100 }))
      plan(at + length, () => network.set(player, network.lines[player]!))
    }
    for (const { player, at, length } of eventsOf(scene.sleep)) {
      plan(at, () => {
        network.set(player, { delay: 0, loss: 100 })
        network.signal(player, 'STOP')
      })
      plan(at + length, () => {
        network.signal(player, 'CONT')
        network.set(player, network.lines[player]!)
      })
    }
    const hasClosed = new Set<number>()
    for (const { player, at } of eventsOf(scene.close)) {
      plan(at, () => {
        if (reports[player]) return
        hasClosed.add(player)
        if (pids.has(player)) kill(player)
      })
    }
    for (const { player, at, length } of eventsOf(scene.reload)) {
      plan(at, async () => {
        if (!pids.has(player) || reports[player]) return
        kill(player)
        await sleep(length * 1000)
        if (!hasClosed.has(player)) start(player)
      })
    }
    for (const { at, length } of eventsOf(scene.crash)) {
      plan(at, async () => {
        spent += costOf(relayPid).processor
        process.kill(relayPid, 'SIGKILL')
        await sleep(length * 1000)
        relayPid = await startRelay()
      })
    }
    const minutes: Minute[] = [], stalls: NonNullable<Result['stalls']> = []
    let lookedAt = Date.now()
    const beat = setInterval(() => {
      const now = Date.now()
      if (now - lookedAt > 500) stalls.push({ at: lookedAt, ms: now - lookedAt })
      lookedAt = now
    }, 50)
    const loads: number[] = [], began = Date.now()
    /** How long each of his threads has worked by then. */
    let worked = { at: 0, of: new Map<number, number>(), taken: taken() }
    const weigh = laptop < 0 ? undefined : setInterval(() => {
      // A program of its own, or nobody here would hear anything meanwhile.
      spawn(process.execPath, [join(root, 'tools/laptop/speed.ts')], { stdio: ['ignore', 'pipe', 'inherit'] }).stdout.on('data', (text: Buffer) => {
        const speed = parseFloat(String(text)), may = partOfLaptop(laptopOf().of, speed), at = Date.now()
        slow?.set(may)
        if (!pids.has(laptop)) return
        const all = below(pids.get(laptop)!), now = new Map(all.flatMap(({ id }) => [...threadsOf(id)].map(([thread, { milliseconds }]) => [thread, milliseconds] as const)))
        const spent = [...now].map(([thread, milliseconds]) => (milliseconds - (worked.of.get(thread) ?? milliseconds)) / (at - worked.at))
        if (worked.at > 0) weights.push({ at, megabytes: all.reduce((sum, { id }) => sum + megabytesOf(id), 0), speed, may, busiest: Math.max(...spent), all: sum(spent), taken: takenSince(worked.taken) })
        worked = { at, of: now, taken: taken() }
      })
    }, 20_000)
    const watch = setInterval(() => {
      loads.push(loadavg()[0]! / availableParallelism())
      try {
        const now: Minute = { relay: relayCost(), memory: lines.map((_, i) => memoryOf(pids.get(i))), frames: told.map(({ frame }) => frame) }
        if (minutes.push(now) % 5 === 0) console.error(`${name}, minute ${minutes.length}: frames ${now.frames.join(' ')}; MB ${now.memory.join(' ')}; the relay ${now.relay.memory} MB, ${now.relay.processor / 1000} s`)
      } catch {} // The game has ended.
    }, 60_000)
    /** Without an engine nobody sees that a game is won. */
    const isLeftOver = (i: number): boolean => places[i] === 'light' && reports.some(report => report?.over)
    const missing = (): number[] => lines.flatMap((_, i) => (reports[i] || isLeftOver(i) || hasClosed.has(i) || died.has(i) || (i >= people && !programs.has(i)) ? [] : [i]))
    await Promise.race([at(seconds), until(() => missing().length === 0)])
    const after = relayCost(), span = (performance.now() - counted) / 1000
    const used = lines.map((_, i) => network.traffic(i))
    // Whoever stood still ends later.
    while (missing().length > 0 && missing().some(who => performance.now() - told[who]!.at < STANDS)) await sleep(500)
    clearInterval(watch)
    clearInterval(beat)
    clearInterval(weigh)
    isOver = true
    const took = (performance.now() - playsAt) / 1000
    const players = lines.map((line, i) => ({ place: places[i]!, line, report: reports[i]!, isClosed: hasClosed.has(i), up: (used[i]!.up - traffic[i]!.up) / span, down: (used[i]!.down - traffic[i]!.down) / span, isWatching: i >= people }))
    const { compared, different, apart = [] }: Compared = values.hosted ? { compared: 0, different: [] } : await (isRust || values.back ? compareHealed : compare)(lines.flatMap((_, i) => (places[i] === 'light' || !existsSync(file(i)) ? [] : [i])), file, i => hasClosed.has(i) || died.has(i) || (reports[i]?.hasLeft ?? false))
    const second = [...lines.keys()].filter(i => existsSync(secondFile(i)) && !hasClosed.has(i) && !died.has(i))
    if (second.length > 1) different.push(...(await (isRust ? compareHealed(second, secondFile) : compare(second, secondFile, () => false))).different.map(text => `in the second game ${text}`))
    for (const [i, { report, place }] of players.entries()) if (report && place !== 'light' && report.differs !== null) different.push(`the relay has told ${i} of a difference in frame ${report.differs}`)
    const changesOf = (i: number): string => JSON.stringify(reports[i]?.changes.filter(({ frame }) => frame < Math.min(last, ...reports.map(report => report?.over ?? last)) - 60))
    // Who goes on from a state has not seen what was said before it, and who has left what was said afterwards. A page that was loaded again does not say that it has one, and a light one sees none.
    const hasSeenAll = (i: number): boolean => places[i] !== 'light' && !tookStates.has(i) && !(isPage(places[i]!) && eventsFor(i, scene.reload).length > 0)
    const [whole, ...wholes] = [...lines.keys()].filter(i => reports[i] && !reports[i].hasLeft && hasSeenAll(i))
    // Where a machine plays each hears of them when they come, and nobody has all.
    for (const i of values.hosted ? [] : wholes) if (changesOf(i) !== changesOf(whole!)) different.push(`${i} has other changes than ${whole}: ${changesOf(i)}`)
    // In the first game nobody who watches is told that it is won: for him it ends when all have left.
    const ends = new Set(reports.flatMap((report, i) => (report && !report.hasLeft && places[i] !== 'light' && (i < people || report.over) ? [report.over] : [])))
    if (ends.size > 1 && !values.hosted) different.push(`the game is over for them in the frames ${[...ends].join(', ')}`)
    different.push(...firstDraws(work))
    // What of the map somebody had, and whether he was ready, each writes as he sees it.
    const played = [...settings].map(([i, text]) => ({ i, text: text.replace(/M=\w\w|MC=\w+;MS=\d+;/g, '').replace(/,[TF][TF],/g, ',') }))
    for (const { i, text } of played) if (text !== played[0]!.text) different.push(`${i} plays ${text} and not ${played[0]!.text}`)
    // Whoever was asleep when his program broke off: its end does not come through to here, but its last words do.
    for (const who of missing()) if (/\nNode\.js v\d+/.test(words.get(who) ?? '')) lastWords.push(`${who} in frame ${told[who]!.frame}: ${words.get(who)!.trim()}`)
    if (died.size > 0) different.push(`the program of ${[...died].join(', ')} has ended by itself`)
    if (missing().length > 0) different.push(`no end: ${missing().map(who => `${who} in frame ${told[who]!.frame}`).join(', ')}`)
    for (const who of values.recording ? lines.keys() : []) {
      const recording = join(work, `${who}.rep`)
      if (!existsSync(recording)) {
        console.log(`${name}: ${who} has no recording of his own`)
        continue
      }
      const seat: Seat = { place: 'node', options: { isGenerals: values.generals, people, computers, rust: rustOf(who) } as PlayerOptions, recording }
      const said = spawnSync(process.execPath, [fileURLToPath(import.meta.url), games, '--player', JSON.stringify(seat)], { encoding: 'utf8', maxBuffer: 1 << 26 })
      const line = said.stdout.trim().split('\n').at(-1) ?? ''
      console.log(`${name}: the recording of ${who}: ${line}`)
      if (!line.endsWith('are the same')) different.push(`the recording of ${who}: ${`${line} ${said.stderr.slice(-800)}`}`)
    }
    // He says his game when he goes, and here no room comes to its end before the players do.
    if (values.referee && readdirSync(work).some(file => /-\d+\.json$/.test(file))) different.push('the referee has come to something else than all the players')
    const kept = join(out, fileName(name))
    mkdirSync(kept, { recursive: true })
    for (const who of values.recording ? lines.keys() : []) if (existsSync(join(work, `${who}.rep`))) copyFileSync(join(work, `${who}.rep`), join(kept, `${who}.rep`))
    for (const i of values.hosted ? MACHINES.keys() : []) if (existsSync(join(work, `machine-${i}-past`))) cpSync(join(work, `machine-${i}-past`), join(kept, `machine-${i}-past`), { recursive: true })
    writeFileSync(join(kept, 'stream.json'), JSON.stringify({ settings: stream.settings, frames: Array.from({ length: Math.max(...told.map(({ frame }) => frame)) }, (_, i) => stream.frames[i] ?? []) }))
    if (different.length > 0 || values.keep || values.profile) for (const { name } of readdirSync(work, { withFileTypes: true }).filter(file => file.isFile() && file.name !== 'key' && !(isRust && /^\d+(-second)?\.txt$/.test(file.name)))) copyFileSync(join(work, name), join(kept, name))
    return { name, scene, seconds, took, minutes, stalls, players, compared, different, partings, load: sum(loads) / loads.length, ends: lastWords, ...(values.war && { course: describeCourse({ beats, looks, laptop, began, weights }), beats, looks }), relay: { processor: (after.processor - before) / 10 / span, memory: after.memory, atRest },
      apart, otherOrders: scene.back ? [] : whoHasOthers(orders), ...(scene.back ? {} : lookAtSums(sums, progress)), tookStates: statesTaken, heardDiffers, closedLines, happened, engines: [...engines], ...(values.hosted && { machineSaid, anew, sent, scores: [...scores] }) }
  } finally {
    programs.clear()
    for (const pid of [...pids.values(), ...beside.values()]) try { process.kill(pid, 'SIGTERM') } catch {}
    for (const child of children) child.kill()
    await sleep(500)
    await slow?.end()
    network.close()
    rmSync(work, { recursive: true, force: true })
    if (games !== folder) rmSync(games, { recursive: true, force: true })
  }
}

/** Who has got something else in a frame than the most of those who have got something in it or behind it. Of two who differ both are named. */
function whoHasOthers(orders: ReadonlyMap<number, ReadonlyMap<number, Taken>>): NonNullable<Result['otherOrders']> {
  const first = new Map<number, number>(), frames = [...new Set([...orders.values()].flatMap(taken => [...taken.keys()]))].sort((a, b) => a - b)
  const said = new Map<number, [who: number, what: string][]>(frames.map(frame => [frame, []]))
  for (const [who, its] of orders) {
    let at = 0
    for (const { frame, before, sum } of [...its.values()].sort((a, b) => a.frame - b.frame)) {
      if (before > 0) {
        while (frames[at]! <= before) at++
        for (; frames[at]! < frame; at++) said.get(frames[at]!)!.push([who, 'nothing'])
      }
      said.get(frame)!.push([who, String(sum)])
    }
  }
  for (const [frame, all] of said) for (const who of minority(all)) if (!first.has(who)) first.set(who, frame)
  return [...first].map(([who, frame]) => ({ who, frame }))
}
/** So many sums that the others have given and he has not are no accident of the last moment, nor the seconds in which he waits for the state of another machine. */
const SILENT = 20
/** So many frames at most are run between two words of how far somebody is. */
const STRIDE = 150
function lookAtSums(sums: ReadonlyMap<number, readonly [frame: number, sum: number][]>, progress: ReadonlyMap<number, readonly number[]>): Required<Pick<Result, 'wrongSums' | 'silent'>> {
  const last = new Map([...sums].map(([who, its]) => [who, new Map(its)])), frames = [...new Set([...last.values()].flatMap(its => [...its.keys()]))].sort((a, b) => a - b), right = new Map<number, string>()
  for (const frame of frames) {
    const said = [...last].flatMap(([who, its]) => (its.has(frame) ? [[who, String(its.get(frame))] as const] : [])), wrong = minority(said)
    right.set(frame, said.find(([who]) => !wrong.includes(who))?.[1] ?? '')
  }
  const wrongSums = [...sums].flatMap(([who, its]) => {
    const wrong = [...new Set(its.filter(([frame, sum]) => right.get(frame) !== String(sum)).map(([frame]) => frame))]
    return wrong.length > 0 ? [{ who, frames: wrong }] : []
  })
  const silent = [...progress].flatMap(([who, its]) => {
    const own = last.get(who), steps = its.flatMap((frame, i) => (i > 0 && frame > its[i - 1]! && frame - its[i - 1]! <= STRIDE ? [[its[i - 1]!, frame] as const] : [])), spans: { who: number; from: number; to: number; isToTheEnd: boolean }[] = []
    let span: number[] = [], at = 0
    const end = (isToTheEnd = false): void => {
      if (span.length >= SILENT) spans.push({ who, from: span[0]!, to: span.at(-1)!, isToTheEnd })
      span = []
    }
    for (const frame of frames) {
      while (at < steps.length && steps[at]![1] < frame) at++
      if (own?.has(frame) || !(steps[at] && steps[at]![0] < frame)) end()
      else span.push(frame)
    }
    end(true)
    return spans
  })
  return { wrongSums, silent }
}
/** Those who say something else than the most, or all when there is no most. */
function minority(said: readonly (readonly [who: number, what: string])[]): number[] {
  const count = new Map<string, number>()
  for (const [, what] of said) count.set(what, (count.get(what) ?? 0) + 1)
  if (count.size < 2) return []
  const [[usual, most], [, next]] = [...count].sort(([, a], [, b]) => b - a) as [[string, number], [string, number]]
  return said.flatMap(([who, what]) => (what === usual && most > next ? [] : [who]))
}

/** The first random number that a player has drawn and another one has not, and who called whom. Of the frames before the one in which each began to keep them nothing is said. */
function firstDraws(folder: string): string[] {
  const all = readdirSync(folder).filter(name => name.endsWith('-draws.txt')).map(name => ({ who: name.split('-')[0]!, lines: readFileSync(join(folder, name), 'utf8').split('\n') }))
  const from = Math.max(0, ...all.map(({ lines }) => Number(lines[0]!.split(' ')[0])))
  const [first, ...others] = all.map(({ who, lines }) => ({ who, lines: lines.filter(line => Number(line.split(' ')[0]) > from) }))
  const number = (line: string | undefined): string | undefined => line?.split(' |')[0]
  return others.flatMap(({ who, lines }) => {
    const at = lines.findIndex((line, i) => number(line) !== number(first!.lines[i]))
    return at < 0 ? [] : [`${who} draws ${lines[at]}, and ${first!.who} ${first!.lines[at]}`]
  })
}

const numberOf = (text: string): number => Number(text.slice(6, text.indexOf(' ', 6)))
/** Frame by frame against the first. A program that was killed has written its dump anew. */
async function compare(players: number[], file: (player: number) => string, hasGone: (player: number) => boolean): Promise<{ compared: number; different: string[] }> {
  const different: string[] = []
  let compared = Infinity
  for (const i of players.slice(1)) {
    const other = frameTexts(createReadStream(file(players[0]!)))
    let same = 0, first = '', wrong = ''
    for await (const text of frameTexts(createReadStream(file(i)))) {
      let { value } = await other.next()
      while (value !== undefined && numberOf(value) < numberOf(text)) ({ value } = await other.next()) // A page that comes back may run some frames before it is watched.
      if (value === undefined) break
      const a = value === text ? null : parseFrame(value), all = a ? differences(a, parseFrame(text)) : [] // Browsers do not say where a field comes from, and whoever leaves has an end where the others go on.
      if (a && all.length > 0) wrong = `in frame ${a.number}: ${all.slice(0, 5).map(one => differenceText(one)).join(', ')}`
      first ||= wrong
      if (!first) same++
    }
    if (first) different.push(`${i} from ${players[0]} ${first}${wrong === first ? '' : ` ... ${wrong}`}`)
    if (!hasGone(i)) compared = Math.min(compared, same)
  }
  return { compared, different }
}

/** Which parts of the state are others in this frame, the last time that each has run it. */
async function partsThatDiffer(one: string, other: string, frame: number): Promise<string> {
  const blocksOf = async (path: string): Promise<string[]> => {
    let blocks: string[] = []
    for await (const text of frameTexts(createReadStream(path))) if (Number(text.split(' ')[1]) === frame) blocks = text.split('\n').filter(line => line.startsWith('block '))
    return blocks
  }
  const ones = await blocksOf(one), others = await blocksOf(other)
  return ones.flatMap((line, i) => (line === others[i] ? [] : [line.split(' ').slice(1, -1).join(' ')])).slice(0, 12).join(', ')
}

interface Compared { compared: number; different: string[]; apart?: Apart[] }
/** In Rust a machine that has parted heals itself, so they may differ for a while and have to be the same again behind it. Whoever got a state has run some frames twice: then the last time counts. */
async function compareHealed(players: number[], file: (player: number) => string): Promise<Compared> {
  const all: [number, Map<number, string>][] = [], different: string[] = [], apart: Apart[] = []
  for (const i of players) {
    const frames = new Map<number, string>(), twice: number[] = []
    let without = 0
    for await (const text of frameTexts(createReadStream(file(i)))) {
      if (!text.includes('\nblock ')) without++
      const frame = Number(text.split(' ')[1]), sum = createHash('sha1').update(text.replace(/end\n$/, '')).digest('hex')
      if (frames.has(frame) && frames.get(frame) !== sum) twice.push(frame)
      frames.set(frame, sum)
    }
    for (const [from, to] of spansOf(twice.toSorted((a, b) => a - b))) apart.push({ who: i, from, to, isToTheEnd: false, isTwice: true, parts: '' })
    // Empty dumps are all the same: then the engine in TypeScript has played, and nothing is proven.
    if (values.rust && without > 0) different.push(`${i} has played ${without} of ${frames.size} frames without the engine in Rust`)
    all.push([i, frames])
  }
  const [[first, its], ...others] = all.toSorted(([, a], [, b]) => b.size - a.size) as [[number, Map<number, string>], ...[number, Map<number, string>][]]
  let compared = Infinity
  for (const [i, frames] of others) {
    const both = [...frames.keys()].filter(frame => its.has(frame)), wrong = both.filter(frame => frames.get(frame) !== its.get(frame))
    const spans = spansOf(wrong)
    if (spans.length > 0) different.push(`${i} is another one than ${first} (${await partsThatDiffer(file(first), file(i), spans[0]![0])}) in the frames ${spans.slice(0, 8).map(([from, to]) => `${from} to ${to}`).join(', ')}${wrong.at(-1)! > both.at(-1)! - 100 ? ', up to the end' : ', and then the same again'}`)
    compared = Math.min(compared, both.length - wrong.length)
  }
  // By frames, since somebody who was wrong may be the one against whom the others are held.
  const wrong = new Map<number, number[]>(), frames = [...new Set(all.flatMap(([, frames]) => [...frames.keys()]))].sort((a, b) => a - b)
  for (const frame of frames) for (const who of minority(all.flatMap(([i, frames]) => (frames.has(frame) ? [[i, frames.get(frame)!] as const] : [])))) (wrong.get(who) ?? wrong.set(who, []).get(who)!).push(frame)
  for (const [who, its] of wrong) {
    const other = all.find(([i, frames]) => i !== who && frames.has(its[0]!) && wrong.get(i)?.[0] !== its[0]) ?? all.find(([i]) => i !== who)!
    for (const [from, to] of spansOf(its)) apart.push({ who, from, to, isToTheEnd: to > Math.max(...all.find(([i]) => i === who)![1].keys()) - 100, isTwice: false, parts: await partsThatDiffer(file(other[0]), file(who), from) })
  }
  return { compared, different, apart }
}
const spansOf = (frames: readonly number[]): [from: number, to: number][] => frames.reduce<[from: number, to: number][]>((spans, frame) => {
  const last = spans.at(-1)
  if (last && frame - last[1] <= 30) last[1] = frame
  else spans.push([frame, frame])
  return spans
}, [])

// The table

const middle = (list: number[], part = 0.5): number => list.toSorted((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * part))] ?? NaN
const round = (n: number, digits = 0): string => (Number.isFinite(n) ? n.toFixed(digits) : '-')

const HEAD = [
  '| Game | Player | From order to frame: middle, 95 of 100 | Stood still, times and seconds | The relay stood still, for whom | Up, KB a second | Down | Frames compared | Relay: processor, memory |',
  '|---|---|---|---|---|---|---|---|---|',
]
/** The frames in which the whole game stood, since one order or one event was too much for every machine. */
const slowestOf = ({ players }: Result): string => {
  const all = players.flatMap(({ report }) => report?.slowest ?? []), frames = new Map(all.map(([frame]) => [frame, all.filter(([other]) => other === frame).map(([, ms]) => ms)]))
  return [...frames].filter(([, ms]) => ms.length > 1).map(([frame, ms]) => `${frame}: ${Math.min(...ms)} to ${Math.max(...ms)} ms`).slice(0, 5).join(', ')
}
/** What is special about a player. */
const about = ({ scene, players }: Result, i: number): string => {
  const { place, line, isWatching } = players[i]!
  const [delay, loss, uneven = '0'] = line.split('/')
  const say = (text: string | undefined, words: (event: Event) => string): string => eventsFor(i, text).map(words).join(', ')
  return [
    place, `${delay} ms`, say(scene.sleep, ({ length }) => `asleep for ${length} s`), say(scene.cheat, () => 'cheats'), loss !== '0' && `${loss} % lost`, uneven !== '0' && `uneven by ${uneven} ms`, say(scene.cut, ({ length }) => `line broken for ${length} s`), say(scene.reload, () => `page loaded again${Number(scene.patience) > 60 ? ', the others wait for him' : ''}`),
    say(scene.snip, ({ at }) => `one of three connections ends every ${at} s`), say(scene.slower, () => 'half as fast'), say(scene.least, ({ at }) => `${at} ms a frame`), say(scene.tired, ({ length }) => `${values.rust && values.rust !== '0' ? TIRED_OF_60 : TIRED} ms a frame for ${length} s`), say(scene.leave, () => 'leaves'), say(scene.close, () => 'closes the page'), isWatching && `comes later and watches${Number(scene.behind) ? `, ${scene.behind} s behind` : ''}`,
  ].filter(Boolean).join(', ')
}
const heldFor = (report: Report | null): string => {
  const held = new Map<string, number>()
  for (const { reason, slots, ms } of report?.held ?? []) held.set(`${slots.join(', ')} ${reason}`, (held.get(`${slots.join(', ')} ${reason}`) ?? 0) + ms)
  return [...held].filter(([, ms]) => ms >= 100).map(([who, ms]) => `${who}: ${round(ms / 1000, 1)} s`).join('; ')
}
const delayOf = (report: Report | null): string => (report?.delays.length ? `${round(middle(report.delays))}, ${round(middle(report.delays, 0.95))}` : '-')
const stoodOf = (report: Report | null): string => (report ? `${report.stood.length}, ${round(report.stood.reduce((sum, { ms }) => sum + ms, 0) / 1000, 1)}` : 'NO END')
const caughtUpOf = (report: Report | null): string => (report?.caughtUp && report.caughtUp.frames > 100 ? `${report.caughtUp.frames} frames caught up in ${round(report.caughtUp.ms / 1000, 1)} s` : '')
/** "at 61 s 1 computer" */
const changesOf = ({ players }: Result): string => (players[0]?.report?.changes ?? []).map(({ frame, slot, change }) => `, ${slot} ${change} at ${round(frame / 30)} s`).join('')
const comparedOf = (result: Result): string => (result.different.length ? `DIFFERENT: ${result.different.join('; ')}` : `${result.compared}, no difference${result.players.some(({ report }) => report?.over) ? ', then one side was left' : ''}`) + changesOf(result)

const rows = (result: Result): string[] => result.players.map(({ report, up, down }, i) => {
  const { name, relay } = result
  return `| ${i === 0 ? name : ''} | ${i}: ${about(result, i)} | ${delayOf(report)} ms | ${[stoodOf(report) + ' s', caughtUpOf(report)].filter(Boolean).join('; ')} | ${heldFor(report)} | ${round(up / 1000, 1)} | ${round(down / 1000, 1)} | ${i > 0 ? '' : comparedOf(result)} | ${i > 0 ? '' : `${round(relay.processor, 1)} %, ${relay.memory} MB`} |`
})

/** For docs/multiplayer.md: a line for each game. Players of whom the same is said stand together. */
const SHORT_HEAD = ['| Players | From order to frame, ms: middle, 95 of 100 | Stood still: times, seconds | KB a second up, down | Frames compared |', '|---|---|---|---|---|']
function shortRow(result: Result): string {
  const groups = Object.entries(result.players.reduce<Record<string, number[]>>((groups, _, i) => {
    (groups[about(result, i)] ??= []).push(i)
    return groups
  }, {}))
  const each = (of: (player: Result['players'][number]) => string): string => groups.map(([, players]) => [...new Set(players.map(i => of(result.players[i]!)))].join(' and ')).join('; ')
  return `| ${groups.map(([what, { length }]) => (length > 1 ? `${length} times ${what}` : what)).join('; ')} | ${each(({ report }) => delayOf(report))} | ${each(({ report }) => stoodOf(report))} | ${each(({ up, down }) => `${round(up / 1000, 1)}, ${round(down / 1000, 1)}`)} | ${comparedOf(result)} |`
}

/** Who was gone or slow, what the relay wrote into the frames, by the time of the game, and how long somebody waited who was there all the time. */
const WAIT_HEAD = ['| Players | How long they wait | What happened, by the time of the game | The clock stood still, s | Frames compared |', '|---|---|---|---|---|']
function waitRow(result: Result): string {
  const { scene, players } = result
  const troubled = players.flatMap((_, i) => ([['gone', scene.cut], ['too slow', scene.tired]] as const).flatMap(([what, text]) => {
    const events = eventsFor(i, text)
    return events.length ? [`${i} is ${what} for ${events.map(({ length }) => length).join(', ')} s`] : []
  }))
  return `| ${players.length}${scene.isTeams ? ' in two teams' : ''}; ${troubled.join('; ')} | ${scene.wait ?? 'as usual'} | ${changesOf(result).slice(2)} | ${round(sum(wholeHeld(result)))} | ${comparedOf({ ...result, players: [] })} |`
}

/** The nights, summed up. */
const NIGHT_HEAD = [
  '| Games | Hours | Players in Node, Chromium, Firefox, on whole pages; watching | Lines broken off, pages loaded again, gone for good | The others waited in an hour: times, seconds; longest | More than a second without a word: times, longest s | From order to frame, ms, in the first and the last third | MB of a player, after 5 minutes and at the end | The relay: percent of a processor, MB | Did not come back | States that differed |',
  '|---|---|---|---|---|---|---|---|---|---|---|',
]
/** The game of --room in one line: what it was, what came of it, and how long those who had no trouble themselves saw nothing happen, in seconds: by what the page told them, and without a word. */
function roomRow(number: string, result: Result): string {
  const { scene, players, partings = [], ends = [], different, took = 0 } = result, isTroubled = (i: number): boolean => [scene.cut, scene.reload, scene.sleep, scene.least, scene.tired, scene.slower, scene.snip, scene.close, scene.leave].some(text => eventsFor(i, text).length > 0)
  const longest = (isTold: boolean): string => {
    const all = players.flatMap(({ report }, i) => (isTroubled(i) ? [] : report?.stood.filter(stood => stood.isTold === isTold && !isStall(result, report.since + stood.at, stood.ms)).map(({ at, ms }) => ({ i, at, ms })) ?? []))
    const most = all.reduce((most, one) => (one.ms > most.ms ? one : most), { i: 0, at: 0, ms: 0 })
    return `${round(most.ms / 1000, 1)}${most.ms > 1000 ? ` (${most.i} at ${round(most.at / 1000)} s)` : ''}`
  }
  const troubles = (['cut', 'reload', 'sleep', 'leave', 'ends', 'close', 'watch', 'behind', 'slower', 'least', 'tired', 'cheat', 'crash', 'snip', 'pause', 'back', 'flip', 'another', 'wait'] as const).flatMap(name => (scene[name] && scene[name] !== '0' ? [`${name} ${scene[name]}`] : []))
  const faults = [...ends.map(text => `ENDED ${text.replace(/\s+/g, ' ').slice(0, 400)}`), ...different.filter(text => !text.startsWith('the program of') && !(scene.flip && text.endsWith('and then the same again'))), ...(scene.flip ? [] : partings).map(({ who, frame, how, differences }) => `${who} PARTED in ${frame}, back ${how}: ${differences.replace(/\s+/g, ' ').slice(0, 300)}`)]
  return [`room ${number}`, `${scene.lines.split(',').length}+${scene.computers ?? 0}${scene.isTeams ? ' teams' : ''}`, scene.isLarge ? 'optimized' : 'original', `map ${scene.map}`, `${round(took)} of ${result.seconds} s`, `${troubles.join('; ') || 'no trouble'}${scene.flip ? `; healed ${partings.length} times` : ''}`, `stood ${longest(false)}, told ${longest(true)}`, `${Number.isFinite(result.compared) ? result.compared : 0} compared`, `load ${round(result.load ?? NaN, 1)}`,
    `ends ${players.map(({ report, isClosed }) => (report ? report.over ?? 'there' : isClosed ? 'closed' : 'NO END')).join(' ')}${changesOf(result)}`, faults.join(' | ') || 'good'].join('\t')
}

/** What somebody has seen who was there all the time. */
const wholeHeld = ({ players }: Result): number[] => players.map(({ report }) => report?.held.map(({ ms }) => ms / 1000).filter(s => s >= 0.5) ?? []).toSorted((a, b) => sum(b) - sum(a))[0]!
const sum = (list: number[]): number => list.reduce((all, one) => all + one, 0)
/** Whether the whole machine stood then, and not the game. */
const isStall = ({ stalls = [] }: Result, at: number, ms: number): boolean => stalls.some(stall => stall.at < at + ms && stall.at + stall.ms > at)
function nightRow(name: string, results: Result[]): string {
  const hours = sum(results.map(({ took = 0 }) => took)) / 3600, players = results.flatMap(({ players }) => players), held = results.map(wholeHeld).flat()
  const count = (of: (result: Result) => string | undefined): number => sum(results.map(result => eventsOf(of(result)).length))
  const silent = results.flatMap(result => result.players.flatMap(({ report }) => report?.stood.filter(({ at, ms, isTold }) => ms > 1000 && !isTold && !isStall(result, report.since + at, ms)).map(({ ms }) => ms / 1000) ?? []))
  const third = (part: number): number => middle(players.flatMap(({ report }) => report?.delays.slice(Math.floor((report.delays.length * part) / 3), Math.floor((report.delays.length * (part + 1)) / 3)) ?? []))
  const memory = (at: (minutes: Minute[]) => Minute | undefined): string => round(middle(results.flatMap(({ minutes = [], players }) => (at(minutes)?.memory ?? []).filter((_, i) => players[i]!.place === 'node'))))
  const places = (place: string): number => players.filter(player => player.place === place && !player.isWatching).length
  return `| ${[`${results.length} ${name}`, round(hours, 1), `${['node', 'chromium', 'firefox', 'page'].map(places).join(', ')}; ${players.filter(({ isWatching }) => isWatching).length}`, [count(({ scene }) => scene.cut), count(({ scene }) => scene.reload), count(({ scene }) => scene.leave) + count(({ scene }) => scene.close)].join(', '),
    `${round(held.length / hours)}, ${round(sum(held) / hours)}; ${round(Math.max(0, ...held))} s`, silent.length ? `${silent.length}, ${round(Math.max(...silent), 1)}` : '0', `${round(third(0))}, ${round(third(2))}`, `${memory(minutes => minutes[4])}, ${memory(minutes => minutes.at(-1))}`,
    `${round(middle(results.map(({ relay }) => relay.processor)), 1)}, ${round(Math.max(...results.map(({ relay }) => relay.memory)))}`, sum(results.map(({ different }) => different.filter(text => text.startsWith('no end')).length)), sum(results.map(({ different }) => Number(different.some(text => !text.startsWith('no end')))))].join(' | ')} |`
}
function nightTable(all: Result[]): string {
  const nights = all.filter(({ name }) => /^night \d+$/.test(name))
  const kinds: [string, (scene: Scene) => boolean][] = [['of Zero Hour', ({ isLarge, isGenerals }) => !isLarge && !isGenerals], ['by the rules for large battles', ({ isLarge }) => isLarge!], ['of the first game', ({ isGenerals }) => isGenerals!]]
  return [...NIGHT_HEAD, ...kinds.flatMap(([name, is]) => { const some = nights.filter(({ scene }) => is(scene)); return some.length ? [nightRow(name, some)] : [] })].join('\n')
}

if (!values.player && !values.relay && !values.plays) {
  mkdirSync(out, { recursive: true })
  const { lines, in: place, computers, watch, cut, reload, sides, sleep, cheat, snip, slower, least, tired, wait, teams: isTeams, team, ends, patience, map, cash, level, leave, close, pause, crash, behind, large: isLarge, generals: isGenerals } = values
  const known = { ...SCENES, ...WAITS }
  const names = values.only?.split(',').map(name => name.trim()).filter(Boolean) ?? (process.argv.includes('--lines') ? [] : Object.keys(known))
  const games: [string, Scene][] = names.length || values.only !== undefined ? names.map(name => [name, known[name] ?? (() => { throw new Error(`--only knows ${Object.keys(known).join(', ')}`) })()]) : [[values.name, { lines, in: place, computers, watch, cut, reload, sides, sleep, cheat, snip, slower, least, tired, wait, isTeams, team, ends, patience, map, cash, level, leave, close, pause, crash, behind, isLarge, isGenerals } as Scene]]
  if (values.night) games.splice(0, Infinity, [`night ${values.night}`, night(Number(values.night))])
  if (values.list) {
    const [from, to] = values.list.split('-').map(Number) as [number, number]
    for (let number = from; number <= to; number++) console.log(`${number} ${JSON.stringify(roomOf(number))}`)
    process.exit()
  }
  if (values.room) games.splice(0, Infinity, [`room ${values.room}`, roomOf(Number(values.room))])
  console.log(HEAD.join('\n'))
  for (const [name, scene] of games) {
    if (values.night || values.room) console.log(JSON.stringify(scene))
    const result = await play(name, scene, scene.seconds)
    writeFileSync(join(out, `${fileName(name)}.json`), JSON.stringify(result))
    console.log(rows(result).join('\n'))
    if (result.course) console.log(result.course)
    console.log(`The slowest frames of the logic: ${slowestOf(result)}`)
    if (values.room) console.log(roomRow(values.room, result))
    if (result.different.length) process.exitCode = 1
  }
  if (values.write) {
    const all = readdirSync(out).filter(file => file.endsWith('.json')).map(file => JSON.parse(readFileSync(join(out, file), 'utf8')) as Result)
    const table = (head: readonly string[], scenes: object, row: (result: Result) => string): string => {
      const lines = Object.keys(scenes).flatMap(name => all.filter(result => result.name === name).map(row))
      return lines.length ? [...head, ...lines].join('\n') : ''
    }
    const docs = join(root, 'docs/multiplayer.md')
    let text = readFileSync(docs, 'utf8')
    for (const [begin, end, lines] of [['<!-- tools/netrobot.ts writes from here -->', '<!-- to here -->', table(SHORT_HEAD, SCENES, shortRow)], ['<!-- tools/netrobot.ts writes who was gone from here -->', '<!-- who was gone to here -->', table(WAIT_HEAD, WAITS, waitRow)], ['<!-- tools/netrobot.ts --night writes from here -->', '<!-- the nights to here -->', all.some(({ name }) => name.startsWith('night')) ? nightTable(all) : '']] as const) {
      if (lines !== '' && text.includes(begin)) text = `${text.slice(0, text.indexOf(begin))}${begin}\n\n${lines}\n\n${text.slice(text.indexOf(end))}`
    }
    writeFileSync(docs, text)
  }
  process.exit()
}
