/**
 * People in a match that a machine plays for all (rust/host, docs/hosted.md), each with a page of his own that only shows it (src/guest): robots play with mouse and keys, over lines as bad as one likes, and it says what that costs each of them.
 *
 *   node tools/hosted.ts <folder of Zero Hour, with Generals in ZH_Generals> [--people 2] [--computers 0] [--level M] [--map "Tournament Desert"] [--side 2] [--seed 3] [--minutes 5]
 *
 * --lines 150/2,40/0   of each his line: milliseconds there and back, and of 100 packets so many lost on each way. 60/1/40: and up to some 40 ms more or less by chance. Linux with sudo (tools/netns.ts). Without it all of them are on this machine
 * --idle 62            so many people more, whom a program makes: they read their letters and give orders (rust/host/src/robots.rs)
 * --still 1            so many of the pages have nobody at the mouse: they look at their base
 * --lose 120           after so many seconds all of the pages give up, and watch the others from then on. It says what that costs, and which functions take the time
 * --tell 60            how each page stands, every so many seconds, and what it does when it does not answer
 * --again 60           after so many seconds the first of those loads his page again, twice
 * --program FILE       the host, built before. Without it this builds it
 * --card               draws with the graphics card of this machine, and says how many pictures there are and what each takes
 * --screen 120         each page believes that its screen has so many pictures a second and shows as many as it can, and says at the end how evenly what moves went from one to the next (tools/evenly.ts).
 * --pictures 60        draws, and keeps a picture of each page every so many seconds in --out .audit/hosted. Without it nothing is drawn, which takes a tenth of the time where there is no graphics card
 */
import { type ChildProcess, spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { parseArgs } from 'node:util'
import { withOurMaps } from '../judge/ourmaps.ts'
import { BEST } from '../src/browser/page/settings.ts'
import { howEvenly, picturesSeen, watchPictures } from './evenly/pictures.ts'
import { makeEyes } from './eyes.ts'
import { Network } from './netns.ts'
import { describeProfile, type Game, matchOf, openGame } from './play.ts'
import { Robot } from './robot.ts'

const { values, positionals: [given] } = parseArgs({ allowPositionals: true, options: {
  people: { type: 'string', default: '2' }, computers: { type: 'string', default: '0' }, level: { type: 'string', default: 'M' }, map: { type: 'string', default: 'Tournament Desert' }, side: { type: 'string', default: '-1' }, seed: { type: 'string', default: '3' }, minutes: { type: 'string', default: '5' },
  lines: { type: 'string', default: '' }, idle: { type: 'string', default: '0' }, still: { type: 'string', default: '0' }, again: { type: 'string', default: '0' }, lose: { type: 'string', default: '0' }, tell: { type: 'string', default: '0' }, program: { type: 'string' }, card: { type: 'boolean', default: false }, pictures: { type: 'string', default: '0' }, threads: { type: 'string', default: '3' }, cash: { type: 'string', default: '10000' },
  size: { type: 'string', default: '1024x768' }, screen: { type: 'string' }, out: { type: 'string', default: '.audit/hosted' },
} })
if (Number(values.again) > 0 && Number(values.lose) > 0) throw new Error('--again or --lose: a page that was loaded again is no longer the one that is asked')
if (!given) throw new Error('usage: node tools/hosted.ts <folder of Zero Hour> [--people 2] [--computers 0] [--lines 150/2,40/0], see the head of this file')
const root = resolve(import.meta.dirname, '..'), folder = withOurMaps(given), generals = join(folder, 'ZH_Generals'), out = resolve(values.out), [width, height] = values.size.split('x').map(Number) as [number, number]
mkdirSync(out, { recursive: true })
const everySeconds = Number(values.pictures), people = Number(values.people), idle = Number(values.idle), lines = values.lines.split(',').filter(Boolean).map(line => line.split('/').map(Number))
const env = { ...process.env, ZEROHOUR: folder, GENERALS: existsSync(generals) ? generals : '', THREADS: values.threads, FAST: '1' }
const sleep = (milliseconds: number): Promise<void> => new Promise(done => setTimeout(done, milliseconds)), minutes = Number(values.minutes)

function build(): string {
  const built = spawnSync(join(root, 'rust/x'), ['run', 'host', 'where'], { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] })
  if (built.status !== 0) throw new Error('rust/host cannot be built')
  return built.stdout.trim().split('\n').at(-1)!
}
const program = values.program ? resolve(values.program) : build(), port = 8200 + Math.floor(Math.random() * 700)
const network = lines.length > 0 ? new Network(`gu${process.pid % 10000}`, Array.from({ length: people }, (_, i) => ({ delay: lines[i % lines.length]![0]!, loss: lines[i % lines.length]![1] ?? 0, uneven: lines[i % lines.length]![2] ?? 0 })), 100) : null

