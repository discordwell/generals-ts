// One who comes to the evening, in a browser of his own and in a process of his own (tools/evening.ts): he opens the link, chooses his folder, goes into the room, chooses an army, plays with mouse and keys (tools/robot.ts), and meets with
// what the plan has for him. What he sees and how his game goes he says in lines of JSON. He does what somebody does who reads what is on the screen: when he is thrown out he opens the link again.
//
//   node tools/evening/guest.ts OPTIONS        as JSON

import { mkdirSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { type BrowserContext, chromium, firefox, type Page, webkit, type Worker } from 'playwright'
import { RULES_LARGE_BATTLES, RULES_ORIGINAL } from '../../src/engine/large.ts'
import type { GuestMatch } from '../../src/guest/match.ts'
import { SLOTS } from '../../src/net/protocol.ts'
import { makeEyes, type Eyes } from '../eyes.ts'
import { Robot, type Seat } from '../robot.ts'
import type { Deed, Guest } from './plan.ts'
import { type Change, type Engines, type News, NOTICED, type Stand, type Text, watchEngine, watchPage } from './seen.ts'

type EngineType = typeof import('../../src/engine/all.ts')
declare const Engine: EngineType
declare const watch: ReturnType<typeof watchEngine>
declare const times: { ready: number }
declare const eyes: Eyes

export interface GuestOptions extends Guest {
  /** 0 is the host. */
  number: number
  /** Of the game's files, of the browser, and for pictures. */
  folder: string
  profile: string
  pictures: string
  link: string
  /** The names in the link and of a second relay, and where they are: the door of this guest's line. Empty for the host, who plays where the rooms are. */
  door: { names: [name: string, address: string][]; key: string } | null
  /** A file with a map that he has already, as a ZIP. */
  map: string | null
  /** The host chooses this one. */
  wanted: string
  isOptimized: boolean
  /** And that a machine plays for all. */
  isHosted: boolean
  /** Seconds by which those who watch see it later. */
  late: number
  /** How long everybody waits for who is gone, each time and in the whole match, and what becomes of his army, as the lists under More have them. Empty: as usual. */
  wait: string[]
  /** Minutes of each match, after which one after the other gives up. */
  matches: number[]
  /** So many are there before the host starts the first match, and the next ones. */
  people: [first: number, later: number]
  /** In the room of each match, and when nobody comes any more the host starts all the same. */
  patience: number
  /** One bit of his state becomes another one, so many seconds after the start, and again. */
  flips: number[]
  /** He is thrown out so many seconds after the start, and does not come back: a fault that has to be found. */
  thrown: number | null
  /** He opens the link so many times more, each time when he has been in the match for a while. */
  often: number
}

export type Saying = { at: number } & (
  | { kind: 'did'; what: string }
  | { kind: 'match'; game: number; place: number; engine: Engines }
  | { kind: 'over'; game: number; how: 'won' | 'lost' | 'watched'; frame: number }
  | { kind: 'stand'; stand: Stand }
  | { kind: 'sums'; sums: News['sums'] }
  | { kind: 'changes'; changes: Change[] }
  | { kind: 'text'; text: Text; picture?: string }
  | { kind: 'now'; place: string; room: [there: number, ready: number, withMap: number]; frame: number; closed: number; game: number; pictures: number; drawn: number; memory: number; processor: number }
  /** What he is doing meets with something that nobody has planned. */
  | { kind: 'trouble'; what: string }
  /** For whoever holds the lines. */
  | { kind: 'line'; is: 'cut' | 'back' }
  /** The host alone: that of his room. */
  | { kind: 'room'; code: string }
  | { kind: 'away'; seconds: number | null; why: Deed['kind'] }
  | { kind: 'left' })

const sleep = (ms: number): Promise<void> => new Promise(done => setTimeout(done, ms))
type Without<T> = T extends unknown ? Omit<T, 'at'> : never
const say = (saying: Without<Saying>): void => void process.stdout.write(`${JSON.stringify({ at: Date.now(), ...saying })}\n`)

/** All programs that this one has started, and those that they have. */
function programs(pid = process.pid): number[] {
  const below = (pid: number): number[] => {
    try {
      return readdirSync(`/proc/${pid}/task`).flatMap(task => readFileSync(`/proc/${pid}/task/${task}/children`, 'utf8').trim().split(' ').filter(Boolean).map(Number)).flatMap(child => [child, ...below(child)])
    } catch {
      return [] // It has ended.
    }
  }
  return below(pid)
}
/** Megabytes that they have for themselves, with their part of what they share, and the seconds that they have worked. */
function cost(): { memory: number; processor: number } {
  let memory = 0, processor = 0
  for (const pid of programs()) {
    try {
      const stat = readFileSync(`/proc/${pid}/stat`, 'utf8').split(') ')[1]!.split(' ')
      processor += (Number(stat[11]) + Number(stat[12])) / 100
      memory += Number(/^Pss:\s+(\d+)/m.exec(readFileSync(`/proc/${pid}/smaps_rollup`, 'utf8'))?.[1] ?? 0) / 1000
    } catch {}
  }
  return { memory: Math.round(memory), processor: Math.round(processor) }
}
const signal = (name: 'SIGSTOP' | 'SIGCONT' | 'SIGKILL'): void => { for (const pid of programs()) try { process.kill(pid, name) } catch {} }

/** The robot has to let go of the mouse. */
class Enough extends Error {}

const WIDTH = 800, HEIGHT = 600
/** Bytes that one notices on a thin line */
const FETCHED = 30_000
/** Milliseconds that somebody is in a match before he opens its link again (--often) */
const LOOKS = 15_000
/** Texts that somebody has to read come with a picture: those of the page, of boxes, of the window for who is gone, and the lines of the game and of the room. */
const IMPORTANT = /^(page, |message|line of)|Box\.wnd|Disconnect/
const MOST_PICTURES = 80

class Visitor {
  private readonly options: GuestOptions
  private context: BrowserContext | null = null
  private page: Page | null = null
  /** Of the engine: one that is ready for the next start, or runs, and now and then one that only takes files in. */
  private workers: Worker[] = []
  /** The worker into which the eyes have been put. */
  private seeing: Worker | null = null
  private seenSince = 0
  private robot: Promise<void> | null = null
  private robotStops = false
  private isAway = false
  private hasChosen = false
  private hasBrought = false
  private wasInRoom = false
  private clickedAt = 0
  private enteredAt = 0
  /** Of the matches by their number in the room: the first is 1. */
  private match = 0
  /** Who has the frames of it */
  private engine: Engines | null = null
  private matchesOver = 0
  private ended = ''
  private lastFrame = 0
  private gaveUp = 0
  private armyFor = -1
  private readyAt = 0
  private standing = { from: 0, told: 0 }
  private startedFor = -1
  private pressedAt = 0
  private readonly deeds: Deed[]
  /** At another computer: what he has there to show who he is. */
  private moved: { with: 'own link' | 'name'; name: string; at: number } | null = null
  private taken = 0
  private news: News | null = null
  private drawn = 0

  constructor(options: GuestOptions) {
    this.options = options
    this.deeds = [...options.deeds]
  }

  /** In a room it says who: he may have made somebody else the host. */
  private get isHost(): boolean { return this.news?.code ? this.news.isHost : this.options.number === 0 }

  async open(): Promise<void> {
    const { profile, door, draws, link, browser } = this.options, viewport = { width: WIDTH, height: HEIGHT }
    if (browser === 'firefox') this.context = await firefox.launchPersistentContext(profile, { viewport, ignoreHTTPSErrors: true, firefoxUserPrefs: { 'webgl.force-enabled': true }, env: { ...process.env, LIBGL_ALWAYS_SOFTWARE: '1' } as Record<string, string> })
    else if (browser === 'webkit') this.context = await webkit.launchPersistentContext(profile, { viewport, ignoreHTTPSErrors: true })
    else this.context = await chromium.launchPersistentContext(profile, {
      viewport,
      args: [
        '--enable-unsafe-swiftshader', `--host-resolver-rules=${door?.names.map(([name, address]) => `MAP ${name} ${address},`).join('') ?? ''}MAP * ~NOTFOUND,EXCLUDE localhost,EXCLUDE 127.0.0.1${door ? `,EXCLUDE ${door.names[0]![1].split(':')[0]}` : ''}`,
        ...(door?.key ? [`--ignore-certificate-errors-spki-list=${door.key}`] : []),
      ],
    })
    await this.context.addInitScript(watchPage)
    await this.context.addInitScript(draws ? () => Object.assign(window, { hasEyes: true }) : () => Object.assign(window, { hasEyes: true, isBlind: true }))
    this.watch(this.context.pages()[0] ?? (await this.context.newPage()))
    await this.visit(link)
  }
  private watch(page: Page): void {
    this.page = page
    page.on('worker', worker => {
      if (!/\/worker-/.test(worker.url())) return
      this.workers.push(worker)
      worker.on('close', () => void (this.workers = this.workers.filter(other => other !== worker)))
    })
    page.on('pageerror', error => say({ kind: 'trouble', what: `the page: ${String(error).slice(0, 300)}` }))
    page.on('console', message => {
      if (/^The line to the match/.test(message.text())) say({ kind: 'did', what: message.text().slice(0, 200) })
      if (message.type() === 'error' && !/ERR_NAME_NOT_RESOLVED|favicon/.test(message.text())) say({ kind: 'trouble', what: `the page's console: ${message.text().slice(0, 300)}` })
    })
    page.on('dialog', dialog => void dialog.accept().catch(() => {}))
    // While a match runs, the line is for the match.
    page.on('requestfinished', request => void request.sizes().then(({ responseBodySize: size }) => {
      if (this.isPlaying && size > FETCHED && /^https?:/.test(request.url())) say({ kind: 'did', what: `fetches ${Math.round(size / 1000)} KB while he plays: ${new URL(request.url()).pathname.slice(-60)}` })
    }, () => {}))
  }
  /** His match runs. */
  private isPlaying = false
  /** The link, as somebody opens it who has it in a chat. */
  private async visit(to: string): Promise<void> {
    const { door, browser } = this.options
    // Chromium is told where the name is and at which port. The others read /etc/hosts (Network.name), which knows no port.
    const link = door && browser !== 'chromium' ? door.names.reduce((link, [name, address]) => link.replace(`//${name}/`, `//${name}:${address.split(':')[1]}/`), to) : to
    this.hasChosen = false
    this.clickedAt = 0
    say({ kind: 'did', what: 'opens the link' })
    await this.page!.goto(link, { timeout: 180_000, waitUntil: 'domcontentloaded' })
  }

  // The engine

  private get worker(): Worker | null { return this.workers.at(-1) ?? null }

  private async ask<A, T>(question: (argument: A) => T | Promise<T>, argument: A, seconds = 30): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined
    const late = new Promise<never>((_, reject) => void (timer = setTimeout(() => reject(new Error(`no answer for ${seconds} s`)), seconds * 1000)))
    return Promise.race([this.evaluate<T>(`(${question})(${JSON.stringify(argument) ?? ''})`), late]).finally(() => clearTimeout(timer))
  }
  /** Firefox ends when its debugger asks a worker something while that reads a file: there the page asks, as in openGame of tools/play.ts. */
  private evaluate<T>(code: string): Promise<T> {
    return this.options.browser === 'chromium' ? this.worker!.evaluate<T>(code) : this.page!.evaluate(code => (window as unknown as { ask(code: string): Promise<T> }).ask(code), code)
  }
  private seat(): Seat {
    const visitor = this, page = this.page!
    const check = async (): Promise<void> => {
      if (visitor.robotStops) throw new Enough()
    }
    return {
      page, check,
      async ask(question: (argument: never) => unknown, argument?: unknown) {
        await check()
        return visitor.ask(question as (argument: unknown) => never, argument, 60)
      },
      async shot(file) { await page.screenshot({ path: file }) },
      async memory() { return null },
    }
  }
  /** Lets the robot do one thing, when it has let go of the mouse. */
  private async hands(work: (robot: Robot) => Promise<unknown>): Promise<void> {
    await this.letGo()
    await work(new Robot(this.seat())).catch(async error => {
      const picture = await this.shot()
      throw Object.assign(error as Error, { message: `his hands: ${(error as Error).message}${picture ? `, ${picture}` : ''}` })
    })
  }
  private async letGo(): Promise<void> {
    this.robotStops = true
    await this.robot
    this.robotStops = false
  }
  private play(): void {
    const robot = new Robot(this.seat())
    this.robot = robot.play().then(({ how }) => say({ kind: 'did', what: `plays no more: ${how}` })).catch(error => {
      if (!(error instanceof Enough)) say({ kind: 'did', what: `lets go of the mouse: ${String(error).slice(0, 200)}` })
    }).finally(() => {
      for (const [what, { count, first }] of robot.faults) say({ kind: 'trouble', what: `${count} times: ${what} (${first})` })
      this.robot = null
    })
  }

  // What he looks at

  private async shot(): Promise<string | undefined> {
    if (this.taken >= MOST_PICTURES) return undefined
    const name = `${String(this.options.number).padStart(2, '0')}-${String(++this.taken).padStart(3, '0')}.png`
    return this.page!.screenshot({ path: join(this.options.pictures, name), timeout: 15_000 }).then(() => name, () => undefined)
  }
  private async tell(texts: readonly Text[]): Promise<void> {
    const picture = texts.some(({ where }) => IMPORTANT.test(where)) ? await this.shot() : undefined
    for (const { where, text } of texts) if (where === 'error of a worker' || where === 'tool') say({ kind: 'trouble', what: `${where}: ${text}` })
    for (const text of texts) say({ kind: 'text', text, ...(picture && IMPORTANT.test(text.where) && { picture }) })
  }

  /** One look, and what comes of it. */
  async tend(): Promise<void> {
    const page = this.page!
    const { texts, pictures, isStart, canPlay, needsFolder } = await page.evaluate(() => {
      const { seen } = window as unknown as { seen: { texts: Text[]; pictures: number } }, is = (id: string): boolean => document.getElementById(id)?.checkVisibility() ?? false
      const play = document.querySelector<HTMLButtonElement>('#play')
      const pictures = seen.pictures
      seen.pictures = 0
      return { texts: seen.texts.splice(0), pictures, isStart: is('start'), canPlay: is('play') && !play!.disabled && !document.getElementById('start')!.inert, needsFolder: is('none') }
    })
    this.drawn += pictures
    await this.tell(texts)
    if (this.moved && isStart && this.moved.with === 'name') await this.sayWho(this.moved.name)
    const asked = page.getByRole('button', { name: /^Yes, that is / }).first()
    if (!isStart && (await asked.isVisible())) {
      const picture = await this.shot()
      await asked.click({ timeout: 10_000 })
      say({ kind: 'did', what: `says that it is he, ${picture ?? ''}` })
    }
    if (isStart) return this.begin(canPlay, needsFolder)
    if (!this.worker) return
    if (this.seeing !== this.worker) {
      if (!(await this.ask(() => typeof Engine !== 'undefined' && times.ready > 0, null))) return
      await this.evaluate(`void (self.eyes = (${makeEyes})(), self.watch = (${watchEngine})(${JSON.stringify({ slower: this.options.slower, noticed: NOTICED })}))`)
      this.seeing = this.worker
      this.seenSince = Date.now()
      this.wasInRoom = false
      this.match = 0
    }
    const news = this.news = await this.ask(() => watch.news(), null)
    for (const stand of news.stands) {
      // One that is not over yet is told every five seconds.
      const isNew = stand.from !== this.standing.from
      if (!isNew && stand === news.stands.at(-1) && stand.ms < this.standing.told + 5000 && news.frame === stand.frame) continue
      this.standing = { from: stand.from, told: stand.ms }
      say({ kind: 'stand', stand })
    }
    if (news.changes.length > 0) say({ kind: 'changes', changes: news.changes })
    if (news.sums.length > 0) say({ kind: 'sums', sums: news.sums })
    await this.tell(news.texts)
    await this.act(news)
  }
  /** What he sees first, and then his name and the host's answer. His folder he chooses meanwhile. */
  private async sayWho(name: string): Promise<void> {
    const note = this.page!.locator('#note'), offer = note.getByRole('button', { name: 'I was playing' })
    if (!(await offer.isVisible())) return
    const before = await this.shot()
    await offer.click({ timeout: 10_000 })
    await note.locator('input').fill(name)
    await note.getByRole('button', { name: 'Ask the host' }).click({ timeout: 10_000 })
    say({ kind: 'did', what: `says that he is ${name}, ${before ?? ''} ${await this.shot() ?? ''}` })
  }
  private async begin(canPlay: boolean, needsFolder: boolean): Promise<void> {
    const page = this.page!, { folder, map } = this.options
    this.match = 0
    // Until the host has answered he would only watch.
    if (canPlay && this.moved?.with === 'name' && (await page.locator('.claim').count()) > 0 && !/let you in/.test(await page.locator('#note').innerText())) return
    if (canPlay && map && !this.hasBrought) {
      this.hasBrought = true
      await page.locator('#ownOpen').click()
      await page.locator('#ownFiles').setInputFiles(map)
      await page.waitForFunction(() => document.getElementById('ownNote')!.textContent !== '')
      await page.keyboard.press('Escape')
      say({ kind: 'did', what: 'has added a map of his own' })
    } else if (canPlay && Date.now() - this.clickedAt > 20_000) {
      this.clickedAt = Date.now()
      await page.locator('#play').click()
      say({ kind: 'did', what: 'presses Join' })
    } else if (needsFolder && !this.hasChosen) {
      this.hasChosen = true
      say({ kind: 'did', what: 'chooses the folder' })
      await page.locator('#folder').setInputFiles(folder)
    }
  }

  private async act(news: News): Promise<void> {
    const { place, game, me } = news, isWatching = me >= SLOTS
    if (news.code !== '' && !this.wasInRoom) {
      this.wasInRoom = true
      this.enteredAt = Date.now()
      say({ kind: 'did', what: `is in the room, place ${me}` })
      if (this.isHost) {
        const link = new URL(this.options.link)
        if (link.pathname === '/') this.options.link = new URL(`/${news.code}${link.search}`, link).href
        say({ kind: 'room', code: news.code })
      }
    }
    if (place === 'match' && game > 0 && this.match !== game) { // For a moment a page that comes back does not know yet which match it is in.
      this.match = game
      this.ended = ''
      if (this.moved) say({ kind: 'did', what: `is in the match again after ${((Date.now() - this.moved.at) / 1000).toFixed(0)} s, with his ${this.moved.with}, place ${me}` })
      this.moved = null
      say({ kind: 'match', game, place: me, engine: news.engine })
      this.engine = news.engine
    } else if (place === 'match' && game > 0 && news.engine !== this.engine && news.engine === 'server') {
      // It has gone over to one machine while it ran: src/net/goesover.ts.
      this.engine = news.engine
      say({ kind: 'match', game, place: me, engine: news.engine })
      // For whoever asks why somebody has stood still just then: whether nothing had come, or it was here and not yet shown.
      const when = await this.ask(() => {
        const { letters, hosted } = (self as unknown as { guest?: { letters: { since: number; fullest: number; ran: number; newest: number } | null; hosted: { triesAt: number; roundTrip: number; turn: number } } }).guest ?? {}, now = performance.now()
        return letters && hosted ? `his line was opened ${Math.round(now - hosted.triesAt)} ms before, ${hosted.turn} times in all, ${Math.round(hosted.roundTrip)} ms there and back; the first letter came ${Math.round(now - letters.since)} ms before; ${letters.ran} frames of ${letters.newest} letters shown, ${letters.fullest} new things in the fullest` : ''
      }, null)
      say({ kind: 'did', what: `shows from now on what one machine says of match ${game}${when && `: ${when}`}` })
    }
    this.isPlaying = place === 'match'
    if (place === 'match') {
      this.lastFrame = news.frame
      return this.during(news, isWatching)
    }
    if (place === 'MessageBox') {
      await sleep(2500)
      await this.hands(robot => robot.press('MessageBox.wnd:ButtonOk').catch(() => {}))
    } else if (place === 'score') {
      if (this.matchesOver < game) {
        this.matchesOver = game
        this.readyAt = 0
        say({ kind: 'over', game, how: this.ended === 'won' ? 'won' : this.ended === 'lost' ? 'lost' : 'watched', frame: this.lastFrame })
        const picture = await this.shot()
        say({ kind: 'did', what: `sees the score${picture ? `, ${picture}` : ''}` })
        await sleep(3000)
      }
      await this.hands(robot => robot.press('ScoreScreen.wnd:ButtonOk', 10))
    } else if (place === 'menu' && news.code === '' && new URL(this.options.link).pathname === '/') {
      // At an evening that stands already he makes the room.
      if (Date.now() - this.pressedAt < 20_000) return
      this.pressedAt = Date.now()
      await this.ask(() => Engine.enterRoom(''), null)
    } else if (place === 'menu' && news.code === '' && (this.wasInRoom || Date.now() - this.seenSince > 30_000)) {
      // He is in the main menu, and has not gone there by himself. The link leads into the room at once.
      say({ kind: 'trouble', what: 'was thrown out of the room' })
      this.wasInRoom = false
      await this.visit(this.options.link)
    } else if (place === 'room') await this.prepare(news, isWatching)
  }

  /** In the room, before a match. */
  private async prepare(news: News, isWatching: boolean): Promise<void> {
    const { number, matches, people, patience } = this.options, next = this.matchesOver + 1
    if (next > matches.length) return
    if (isWatching) return void (await this.ask(() => {
      const { seats } = Engine.G.TheLAN!.m_lobby.room!, open = seats.findIndex(({ kind }) => kind === 'open')
      if (open >= 0) Engine.G.TheLAN!.RequestSlot(open)
    }, null))
    // Before the room has a map of its own nobody can choose another one.
    if (!news.hasMap) return
    if (this.options.number === 0 && this.startedFor < 0) await this.settle()
    if (this.armyFor !== next) {
      const army = await new Robot(this.seat()).chooseArmy(news.me, 1 + ((number + next) % 12))
      this.armyFor = next // Only now: a page that begins anew for a larger room has forgotten the choice.
      return say({ kind: 'did', what: `chooses ${army === '' ? 'an army' : 'his army'}` })
    }
    if (!this.isHost) {
      if (news.isReady || Date.now() - this.readyAt < 4000) return
      await this.hands(robot => robot.press('LanGameOptionsMenu.wnd:ButtonStart').catch(() => {})) // The match may begin just now.
      const picture = this.readyAt === 0 ? '' : await this.shot()
      const isFirst = this.readyAt === 0
      this.readyAt = Date.now()
      say({ kind: 'did', what: picture === '' ? 'is ready' : `is ready once more, ${picture}` })
      return isFirst ? this.readsWhoRuns(1000) : undefined
    }
    const wanted = people[next === 1 ? 0 : 1], waited = Date.now() - this.enteredAt > patience * 1000
    if (news.ready < news.there || (news.there < wanted && !(waited && news.there > 1))) return
    // The match begins five seconds after the button, or when the map has come to everybody: that he has read. When nothing comes of it then he presses once more.
    const isAgain = this.startedFor === next
    if (isAgain && news.withMap < news.there) this.pressedAt = Date.now()
    if (isAgain && Date.now() - this.pressedAt < 12_000) return
    this.startedFor = next
    await this.hands(robot => robot.press('LanGameOptionsMenu.wnd:ButtonStart'))
    this.pressedAt = Date.now()
    if (isAgain) say({ kind: 'did', what: `has to press PLAY GAME once more, ${await this.shot() ?? ''}` })
    else say({ kind: 'did', what: `starts match ${next} with ${news.there} of ${wanted}` })
  }
  /** The host chooses the map and the rules. */
  private async settle(): Promise<void> {
    const { wanted, isOptimized, isHosted, late, wait } = this.options
    // Before the map: with it even a page without the engine in Rust gets a room for as many as the map has starts.
    if (isHosted) {
      const more = this.page!.locator('.fold summary')
      await more.click()
      await this.page!.getByLabel('Anti-maphack').check()
      await more.click()
    }
    const isThere = await this.ask(({ wanted, rules }) => {
      const { G } = Engine, path = [...G.TheMapCache!].map(([path]) => path).find(path => path.toLowerCase().split('\\').at(-2) === wanted.toLowerCase())
      if (!path) return false
      G.TheLAN!.RequestMap(path)
      G.TheLAN!.RequestGameSetting('rules', rules)
      return true
    }, { wanted, rules: isOptimized ? RULES_LARGE_BATTLES : RULES_ORIGINAL })
    if (!isThere) throw new Error(`the host has no map ${wanted}`)
    this.startedFor = 0
    if (late > 0) await this.ask(seconds => Engine.G.TheLAN!.RequestWatchDelay(seconds), late)
    if (wait.length > 0) {
      const more = this.page!.locator('.fold summary')
      await more.click()
      for (const [i, list] of ['At most so long each time', 'At most so long for one player in the whole match', 'What becomes of his army then'].entries()) {
        await this.page!.getByLabel(list).selectOption(wait[i]!)
        await sleep(500)
      }
      say({ kind: 'did', what: `has for who is gone: ${(await this.page!.locator('.fold > div').innerText()).replaceAll('\n', ' / ').slice(0, 300)}, ${await this.shot() ?? ''}` })
      await more.click()
    }
    say({ kind: 'did', what: `chooses the map ${wanted}${isHosted ? ', and that a machine plays for all' : ''}` })
    await this.readsWhoRuns()
  }
  /** Who runs the match, and who stands by, where the room says it: src/net/runs.ts. */
  private async readsWhoRuns(timeout = 5000): Promise<void> {
    const line = this.page!.locator('.shield').getByText(/^Runs on /)
    if (await line.waitFor({ timeout }).then(() => true, () => false)) say({ kind: 'did', what: `reads: ${(await this.page!.locator('.shield').innerText()).replaceAll('\n', ' ')}` })
  }

  private comesAgain = 0
  private isInSince = 0
  /** Whether he sees the match at all hangs on what comes first when he opens the link, in milliseconds. So he does it again and again, every second time as somebody whom nobody knows. */
  private async openAgain(): Promise<void> {
    this.isInSince ||= Date.now()
    if (Date.now() - this.isInSince < LOOKS) return
    this.isInSince = 0
    const ran = await this.ask(() => (self as unknown as { guest?: GuestMatch }).guest?.letters?.ran ?? 0, null), all = await this.ask(() => Engine.G.TheNetwork?.getLastFrame() ?? 0, null)
    const isIn = ran > 0 && Math.abs(all - ran) < 90
    say({ kind: isIn ? 'did' : 'trouble', what: isIn ? `sees the match, and opens the link again, for the ${++this.comesAgain}. time` : `thrown out: sees a dead picture, with ${all} frames and ${ran} of them out of letters` })
    if (!isIn) this.comesAgain++
    if (this.comesAgain % 2 === 0) await this.page!.evaluate(() => localStorage.clear())
    await this.visit(this.options.link)
  }
  private async during(news: News, isWatching: boolean): Promise<void> {
    const { number, matches, flips, thrown } = this.options, { game, frame, closed } = news, second = frame / 30
    if (news.end !== '' && this.ended !== news.end) {
      this.ended = news.end
      say({ kind: 'did', what: `has ${news.end}` })
    }
    if (game === 1) {
      const at = this.deeds.findIndex(({ at }) => second >= at)
      // Whoever still catches up is not struck by the next thing at once.
      if (at >= 0 && closed - frame < 30) return this.suffer(this.deeds.splice(at, 1)[0]!)
      // Who shows what one machine says has no game of his own in which a bit could turn: the engine would end itself.
      if (flips.length > 0 && news.engine !== 'server' && second >= flips[0]!) {
        const seed = [7, 3][flips.length % 2]
        flips.shift()
        await this.ask(seed => {
          const { rust } = self as unknown as { rust?: { spoil(seed: number): string } }
          if (rust && Engine.G.TheGameEngine!.m_logicElsewhere) return void rust.spoil(seed)
          const money = Engine.G.ThePlayerList!.getLocalPlayer()!.getMoney()
          if (money.countMoney() % 2 === 0) money.deposit(1, false)
          else money.withdraw(1, false)
        }, seed!)
        return say({ kind: 'did', what: 'planted: one bit of his game is another one than the others have' })
      }
      if (thrown !== null && second >= thrown) {
        say({ kind: 'did', what: 'planted: is thrown out' })
        await this.ask(() => Engine.G.TheLAN!.QuitGame(), null)
        await sleep(3000)
        return this.leave()
      }
    }
    if (isWatching && this.comesAgain < this.options.often) return this.openAgain()
    if (isWatching || closed - frame > 90) return
    const length = (matches[game - 1] ?? 3) * 60
    // One after the other gives up, and the host is left.
    if (this.options.number > 0 && second >= length + 3 * number && this.gaveUp < game && news.end === '') {
      await this.giveUp()
      this.gaveUp = game
      return say({ kind: 'did', what: 'gives up' })
    }
    if (frame > 60 && news.end === '' && this.gaveUp < game && !this.robot) this.play()
  }

  private async giveUp(): Promise<void> {
    await this.hands(async robot => {
      await robot.openMenu()
      await robot.press(`${(await robot.shows('QuitNoSave.wnd:ButtonRestart')) ? 'QuitNoSave' : 'QuitMenu'}.wnd:ButtonRestart`, 10) // A match has nothing to save.
      await robot.press('MessageBox.wnd:ButtonYes', 10)
    })
  }
  private async press(named: string): Promise<void> {
    await this.hands(robot => robot.openMenu())
    const page = this.page!, words = named.split('>'), timeout = 10_000, dialog = page.locator('dialog.people')
    let within = page.locator('body'), text = ''
    for (const word of words) {
      const row = within.getByRole('listitem').filter({ hasText: word })
      if (word !== words.at(-1) && (await row.count()) > 0) {
        within = row.first()
        continue
      }
      const wanted = within.getByRole('button', { name: new RegExp(`^${word}`) }).or(within.getByRole('checkbox', { name: word, exact: true })).first()
      text = (await wanted.textContent({ timeout })) || word
      await wanted.click({ timeout })
      const sure = within.getByRole('button', { name: 'Sure?' })
      if ((await sure.count()) > 0) await sure.click({ timeout })
      if (await dialog.isVisible()) within = dialog
    }
    if (await dialog.isVisible()) {
      const picture = await this.shot()
      await dialog.getByRole('button', { name: 'Done' }).click({ timeout })
      // The menu stays open behind it.
      await this.hands(robot => robot.openMenu())
      return say({ kind: 'did', what: `presses ${named}, ${picture ?? ''}` })
    }
    say({ kind: 'did', what: `presses ${text}` })
    // What one sees until the match goes on
    for (let i = 0; i < 6; i++) {
      await sleep(600)
      const picture = await this.shot()
      if (picture) say({ kind: 'did', what: `sees, ${picture}` })
    }
  }
  private async suffer(deed: Deed): Promise<void> {
    if (deed.kind === 'leave') {
      await this.hands(async robot => {
        const pressWhenThere = async (name: string): Promise<void> => {
          for (let tries = 0; tries < 60 && !(await robot.shows(name)); tries++) await sleep(500)
          await robot.press(name, 10)
        }
        await robot.openMenu()
        await robot.press(`${(await robot.shows('QuitNoSave.wnd:ButtonExit')) ? 'QuitNoSave' : 'QuitMenu'}.wnd:ButtonExit`, 10)
        await robot.press('QuitMessageBox.wnd:ButtonYes', 10)
        await pressWhenThere('ScoreScreen.wnd:ButtonOk')
        await pressWhenThere('LanGameOptionsMenu.wnd:ButtonBack')
      })
      await sleep(2000)
      say({ kind: 'did', what: 'has gone for good, by the menus' })
      return this.leave()
    }
    if (deed.kind === 'press') return this.press(deed.words).catch(async error => {
      say({ kind: 'trouble', what: `cannot press ${deed.words}: ${String(error).slice(0, 1500)}` })
      // Left open it would take the robot's clicks, and one of its buttons removes somebody.
      await this.page!.locator('dialog.people').getByRole('button', { name: 'Done' }).click({ timeout: 10_000 }).catch(() => {})
    })
    say({ kind: 'away', why: deed.kind, seconds: 'seconds' in deed ? deed.seconds : null })
    if (deed.kind === 'reload') {
      await this.letGo()
      this.hasChosen = false
      this.clickedAt = 0
      await this.page!.reload({ timeout: 180_000, waitUntil: 'domcontentloaded' })
      return say({ kind: 'did', what: 'has loaded the page again' })
    }
    if (deed.kind === 'cut') {
      say({ kind: 'line', is: 'cut' })
      setTimeout(() => say({ kind: 'line', is: 'back' }), deed.seconds * 1000)
      return
    }
    if (deed.kind === 'tab') {
      await this.letGo().catch(() => {})
      const old = this.page!, { origin } = new URL(old.url())
      this.watch(await this.context!.newPage()) // With its last tab the browser would end.
      await old.close()
      this.seeing = null
      await sleep(deed.seconds * 1000)
      await this.visit(`${origin}/`)
      await this.page!.locator('#note button').click({ timeout: 20_000 })
      return say({ kind: 'did', what: 'has closed the tab, and goes back by the button of the start page' })
    }
    // What he had copied before, and his name as the others read it.
    const own = deed.kind === 'moves' ? await this.page!.evaluate(() => (JSON.parse(localStorage.getItem('seats') ?? '[]') as [string, string][])[0]) : undefined
    const name = deed.kind === 'moves' ? await this.ask(() => Engine.G.TheLAN!.GetMyName(), null) : ''
    this.isAway = true
    await this.letGo().catch(() => {})
    say({ kind: 'line', is: 'cut' })
    signal(deed.kind === 'sleep' ? 'SIGSTOP' : 'SIGKILL')
    if (deed.seconds === null) return this.leave()
    await sleep(deed.seconds * 1000)
    say({ kind: 'line', is: 'back' })
    if (deed.kind === 'sleep') signal('SIGCONT')
    else {
      await sleep(1000)
      this.workers = []
      this.seeing = null
      if (deed.kind === 'moves') {
        this.moved = { with: deed.with, name, at: Date.now() }
        this.options.profile += '-other'
      }
      const { link } = this.options
      if (deed.kind === 'moves' && deed.with === 'own link') this.options.link = `${link}#seat=${own![1]}`
      await this.open()
      this.options.link = link
    }
    this.isAway = false
    say({ kind: 'did', what: deed.kind === 'sleep' ? 'wakes the computer' : 'has opened the computer again' })
  }

  async live(): Promise<void> {
    setInterval(() => {
      if (this.isAway) return
      const { memory, processor } = cost(), { place = 'start', there = 0, ready = 0, withMap = 0, frame = 0, closed = 0, game = 0 } = this.news ?? {}
      say({ kind: 'now', place, room: [there, ready, withMap], frame, closed, game, pictures: this.drawn, drawn: this.news?.pictures ?? 0, memory, processor })
      this.drawn = 0
    }, 5000)
    await this.open()
    let failures = 0, isDone = false
    createInterface(process.stdin).on('line', line => {
      if (line === 'over') isDone = true
      else this.options.link = line // The program of the host has started again and opens the page by another address.
    })
    while (!isDone) {
      try {
        await this.tend()
        failures = 0
      } catch (error) {
        const text = String(error).slice(0, 400)
        // A page that is loaded again, or the engine's worker that goes with its game.
        if (++failures > 3 || /his hands/.test(text)) say({ kind: 'trouble', what: text })
        if (failures > 30) throw error
        await sleep(1000)
      }
      await sleep(400)
    }
    return this.leave()
  }
  private async leave(): Promise<never> {
    say({ kind: 'left' })
    await Promise.race([this.context?.close().catch(() => {}), sleep(5000)])
    signal('SIGKILL')
    process.exit()
  }
}

const options = JSON.parse(process.argv[2]!) as GuestOptions
console.log = () => {} // The robot says what he does, and only what is said here counts.
mkdirSync(options.pictures, { recursive: true })
process.on('SIGTERM', () => {
  signal('SIGKILL')
  process.exit()
})
await new Visitor(options).live()
