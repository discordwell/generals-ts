/**
 * Several people lead one army through a mission, each in a page of his own, as they do it (docs/together.md): the room, its link, who does what, the film before it, the mission, its end, and the next one in the same room.
 *
 *   node tools/crew.ts <folder of Zero Hour, with Generals in ZH_Generals> [--people 2] [--campaign usa] [--mission 1] [--level 1] [--engine rust] [--seconds 30] [--armies 2 [--side NUMBER]] [--pictures] [--out .audit/crew]
 *
 *   --generals       the first game
 *   --pack NAME      on the page of a pack with a campaign (docs/campaigns.md), from the folder --packs: then --campaign is not needed
 *   --file ZIP       the host opens this pack from his own disk, with ?pack=mine, and the room gives it to the others
 *   --optimized      by these rules, which the host chooses in the room
 *   --armies 2       each has an army of his own (docs/own-armies.md), so many there have to be then; in a battle of the Challenge the second one that of the general with this --side
 *   --lose 20        the last of them loses his line for so many seconds, and then loads his page again
 *   --window         somebody goes and comes back while a window stops the time, and then the host goes before he has read it (--campaign training begins with one)
 *   --late           a friend comes in the middle of the mission
 *   --leaves         the last of them leaves for good: with --armies 2 what he had goes to another one, and a friend who takes his seat leads that army with him. Not with --save: his name is not in the saved one
 *   --save           behind that the host saves it, all leave, and they go on with it in a new room. The file stays in --out as battle.generals
 *   --battle FILE    they go on with one that was saved so, in place of a mission from its beginning
 *   --robot FILE     a program for the pages, as esbuild makes it: `self.lead(part, people)` in the worker, called when the mission runs, leads that part of the army. It plays until the end, and then the next mission until --missions are done.
 *                    With --lose or --late that happens after --after rounds of --every seconds, and whoever comes leads along
 *
 * 'rust/x wasm web' has to have made the engine before. The first thing that is not as it should be ends it with NO.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { type Browser, chromium, type Page, type Worker } from 'playwright'
import { serve } from './page.ts'

const { values, positionals: [given] } = parseArgs({ allowPositionals: true, options: {
  armies: { type: 'string', default: '1' }, optimized: { type: 'boolean', default: false }, pack: { type: 'string', default: '' }, file: { type: 'string', default: '' }, packs: { type: 'string' }, side: { type: 'string' }, people: { type: 'string', default: '2' }, generals: { type: 'boolean', default: false }, campaign: { type: 'string', default: 'usa' }, mission: { type: 'string', default: '1' }, level: { type: 'string', default: '1' }, engine: { type: 'string', default: 'rust' }, seconds: { type: 'string', default: '30' }, missions: { type: 'string', default: '1' },
  pictures: { type: 'boolean', default: false }, out: { type: 'string', default: '.audit/crew' }, lose: { type: 'string' }, window: { type: 'boolean', default: false }, save: { type: 'boolean', default: false }, battle: { type: 'string' }, leaves: { type: 'boolean', default: false }, late: { type: 'boolean', default: false }, after: { type: 'string', default: '3' }, robot: { type: 'string' }, every: { type: 'string', default: '60' }, longest: { type: 'string', default: '3600' },
} })
if (!given) throw new Error('usage: node tools/crew.ts <folder of Zero Hour>, see the head of this file')
const folder = resolve(given), out = resolve(values.out), people = Number(values.people), begun = performance.now(), robot = values.robot && readFileSync(values.robot, 'utf8')
mkdirSync(out, { recursive: true })
let armies = Number(values.armies)
declare const Engine: typeof import('../src/engine/all.ts')
const sleep = (ms: number): Promise<void> => new Promise(done => setTimeout(done, ms))
const say = (text: string): void => console.log(`${((performance.now() - begun) / 1000).toFixed(1).padStart(6)}  ${text}`)
function check(is: boolean, what: string): void {
  if (!is) throw new Error(what)
  say(`yes  ${what}`)
}
const { address, ticket, server } = await serve(0, folder, undefined, [], undefined, values.packs && resolve(values.packs))
/** The link of a room of the first game says so, and then there is no word for the files of this machine in it: a guest chooses the folder himself. */
const linkOf = (code: string): string => `${address}${code}?engine=${values.engine}${values.file ? (code === '' ? '&pack=mine' : '') : values.pack && `&pack=examples/${values.pack}`}#${values.generals && code !== '' ? 'generals' : ticket}`
const START = 'LanGameOptionsMenu.wnd:ButtonStart', OK = 'ScoreScreen.wnd:ButtonOk', NAMES = ['Fred', 'Anna', 'Omar', 'Ines'], PARTS = ['Army', 'Base', 'Scouts', 'Aircraft']

