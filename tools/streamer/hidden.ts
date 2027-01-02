/**
 * What a film of the host's whole screen shows that it must not: the link of his room while "Hide link" is on, and what somebody says whom he has muted. A real browser with its address bar, filmed from the start page to the second match. A guest says the link in the chat, and words of his own once he is muted.
 *
 *   node tools/streamer/hidden.ts FOLDER --program FILE [--late] [--out .audit/hidden]
 *
 * FOLDER holds Zero Hour and Generals, FILE is rust/host. Linux, with ffmpeg and Xvfb. Five times a second it reads all that can be read on the page, in the address and in the game's own windows, and says when the link or a word of the muted one stood there.
 * film.mkv lies in --out and sheet-N.jpg, a picture each two seconds, for whoever looks through it himself. --late: "Hide link" is ticked in the room and not before.
 */
import { type ChildProcess, execFileSync, spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { withOurMaps } from '../../judge/ourmaps.ts'
import { BEST } from '../../src/browser/page/settings.ts'
import { serve } from '../page.ts'
import { type Game, openGame } from '../play.ts'

const { values, positionals: [given] } = parseArgs({ allowPositionals: true, options: { program: { type: 'string' }, late: { type: 'boolean', default: false }, out: { type: 'string', default: '.audit/hidden' } } })
if (!given || !values.program) throw new Error('usage: node tools/streamer/hidden.ts <folder of Zero Hour> --program FILE')
declare const Engine: typeof import('../../src/engine/all.ts')
declare const guest: import('../../src/guest/match.ts').GuestMatch | null | undefined
const folder = withOurMaps(resolve(given)), out = resolve(values.out), port = 8300 + Math.floor(Math.random() * 600), key = randomBytes(32).toString('hex'), DISPLAY = ':79', WIDTH = 1280, HEIGHT = 720, BROWSER = 86
rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })
writeFileSync(join(out, 'key'), key)
const begun = performance.now(), sleep = (ms: number): Promise<void> => new Promise(done => setTimeout(done, ms)), children: ChildProcess[] = []
process.on('exit', () => children.forEach(child => child.kill('SIGKILL')))
const since = (): string => ((performance.now() - begun) / 1000).toFixed(1).padStart(6), say = (text: string): void => console.log(`${since()}  ${text}`)
async function until(what: string, is: () => Promise<unknown>, patience = 180): Promise<void> {
  for (const end = performance.now() + patience * 1000; !(await is().catch(() => false)); await sleep(200)) if (performance.now() > end) throw new Error(`${what} does not come`)
  say(what)
}
children.push(spawn(resolve(values.program), ['stand', `port=${port}`, `key=${join(out, 'key')}`, `save=${join(out, 'host')}`], { env: { ...process.env, ZEROHOUR: folder, GENERALS: join(folder, 'ZH_Generals') }, stdio: 'ignore' }))
children.push(spawn('Xvfb', [DISPLAY, '-screen', '0', `${WIDTH}x${HEIGHT + BROWSER}x24`, '-nolisten', 'tcp'], { stdio: 'ignore' }))
Object.assign(process.env, { MACHINES: `ws://127.0.0.1:${port}`, MACHINES_KEY: key, DISPLAY })
const { address, ticket } = await serve(0, folder), settings = { ...BEST, graphics: 'original' } as const, words = ['-noshellmap', '-quickstart']
const host = await openGame(folder, { width: WIDTH, height: HEIGHT, link: `${address}#${ticket}`, words, settings, isDrawn: true, hasWindow: true, isAsPlayed: true, browserWords: ['--password-store=basic', '--window-position=0,0'] }), { page } = host
const film = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'x11grab', '-framerate', '5', '-video_size', `${WIDTH}x${HEIGHT + BROWSER}`, '-i', DISPLAY, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', join(out, 'film.mkv')], { stdio: ['pipe', 'ignore', 'inherit'] }), filmBegan = since()
children.push(film)

