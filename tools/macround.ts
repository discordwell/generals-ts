// All that only a Mac with its graphics card can say, in one command: each number beside what it should be and beside what it was the last time. No window, and nothing takes the focus.
//
//   node tools/macround.ts FOLDER [options]      FOLDER holds both games, as for tools/play.ts
//
//   --only NAME,NAME   these parts alone, and nothing of them is kept for another round: memory, ground, loading, models, even, weapons, camera, tanks, lands (tools/macround/parts.ts)
//   --minutes 30       no part is begun that would not be through by then. Without it all are, which takes some forty
//   --keep FOLDER      what the tools have printed, and their pictures, go there too. For whoever wants to know why
//   --forget           what an earlier round has left is deleted first. Without FOLDER that is all
//   --without-card     for whoever tries this tool on a machine that has none: then all it says is whether each number is found
//
// Control and C ends it with what there is, and the same command goes on behind the last part. All that it writes lies in one folder in the system's temporary place, and goes when every part has had its turn. A part that hangs is ended after its own time and costs only itself. What was
// measured while other programs took more than two processors is measured once more at the end.
//
//   node tools/macround.ts FOLDER --safari [--games 10] [--rooms] [--threads 8] [--port 8010]
//
// The real Safari cannot be driven from outside. This prints an address: open it once in Safari, leave it in front, come back after ten minutes. The page begins ten short games by itself (src/browser/page/ten.ts) and counts, over all loads, how often the browser has ended it: in large
// letters, in the title of its window, and here. --rooms: two addresses, for two windows: fifty matches of two in rooms, the one makes them and the other one comes in. --webkit: Playwright's WebKit opens them here, without a picture. --typescript: with the other engine, to hold against it. --frames 900: so long is each game.
// It ends with 1 when a page was ended or a game did not come to its end. In WebKit on Linux it is the FIRST game of a browser that is in danger: 9 of 135 were ended (with the engine of before fccb6a850), and of those behind it 1 in some 190. So for whoever can begin a browser by a
// program --games 1, and again and again, finds more than --games 50.

