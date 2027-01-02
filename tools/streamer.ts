/**
 * The computer of whoever plays, streams and talks at once: what gives way there, and in which order. One real page is the host of a room for many and plays in it, and beside it by turns what a streamer runs: ffmpeg that films his screen at 60 pictures, a second page
 * that watches the same match three minutes late, the window of his streaming program (docs/streaming.md), and a voice program.
 *
 *   node tools/streamer/there.ts FOLDER --program FILE        on another machine: the relay, the machine that plays, 62 others and a second page. Its ports 9400, 9401 and 9403 lead here, by ssh for example
 *   node tools/streamer.ts FOLDER --film FILM [--at http://localhost:9400] [--processors 8] [--phases 'alone,film,film+voice'] [--seconds 60]
 *
 * FOLDER holds Zero Hour and Generals, FILM is a film of the game with 60 pictures a second, at least as long as a phase. Linux, with ffmpeg, Xvfb and two screens of it.
 * --at ADDRESS       the room is there. Without it a skirmish with seven hard computers, which the page works out itself: as at home, where nobody has a machine for it
 * --processors N     the computer has so many of this machine's. What a graphics card does there is done by the others: what Chromium puts onto the screen, and the film over it
 * --phases LIST      each of them for --seconds, and the first ten of these do not count. alone, or of film, line, voice, late, window several with + between them. line: the film goes over a line to the other machine too
 * --takes 6,12       milliseconds that the card takes for a picture, without and with a film
 * --begin 4          minutes of the match before the first phase
 * --kilobits 7000    of the film
 *
 * No worker of ours has a graphics card, so the page draws on one that only counts (tools/idlecard.ts) and the screen shows a film of the game in place of it. So this says what the processors bear. What Chromium itself needs of them for the calls to a real card is not in it, and what
 * the card bears says tools/streamer/card.ts on a machine that has one.
 */
import { type ChildProcess, execFileSync, spawn } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { availableParallelism, cpus } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { chromium, type Worker } from 'playwright'
import { BEST } from '../src/browser/page/settings.ts'
import { RULES_LARGE_BATTLES } from '../src/engine/large.ts'
import { lookAtFight } from './armies.ts'
import { below } from './laptop/processes.ts'
import { type Game, openGame } from './play.ts'
import { BARS, HEIGHT, look, prepare, project, record, WIDTH } from './streamer/film.ts'
import { chooseIdle, freeGround, type Seen, takeBars, watchEngine, watchPainter } from './streamer/inside.ts'

const { values, positionals: [given] } = parseArgs({ allowPositionals: true, options: {
  film: { type: 'string' }, at: { type: 'string', default: '' }, processors: { type: 'string' }, phases: { type: 'string', default: 'alone,film,alone,film+voice,film+voice+window,alone,late,film+voice+late,late,film+voice+late' }, seconds: { type: 'string', default: '60' },
  takes: { type: 'string', default: '6,12' }, begin: { type: 'string', default: '4' }, kilobits: { type: 'string', default: '7000' }, count: { type: 'string', default: '64' }, map: { type: 'string', default: 'Twilight Flame' }, threads: { type: 'string' }, out: { type: 'string', default: '.audit/streamer' }, display: { type: 'string', default: '77' },
} })
if (!given || !values.film) throw new Error('usage: node tools/streamer.ts <folder of Zero Hour> --film FILM, see its head')
declare const Engine: typeof import('../src/engine/all.ts')
declare const guest: import('../src/guest/match.ts').GuestMatch | null | undefined
declare const card: import('./idlecard.ts').IdleCard
declare const seen: Seen
declare const madeAt: number[]
declare const fight: typeof lookAtFight

const folder = resolve(given), out = resolve(values.out), all = cpus().length, mine = Number(values.processors ?? all), seconds = Number(values.seconds), [takes = 6, takesFilmed = takes] = values.takes.split(',').map(Number), SETTLES = 10
const screen = `:${values.display}`, second = `:${Number(values.display) + 1}`, begun = performance.now()
rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })
const sleep = (ms: number): Promise<void> => new Promise(done => setTimeout(done, ms))
const say = (text: string): void => console.log(`${((performance.now() - begun) / 1000).toFixed(0).padStart(5)}  ${text}`)
async function until(what: string, is: () => Promise<unknown>, patience = 180): Promise<void> {
  for (const end = performance.now() + patience * 1000; !(await is().catch(() => false)); await sleep(200)) if (performance.now() > end) throw new Error(`${what} does not come`)
  say(what)
}