const ask = <T, A>(player: Game, question: (argument: A) => T, argument?: A): Promise<T> => {
  const engine = player.page.workers().findLast(one => /\/(worker|rust)\b/.test(one.url()))
  return engine ? Promise.race([engine.evaluate(question as never, argument as never) as Promise<T>, sleep(20_000).then(() => { throw new Error('no answer') })]) : Promise.reject(new Error('no engine'))
}
/** All that stands in windows of the game: texts, what is typed, and the lines of lists. */
const inGame = (): string => {
  const all: string[] = [], walk = (first: import('../../src/engine/all.ts').GameWindow | null): void => {
    for (let window = first; window; window = window.winGetNext()) {
      if (window.winIsHidden()) continue
      all.push(window.winGetStyle() & Engine.GWS_STATIC_TEXT ? Engine.GadgetStaticTextGetText(window) : window.winGetText())
      if (window.winGetStyle() & Engine.GWS_SCROLL_LISTBOX) for (let row = 0; row < Engine.GadgetListBoxGetNumEntries(window); row++) for (let column = 0; column < 3; column++) all.push(Engine.GadgetListBoxGetText(window, row, column) ?? '')
      walk(window.winGetChild())
    }
  }
  walk(Engine.G.TheWindowManager?.winGetWindowList() ?? null)
  const { m_uiMessages: said } = (Engine.G.TheInGameUI ?? {}) as { m_uiMessages?: { fullText?: string }[] }
  return [...all, ...(said ?? []).map(({ fullText }) => fullText ?? '')].join('\n')
}
const onPage = (): string => {
  const seen = (it: Element): boolean => it.getClientRects().length > 0
  return [location.href, document.title, document.body.innerText, ...[...document.querySelectorAll<HTMLInputElement>('input, select')].filter(seen).map(it => it.value), ...[...document.querySelectorAll<HTMLElement>('[title]')].filter(seen).map(it => it.title)].join('\n')
}
/** Words that nobody may read, and since when: the codes of his rooms, and what is said by somebody who is muted. */
const secrets = new Map<string, string>(), MUTED = 'Mumbo'
let isHiding = !values.late
const found = new Map<string, { from: string; to: string; line: string }>()
let isOver = false
const reads = (async () => {
  for (; !isOver; await sleep(200)) {
    const text = (await Promise.all([page.evaluate(onPage).catch(() => ''), ask(host, inGame).catch(() => '')])).join('\n')
    for (const [secret, what] of secrets) {
      if (!isHiding && secret !== MUTED) continue
      const line = text.split('\n').find(line => line.toLowerCase().includes(secret.toLowerCase())), before = found.get(what)
      if (line) found.set(what, { from: before?.from ?? since(), to: since(), line: before?.line ?? line.slice(0, 200) })
    }
  }
})()
const codeNow = (): Promise<string> => ask(host, () => Engine.G.TheLAN!.m_lobby.room!.code)
async function knows(): Promise<string> {
  const code = await codeNow()
  secrets.set(code, `the link of ${code}`)
  return code
}
const unfold = (): Promise<void> => page.evaluate(() => document.querySelectorAll<HTMLDetailsElement>('details.fold').forEach(it => { it.open = true }))
const press = (player: Game, window: string): Promise<void> => until(window, () => ask(player, window => {
  const { G, NAMEKEY, GadgetGameMessage } = Engine, id = NAMEKEY(window), button = G.TheWindowManager!.winGetWindowFromId(null, id)
  if (!button || button.winIsHidden() || !G.TheShell!.isAnimFinished()) return false
  G.TheWindowManager!.winSendSystemMsg(button.winGetOwner(), GadgetGameMessage.GBM_SELECTED, button, id)
  return true
}, window), 60)
const talks = (player: Game, text: string): Promise<void> => ask(player, text => Engine.G.TheLAN!.RequestChat(text), text)
const shows = (player: Game): Promise<boolean> => ask(player, () => (guest?.letters?.ran ?? 0) > 30 && guest!.twins.count > 0)
/** In the list of players */
async function inPlayers(work: () => Promise<void>): Promise<void> {
  await page.locator('button', { hasText: /^Players \d/ }).first().click()
  await sleep(1500)
  await work()
  await sleep(1500)
  await page.locator('dialog.people button', { hasText: 'Done' }).click()
}

