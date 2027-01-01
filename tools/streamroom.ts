/**
 * The window of a stream and the line over the picture (docs/streaming.md) in a real room: a page that hosts and plays, computers in all other places, somebody who comes later and watches, a machine that plays the match for all, and the window that a streaming program would show.
 *
 *   node tools/streamroom.ts <folder of Zero Hour, with Generals in ZH_Generals> --program FILE [--players 12] [--late 60] [--minutes 4] [--out .audit/streamroom]
 *
 * FILE is rust/host (rust/x run host where), and 'rust/x wasm web' has to have made the engine before. Each thing that has to be so is said with yes or NO. Pictures of all three pages lie in --out.
 */
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { parseArgs } from 'node:util'
import { type BrowserContext, chromium, type Page } from 'playwright'
import { withOurMaps } from '../judge/ourmaps.ts'
import { serve } from './page.ts'

const { values, positionals: [given] } = parseArgs({ allowPositionals: true, options: {
  program: { type: 'string' }, players: { type: 'string', default: '12' }, late: { type: 'string', default: '60' }, minutes: { type: 'string', default: '4' }, out: { type: 'string', default: '.audit/streamroom' },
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
const { address, ticket, server } = await serve(0, folder), browser = await chromium.launch()

const ask = async <T, A>(page: Page, question: (argument: A) => T, argument?: A): Promise<T> => page.workers().findLast(one => /\/worker\.js/.test(one.url()))!.evaluate(question as never, argument as never) as Promise<T>
async function open(name: string, code = ''): Promise<{ page: Page; context: BrowserContext }> {
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, permissions: ['clipboard-read', 'clipboard-write'] }), page = await context.newPage()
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
const secondsIn = (clock: string): number => clock.split(':').reduce((sum, part) => sum * 60 + Number(part), 0)

try {
  const host = (await open('host')).page
  await until('the menu', () => ask(host, () => typeof Engine !== 'undefined' && (Engine.G.TheShell?.isShellActive() ?? false)))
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
  check(await window.isVisible(), 'the host has "Stream window" under More')
  await window.locator('select').selectOption(String(late))
  await window.getByRole('button', { name: 'Copy link' }).click()
  await until('"Copied"', () => window.getByRole('button', { name: 'Copied' }).isVisible(), 10)
  const link = await host.evaluate(() => navigator.clipboard.readText()), code = await ask(host, () => Engine.G.TheLAN!.m_lobby.room!.code)
  check(new RegExp(`^http://[^/]+/${code.slice(0, 2)}/stream#${code}\\.[0-9a-f]{32}$`).test(link), 'and its link is that of a window')
  await host.screenshot({ path: join(out, 'room.png') })
  const view = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage()
  view.on('pageerror', error => say(`[window] ${String(error).slice(0, 300)}`))
  view.on('console', message => { if (message.type() === 'error') say(`[window] ${message.text().slice(0, 300)}`) })
  await view.goto(link)
  await sleep(2000)
  check(await view.evaluate(() => getComputedStyle(document.body).opacity) === '0', 'before a match the window shows nothing')

  await host.locator('.many button', { hasText: 'Medium' }).first().click()
  await sleep(1500)
  await press(host, 'LanGameOptionsMenu.wnd:ButtonStart')
  await until('the match', plays(host), 240)
  const watcher = (await open('watcher', code)).page
  await until('he may watch', async () => { await watcher.getByRole('button', { name: 'Watch', exact: true }).click({ timeout: 500 }); return true }, 120).catch(() => say('nobody has asked him'))
  await until('the window shows the match', async () => await view.evaluate(() => getComputedStyle(document.body).opacity) === '1', late + 60)
  check(await told(host) === 0 && await lineOf(host) === '', 'whoever plays is told nothing of it, and has no line')
  await host.screenshot({ path: join(out, 'plays.png') })

  for (let minute = 2; minute <= Number(values.minutes); minute += 2) {
    await until(`minute ${minute}`, async () => await ask(host, () => Engine.G.TheGameLogic!.getFrame()) >= minute * 1800, 400)
    const clock = await view.locator('#list header b').innerText(), now = await ask(host, () => Engine.G.TheGameLogic!.getFrame()) / 30, behind = now - secondsIn(clock)
    check(behind > late - 2 && behind < late + 6, `the window is ${behind.toFixed(1)} s behind the one who plays`)
    say(`the window: ${await lineOf(view)}`)
    say(`who watches: ${await lineOf(watcher)}`)
    await Promise.all([view.screenshot({ path: join(out, `window-${minute}.png`), omitBackground: true }), watcher.screenshot({ path: join(out, `watcher-${minute}.png`) })])
  }
  check(await told(watcher) === Number(values.players), 'whoever watches is told of each player')
  await watcher.keyboard.press('KeyN')
  await sleep(1500)
  check(await lineOf(watcher) === '', 'N puts the line away')
  await watcher.keyboard.press('KeyN')
  await sleep(1500)
  check(await lineOf(watcher) !== '', 'and brings it back')

  await ask(host, () => void Engine.G.TheMessageStream!.appendMessage_GameMessage_Type(Engine.GameMessage_Type.MSG_SELF_DESTRUCT).appendBooleanArgument(true))
  await until('he has given up, and has the line that says so', async () => /is out|fell to/.test(await lineOf(host)), late + 60)
  await host.screenshot({ path: join(out, 'lost.png') })
  await until('the window says it too', async () => /is out|fell to/.test(await lineOf(view)), 30)
  await view.screenshot({ path: join(out, 'window-end.png'), omitBackground: true })
} catch (error) {
  for (const [i, page] of browser.contexts().flatMap(context => context.pages()).entries()) await page.screenshot({ path: join(out, `no-${i}.png`) }).catch(() => {})
  throw error
} finally {
  await browser.close()
  server.close()
  machine.kill('SIGKILL')
}
process.exit()