import { type ChildProcess, spawn, spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { cpus, homedir, hostname, platform, tmpdir, totalmem, userInfo } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { webkit } from 'playwright'
import { isOver, type Ten, titleOf } from '../src/browser/page/tencount.ts'
import { familyOf, macSays, nameOfSystem, Others, processes } from './macround/others.ts'
import { type Call, type Part, PARTS } from './macround/parts.ts'
import { QUIET, type Result, scrub, textOf } from './macround/text.ts'
import { serve } from './page.ts'
import { built } from './rust/built.ts'

const { values, positionals: [folder] } = parseArgs({
  allowPositionals: true,
  options: {
    only: { type: 'string' }, minutes: { type: 'string', default: '120' }, keep: { type: 'string' }, forget: { type: 'boolean', default: false }, 'without-card': { type: 'boolean', default: false },
    safari: { type: 'boolean', default: false }, rooms: { type: 'boolean', default: false }, games: { type: 'string' }, threads: { type: 'string', default: '8' }, typescript: { type: 'boolean', default: false }, frames: { type: 'string', default: '' }, port: { type: 'string', default: '8010' }, webkit: { type: 'boolean', default: false },
  },
})
const root = fileURLToPath(new URL('..', import.meta.url)), place = join(tmpdir(), `generals-macround${values.only ? '-only' : ''}`), notes = join(place, 'round.json'), pictures = join(place, 'pictures')
if (values.forget || values.only) rmSync(place, { recursive: true, force: true })
if (!folder) {
  if (values.forget) process.exit()
  throw new Error('usage: node tools/macround.ts FOLDER [options], see the head of this file')
}
const games = resolve(folder), begun = performance.now(), sleep = (seconds: number): Promise<void> => new Promise(done => setTimeout(done, 1000 * seconds))
const minutes = (): number => (performance.now() - begun) / 60_000
const secrets = [games, root.replace(/\/$/, ''), place, homedir(), tmpdir(), hostname(), userInfo().username]
const say = (text: string): void => console.log(scrub(text, secrets))
const commit = spawnSync('git', ['-C', root, 'describe', '--always', '--dirty', '--abbrev=9', '--exclude', '*'], { encoding: 'utf8' }).stdout.trim() || 'unknown'
if (platform() === 'darwin') spawn('caffeinate', ['-i', '-w', String(process.pid)], { stdio: 'ignore' }).on('error', () => {}) // Or it falls asleep while nobody touches it.

if (values.safari) await countInSafari()
else await measureAll()

async function measureAll(): Promise<never> {
  if (!built('web') || !built('drawpage')) throw new Error('The engine for this commit is not built yet. Take the branch `built`: git fetch && git checkout origin/built')
  const wanted = values.only?.split(','), parts = wanted ? PARTS.filter(({ name }) => wanted.includes(name)) : PARTS
  const unknown = wanted?.filter(name => !PARTS.some(part => part.name === name)) ?? []
  if (unknown.length > 0) throw new Error(`There is no part ${unknown.join(', ')}: ${PARTS.map(({ name }) => name).join(', ')}`)
  const left = existsSync(notes) ? JSON.parse(readFileSync(notes, 'utf8')) as { commit: string; results: Record<string, Result> } : null, results = left?.commit === commit ? left.results : {}
  if (left && left.commit !== commit) rmSync(place, { recursive: true, force: true })
  mkdirSync(pictures, { recursive: true })

  const others = new Others(), look = async (): Promise<void> => processes().then(all => others.hear(all), () => {})
  await look()
  const listening = setInterval(() => void look(), 3000)
  say('Is the machine quiet? Ten seconds.')
  await sleep(10)
  await look()
  const first = others.processors, head = [
    `MAC ROUND, commit ${commit}, ${new Date().toISOString().slice(0, 16)}Z, ${cpus()[0]?.model ?? '?'} with ${cpus().length} processors and ${Math.round(totalmem() / 2 ** 30)} GB, ${await nameOfSystem()}${values['without-card'] ? ', WITHOUT A GRAPHICS CARD: the numbers say nothing' : ''}`,
    `Before the first part other programs took ${first.toFixed(1)} processors${await macSays()}. ${first > QUIET ? 'THE MACHINE IS NOT QUIET: numbers against the clock say little.' : 'It is quiet.'}`,
  ]
  head.forEach(say)

  let child: ChildProcess | null = null, stoppedAt = 0, isStopped = false, ending = Promise.resolve()
  const stop = (): void => {
    // Who presses twice means it, but a program may send the same signal twice at once.
    if (isStopped) return void (performance.now() - stoppedAt > 1000 && process.exit(130))
    isStopped = true
    stoppedAt = performance.now()
    say('It ends here. The same command goes on behind the last part that is through.')
    if (child) ending = end(child)
  }
  process.on('SIGINT', stop).on('SIGTERM', stop)
  /** One call of a tool: what it has printed, and why that is not all. */
  const run = async ({ words, limit }: Call, log: string): Promise<{ text: string; why: string }> => {
    const [tool, ...rest] = words.flatMap(word => word === 'FOLDER' ? games : word === 'CARD' ? cardFor(words) : word.replace('PICTURES', pictures)), own = child = spawn(process.execPath, [join(root, tool!), ...rest], { cwd: root, env: { ...process.env, GENERALS_KEPT: join(place, 'kept') }, stdio: ['ignore', 'pipe', 'pipe'] })
    let text = '', isLate = false
    for (const from of [own.stdout!, own.stderr!]) from.setEncoding('utf8').on('data', (piece: string) => void (text += piece))
    const late = setTimeout(() => {
      isLate = true
      ending = end(own)
    }, 60_000 * limit)
    const code = await new Promise<number | null>(done => own.on('exit', code => setTimeout(done, 200, code)).on('error', () => done(-1)))
    clearTimeout(late)
    child = null
    await ending // What is left of its browser would work beside the next one.
    writeFileSync(join(place, `${log}.txt`), scrub(text, secrets))
    const error = /^.*Error: (.*)$/m.exec(text)?.[1] ?? text.trim().split('\n').at(-1) ?? ''
    // tools/evenly.ts ends with 1 when a number of it is not good.
    return { text, why: isLate ? `ended by its limit of ${limit} minutes` : isStopped ? 'stopped' : code === 0 || code === 1 && !/^.*Error: /m.test(text) ? '' : scrub(error, secrets).slice(0, 110) }
  }
  const measure = async (part: Part): Promise<Result> => {
    others.begin()
    const texts: string[] = [], reasons: string[] = []
    for (const [i, call] of part.calls.entries()) {
      const { text, why } = isStopped ? { text: '', why: 'stopped' } : await run(call, part.calls.length > 1 ? `${part.name}-${i + 1}` : part.name)
      texts.push(text)
      if (why !== '') reasons.push(why)
    }
    await look()
    const numbers = part.rows.map(row => { try { return row.read(texts, pictures) } catch { return row.aims.map(() => NaN) } })
    return { numbers: numbers.map(row => row.map(number => (Number.isNaN(number) ? null : number))), others: others.processors, why: reasons[0] ?? '' }
  }
  const usual = ({ calls }: Part): number => calls.reduce((sum, { usual }) => sum + usual, 0), hasTime = (part: Part): boolean => minutes() + usual(part) <= Number(values.minutes)
  const take = async (part: Part): Promise<void> => {
    if (isStopped || !hasTime(part)) return
    say(`${part.name}: some ${usual(part).toFixed(0)} minutes`)
    const result = await measure(part), before = results[part.name]
    if (isStopped || before && before.others < result.others && result.others > QUIET) return
    results[part.name] = result
    writeFileSync(notes, JSON.stringify({ commit, results }))
    for (const line of textOf([], [part], results).split('\n').slice(1)) say(`  ${line}`)
  }
  for (const part of parts) if (!results[part.name]) await take(part)
  for (const part of parts) if ((results[part.name]?.others ?? 0) > QUIET && others.processors <= QUIET) await take(part)
  clearInterval(listening)

  const missing = parts.filter(({ name }) => !results[name])
  const text = scrub(textOf(head, parts, results, [
    ...(missing.length > 0 && !wanted ? [`Not through: ${missing.map(({ name }) => name).join(', ')}. The same command goes on with them, and --forget deletes what it has left.`] : []),
    'Not in here: the real Safari. node tools/macround.ts FOLDER --safari says how: ten minutes, and nobody has to sit there.',
  ]), secrets)
  if (values.keep) {
    writeFileSync(join(place, 'round.txt'), `${text}\n`)
    cpSync(place, resolve(values.keep), { recursive: true, filter: from => from !== join(place, 'kept') })
  }
  if (wanted || missing.length === 0) rmSync(place, { recursive: true, force: true })
  console.log(`\n${text}`)
  process.exit(isStopped ? 130 : 0)
}

/** The word by which each tool takes the card of this machine, or what it does on one without. */
function cardFor([tool, ...words]: readonly string[]): string[] {
  if (!values['without-card']) return ['--card']
  if (tool === 'tools/play.ts') return words.includes('shot whiteout') ? [] : ['--idle-card']
  return /firstpictures|cardmemory/.test(tool!) ? ['--idle'] : []
}

/** A call with its browser, and nobody else's: first it is asked, so that the browser takes its own folder away. */
async function end(child: ChildProcess): Promise<void> {
  const family = familyOf(child.pid!, await processes())
  child.kill('SIGTERM')
  for (let i = 0; i < 20; i++) {
    await sleep(0.5)
    const now = await processes()
    if (![...family].some(pid => now.has(pid))) return
  }
  for (const pid of family) try { process.kill(pid, 'SIGKILL') } catch {}
}

async function countInSafari(): Promise<never> {
  const { art } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { art: string[] }, count = Number(values.games ?? (values.rooms ? 50 : 10))
  const { address, ticket, server } = await serve(Number(values.port), games, undefined, art), pages = (values.rooms ? ['host', 'guest'] : ['']).map(as => ({ as, way: `${address}?ten=${count}${as && `&as=${as}`}&engine=${values.typescript ? 'ts' : 'rust'}&threads=${values.threads}&run=${Date.now().toString(36)}${values.frames && `&frames=${values.frames}`}`, last: null as Ten | null, now: '', heard: performance.now(), isSilent: false }))
  server.on('request', ({ url = '' }) => {
    if (!url.startsWith('/ten-says?')) return
    const ten = JSON.parse(decodeURIComponent(url.slice(10))) as Ten & { as: string; now: string }, page = pages.find(({ as }) => as === ten.as), was = page?.last
    if (!page) return
    Object.assign(page, { last: ten, now: ten.now, heard: performance.now(), isSilent: false })
    if (was?.begun !== ten.begun || was.fell.length !== ten.fell.length || was.stopped.length !== ten.stopped.length) say(`  ${minutes().toFixed(1)} min${page.as && `, ${page.as}`}: ${titleOf(ten, 'loading')}`)
  })
  if (values.webkit) for (const { way } of pages) {
    const context = await (await webkit.launch()).newContext()
    const open = async (where: string): Promise<void> => {
      const page = await context.newPage()
      // No WebGL 2 in a worker of WebKit without a screen
      await page.addInitScript(() => void Object.assign(window, { hasEyes: true, isBlind: true }))
      page.on('crash', () => void open(way)).on('pageerror', error => say(`  [page] ${String(error).slice(0, 200)}`))
      await page.goto(where).catch(() => {})
    }
    await open(`${way}#${ticket}`)
  } else console.log(`Open ${pages.length === 1 ? 'this once in Safari, leave it in front' : 'each of the two once in Safari, in two windows beside each other'}, and come back after ${Math.ceil(count * 0.9)} minutes:\n\n${pages.map(({ way }) => `  ${way}#${ticket}\n`).join('\n')}`) // The only lines with an address: without it nobody finds the page.
  // Each page is loaded once more and shows its count, and only then this server may go.
  while (!pages.every(({ now }) => now === 'over') && minutes() < Number(values.minutes)) {
    await sleep(1)
    for (const page of pages) if (page.last !== null && !isOver(page.last) && !page.isSilent && performance.now() - page.heard > 90_000) {
      page.isSilent = true
      say(`  ${page.as || 'The page'} has been silent for a minute and a half. If Safari says there that a problem occurred repeatedly, load it again by hand: it goes on counting, and that one counts as ended.`)
    }
  }
  for (const { as, last } of pages) {
    const { begun = 0, good = 0, fell = [], stopped = [], engine = '' } = last ?? {}, isRust = engine.startsWith('Rust'), isThrough = last !== null && isOver(last)
    const word = fell.length > 0 || stopped.length > 0 ? 'not good' : isThrough && isRust ? 'good' : 'not tried'
    say([
      `${word.padEnd(9)} | safari${as && `, the page that is ${as} in a room`}: of ${begun} short games so many have ended the page | ${fell.length} | aim <= 0 | last ${as ? 'never' : '0 of 48 (2 Jan, by hand)'}, WebKit on Linux 5 of 48 | ${engine || 'nobody has opened it'} | ${good} good, ${stopped.length} stopped | commit ${commit}`,
      ...fell.map(({ game, second }) => `  game ${game}: gone ${second} s after the start`), ...stopped.map(({ game, why }) => `  game ${game}: ${why}`), ...(engine !== '' && !isRust ? ['  THE ENGINE IN TYPESCRIPT PLAYED, so this says nothing of the one in Rust.'] : []),
    ].join('\n'))
    if (word !== 'good') process.exitCode = 1
  }
  process.exit()
}