const children: ChildProcess[] = []
process.on('exit', () => children.forEach(child => child.kill('SIGKILL')))
for (const name of ['SIGTERM', 'SIGINT', 'SIGHUP'] as const) process.on(name, () => process.exit(1))
/** The processors of the streamer's computer, and those that stand for his card and for all that is only here to measure. */
const COMPUTER = `0-${mine - 1}`, CARD = mine < all ? `${mine}-${all - 1}` : COMPUTER
const put = (id: number, where: string): void => { try { execFileSync('taskset', ['-a', '-cp', where, String(id)], { stdio: 'ignore' }) } catch {} } // It may have ended.
/** What is started in here runs on the streamer's computer. */
async function there<T>(work: () => T | Promise<T>): Promise<T> {
  put(process.pid, COMPUTER)
  try {
    return await work()
  } finally {
    put(process.pid, CARD)
  }
}
const keep = (child: ChildProcess): ChildProcess => (children.push(child), child)
put(process.pid, CARD)
for (const display of [screen, second]) keep(spawn('Xvfb', [display, '-screen', '0', `${WIDTH}x${HEIGHT}x24`, '-nolisten', 'tcp'], { stdio: 'ignore' }))
await sleep(1000)
const film = join(out, '..', 'streamer-film.mp4')
prepare(resolve(values.film), film)

/** The processes of each browser, by who opened it */
const browsers = new Map<string, { id: number; kind: string }[]>()
function claim(name: string): void {
  const others = new Set([...browsers].filter(([other]) => other !== name).flatMap(([, list]) => list.map(({ id }) => id)))
  browsers.set(name, below(process.pid).filter(({ id }) => !others.has(id)))
  for (const { id, kind } of browsers.get(name)!) if (kind === 'gpu-process') put(id, CARD)
}
/** A window without a frame around it, as in full screen. */
async function fill(game: Game): Promise<void> {
  const session = await game.page.context().newCDPSession(game.page), { windowId } = await session.send('Browser.getWindowForTarget'), above = await game.page.evaluate(() => outerHeight - innerHeight)
  await session.send('Browser.setWindowBounds', { windowId, bounds: { left: 0, top: -above, width: WIDTH, height: HEIGHT + above } })
}
async function open(name: string, display: string, link: string): Promise<Game> {
  return there(async () => {
    Object.assign(process.env, { DISPLAY: display })
    const game = await openGame(folder, {
      width: WIDTH, height: HEIGHT, words: ['-noshellmap', '-quickstart'], settings: { ...BEST, graphics: 'upscaled' }, isCardIdle: true, isCardCounted: true, cardName: 'NVIDIA GeForce RTX 3060', cardTakes: takes, isAsPlayed: true, hasWindow: true, browserWords: ['--password-store=basic', '--window-position=0,0'],
      ...(link ? { link, isFolderChosen: true } : { skirmish: { map: values.map, slots: ['HPlayer,0,0,TT,-1,-1,-1,-1,1', ...Array.from({ length: 7 }, () => 'CH,-1,-1,-1,-1')].join(':'), seed: 3, cash: 10_000, speed: 30, rules: RULES_LARGE_BATTLES } }), ...(values.threads && { rust: values.threads }),
      onMessage: text => { if (!/swiftshader|GPU stall|ScriptProcessor|AudioContext/i.test(text)) say(`[${name}] ${text.slice(0, 300)}`) },
    })
    claim(name)
    return game
  })
}
/** In a room for more than eight the page begins its engine anew. */
const ask = <T, A>(game: Game, question: (argument: A) => T, argument?: A): Promise<T> => {
  const engine = game.page.workers().findLast(one => /\/(worker|rust)\b/.test(one.url()))
  if (!engine) throw new Error('no engine')
  return Promise.race([engine.evaluate(question as never, argument as never) as Promise<T>, sleep(20_000).then(() => { throw new Error('the engine does not answer') })])
}
const shows = (game: Game): Promise<boolean> => ask(game, () => (guest?.letters?.ran ?? 0) > 30 && guest!.twins.count > 0)