/** What one of them knows of the mission. */
interface Now { frame: number; line: number; isInGame: boolean; money: number; player: number; units: number; buildings: number; differs: boolean; chosen: number[][]; input: boolean; outcome: string; without: string; behind: number; seat: number }

class Member {
  readonly name: string
  page: Page
  private readonly browser: Browser
  private constructor(name: string, page: Page, browser: Browser) {
    this.name = name
    this.page = page
    this.browser = browser
  }
  static async open(browser: Browser, name: string, code: string): Promise<Member> {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } }), page = await context.newPage()
    // The page is put together anew for each who comes, and a worker with much to do takes a minute for it.
    context.setDefaultNavigationTimeout(180_000)
    if (!values.pictures) await context.addInitScript(() => void Object.assign(window, { isBlind: true }))
    const member = new Member(name, page, browser)
    page.on('console', message => { if (message.type() === 'error') say(`[${name}'s page] ${message.text().slice(0, 400)}`) })
    page.on('pageerror', error => say(`[${name}'s page] ${String(error).slice(0, 400)}`))
    await page.goto(linkOf(code))
    await member.enters()
    if (values.pictures) await member.until('the worker that draws', async () => await member.draws(true) > 0, 60).then(() => member.draws(false)).catch(error => say(String(error).slice(0, 120)))
    return member
  }
  /** A page that was in the room before goes in by itself. */
  async enters(): Promise<void> {
    if (this.page.url().endsWith('#generals') && await this.page.locator('#folder').count() > 0) await this.page.locator('#folder').setInputFiles(join(folder, 'ZH_Generals'))
    if (this.page.url().includes('pack=mine')) {
      const [chooser] = await Promise.all([this.page.waitForEvent('filechooser'), this.page.getByRole('button', { name: 'Open ZIP' }).click()])
      await chooser.setFiles(values.file)
      await this.until('the pack', () => this.page.locator('#start.brand').isVisible(), 30)
    }
    await this.until('the button or the game', async () => await this.page.locator(values.generals ? '#first' : '#play').click({ timeout: 300 }).then(() => true, () => false) || !(await this.page.locator('#start').isVisible()), 120)
    await this.until('the game', async () => !(await this.page.locator('#start').isVisible()), 60)
  }
  private get worker(): Worker | undefined { return this.page.workers().findLast(one => /\/worker\.js/.test(one.url())) }
  async ask<T, A>(question: (argument: A) => T, argument?: A): Promise<T> {
    if (!this.worker) throw new Error(`${this.name} has no engine`)
    return Promise.race([this.worker.evaluate(question as never, argument as never) as Promise<T>, sleep(30_000).then(() => { throw new Error(`${this.name} does not answer`) })])
  }
  async until(what: string, is: () => Promise<unknown>, seconds = 120): Promise<string> {
    const from = performance.now()
    while (!(await is().catch(() => false))) {
      if (performance.now() - from > seconds * 1000) {
        await this.page.screenshot({ path: join(out, `no-${this.name}.png`) }).catch(() => {})
        const chat = await this.ask(() => { const box = Engine.LANGameOptionsMenuFile.listboxChatWindowLanGame; return box ? Array.from({ length: Engine.GadgetListBoxGetNumEntries(box) }, (_, row) => Engine.GadgetListBoxGetText(box, row, 0)).join(' | ') : 'no chat' }).catch(String)
        throw new Error(`${this.name}: ${what} does not come. In the corner stands: ${await this.reads('.beside')}; in the chat: ${chat}. ${JSON.stringify(await this.now().catch(String))}`)
      }
      await sleep(100)
    }
    return `${((performance.now() - from) / 1000).toFixed(1)} s`
  }
  /** The worker that draws: without a graphics card a picture takes longer than the game, so only those are drawn that are kept (tools/play.ts). */
  private async draws(is: boolean): Promise<number> { return await this.page.workers().findLast(one => /\/picture\b/.test(one.url()))?.evaluate(is => (self as unknown as { asks?(is: boolean): number }).asks?.(is) ?? 0, is) ?? 0 }
  async shot(name: string): Promise<void> {
    if (!values.pictures) return
    const before = await this.draws(true)
    for (let i = 0; i < 100 && await this.draws(true) === before; i++) await sleep(100)
    await this.page.screenshot({ path: join(out, `${name}-${this.name}.png`), timeout: 60_000 }).catch(error => say(`no picture ${name}: ${String(error).slice(0, 80)}`))
    await this.draws(false)
  }
  reads(selector: string): Promise<string> { return this.page.locator(selector).innerText({ timeout: 2000 }).then(text => text.replace(/\n+/g, ' | '), () => '') }
  isInRoom = (): Promise<boolean> => this.ask(() => Engine.G.TheLAN?.m_lobby.room != null && Engine.LANGameOptionsMenuFile.parentLanGameOptions !== null && Engine.G.TheShell!.isAnimFinished())
  plays = (): Promise<boolean> => this.ask(() => Engine.G.TheCrew !== null && Engine.G.TheGameLogic!.isInGame() && !Engine.G.TheGameLogic!.m_isWaitingForOthers && Engine.G.TheGameLogic!.getFrame() > 30)
  showsFilm = (): Promise<boolean> => this.ask(() => Engine.G.TheCrew !== null && Engine.G.TheGameEngine!.isWaiting())
  presses(window: string, seconds = 60): Promise<string> {
    return this.until(window, () => this.ask(window => {
      const { G, NAMEKEY, GadgetGameMessage } = Engine, id = NAMEKEY(window), button = G.TheWindowManager!.winGetWindowFromId(null, id)
      if (!button || button.winIsHidden() || !button.winGetEnabled() || !G.TheShell!.isAnimFinished()) return false
      G.TheWindowManager!.winSendSystemMsg(button.winGetOwner(), GadgetGameMessage.GBM_SELECTED, button, id)
      return true
    }, window), seconds)
  }
  now(): Promise<Now> {
    return this.ask(() => {
      const { G, KindOfType } = Engine, logic = G.TheGameLogic!, me = G.ThePlayerList!.getLocalPlayer()!
      let units = 0, buildings = 0
      if (logic.isInGame()) for (let it = logic.getFirstObject(); it; it = it.getNextObject()) if (it.getControllingPlayer() === me && !it.isEffectivelyDead()) it.isKindOf(KindOfType.KINDOF_STRUCTURE) ? ++buildings : ++units
      return {
        frame: logic.getFrame(), line: G.TheNetwork?.getLastFrame() ?? 0, isInGame: logic.isInGame(), money: me.getMoney().countMoney(), player: me.getPlayerIndex(), units, buildings, differs: G.TheNetwork?.sawCRCMismatch() ?? false,
        chosen: [0, 1, 2, 3].map(seat => [...G.TheCrew?.chosenBy(seat) ?? []]), input: G.TheInGameUI!.getInputEnabled(), outcome: (self as { outcome?: string }).outcome ?? '', without: G.TheLAN?.getWithout() ?? '', behind: (({ closed, ran }) => closed - ran)(G.TheLAN?.m_lobby.progress ?? { closed: 0, ran: 0 }), seat: G.TheCrew?.m_seat ?? -1,
      }
    })
  }
  /** Whether his own command center is in sight, or he has none */
  looksHome(): Promise<boolean> {
    return this.ask(() => {
      const { G, Coord3D } = Engine, at = new Coord3D(), home = G.ThePlayerList!.getLocalPlayer()!.findNaturalCommandCenter()?.getPosition()
      G.TheTacticalView!.getPosition(at)
      return !home || Math.hypot(home.x - at.x, home.y - at.y) < 300
    })
  }
  /** Puts everybody of his part under his arm, as a click on one of them does. In some missions his people come only when the opening is over. */
  async choosesOne(which: number): Promise<number> {
    await this.until('somebody of his own', async () => (await this.now()).units > 0, 30)
    return this.ask(which => {
      const { G, KindOfType } = Engine, all = []
      for (let it = G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) if (it.getControllingPlayer() === G.ThePlayerList!.getLocalPlayer() && it.isSelectable() && !it.isEffectivelyDead() && !it.isKindOf(KindOfType.KINDOF_STRUCTURE) && it.getDrawable()) all.push(it)
      const one = all[which % all.length]!
      G.TheInGameUI!.deselectAllDrawables()
      G.TheInGameUI!.selectDrawable(one.getDrawable()!)
      const msg = G.TheMessageStream!.appendMessage_GameMessage_Type(Engine.GameMessage_Type.MSG_CREATE_SELECTED_GROUP)
      msg.appendBooleanArgument(true)
      msg.appendObjectIDArgument(one.getID())
      return one.getID()
    }, which)
  }
  async key(name: string): Promise<void> {
    await this.page.locator('canvas').first().focus().catch(() => {})
    await this.page.keyboard.press(name)
  }
  watches(): Promise<void> {
    return this.ask(() => {
      const actions = Engine.ScriptActions.prototype as unknown as Record<string, (...words: unknown[]) => unknown>
      for (const name of ['doVictory', 'doQuickVictory', 'doDefeat']) {
        const usual = actions[name]!
        actions[name] = function (...words) {
          Object.assign(self, { outcome: `${name} at ${Engine.G.TheGameLogic!.getFrame()}` })
          return usual.apply(this, words)
        }
      }
    })
  }
  close(): Promise<void> { return this.page.context().close() }
}

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--autoplay-policy=no-user-gesture-required'] })
const all: Member[] = []
async function makeRoom(): Promise<void> {
  const host = await Member.open(browser, NAMES[0]!, '')
  all.push(host)
  await host.until('the menu', () => host.ask(() => typeof Engine !== 'undefined' && (Engine.G.TheShell?.isShellActive() ?? false)))
  await host.ask(() => Engine.enterRoom(''))
  await host.until('the room', () => host.ask(() => Engine.G.TheLAN!.m_lobby.room !== null && Engine.G.TheLAN!.hasSettings()))
  await host.until('the window of the room', host.isInRoom)
  await host.watches()
}
async function come(): Promise<void> {
  const code = await all[0]!.ask(() => Engine.G.TheLAN!.m_lobby.room!.code)
  for (let i = all.length; i < people; i++) {
    const guest = await Member.open(browser, NAMES[i]!, code)
    all.push(guest)
    await guest.until('the room', guest.isInRoom)
    await guest.watches()
  }
  for (const [i, it] of all.entries()) await it.ask(name => Engine.G.TheLAN!.RequestNameChange(name), NAMES[i]!)
}
/** In the mission, and where the first one is. Whoever still loads stands at frame 0 and is behind nobody by his own count. */
const FAR = 150
let saidOfHim = 0
/** Nobody who comes back looks at the ground from as near as the opening of a mission does. */
async function looksAround(member: Member): Promise<void> {
  const { height, pitch } = await member.ask(() => { const view = Engine.G.TheTacticalView as InstanceType<typeof Engine.W3DView>; return { height: view.m_heightAboveGround, pitch: view.m_FXPitch } })
  check(pitch === 1 && height > 100, `${member.name} sees the ground from the usual height: ${Math.round(height)}`)
}
async function hasCaughtUp(member: Member): Promise<boolean> {
  const [now, first] = await Promise.all([member.now(), all[0]!.now()])
  if (performance.now() - saidOfHim > 15_000) {
    saidOfHim = performance.now()
    say(`  on his way: ${now.line}, and the first one is at ${first.line}`)
  }
  if (!await member.plays()) return false
  return now.without === '' && now.seat >= 0 && now.frame > 0 && now.line > 0 && now.line >= first.line - FAR
}
/** What everybody has to have in the same way, when the line has brought them to the same frame: that nobody has parted the relay finds out, and here it is asked. */
async function areTogether(what: string): Promise<void> {
  const nows = await Promise.all(all.map(it => it.now()))
  say(`${what}: ${nows.map((now, i) => `${all[i]!.name} ${now.line}/${now.frame} $${now.money} ${now.units}+${now.buildings}${now.without && ` "${now.without}"`}`).join(', ')}`)
  check(nows.every(({ line, frame }) => frame > 0 && line >= Math.max(...nows.map(now => now.line)) - 2 * FAR), 'all are in the mission, at the same place')
  check(nows.every(({ differs }) => !differs) && new Set(nows.map(({ player }) => player)).size === armies, 'nobody has parted from the others, and each leads the army that is his')
}
async function begin(hasFilm = true): Promise<void> {
  const [host, ...guests] = all as [Member, ...Member[]]
  for (const guest of guests) await guest.presses(START)
  // The window hears of it a frame behind the line, and who presses Play Game between the two is told that not all are ready.
  await host.until('the last one to be ready', () => host.ask(() => Engine.G.TheLAN!.m_lobby.room!.seats.every(({ kind, place, isReady, isHere }) => kind !== 'player' || place === 0 || (isReady && isHere && Engine.G.TheLAN!.GetMyGame().getConstSlot(place)!.isAccepted()))))
  await host.presses(START)
  if (hasFilm && people > 1) {
    await Promise.all(all.map(it => it.until('the film', async () => await it.showsFilm() || await it.plays(), 60)))
    for (const guest of guests) {
      if (!(await guest.showsFilm())) break
      await guest.key('Escape')
      await sleep(1500)
      check(await guest.showsFilm(), `${guest.name} does not end the film as long as somebody else looks at it`)
      await guest.shot('film')
    }
    await host.key('Escape')
  }
  await Promise.all(all.map(async it => say(`${it.name} plays after ${await it.until('the mission', it.plays, 300)}`)))
}

