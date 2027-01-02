/**
 * The window of a stream and the line over the picture (docs/streaming.md) in a real room: a page that hosts and watches, one that plays, computers in all other places, a machine that plays the match for all, and the window that a streaming program would show.
 *
 *   node tools/streamroom.ts <folder of Zero Hour, with Generals in ZH_Generals> --program FILE [--players 12] [--late 60] [--minutes 4] [--twins] [--pause] [--shots] [--out .audit/streamroom]
 *
 * --pause     the host stops the clock for a while (Shift P, with more than eight people alone; here his page says it to the machine), and the window has to stand as well
 * --shots     the page that watches draws, and pictures of it and of the window lie in --out. Without it no page draws: what is asked here is who gets what, and when
 * --twins     page and room come from two relays that stand by for each other (docs/relay.md), and the first one is killed behind the minutes: the window goes on at the second one
 *
 * FILE is rust/host (rust/x run host where), and 'rust/x wasm web' has to have made the engine before. Each thing that has to be so is said with yes or NO. Pictures of all three pages lie in --out.
 */
import { type ChildProcess, spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { parseArgs } from 'node:util'
import { type BrowserContext, chromium, type Page } from 'playwright'
import { withOurMaps } from '../judge/ourmaps.ts'
import { findGames } from '../src/browser/page/folders.ts'
import { shareFiles } from './host/files.ts'
import { filesIn, serve, writeDist } from './page.ts'

const { values, positionals: [given] } = parseArgs({ allowPositionals: true, options: {
  program: { type: 'string' }, players: { type: 'string', default: '12' }, late: { type: 'string', default: '60' }, minutes: { type: 'string', default: '4' }, twins: { type: 'boolean', default: false }, pause: { type: 'boolean', default: false }, shots: { type: 'boolean', default: false }, out: { type: 'string', default: '.audit/streamroom' },
} })
if (!given || !values.program) throw new Error('usage: node tools/streamroom.ts <folder of Zero Hour> --program FILE')
declare const Engine: typeof import('../src/engine/all.ts')
declare const guest: import('../src/guest/match.ts').GuestMatch | null
const folder = withOurMaps(resolve(given)), out = resolve(values.out), late = Number(values.late), begun = performance.now()
mkdirSync(out, { recursive: true })
const sleep = (ms: number): Promise<void> => new Promise(done => setTimeout(done, ms))
const say = (text: string): void => console.log(`${((performance.now() - begun) / 1000).toFixed(1).padStart(6)}  ${text}`)
const check = (is: boolean, what: string): void => {
  say(`${is ? 'yes' : 'NO '} ${what}`)
  if (!is) process.exitCode = 1
}
async function until(what: string, is: () => Promise<unknown>, seconds = 120): Promise<void> {
  for (const end = performance.now() + seconds * 1000; !(await is().catch(() => false)); await sleep(200)) if (performance.now() > end) throw new Error(`${what} does not come`)
  say(what)
}

const port = 8200 + Math.floor(Math.random() * 700), key = randomBytes(32).toString('hex')
writeFileSync(join(out, 'key'), key)
const machine = spawn(resolve(values.program), ['stand', `port=${port}`, `key=${join(out, 'key')}`, `save=${join(out, 'host')}`], { env: { ...process.env, ZEROHOUR: folder, GENERALS: join(folder, 'ZH_Generals') }, stdio: ['ignore', 'pipe', 'pipe'] })
for (const stream of [machine.stdout!, machine.stderr!]) createInterface(stream).on('line', line => say(`[machine] ${line.slice(0, 300)}`))
Object.assign(process.env, { MACHINES: `ws://127.0.0.1:${port}`, MACHINES_KEY: key })
interface Served { address: string; ticket: string; kill(): void; end(): void }
async function serveHere(): Promise<Served> {
  const { address, ticket, server } = await serve(0, folder)
  return { address, ticket, kill() {}, end: () => void server.close() }
}
async function serveByTwins(): Promise<Served> {
  const dist = join(out, 'page'), addresses = [`http://localhost:${port + 1000}`, `http://127.0.0.1:${port + 1001}`] as const
  await writeDist(dist, true)
  const share = await shareFiles(findGames(filesIn(folder)), addresses[0])
  const start = async (which: 0 | 1, ...words: string[]): Promise<ChildProcess> => {
    const relay = spawn(process.execPath, [join(import.meta.dirname, 'evening/rooms.ts'), dist, String(port + 1000 + which), join(out, `rooms-${which}`), `ws://127.0.0.1:${port}`, join(out, 'key'), ...words], { stdio: ['ignore', 'pipe', 'inherit'] })
    createInterface(relay.stdout!).on('line', line => say(`[relay ${which + 1}] ${line}`))
    await once(relay.stdout!, 'data')
    return relay
  }
  const second = await start(1, `first=${addresses[0]}`), first = await start(0, `second=${addresses[1]}`, `files=${share.address}`)
  return { address: `${addresses[0]}/`, ticket: share.ticket(true), kill: () => void first.kill('SIGKILL'), end: () => void (first.kill('SIGKILL'), second.kill('SIGKILL'), share.close()) }
}
const { address, ticket, kill, end } = values.twins ? await serveByTwins() : await serveHere(), browser = await chromium.launch()

/** Of the worker that has the engine, in a page that is served and in one that was built. Its helpers are not asked: they sleep until there is work, and never answer. */
async function ask<T, A>(page: Page, question: (argument: A) => T, argument?: A): Promise<T> {
  const engine = page.workers().findLast(one => /\/worker(-\w+)?\.js/.test(one.url()))
  if (!engine) throw new Error('no engine')
  return Promise.race([engine.evaluate(question as never, argument as never) as Promise<T>, sleep(20_000).then(() => { throw new Error('the engine does not answer') })])
}
async function open(name: string, code = '', draws = false): Promise<{ page: Page; context: BrowserContext }> {
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, permissions: ['clipboard-read', 'clipboard-write'] }), page = await context.newPage()
  await context.addInitScript(isBlind => void Object.assign(window, { hasEyes: true, ...(isBlind && { isBlind }) }), !draws)
  page.on('pageerror', error => say(`[${name}] ${String(error).slice(0, 300)}`))
  await page.goto(`${address}${code}?engine=rust#${ticket}`)
  await page.locator('#play').click({ timeout: 60_000 })
  return { page, context }
}
/** A button of a window of the game, as soon as it is there */
const press = (page: Page, window: string): Promise<void> => until(window, () => ask(page, window => {
  const { G, NAMEKEY, GadgetGameMessage } = Engine, id = NAMEKEY(window), button = G.TheWindowManager!.winGetWindowFromId(null, id)
  if (!button || button.winIsHidden() || !G.TheShell!.isAnimFinished()) return false
  G.TheWindowManager!.winSendSystemMsg(button.winGetOwner(), GadgetGameMessage.GBM_SELECTED, button, id)
  return true
}, window))
const plays = (page: Page) => (): Promise<boolean> => ask(page, () => Engine.G.TheGameLogic!.isInGame() && !Engine.G.TheGameLogic!.isInShellGame() && Engine.G.TheGameLogic!.getFrame() > 30)
/** What the host of the match has said of the players to this page: of so many */
const told = (page: Page): Promise<number> => ask(page, () => Array.from({ length: Engine.G.ThePlayerList!.getPlayerCount() }, (_, at) => guest!.rowOf(at)).filter(row => row !== null).length)
const lineOf = (page: Page): Promise<string> => page.evaluate(() => { const line = document.querySelector<HTMLElement>('.story'); return line && line.getClientRects().length > 0 ? line.innerText.replace(/\s+/g, ' ') : '' })
/** The second of the match in the newest letter that this page has got, whatever it shows by now */
const newest = (page: Page): Promise<number> => ask(page, () => guest!.letters!.guest!.frame / 30)
const secondsIn = (clock: string): number => clock.split(':').reduce((sum, part) => sum * 60 + Number(part), 0)