async function hosts(): Promise<{ game: Game; code: string }> {
  const game = await open('page', screen, values.at), { page } = game
  await until('the menu', () => ask(game, () => Engine.G.TheShell?.isShellActive() ?? false))
  await ask(game, () => Engine.enterRoom(''))
  await until('the room', () => ask(game, () => Engine.G.TheLAN!.m_lobby.room !== null && Engine.G.TheLAN!.hasSettings()))
  await sleep(1500)
  await page.locator('.shield input').check({ timeout: 20_000 })
  await until('a machine plays', () => ask(game, () => Engine.G.TheLAN!.isHosted()), 20)
  await page.evaluate(() => document.querySelectorAll<HTMLDetailsElement>('details.fold').forEach(it => { it.open = true }))
  await page.locator('.fold select[aria-label=Players]').selectOption(values.count, { force: true })
  await until('the list', () => page.locator('.many').isVisible())
  const code = await ask(game, () => Engine.G.TheLAN!.m_lobby.room!.code)
  await until('the engine for many', () => ask(game, () => Engine.G.TheLAN!.hasSettings()))
  await sleep(1500)
  await ask(game, () => Engine.G.TheLAN!.RequestWatchDelay(180))
  await fetch(`${control}/come?${code}`)
  const seats = (): Promise<number> => ask(game, () => Engine.G.TheLAN!.m_lobby.room!.seats.filter(it => it.isHere).length)
  await until('all are there', async () => (await seats()) >= Number(values.count), 300)
  await Promise.race([until('all are ready', async () => !(await page.locator('.many .says').isVisible()), 120), sleep(120_000)]).catch(() => {})
  say(`before the match: ${(await page.locator('.many .state').innerText().catch(String)).replaceAll('\n', ' ')}`)
  const wait = page.locator('.many button', { hasText: 'Start without them' })
  if (await wait.isVisible()) await wait.click()
  else await ask(game, () => Engine.G.TheLAN!.RequestGameStart())
  await until('the match', () => shows(game), 300)
  return { game, code }
}
const control = values.at && `http://localhost:${Number(new URL(values.at).port) + 1}`
interface Other { stat: number[]; said: string[] }
const other = async (): Promise<Other | null> => (control ? fetch(`${control}/state`).then(answer => answer.json() as Promise<Other>, () => null) : null)

const { game, code } = values.at ? await hosts() : { game: await open('page', screen, ''), code: '' }, { page } = game
if (!values.at) await until('the match', () => ask(game, () => Engine.G.TheGameLogic!.isInGame() && Engine.G.TheGameLogic!.getFrame() > 30), 300)
claim('page')
await fill(game)
/** The worker that draws. Others have the same script and only paint. */
async function painterOf({ page }: Game): Promise<Worker> {
  for (let tries = 0; tries < 50; tries++, await sleep(200)) for (const one of page.workers()) if (/\/picture\b/.test(one.url()) && (await one.evaluate(() => 'madeAt' in self || ('card' in self && card !== null)).catch(() => false))) return one
  throw new Error('nobody draws')
}
const painter = await painterOf(game)
await ask(game, watchEngine)
await ask(game, `void (globalThis.fight = ${lookAtFight})` as never)
await page.evaluate(takeBars, [WIDTH, HEIGHT] as [number, number])
await painter.evaluate(watchPainter, BARS)
await page.evaluate(() => {
  const presses: number[] = []
  addEventListener('mouseup', () => presses.push(performance.timeOrigin + performance.now()), true)
  Object.assign(window, { presses })
})

/** What runs beside it */
const beside = new Map<string, ChildProcess | (() => Promise<void>)>()
async function starts(what: string): Promise<void> {
  if (what === 'voice') beside.set(what, await there(() => keep(spawn('python3', ['-c', 'import time\nwhile True:\n  end = time.perf_counter() + .005\n  while time.perf_counter() < end: pass\n  time.sleep(.005)'], { stdio: 'ignore' }))))
  else if (what === 'late') {
    const late = await open('late', second, `${values.at}/${code}`)
    await until('the late page shows the match', () => shows(late), 400)
    await late.page.evaluate(takeBars, [WIDTH, HEIGHT] as [number, number])
    await (await painterOf(late)).evaluate(watchPainter, BARS)
    claim('late')
    beside.set(what, () => late.close())
  } else if (what === 'window') {
    const link = await ask(game, () => 0).then(() => streamLink())
    const browser = await there(async () => {
      Object.assign(process.env, { DISPLAY: second })
      const browser = await chromium.launch({ headless: false, args: ['--password-store=basic', '--window-position=0,0'] }), view = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT } })
      await view.goto(link)
      claim('window')
      return browser
    })
    beside.set(what, () => browser.close())
  }
}
async function streamLink(): Promise<string> {
  const { page } = game
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.evaluate(() => document.querySelectorAll<HTMLDetailsElement>('details.fold').forEach(it => { it.open = true }))
  const box = page.locator('div', { has: page.locator('> select[aria-label="Stream window"]') }).last()
  await box.locator('button').first().dispatchEvent('click')
  await sleep(1500)
  return page.evaluate(() => navigator.clipboard.readText())
}
async function stops(what: string): Promise<void> {
  const it = beside.get(what)
  beside.delete(what)
  browsers.delete(what)
  if (typeof it === 'function') await it()
  else it?.kill('SIGKILL')
}