/** Which of its campaign's missions stands in the room's list. */
const chosenMission = (): Promise<{ index: number; count: number }> => all[0]!.ask(() => {
  const { campaign, mission } = Engine.G.TheLAN!.crew()!, its = Engine.missionsInOrder(Engine.G.TheCampaignManager!.m_campaignList.find(({ m_name }) => m_name === campaign)!)
  return { index: its.findIndex(({ m_name }) => m_name === mission), count: its.length }
})
const leads = (it: Member, part: number): Promise<void> => it.ask(({ robot, part, people }) => {
  // Anew in each mission: what it remembers is of the one before.
  (0, eval)(robot)
  ;(self as unknown as { lead(part: number, people: number): void }).lead(part, people)
}, { robot: robot!, part, people: all.length })
async function comesLate(): Promise<void> {
  const [host] = all as [Member], late = await Member.open(browser, NAMES[all.length]!, await host.ask(() => Engine.G.TheLAN!.m_lobby.room!.code))
  say(`${late.name} comes in the middle, and leads along after ${await late.until('the mission', () => hasCaughtUp(late), 400)}`)
  await looksAround(late)
  all.push(late)
  await late.watches()
  for (const it of all) {
    const colors = await it.ask(() => Engine.G.TheNetwork!.seatsHere().map(seat => Engine.G.TheLAN!.colorIn(seat)))
    check(colors.length === all.length && new Set(colors).size === all.length && !colors.includes(0xffffff), `${it.name} sees each in a color of his own: ${colors.map(color => color.toString(16)).join(', ')}`)
  }
}
/** What stops the time for all until they have read it, by its number, or 0. -1: the engine waits for it, and this page does not show it. */
const windowOf = (it: Member): Promise<number> => it.ask(() => { const now = Engine.G.TheCrew!.popupNow(); return now !== 0 && !Engine.G.TheInGameUI!.getPopupMessageData() ? -1 : now })
async function readsWindows(): Promise<void> {
  const [host] = all as [Member], last = all.at(-1)!, code = await host.ask(() => Engine.G.TheLAN!.m_lobby.room!.code), OK = 'InGamePopupMessage.wnd:ButtonOk'
  const standsFor = async (it: Member, what: string): Promise<number> => {
    await it.until(what, async () => await windowOf(it) > 0, 240)
    return await windowOf(it)
  }
  const first = await standsFor(host, 'a window that stops the time')
  await standsFor(last, 'the same window')
  await last.presses(OK)
  await sleep(2000)
  check(await windowOf(host) === first && await windowOf(last) === first, `window ${first} stands as long as somebody else reads it`)
  await last.shot('window')
  await last.page.reload()
  await last.enters()
  await last.until('the mission', () => last.ask(() => Engine.G.TheCrew !== null && Engine.G.TheNetwork!.isInGame() && Engine.G.TheGameLogic!.getFrame() > 0), 400)
  check(await standsFor(last, 'the window behind a new beginning of his page') === first, `${last.name} comes back, and has window ${first} too`)
  await looksAround(last)
  await sleep(4000)
  await last.shot('window-again')
  for (const it of all.slice(1)) await it.presses(OK)
  await sleep(1500)
  check(await windowOf(last) === first, 'all others have read it, and it waits for the host')
  await host.page.context().setOffline(true)
  await host.page.reload().catch(() => {})
  for (const it of all.slice(1)) say(`yes  ${it.name} does not wait for him when he goes: ${await it.until('the end of the window', async () => await windowOf(it) !== first, 30)}`)
  await host.page.context().setOffline(false)
  await host.page.goto(linkOf(code))
  await host.enters()
  say(`${host.name} is back after ${await host.until('the mission', host.plays, 400)}`)
  await looksAround(host)
  await sleep(4000)
  for (const it of all) await it.shot('window-gone')
  await areTogether('without the window')
}
async function leavesForGood(): Promise<void> {
  const [host] = all as [Member], last = all.pop()!, [his, before] = await Promise.all([last.now(), host.now()]), isAlone = (await Promise.all(all.map(it => it.now()))).every(({ player }) => player !== his.player)
  await last.ask(() => Engine.G.TheLAN!.RequestGameLeave())
  await last.close()
  if (isAlone) {
    armies--
    const had = his.units + his.buildings
    await host.until(`what ${last.name} had`, async () => { const now = await host.now(); return now.units + now.buildings > before.units + before.buildings + had * 0.8 }, 30)
    say(`yes  ${host.name} has what ${last.name} had: ${before.units}+${before.buildings} and ${his.units}+${his.buildings}`)
  }
  await areTogether('without him')
  await comesLate()
  const late = all.at(-1)!, now = await late.now()
  check(now.seat === his.seat && now.player === (isAlone ? before : his).player && now.units + now.buildings > 0, `Omar sits in the seat of ${last.name} and leads ${isAlone ? `the army of ${host.name}` : 'the same one'}: ${now.units}+${now.buildings}`)
  await late.choosesOne(3)
  await sleep(1500)
  const nows = await Promise.all(all.map(it => it.now()))
  check(nows.every(({ chosen }) => chosen[now.seat]!.length > 0 && `${chosen[now.seat]!}` === `${nows[0]!.chosen[now.seat]!}`), `all see whom he has chosen: ${nows.map(({ chosen }) => JSON.stringify(chosen)).join(' ')}`)
  await sleep(5000)
  await areTogether('with him')
}
/** The last of them closes his computer, and comes back by the same link. */
async function isGone(seconds: number): Promise<void> {
  const [host] = all as [Member], last = all.at(-1)!, context = last.page.context(), { line: earlier } = await host.now()
  await sleep(5000)
  const before = await host.now(), pace = (before.line - earlier) / 5
  await context.setOffline(true)
  await last.page.reload().catch(() => {})
  say(`${last.name} is gone`)
  await sleep(seconds * 1000)
  const now = await host.now()
  check(now.line - before.line > (seconds - 8) * pace * 0.7, `the others play on: ${now.line - before.line} frames in ${seconds} s, and ${pace.toFixed(0)} a second before it`)
  await context.setOffline(false)
  await last.page.goto(linkOf(await host.ask(() => Engine.G.TheLAN!.m_lobby.room!.code)))
  await last.enters()
  say(`${last.name} is back after ${await last.until('the mission', () => hasCaughtUp(last), 400)}`)
  await looksAround(last)
  await last.watches()
}
/** In a new room, with a battle that somebody has saved. Each has his place in it by his name. */
async function goesOn(battle: string): Promise<void> {
  await makeRoom()
  const [host] = all as [Member]
  await host.ask(name => Engine.G.TheLAN!.RequestNameChange(name), NAMES[0]!)
  await sleep(1000)
  await host.ask(battle => Engine.G.TheLAN!.RequestBattle(Uint8Array.from(battle, letter => letter.charCodeAt(0))), battle)
  await host.until('the mission in the room', () => host.page.locator('.crew').isVisible(), 30)
  await come()
  await sleep(2000)
  say(`Fred reads: ${await host.reads('.crew')}`)
  await begin(false)
  await sleep(5000)
  await areTogether('on another day')
}
async function beginsAnew(): Promise<void> {
  await makeRoom()
  const [host] = all as [Member]
  say(`the room stands. ${await host.reads('.beside')}`)
  await host.page.locator('.beside button', { hasText: 'Campaign together' }).click()
  await host.until('the list', () => host.page.locator('.crew').isVisible())
  const choose = (label: string, value: string): Promise<unknown> => host.page.locator(`.crew select[aria-label=${label}]`).selectOption(value)
  if (!values.pack && !values.file) await choose('Campaign', values.campaign)
  await sleep(500)
  await choose('Mission', { index: Number(values.mission) - 1 } as never)
  await sleep(500)
  await choose('Difficulty', values.level)
  if (values.optimized) await choose('Rules', 'optimized')
  await sleep(500)
  if (values.armies !== '1') await choose('Armies', '2')
  await sleep(500)
  if (values.side) await choose('"Second general"', values.side)
  await come()
  await sleep(1000)
  for (let i = 0; i < people; i++) await host.page.locator('.crew li input:not(.name)').nth(i).fill(PARTS[i]!)
  await host.page.locator('.crew li input:not(.name)').nth(people - 1).press('Enter')
  for (const it of all) await it.until('the list', () => it.page.locator('.crew').isVisible(), 20)
  await sleep(1000)
  for (const it of all) say(`${it.name} reads: ${await it.reads('.crew')}`)
  for (const it of all) await it.shot('room')
  await begin()
  await areTogether('at the beginning')
}