try {
  const host = (await open('host', '', values.shots)).page
  await until('the menu', () => ask(host, () => Engine.G.TheShell?.isShellActive() ?? false))
  await ask(host, () => Engine.enterRoom(''))
  await until('the room', () => ask(host, () => Engine.G.TheLAN!.m_lobby.room !== null && Engine.G.TheLAN!.hasSettings()))
  await sleep(1000)
  await host.locator('.fold summary').click()
  await host.locator('.fold select[aria-label=Players]').selectOption(values.players)
  await until('the list', () => host.locator('.many').isVisible())
  await sleep(1500)
  await host.locator('.shield input').click()
  await ask(host, seconds => Engine.G.TheLAN!.RequestWatchDelay(seconds), late)
  await sleep(1500)
  // With more places the page has begun anew, and More is folded again.
  if (!await host.locator('.fold[open]').count()) await host.locator('.fold summary').click()
  const window = host.locator('div', { has: host.locator('> select[aria-label="Stream window"]') }).last()
  const offers = (): Promise<string> => window.locator('option:not([hidden])').evaluateAll(all => all.map(it => it.textContent).join(', '))
  check(await offers() === '3 min late, 5 min late, 10 min late', `as long as the host has an army the window is late: ${await offers()}`)
  await host.locator('.many button', { hasText: 'Watch' }).first().click()
  await until('the shorter times', async () => (await offers()).startsWith('1 min late'), 20).catch(() => {})
  check(await offers() === '1 min late, 3 min late, 5 min late, 10 min late', `when he watches it is as those who watch: ${await offers()}`)
  check(await window.isVisible(), 'the host has "Stream window" under More')
  await window.locator('select').selectOption(String(late))
  await window.getByRole('button', { name: 'Copy link' }).click()
  await until('"Copied"', () => window.getByRole('button', { name: 'Copied' }).isVisible(), 10)
  const link = await host.evaluate(() => navigator.clipboard.readText()), code = await ask(host, () => Engine.G.TheLAN!.m_lobby.room!.code)
  check(new RegExp(`^http://[^/]+/${code.slice(0, 2)}/stream#${code}\\.[0-9a-f]{32}$`).test(link), 'and its link is that of a window')
  if (values.shots) await host.screenshot({ path: join(out, 'room.png') })
  const view = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage()
  view.on('pageerror', error => say(`[window] ${String(error).slice(0, 300)}`))
  view.on('console', message => { if (message.type() === 'error') say(`[window] ${message.text().slice(0, 300)}`) })
  await view.goto(link)
  await sleep(2000)
  check(await view.evaluate(() => getComputedStyle(document.body).opacity) === '0', 'before a match the window shows nothing')

  const player = (await open('player', code)).page
  await until('the player', () => ask(player, () => Engine.G.TheLAN!.m_lobby.room !== null && Engine.LANGameOptionsMenuFile.parentLanGameOptions !== null))
  await sleep(1500)
  await host.locator('.many button', { hasText: 'Medium' }).first().click()
  await sleep(1500)
  await press(player, 'LanGameOptionsMenu.wnd:ButtonStart')
  await sleep(1500)
  await press(host, 'LanGameOptionsMenu.wnd:ButtonStart')
  await until('the match', plays(player), 240)
  await until('the window shows the match', async () => await view.evaluate(() => getComputedStyle(document.body).opacity) === '1', late + 60)
  check(await told(player) === 0 && await lineOf(player) === '', 'whoever plays is told nothing of it, and has no line')

  /** By the time of the match. The window says whole seconds, and its second is up to one old. */
  const checkLate = async (what = 'the window'): Promise<void> => {
    const [now, clock] = await Promise.all([newest(player), view.locator('#list header b').innerText()]), behind = now - secondsIn(clock)
    // When the computers have beaten him he has the line too, and sees the rest as late as the window.
    const isOut = await lineOf(player) !== '', due = isOut ? 0 : late
    check(behind >= due - 0.5 && behind < due + 6, `${what} is ${behind.toFixed(1)} s of the match behind the one who ${isOut ? 'has lost, and watches as late' : 'plays'}`)
  }
  for (let minute = 2; minute <= Number(values.minutes); minute += 2) {
    await until(`minute ${minute}`, async () => await ask(player, () => Engine.G.TheGameLogic!.getFrame()) >= minute * 1800, 400)
    await checkLate()
    say(`the window: ${await lineOf(view)}`)
    say(`who watches: ${await lineOf(host)}`)
    if (values.shots) await Promise.all([view.screenshot({ path: join(out, `window-${minute}.png`), omitBackground: true }), host.screenshot({ path: join(out, `watcher-${minute}.png`) })])
  }
  check(await told(host) === Number(values.players), 'whoever watches is told of each player')
  if (values.twins) {
    const clock = (): Promise<string> => view.locator('#list header b').innerText(), before = await clock()
    kill()
    say(`the first relay is killed, and the window stands at ${before}`)
    await sleep(5000)
    // The second one hears of the match from now on, and keeps each second for as long as the window is late.
    await until('the window goes on', async () => secondsIn(await clock()) > secondsIn(before) + 1, late + 60)
    await checkLate('and')
  }
  if (values.pause) {
    const pauses = (is: boolean): Promise<void> => ask(player, is => void guest!.hosted.say({ kind: 'pause', is }), is)
    await pauses(true)
    await sleep(4000)
    const before = await newest(player)
    await sleep((late + 20) * 1000)
    check(await newest(player) - before < 1, `the match has stood for ${late + 20} s`)
    await checkLate('in the pause the window')
    await pauses(false)
    await until('the match goes on', async () => await newest(player) > before + 5, 60)
    await checkLate('behind the pause the window')
  }
  await host.keyboard.press('KeyN')
  await sleep(1500)
  check(await lineOf(host) === '', 'N puts the line away')
  await host.keyboard.press('KeyN')
  await sleep(1500)
  check(await lineOf(host) !== '', 'and brings it back')

  await ask(player, () => void Engine.G.TheMessageStream!.appendMessage_GameMessage_Type(Engine.GameMessage_Type.MSG_SELF_DESTRUCT).appendBooleanArgument(true))
  await until('he has given up, and has the line that says so', async () => /is out|fell to/.test(await lineOf(player)), late + 60)
  await until('the window says it too', async () => /is out|fell to/.test(await lineOf(view)), 30)
  if (values.shots) await view.screenshot({ path: join(out, 'window-end.png'), omitBackground: true })
} catch (error) {
  for (const [i, page] of browser.contexts().flatMap(context => context.pages()).entries()) await page.screenshot({ path: join(out, `no-${i}.png`) }).catch(() => {})
  throw error
} finally {
  await browser.close()
  end()
  machine.kill('SIGKILL')
}
process.exit()