/** Seconds of the processors, by who had them. */
function spent(recorder: ChildProcess | null): Map<string, number> {
  const all = new Map<string, number>(), add = (name: string, id: number | undefined): void => {
    try {
      const [, , , , , , , , , , , user, system] = readFileSync(`/proc/${id}/stat`, 'utf8').split(') ')[1]!.split(' ').map(Number)
      all.set(name, (all.get(name) ?? 0) + (user! + system!) / 100)
    } catch {} // It has ended.
  }
  for (const [name, list] of browsers) for (const { id, kind } of list) add(kind === 'gpu-process' ? 'for the card' : name, id)
  for (const { pid } of [...children.slice(0, 2), projector]) add('for the card', pid)
  add('film', recorder?.pid)
  const voice = beside.get('voice')
  if (voice && typeof voice !== 'function') add('voice', voice.pid)
  return all
}
/** Of the streamer's processors: hundredths of a second in which they worked, were taken away by the machine below, and all. */
function stat(): [busy: number, taken: number, all: number] {
  const sum = [0, 0, 0] as [number, number, number]
  for (const line of readFileSync('/proc/stat', 'utf8').split('\n')) {
    const [, number, rest] = /^cpu(\d+) (.*)/.exec(line) ?? []
    if (number === undefined || Number(number) >= mine) continue
    const list = rest!.split(' ').slice(0, 8).map(Number), all = list.reduce((a, b) => a + b, 0)
    sum[0] += all - list[3]! - list[4]! - list[7]!
    sum[1] += list[7]!
    sum[2] += all
  }
  return sum
}
const at = (list: readonly number[], part: number): number => list.toSorted((a, b) => a - b)[Math.min(list.length - 1, Math.floor(part * list.length))] ?? NaN