const children: ChildProcess[] = []
function run(words: string[], hear: (line: string) => void): ChildProcess {
  const all = [...(network ? network.words('relay') : []), 'env', ...['ZEROHOUR', 'GENERALS', 'THREADS'].map(name => `${name}=${env[name as 'THREADS']}`), program, ...words]
  const child = spawn(all[0]!, all.slice(1), { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] })
  for (const stream of [child.stdout!, child.stderr!]) createInterface(stream).on('line', hear)
  children.push(child)
  return child
}
const tickets: string[] = []
run(['play', `port=${port}`, `people=${people + idle}`, `computers=${values.computers}`, `level=${values.level}`, `map=${values.map}`, `side=${values.side}`, `seed=${values.seed}`, `cash=${values.cash}`, `save=${join(out, 'host')}`], line => {
  const ticket = /^ticket \d+ ([0-9a-f]{32})/.exec(line)?.[1]
  if (ticket) tickets.push(ticket)
  else console.log(`[host] ${line}`)
})
for (let waited = 0; tickets.length < people + idle; waited++) {
  if (waited > 600) throw new Error('the host does not begin')
  await sleep(100)
}
if (idle > 0) {
  writeFileSync(join(out, 'tickets'), tickets.slice(people).map(ticket => `ticket 0 ${ticket}`).join('\n'))
  run(['guests', `at=127.0.0.1:${port}`, `tickets=${join(out, 'tickets')}`, `seconds=${Math.ceil(minutes * 60 + 120)}`], line => console.log(`[the others] ${line}`))
}

declare const guest: import('../src/guest/match.ts').GuestMatch
declare const Engine: typeof import('../src/engine/all.ts')
declare const times: { logic: number[]; frames: number[] }
declare const shown: { steps: number[]; off: number[]; letters: number; bytes: number; since: number; frames: number }

/** In the worker: how evenly the things move that are on their way, and what the letters weigh. */
function watch(): void {
  type Place = (puppet: { x: number; y: number; offX: number; offY: number }, now: { row: Int32Array }, frame: number, isNew: boolean) => number
  const twins = guest.twins as unknown as { place: Place }, { place } = twins, letters = guest.letters!, read = letters.read.bind(letters)
  const all = Object.assign(self, { shown: { steps: [], off: [], letters: 0, bytes: 0, since: performance.now(), frames: letters.ran } as typeof shown }).shown, SPEED = 4
  twins.place = function (puppet, now, frame, isNew) {
    const { x, y } = puppet, mask = place.call(this, puppet, now, frame, isNew), speed = now.row[SPEED]! / 32
    if (!isNew && speed > 0) {
      all.steps.push(Math.abs(Math.hypot(puppet.x - x, puppet.y - y) - speed))
      all.off.push(Math.hypot(puppet.offX, puppet.offY))
    }
    return mask
  }
  letters.read = (letter, now) => {
    all.letters++
    all.bytes += letter.bytes.length
    read(letter, now)
  }
}
function tell(): string {
  const at = (list: number[], part: number): string => (list.toSorted((a, b) => a - b)[Math.min(list.length - 1, Math.floor(part * list.length))] ?? NaN).toFixed(2), { steps, off, letters, bytes, since, frames } = shown, seconds = (performance.now() - since) / 1000
  const player = Engine.G.ThePlayerList!.getLocalPlayer()!
  return [
    `${(letters / seconds).toFixed(1)} letters a second, ${(bytes * 8 / seconds / 1000).toFixed(0)} kbit/s without heads; ${((guest.letters!.ran - frames) / seconds).toFixed(1)} frames a second, there and back ${guest.line!.delay.toFixed(0)} ms with a cushion of ${guest.letters!.cushion.toFixed(0)}`,
    `of who is on his way, units of the map: a step is off his speed by ${at(steps, 0.5)}, 95 of 100 ${at(steps, 0.95)}, 99 ${at(steps, 0.99)}; shown beside his place by ${at(off, 0.5)}, ${at(off, 0.95)}, ${at(off, 0.99)} (${steps.length})`,
    `the letters take ${at(times.logic, 0.5)} ms a frame, 95 of 100 ${at(times.logic, 0.95)}; a round of the engine ${at(times.frames, 0.5)}, ${at(times.frames, 0.95)}; ${guest.twins.count} things, money ${player.getMoney().countMoney()}`,
  ].join('\n  ')
}