let other: Game | null = null
try {
  await until('the menu', () => ask(host, () => Engine.G.TheShell?.isShellActive() ?? false))
  if (!values.late) await page.evaluate(() => localStorage.setItem('hide link', 'yes'))
  await ask(host, () => Engine.enterRoom(''))
  await until('the room', () => ask(host, () => Engine.G.TheLAN!.m_lobby.room !== null && Engine.G.TheLAN!.hasSettings()))
  let code = await knows()
  await sleep(4000)
  if (values.late) {
    await unfold()
    await page.locator('label', { hasText: 'Hide link' }).locator('input').check()
    say('"Hide link" is ticked')
    await sleep(500)
    isHiding = true
  }
  await page.locator('button', { hasText: 'Copy link' }).first().click()
  await sleep(2500)
  await page.locator('.shield input').check()
  await sleep(1000)
  other = await openGame(folder, { width: 800, height: 600, link: `${address}${code}#${ticket}`, words, settings, isCardIdle: true, isAsPlayed: true })
  const guests = other
  await until('the guest', () => ask(guests, () => Engine.G.TheLAN!.m_lobby.room !== null && Engine.LANGameOptionsMenuFile.parentLanGameOptions !== null))
  await sleep(2000)
  await talks(guests, 'hi all')
  await sleep(2000)
  await talks(guests, `friends, come here: ${address}${code}`)
  say('the guest says the link in the chat')
  await sleep(4000)
  await talks(guests, `or just ${code.toUpperCase()}`)
  await sleep(4000)
  await inPlayers(async () => page.locator('dialog.people label', { hasText: /^Mute$/ }).locator('visible=true').first().click())
  say('the guest is muted')
  secrets.set(MUTED, 'words of the muted one in the room')
  await sleep(1000)
  for (let i = 0; i < 3; i++) await talks(guests, `${MUTED} jumbo ${i}`)
  await sleep(4000)
  await inPlayers(async () => page.locator('dialog.people button', { hasText: 'New link' }).click())
  await until('another link', async () => (await codeNow()) !== code, 20)
  code = await knows()
  await sleep(3000)
  await unfold()
  await page.screenshot({ path: join(out, 'more.png') })
  const stream = page.locator('div', { has: page.locator('> select[aria-label="Stream window"]') }).last()
  await stream.locator('button').first().click().catch(error => say(`no button for the window of the stream: ${String(error).slice(0, 120)}`))
  await sleep(2500)
  await ask(guests, () => void Engine.G.TheLAN!.RequestAccept())
  await sleep(2000)
  await press(host, 'LanGameOptionsMenu.wnd:ButtonStart')
  await until('the match', () => shows(host), 240)
  await until('and for the guest', () => shows(guests), 120)
  secrets.set(MUTED, 'words of the muted one in the match')
  await sleep(4000)
  const types = async (text: string): Promise<void> => {
    await guests.page.keyboard.press('Enter')
    await sleep(700)
    await guests.page.keyboard.type(text, { delay: 30 })
    await guests.page.keyboard.press('Enter')
    await sleep(1500)
  }
  await types(`${MUTED} in the match`)
  await types(`${MUTED} ${code}`)
  await sleep(3000)
  await page.keyboard.press('Escape')
  await sleep(2500)
  await inPlayers(async () => {
    await page.locator('dialog.people label', { hasText: /^Mute$/ }).locator('visible=true').first().click()
    secrets.delete(MUTED)
  }).catch(error => say(`no list of players in the match: ${String(error).slice(0, 160)}`))
  say('the guest is heard again')
  await page.keyboard.press('Escape')
  await sleep(1500)
  await types(`come all: ${address}${code}`)
  say('the guest says the link in the match')
  await sleep(5000)
  await page.keyboard.press('Escape')
  await sleep(2000)
  await inPlayers(async () => page.locator('dialog.people button', { hasText: 'New link' }).click()).catch(error => say(`no new link in the match: ${String(error).slice(0, 160)}`))
  await sleep(3000)
  code = await knows()
  await page.keyboard.press('Escape')
  await sleep(2000)
  await page.reload()
  say('the host loads his page again')
  await sleep(6000)
  await page.screenshot({ path: join(out, 'again.png') })
  say(`there he reads: ${(await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').slice(0, 300)}`)
  await page.goto('about:blank')
  await sleep(1500)
  await page.goto(address)
  say('he closes the page, and comes back by the address alone')
  await sleep(6000)
  say(`there he reads: ${(await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').slice(0, 300)}`)
  await page.getByText('Go back?').click({ timeout: 5000 }).catch(() => say('nobody asks him whether he goes back'))
  await sleep(8000)
} catch (error) {
  say(`NO ${String(error).slice(0, 400)}`)
  process.exitCode = 1
} finally {
  isOver = true
  await reads
  film.stdin!.write('q')
  await Promise.race([new Promise(done => film.once('exit', done)), sleep(10_000)])
  await other?.close().catch(() => {})
  await host.close().catch(() => {})
}
say(`the film begins at ${filmBegan.trim()}`)
for (const [what, { from, to, line }] of found) say(`NO ${what} stood there from ${from.trim()} to ${to.trim()}: ${line}`)
if (found.size > 0) process.exitCode = 1
else say('yes, nothing of it could be read')
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', join(out, 'film.mkv'), '-vf', 'fps=1/2,scale=640:-1,tile=4x6:padding=6', '-q:v', '4', join(out, 'sheet-%d.jpg')])
process.exit()