/** Every three seconds an order by the mouse to one who stands, and after each third one a look at a fight. */
async function plays(until: number): Promise<number[]> {
  const pressed: number[] = []
  for (let turn = 0; performance.now() < until - 2500; turn++) {
    const from = performance.now()
    if (await ask(game, chooseIdle).catch(() => false)) {
      await sleep(600)
      const [x, y] = await ask(game, freeGround, turn)
      await page.mouse.click(x * WIDTH, y * HEIGHT, { delay: 40 })
      pressed.push(await page.evaluate(() => (window as unknown as { presses: number[] }).presses.at(-1)!))
      await sleep(1400)
    }
    if (turn % 3 === 2) await ask(game, () => void fight(Engine))
    await sleep(Math.max(0, 3000 - (performance.now() - from)))
  }
  return pressed
}
const rows: Record<string, string | number>[] = []
async function phase(name: string, index: number): Promise<void> {
  const wanted = name === 'alone' ? [] : name.split('+'), hasFilm = wanted.some(it => it === 'film' || it === 'line')
  for (const what of beside.keys()) if (!wanted.includes(what)) await stops(what)
  for (const what of wanted) if (!beside.has(what)) await starts(what)
  await painter.evaluate(milliseconds => void (card.takes = milliseconds), hasFilm ? takesFilmed : takes)
  const file = join(out, `film-${index}.mkv`)
  const recorder = hasFilm ? await there(() => keep(record(screen, file, Number(values.kilobits), wanted.includes('line') ? `tcp://127.0.0.1:${Number(new URL(values.at).port) + 3}` : null))) : null
  let said = ''
  recorder?.stderr!.on('data', (bytes: Buffer) => void (said = (said + bytes).slice(-2000)))
  await sleep(SETTLES * 1000)
  await ask(game, () => void (seen.frames.length = seen.moved.length = 0))
  await painter.evaluate(() => void (madeAt.length = 0))
  const from = performance.now(), before = spent(recorder), was = stat(), wasThere = await other(), span = (seconds - SETTLES) * 1000
  const pressed = await plays(from + span)
  await sleep(Math.max(0, from + span - performance.now()))
  const passed = (performance.now() - from) / 1000, after = spent(recorder), is = stat(), isThere = await other()
  const { frames, moved } = await ask(game, () => seen), pictures = await painter.evaluate(() => madeAt), things = await ask(game, () => guest?.twins.count ?? Engine.G.TheGameLogic!.getObjectCount())
  if (index === 1) execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'x11grab', '-video_size', `${WIDTH}x${HEIGHT}`, '-i', screen, '-frames:v', '1', join(out, 'screen.png')])
  let filmed: ReturnType<typeof look> | null = null
  if (recorder) {
    recorder.stdin!.write('q')
    await Promise.race([new Promise(done => recorder.once('exit', done)), sleep(10_000)])
    filmed = look(file, SETTLES + 1)
  }
  const gaps = pictures.slice(1).map((time, i) => time - pictures[i]!), late = frames.map(([, shown, newest]) => (newest - shown) / 30), stand = { most: 0, from: frames[0]?.[0] ?? 0 }
  for (const [i, [time, shown]] of frames.entries()) if (i > 0 && shown !== frames[i - 1]![1]) [stand.most, stand.from] = [Math.max(stand.most, time - stand.from), time]
  const ways = pressed.flatMap((press, i) => {
    const made = moved.find(time => time > press && time < (pressed[i + 1] ?? Infinity)), shown = made === undefined ? undefined : pictures.find(time => time >= made)
    return shown === undefined ? [] : [shown - press]
  })
  const part = (of: number, all: number): string => (100 * of / all).toFixed(1), [dup, drop] = [/dup=(\d+)/g, /drop=(\d+)/g].map(what => [...said.matchAll(what)].at(-1)?.[1] ?? '0')
  const row = {
    phase: name, things, 'game %': ((frames.at(-1)![1] - frames[0]![1]) / 30 / ((frames.at(-1)![0] - frames[0]![0]) / 1000) * 100).toFixed(1), 'stands ms': stand.most.toFixed(0), 'behind s': `${at(late, 0.5).toFixed(2)}, ${at(late, 0.95).toFixed(2)}`,
    'line ms': await ask(game, () => Engine.G.TheLAN?.m_lobby.room?.seats.find(({ place }) => place === Engine.G.TheLAN!.m_lobby.room!.me)?.delay ?? 0).catch(() => 0), 'click ms': `${at(ways, 0.5).toFixed(0)}, ${at(ways, 0.95).toFixed(0)} (${ways.length} of ${pressed.length})`, pictures: (pictures.length / passed).toFixed(1), 'between ms': `${at(gaps, 0.95).toFixed(0)}, ${at(gaps, 1).toFixed(0)}`,
    'film: screen': filmed?.screen.toFixed(1) ?? '', 'film: game': filmed?.game.toFixed(1) ?? '', 'film: longest ms': filmed?.longest.toFixed(0) ?? '', 'film: repeated, dropped, unread': filmed ? `${dup}, ${drop}, ${filmed.unread}` : '',
    processors: [...after].map(([name, now]) => `${name} ${((now - (before.get(name) ?? 0)) / passed).toFixed(2)}`).join(', '), 'busy %': part(is[0] - was[0], is[2] - was[2]), 'taken %': part(is[1] - was[1], is[2] - was[2]),
    'taken there %': isThere && wasThere ? part(isThere.stat[7]! - wasThere.stat[7]!, isThere.stat.reduce((a, b) => a + b, 0) - wasThere.stat.reduce((a, b) => a + b, 0)) : '',
  }
  rows.push(row)
  say(JSON.stringify(row))
  if (isThere && index % 3 === 0) for (const line of isThere.said) say(line)
}
const projector = keep(await project(film, screen))
say(`${mine} of ${all} processors, and ${availableParallelism()} that this program may have`)
while ((await ask(game, () => (guest?.letters ? guest.letters.before + guest.letters.ran : Engine.G.TheGameLogic!.getFrame()))) < Number(values.begin) * 1800) await sleep(1000)
try {
  for (const [index, name] of values.phases.split(',').entries()) await phase(name, index)
} finally {
  if (rows.length > 0) {
    const names = Object.keys(rows[0]!)
    writeFileSync(join(out, 'table.md'), [names, names.map(() => '---'), ...rows.map(row => names.map(name => row[name]))].map(cells => `| ${cells.join(' | ')} |`).join('\n'))
  }
  for (const what of [...beside.keys()]) await stops(what).catch(() => {})
  await game.close().catch(() => {})
}
process.exit()