interface Person { number: number; game: Game; robot: Robot | null; end: Promise<string> }
const addressOf = (i: number): string => `ws://${network ? network.address(i) : '127.0.0.1'}:${port}/play`
const isThere = 'typeof guest !== "undefined" && guest.letters?.ran > 0 ? 1 : 0'
const WHY = 'JSON.stringify({ engine: typeof times === "undefined" ? 0 : times.ready, setup: Boolean(guest?.hosted.setup), closed: guest?.hosted.closed, isIn: Engine.G.TheGameLogic?.isInGame(), isLoading: Engine.G.TheGameLogic?.isLoadingMap(), letters: guest?.letters?.newest, isReady: guest?.letters?.isReady, film: Engine.G.TheDisplay?.isMoviePlaying(), intro: Engine.G.TheWritableGlobalData?.m_playIntro })'
async function until(evaluate: (code: string) => Promise<unknown>, code: string): Promise<void> {
  for (let tries = 0; !(await evaluate(code).catch(() => 0)); tries++) {
    if (tries > 2400) throw new Error(`The match does not begin on a page: ${String(await evaluate(WHY).catch(error => error))}`)
    await sleep(50)
  }
}
async function come(i: number): Promise<Person> {
  const began = performance.now(), isStill = i < Number(values.still), said = new Map<string, number>()
  const game = await openGame(folder, {
    width, height, match: matchOf(`${addressOf(i)},${tickets[i]}`), words: ['-nologo'], settings: { ...BEST, graphics: 'original', ...(values.screen && { pictures: 240 }) }, hertz: values.screen ? Number(values.screen) : undefined, isForMany: people + idle + Number(values.computers) > 8, isCardIdle: everySeconds === 0 && !values.card, hasCard: values.card, pictures: 60,
    onMessage(text) {
      const count = (said.get(text) ?? 0) + 1
      said.set(text, count)
      if (count < 3) console.log(`[page ${i + 1}] ${text.slice(0, 1000)}`)
    },
  })
  await until(code => game.evaluate(code), isThere)
  console.log(`${i + 1}: in the match ${((performance.now() - began) / 1000).toFixed(1)} s after the browser was started, which knew nothing yet`)
  await game.ask(watch)
  if (values.screen) await watchPictures(game.screen()!)
  const wait = async (): Promise<string> => {
    await sleep(minutes * 60_000)
    return 'looked on'
  }
  let robot: Robot | null = null
  if (!isStill) {
    await game.evaluate(`void (self.eyes = (${makeEyes})())`)
    await game.page.mouse.move(width / 2, height / 2)
    robot = new Robot(game)
  }
  const play = async (robot: Robot): Promise<string> => {
    await robot.untilPlaying(5)
    const { how, frame } = await robot.play()
    return `${how} at frame ${frame}`
  }
  return { number: i + 1, game, robot, end: robot ? Promise.race([play(robot).catch(error => `stopped: ${String(error)}`), wait()]) : wait() }
}

/** As somebody does it whose page is stuck. */
async function loadAgain({ game, number }: Person): Promise<void> {
  game.page.on('dialog', dialog => void dialog.accept().catch(() => {}))
  for (let n = 0; n < 2; n++) {
    const next = game.page.waitForEvent('worker', { predicate: worker => !/picture/.test(worker.url()) }), from = performance.now()
    await game.page.reload()
    const worker = await next
    await until(code => worker.evaluate(code), isThere)
    console.log(`${number}: loaded the page again, and is back in the match after ${((performance.now() - from) / 1000).toFixed(1)} s with ${String(await worker.evaluate('guest.twins.count'))} things, seconds: ${String(await worker.evaluate('`the engine is there ${(times.ready / 1000).toFixed(1)}, the host has said what is played ${(guest.times.told / 1000).toFixed(1)}, the map stands ${(guest.times.loaded / 1000).toFixed(1)}, the first frame ${(guest.times.shown / 1000).toFixed(1)}`'))}`)
    await sleep(5000)
  }
}