try {
  if (values.battle) await goesOn(readFileSync(values.battle, 'latin1'))
  else await beginsAnew()
  const [host] = all as [Member]
  check((await Promise.all(all.map(it => it.ask(() => Engine.Large.on)))).every(isOptimized => isOptimized === values.optimized), `everybody plays by the rules ${values.optimized ? 'Optimized' : 'Original'}`)
  for (const it of all) await it.shot('begins')
  // A mission of a pack need not have an opening, and then each looks at his own people by himself.
  if (values.pack && values.armies !== '1') for (const it of all) {
    const far = (): Promise<number> => it.ask(() => {
      const { Coord3D, G } = Engine, me = G.ThePlayerList!.getLocalPlayer()!, at = new Coord3D()
      G.TheTacticalView!.getPosition(at)
      let least = Infinity
      for (let one = G.TheGameLogic!.getFirstObject(); one; one = one.getNextObject()) if (one.getControllingPlayer() === me) least = Math.min(least, Math.hypot(one.getPosition()!.x - at.x, one.getPosition()!.y - at.y))
      return least
    })
    await it.until('his own people', async () => await far() < 400, 20)
    say(`yes  ${it.name} looks at his own people: ${Math.round(await far())} away`)
    await it.shot('looks')
  }

  for (let mission = 1; mission <= Number(values.missions); mission++) {
    if (robot) {
      const played = await chosenMission()
      for (const [i, it] of all.entries()) await leads(it, i)
      const until = performance.now() + Number(values.longest) * 1000
      for (let i = 1; performance.now() < until; i++) {
        await sleep(Number(values.every) * 1000)
        const nows = await Promise.all(all.map(it => it.now()))
        if (nows.every(({ isInGame }) => !isInGame)) break
        // It is over for the first of them, and the others are some frames behind.
        if (nows.some(({ isInGame }) => !isInGame)) {
          await sleep(3000)
          continue
        }
        await areTogether(`mission ${mission}`)
        for (const it of all) for (const line of (await it.ask(() => ((self as { said?: string[] }).said ?? []).splice(0))).slice(-6)) say(`  ${it.name}: ${line}`)
        for (const it of all) await it.shot(`m${mission}-${i}`)
        if (mission === 1 && i === Number(values.after) && (values.lose || values.late)) {
          // Each of them has a new page, so each needs the robot again: without it his seat says nothing more.
          for (const event of [values.lose && ((): Promise<void> => isGone(Number(values.lose))), values.late && comesLate]) {
            if (!event) continue
            await event()
            await leads(all.at(-1)!, all.length - 1)
          }
          await sleep(4000)
          await areTogether('all again')
        }
      }
      const nows = await Promise.all(all.map(it => it.now()))
      check(nows.every(({ isInGame, outcome }) => !isInGame && outcome !== '' && outcome === nows[0]!.outcome), `it has ended for all at once: ${nows.map(({ outcome }) => outcome).join(', ')}`)
      for (const it of all) await it.shot(`m${mission}-score`)
      const { index, count } = played
      for (const it of all) say(`${it.name} is in the room again after ${await it.presses(OK, 240)} and ${await it.until('the room', it.isInRoom)}`)
      await sleep(2000)
      const next = (await chosenMission()).index, isLost = nows[0]!.outcome.startsWith('doDefeat')
      check(next === (isLost ? index : Math.min(index + 1, count - 1)), `chosen for all is ${isLost ? 'the same once more' : 'the next one'}: ${next + 1} of ${count}`)
      if (mission === Number(values.missions)) break
      await begin()
      continue
    }
    if (values.window) {
      await readsWindows()
      break
    }
    await host.until('the end of the opening', async () => (await host.now()).input, 240)
    await areTogether('behind the opening')
    // The first one's is where the map leaves it.
    for (const it of all.slice(1, Number(values.armies))) say(`yes  ${it.name} looks at his own base, after ${await it.until('the own base', () => it.looksHome(), 10)}`)
    const chosen: number[] = []
    for (const [i, it] of all.entries()) chosen.push(await it.choosesOne(i))
    await sleep(1500)
    for (const it of all) {
      const now = await it.now()
      // A mob is chosen with all who belong to it.
      check(chosen.every((id, seat) => now.chosen[seat]!.includes(id)) && JSON.stringify(now.chosen) === JSON.stringify((await host.now()).chosen), `${it.name} sees whom each has chosen: ${JSON.stringify(now.chosen.slice(0, people))}`)
    }
    for (const it of all) await it.shot('chosen')
    await sleep(Number(values.seconds) * 1000)
    await areTogether(`${values.seconds} s later`)
    if (values.leaves) await leavesForGood()
    if (values.late) {
      await comesLate()
      const late = all.at(-1)!
      await late.choosesOne(7)
      await sleep(1500)
      const nows = await Promise.all(all.map(it => it.now())), { seat } = nows.at(-1)!
      check(nows.every(({ chosen }) => chosen[seat]!.length === 1 && chosen[seat]![0] === nows[0]!.chosen[seat]![0]), `all see whom he has chosen: ${JSON.stringify(nows[0]!.chosen)}`)
      await sleep(5000)
      await areTogether('with him')
    }
    if (values.lose) {
      await isGone(Number(values.lose))
      await sleep(4000)
      await areTogether('all again')
    }
    if (values.save) {
      await host.until('a whole minute', () => host.ask(() => (Engine.G.TheLAN!.getRoom()!.back ?? 0) > 0), 200)
      const before = await host.now()
      await host.ask(() => {
        Engine.LANRoomFile.onBattle = bytes => void Object.assign(self, { battle: Array.from(bytes, byte => String.fromCharCode(byte)).join('') })
        Engine.G.TheLAN!.RequestSave()
      })
      await host.until('the file', () => host.ask(() => 'battle' in self), 60)
      const battle = await host.ask(() => (self as unknown as { battle: string }).battle)
      writeFileSync(join(out, 'battle.generals'), battle, 'latin1')
      say(`it is saved: ${Math.round(battle.length / 1024)} KB. All go, and on another day:`)
      for (const it of all.splice(0)) await it.close()
      await goesOn(battle)
      const now = await all[0]!.now()
      check(now.frame > 1500 && now.frame < before.frame + 600 && now.units + now.buildings > 0, `it goes on at ${now.frame}, where ${before.frame} was the last frame seen`)
    }
    const [first] = all as [Member]
    await first.ask(() => Engine.G.TheLAN!.RequestEnd())
    for (const it of all) await it.until('the score', () => it.ask(() => !Engine.G.TheGameLogic!.isInGame()))
    for (const it of all) await it.shot('score')
    for (const it of all) await it.presses(OK, 120)
    for (const it of all) await it.until('the room', it.isInRoom)
    await sleep(1500)
    say(`next: ${await first.reads('.crew')}`)
    if (mission < Number(values.missions)) await begin()
  }
  say('ALL IS WELL')
} catch (error) {
  say(`NO: ${String(error)}`)
  for (const it of all) await it.page.screenshot({ path: join(out, `no-${it.name}.png`), timeout: 20_000 }).catch(() => {})
  for (const it of all) writeFileSync(join(out, `no-${it.name}.txt`), JSON.stringify(await it.now().catch(String), null, 1))
  process.exitCode = 1
}
await browser.close().catch(() => {})
server.close()
process.exit()