/** What everybody has to look at then is a hundred times what he had. */
async function lose({ game, number }: Person): Promise<void> {
  console.log(`${number}: before he gives up\n  ${await game.ask(tell)}`)
  await game.ask(() => Engine.G.TheMessageStream!.appendMessage_GameMessage_Type(Engine.GameMessage_Type.MSG_SELF_DESTRUCT).appendBooleanArgument(true))
  await sleep(20_000)
  await game.ask(() => {
    for (const list of [shown.steps, shown.off, times.logic, times.frames]) list.length = 0
  })
  const profile = await game.profile(10)
  console.log(`${number}: 30 seconds after he has given up\n  ${await game.ask(tell)}`)
  if (profile) console.log(describeProfile(profile, 10, 30))
}

const began = performance.now()
async function look({ game, number }: Person): Promise<void> {
  const now = `${number}, second ${((performance.now() - began) / 1000).toFixed(0)}`
  const told = await Promise.race([game.ask(tell).catch(String), sleep(20_000).then(() => null)])
  if (told) {
    const memory = await game.memory().catch(() => null)
    return console.log(`${now}: ${memory ? `${memory.objects} MB of objects and ${memory.buffers} of buffers\n  ` : ''}${told}`)
  }
  const profile = await game.profile(5)
  console.log(`${now}: NO ANSWER FOR 20 SECONDS. It does this:\n${profile ? describeProfile(profile, 5, 25) : ''}`)
}

let hasFailed = false
try {
  const all = await Promise.all(Array.from({ length: people }, (_, i) => come(i)))
  const pictures = everySeconds > 0 ? setInterval(() => void Promise.all(all.map(({ game, number }, i) => i < Number(values.still) ? null : game.shot(join(out, `${number}-${Math.round(performance.now() / 1000)}.png`)).catch(() => {}))), everySeconds * 1000) : undefined
  const again = Number(values.again) > 0 && Number(values.still) > 0 ? sleep(Number(values.again) * 1000).then(() => loadAgain(all[0]!)) : null
  if (Number(values.lose) > 0) {
    await sleep(Number(values.lose) * 1000)
    for (const person of all) await lose(person)
  }
  const tells = Number(values.tell) > 0 ? setInterval(() => void Promise.all(all.map(look)).catch(error => console.log(String(error))), Number(values.tell) * 1000) : undefined
  for (const { number, end, game, robot } of all) {
    console.log(`${number}: ${await end}`)
    if (again && number === 1) {
      await again
      continue
    }
    console.log(`  ${await game.ask(tell).catch(error => String(error))}`)
    if (values.screen) console.log(`  ${howEvenly((await picturesSeen(game.screen()!)).slice(600), Number(values.screen), false).text}`)
    const memory = await game.memory().catch(() => null), traffic = network?.traffic(number - 1)
    if (memory) console.log(`  megabytes: ${memory.objects + memory.buffers} in the engine's worker (${memory.objects} of objects), ${memory.page} in the page`)
    if (values.card) console.log(`  ${await game.times().catch(String)}`)
    if (traffic) console.log(`  over the line: ${(traffic.down / 1e6).toFixed(2)} MB to him, ${(traffic.up / 1e6).toFixed(2)} from him`)
    if (everySeconds > 0) await game.shot(join(out, `${number}-end.png`)).catch(() => {})
    if (robot && robot.faults.size > 0) {
      for (const [what, { count, first }] of robot.faults) console.log(`  ${count} times: ${what} (first: ${first})`)
    }
    hasFailed ||= (robot?.faults.size ?? 0) > 0
  }
  clearInterval(pictures)
  clearInterval(tells)
  await Promise.all(all.map(({ game }) => game.close()))
} finally {
  for (const child of children) child.kill()
  if (network) spawnSync('sudo', ['-n', 'pkill', '-f', `port=${port}`])
  network?.close()
}
process.exit(hasFailed ? 1 : 0)
