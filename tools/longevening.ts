// An evening in one page that is never loaded anew: matches one after the other, skirmishes and rooms, on small and large maps, recordings between them, and what else happens in an evening. At the beginning and at the end of each
// match it writes down the memory of every process, the pictures a second and the milliseconds of a frame. Matches of the same kind are then held against each other: what has grown from the first to the last is a fault.
//
//   node tools/longevening.ts FOLDER [--evening LIST] [--browser chromium] [--rust 4] [--idle-card] [--name evening]
//
// FOLDER as for tools/play.ts.
//   --evening LIST    what is played, with a comma between. KIND/MAP/COMPUTERS/MINUTES, minutes of the game: skirmish/Tournament Lake/3/10 or room/Tournament Desert/0/5, where the other player is a robot without an engine
//                     (tools/netrobot.ts). recording/2 shows the last recording for so many minutes. What else happens in an evening is a word with its seconds, such as hidden/60: DEEDS below has them. It stands between two
//                     matches, or behind a + in the middle of one: room/Tournament Desert/0/5+sleep/60+card
//   --rules original  Optimized without it
//   --rust 4          the logic is the engine in Rust, on so many threads. 0: the one in TypeScript
//   --idle-card       draws nothing. Without a graphics card a picture takes so long that nothing else can be measured. What is kept on the card is counted (cardcount.ts)
//   --enhance 324     what of the better graphics is on: src/rust/enhance.ts
//   --seconds 10      so long it looks at each of the two moments of a match, at the speed of a player. What lies between them goes as fast as the machine, but in a room
//   --headed          a browser with a window, which xvfb-run gives it: only there a tab is hidden
//   --out FOLDER      a line of JSON for each moment in NAME.jsonl, and the pictures of --shots. build/longevening if it is not said

import { spawn, type ChildProcess } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { appendFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { RULES_LARGE_BATTLES, RULES_ORIGINAL } from '../src/engine/large.ts'
import { BEST } from '../src/browser/page/settings.ts'
import type { Skirmish } from '../src/browser/page/skirmish.ts'
import type { Times } from '../src/browser/page/worker.ts'
import type { PlayerOptions } from '../judge/netplayer.ts'
import { lookAtFight } from './armies.ts'
import type { CardCount } from './cardcount.ts'
import { makeEyes, type Eyes } from './eyes.ts'
import { type Game, type GameOptions, openGame } from './play.ts'

declare const eyes: Eyes
/** In the worker that draws */
declare const count: CardCount
declare const Engine: typeof import('../src/engine/all.ts')
declare const times: Times
declare const rust: { program: { memory: WebAssembly.Memory } } | undefined
declare const startSkirmish: (skirmish: Skirmish) => void

const { values, positionals: [given] } = parseArgs({
  allowPositionals: true,
  options: {
    evening: { type: 'string', default: 'skirmish/Tournament Lake/3/10,room/Tournament Desert/0/3,recording/2,skirmish/Whitehorn/7/10,skirmish/Tournament Lake/3/10,room/Whitehorn/5/3,skirmish/Meridian/7/10,recording/2,skirmish/Tournament Lake/3/10' },
    browser: { type: 'string', default: 'chromium' }, rust: { type: 'string', default: '4' }, rules: { type: 'string', default: 'optimized' }, 'idle-card': { type: 'boolean', default: false }, enhance: { type: 'string' }, seconds: { type: 'string', default: '10' }, headed: { type: 'boolean', default: false },
    size: { type: 'string', default: '1024x768' }, name: { type: 'string', default: 'evening' }, out: { type: 'string', default: 'build/longevening' }, shots: { type: 'boolean', default: false }, settings: { type: 'string', default: '{}' },
  },
})
if (!given) throw new Error('usage: node tools/longevening.ts FOLDER [--evening LIST], see the head of this file')
const folder = resolve(given), seconds = Number(values.seconds), rules = values.rules === 'original' ? RULES_ORIGINAL : RULES_LARGE_BATTLES
const [width, height] = values.size.split('x').map(Number) as [number, number]
const sleep = (ms: number): Promise<void> => new Promise(done => setTimeout(done, ms))
const clock = (): string => new Date().toISOString().slice(11, 19)

// Memory

/** All processes below this one that belong to the browser, by what they are. */
function processes(): { pid: number; what: string }[] {
  const all = readdirSync('/proc').filter(name => /^\d+$/.test(name)).flatMap(name => {
    try {
      const status = readFileSync(`/proc/${name}/stat`, 'utf8')
      return [{ pid: Number(name), parent: Number(status.slice(status.lastIndexOf(')') + 2).split(' ')[1]), words: readFileSync(`/proc/${name}/cmdline`, 'utf8').split(/[\0 ]/) }]
    } catch {
      return [] // It has ended meanwhile.
    }
  })
  const below = new Set([process.pid])
  for (let size = 0; size < below.size;) {
    size = below.size
    for (const { pid, parent } of all) if (below.has(parent)) below.add(pid)
  }
  return all.filter(({ pid, words }) => below.has(pid) && pid !== process.pid && /chrom|firefox|webkit|minibrowser|wpe/i.test(words[0]!)).map(({ pid, words }) => {
    const type = words.find(word => word.startsWith('--type='))?.slice(7) ?? (words.includes('-contentproc') ? words.filter(Boolean).at(-1)! : /(\w*Process)$/.exec(words[0]!)?.[1] ?? 'browser')
    return { pid, what: type === 'gpu-process' ? 'gpu' : type }
  })
}
/** Megabytes of each kind of process, what several share divided among them. */
function megabytesOfProcesses(): Record<string, number> {
  const sums: Record<string, number> = {}
  for (const { pid, what } of processes()) {
    try {
      sums[what] = (sums[what] ?? 0) + Number(/^Pss:\s+(\d+)/m.exec(readFileSync(`/proc/${pid}/smaps_rollup`, 'utf8'))?.[1] ?? 0) / 1000
    } catch { /* It has ended meanwhile. */ }
  }
  return Object.fromEntries(Object.entries(sums).map(([what, megabytes]) => [what, Math.round(megabytes)]))
}

// One moment of a match

interface Moment {
  match: number
  plan: string
  when: 'begin' | 'end' | 'menu'
  frame: number
  /** Of the game's speed, in hundredths */
  speed: number
  pictures: number
  /** Milliseconds: middle, 95 of 100, most */
  logic: number[]
  picture: number[]
  processes: Record<string, number>
  engine: { objects: number; buffers: number; page: number } | null
  drawing: { objects: number; buffers: number } | null
  /** Megabytes of the engine in Rust, which can only grow. */
  rust: number
  size: Record<string, number>
  /** With --idle-card: megabytes that the game keeps on the graphics card, how many things they are, and the most that one picture has sent since the last moment (cardcount.ts). */
  card: { megabytes: number; things: number; most: number } | null
}
const parts = (list: number[]): number[] => {
  const sorted = list.toSorted((a, b) => a - b)
  return [0.5, 0.95, 1].map(part => Math.round((sorted[Math.min(sorted.length - 1, Math.floor(part * sorted.length))] ?? 0) * 10) / 10)
}

/** In the worker of the engine. */
async function watchFrames(seconds: number): Promise<{ frame: number; speed: number; logic: number[] }> {
  const logic = Engine.G.TheGameLogic!, from = logic.getFrame(), begun = performance.now()
  times.logic.length = 0
  await new Promise(done => setTimeout(done, seconds * 1000))
  return { frame: logic.getFrame(), speed: Math.round((logic.getFrame() - from) / (performance.now() - begun) * 1000 / 0.3), logic: [...times.logic] }
}
/** In the one that draws. */
async function watchPictures(seconds: number): Promise<{ count: number; picture: number[] }> {
  const { player, times } = self as unknown as { player: { draw(phase: number, sight: unknown): void }; times: { pictures: number[] } }
  const { draw } = player, begun = performance.now()
  let count = 0
  times.pictures.length = 0
  player.draw = function (phase, sight) {
    count++
    draw.call(this, phase, sight)
  }
  await new Promise(done => setTimeout(done, seconds * 1000))
  player.draw = draw
  return { count: count / (performance.now() - begun) * 1000, picture: [...times.pictures] }
}

class Evening {
  readonly moments: Moment[] = []
  readonly faults: string[] = []
  private readonly game: Game
  private readonly file = join(values.out, `${values.name}.jsonl`)
  private match = 0
  /** In the middle of this match */
  private deeds: string[] = []
  private other: ChildProcess | null = null

  constructor(game: Game) {
    this.game = game
    writeFileSync(this.file, '')
  }

  say(text: string): void { console.log(`${clock()} ${text}`) }
  fault(text: string): void {
    this.faults.push(text)
    this.say(`FAULT ${text}`)
  }

  private ask<A, T>(question: (argument: A) => T | Promise<T>, argument: A): Promise<T> { return this.game.ask(question, argument) }
  private async until(what: string, is: () => Promise<boolean>, seconds = 120): Promise<void> {
    for (const end = performance.now() + seconds * 1000; !(await is()); await sleep(100)) {
      if (performance.now() > end) throw new Error(`no ${what} after ${seconds} s. Windows: ${(await this.ask(() => eyes.layouts(), null)).join(', ')}`)
    }
  }
  private shows(name: string): Promise<boolean> { return this.ask(name => eyes.window(name)?.isEnabled ?? false, name) }
  private async press(name: string, then?: string): Promise<void> {
    await this.until(name, () => this.shows(name))
    for (let tries = 0; ; tries++) {
      const window = await this.ask(name => eyes.window(name), name)
      if (window) await this.game.page.mouse.click(window.x, window.y, { delay: 60 })
      await sleep(500)
      if (!then || await this.shows(then)) return
      if (tries === 20) throw new Error(`${name} does not lead to ${then}`) // While a menu slides in, the original does not take a click.
    }
  }
  /** As fast as the machine, or with the clock. A room has the clock of the relay. */
  private hurry(is: boolean): Promise<void> { return this.ask(is => void (Engine.G.TheWritableGlobalData!.m_useFpsLimit = !is), is) }

  async look(plan: string, when: Moment['when']): Promise<void> {
    const screen = this.game.screen(), isPlaying = when !== 'menu'
    if (isPlaying) await this.game.evaluate(`void (${lookAtFight})(Engine)`)
    const [frames, pictures] = isPlaying ? await Promise.all([this.ask(watchFrames, seconds), screen?.evaluate(watchPictures, seconds)]) : [{ frame: 0, speed: 0, logic: [] }, undefined]
    const engine = await this.game.memory(), drawing = screen && await this.game.memory(true)
    const moment: Moment = {
      match: this.match, plan, when, frame: frames.frame, speed: frames.speed, pictures: Math.round(pictures?.count ?? 0), logic: parts(frames.logic), picture: parts(pictures?.picture ?? []), processes: megabytesOfProcesses(), engine, drawing: drawing && { objects: drawing.objects, buffers: drawing.buffers },
      rust: Math.round(await this.ask(() => (typeof rust === 'undefined' ? 0 : rust.program.memory.buffer.byteLength / 1e6), null)), size: await this.ask(() => eyes.size(), null),
      card: await screen?.evaluate(() => {
        const look = typeof count === 'undefined' || !count ? null : count.look()
        return look && { megabytes: Math.round(look.bytes / 1e6), things: Object.values(look.kinds).reduce((sum, { alive }) => sum + alive, 0), most: Math.round((look.most.copied + look.most.staged) / 1e6) }
      }) ?? null,
    }
    this.moments.push(moment)
    appendFileSync(this.file, `${JSON.stringify(moment)}\n`)
    this.say(textOf(moment))
    if (values.shots && isPlaying) await this.game.shot(join(values.out, `${values.name}-${this.match}-${when}.png`))
  }

  /** The menu lets nobody begin with more players than the map has places. */
  private async checkMap(name: string, players: number): Promise<void> {
    const places = await this.ask(name => [...Engine.G.TheMapCache!].find(([path]) => path.toLowerCase().split('\\').at(-2) === name)?.[1].m_numPlayers ?? 0, name.toLowerCase())
    if (places < players) throw new Error(`${name} has ${places} places, and ${players} want to play`)
  }

  async skirmish(plan: string, map: string, computers: number, minutes: number): Promise<void> {
    // Who sits here does nothing. He has a computer on his side, and the others are against them.
    const slots = ['HPlayer,0,0,TT,-1,-1,-1,0,1', ...Array.from({ length: computers }, (_, i) => `C${'HM'[i % 2]},-1,-1,-1,${i % 2 === 0 ? 0 : 1}`)].join(':')
    if (computers === 1) throw new Error('a skirmish takes two computers or more, since the player has one on his side')
    await this.checkMap(map, computers + 1)
    await this.game.evaluate(`void startSkirmish(${JSON.stringify({ map, seed: 1000 + this.match, slots, cash: 20000, speed: 30, rules } satisfies Skirmish)})`)
    await this.play(plan, minutes)
  }

  async room(plan: string, map: string, computers: number, minutes: number): Promise<void> {
    await this.checkMap(map, computers + 2)
    if (!(await this.shows('MainMenu.wnd:ButtonMultiplayer'))) await this.game.page.mouse.move(width / 2 + 40, height / 2)
    await this.press('MainMenu.wnd:ButtonMultiplayer', 'MainMenu.wnd:ButtonNetwork')
    await this.press('MainMenu.wnd:ButtonNetwork', 'LanGameOptionsMenu.wnd:ButtonStart')
    await this.until('room', () => this.ask(() => Engine.G.TheLAN?.m_lobby.room?.code !== undefined, null))
    const code = await this.ask(({ map, computers, rules }) => {
      const { G } = Engine, lan = G.TheLAN!, name = map.toLowerCase(), path = [...G.TheMapCache!].map(([path]) => path).find(path => path.toLowerCase().split('\\').at(-2) === name)
      if (!path) throw new Error(`there is no map ${map}`)
      const { m_lobby: line } = lan, set = (place: number, name: string, value: string): void => line.tell({ kind: 'set', place, name, value })
      for (let slot = 2; slot < 8; slot++) line.tell({ kind: 'slot', slot, becomes: slot < 2 + computers ? 'computer' : 'closed' })
      for (let slot = 2; slot < 2 + computers; slot++) set(slot, 'level', 'hard')
      lan.RequestGameSetting('mapCRC', Engine.sumOfMap(path))
      lan.RequestGameSetting('mapSize', String(G.TheMapCache!.findMap(path)!.m_filesize))
      lan.RequestGameSetting('map', G.TheGameState!.realMapPathToPortableMapPath(path))
      lan.RequestGameSetting('rules', String(rules))
      lan.RequestGameSetting('cash', '20000')
      return line.room!.code
    }, { map, computers, rules })
    const address = new URL(this.game.page.url())
    this.invite(`ws://${address.host}/line`, code, map)
    // Whoever changes something in a room takes the yes of the others back.
    const seats = (): Promise<string> => this.ask(() => Engine.G.TheLAN!.m_lobby.room!.seats.filter(({ kind }) => kind === 'player').map(({ name, isReady }) => `${name}${isReady ? ' is ready' : ''}`).join(', '), null)
    const hasBegun = (): Promise<boolean> => this.ask(() => Engine.G.TheLAN!.m_lobby.room!.phase !== 'room', null)
    for (let tries = 0; !(await hasBegun()); tries++) {
      if (tries === 10) throw new Error(`the game in the room does not begin: ${await seats()}`)
      await this.until('other player who is ready', async () => (await seats()).endsWith('is ready'))
      await this.press('LanGameOptionsMenu.wnd:ButtonStart')
      await this.until('end of the countdown', hasBegun, 12).catch(() => {}) // A second click would take the first one back.
    }
    await this.play(plan, minutes, true)
    this.other?.kill()
    this.other = null
    // Behind the score lies the room, and he goes out of it.
    await this.press('LanGameOptionsMenu.wnd:ButtonBack', 'MainMenu.wnd:ButtonNetwork')
    await this.press('MainMenu.wnd:ButtonMultiBack')
  }

  /** The other player, a program without an engine. */
  private invite(address: string, code: string, map: string): void {
    const options: PlayerOptions = { address, code, token: [...randomBytes(16)], name: 'Other', isLight: true, people: 2, computers: 0, map, isGenerals: false, isLarge: rules === RULES_LARGE_BATTLES, cash: 20000, pace: 0.1, seed: this.match, last: 1e9, every: 1e9, slower: 1, least: 0, patience: 5, watch: 0, isSingle: false, keeps: false }
    const other = this.other = spawn(process.execPath, [fileURLToPath(new URL('netrobot.ts', import.meta.url)), folder, '--player', JSON.stringify({ place: 'light', options })], { stdio: ['ignore', 'pipe', 'inherit'] })
    createInterface(other.stdout).on('line', line => { if (line.includes('"closed"')) this.say(`the other player: ${line}`) })
    other.on('exit', code => { if (this.other === other) this.fault(`the other player has ended with ${code}`) })
  }

  async recording(plan: string, minutes: number): Promise<void> {
    await this.game.page.mouse.move(width / 2 + 40, height / 2)
    await this.press('MainMenu.wnd:ButtonLoadReplay', 'MainMenu.wnd:ButtonReplay')
    await this.press('MainMenu.wnd:ButtonReplay', 'ReplayMenu.wnd:ButtonLoadReplay')
    await sleep(1000)
    const row = (await this.ask(name => eyes.rows(name), 'ReplayMenu.wnd:ListboxReplayFiles'))[0]
    if (!row) throw new Error('there is no recording')
    await this.game.page.mouse.click(row.x, row.y, { delay: 60 })
    await sleep(500)
    await this.press('ReplayMenu.wnd:ButtonLoadReplay')
    await this.play(plan, minutes)
    await this.press('ReplayMenu.wnd:ButtonBack', 'MainMenu.wnd:ButtonReplay')
    await this.press('MainMenu.wnd:ButtonLoadReplayBack')
  }

  private async do(deed: string): Promise<void> {
    const [name = '', seconds = '0'] = deed.split('/')
    if (!(name in DEEDS)) throw new Error(`there is no ${name}: ${Object.keys(DEEDS).join(', ')}`)
    const before = await this.game.frame()
    await DEEDS[name as keyof typeof DEEDS](this.game, Number(seconds))
    this.say(`${deed}: from frame ${before} to ${await this.game.frame()}`)
  }

  /** From the first frame of a match to the menu behind the score. */
  private async play(plan: string, minutes: number, isRoom = false): Promise<void> {
    const isOn = (): Promise<boolean> => this.ask(() => { const now = eyes.look(); return now.isInGame && !now.isShell && !now.isLoading }, null)
    const until = async (frame: number): Promise<boolean> => {
      for (let last = -1, since = performance.now(); ; await sleep(200)) {
        const now = await this.game.frame()
        if (now >= frame || !(await isOn())) return now >= frame
        if (now !== last) since = performance.now()
        else if (performance.now() - since > 60000) throw new Error(`the game stands at frame ${now}`)
        last = now
      }
    }
    await this.until('game', isOn, 300)
    if (!(await until(600))) this.fault(`${plan}: over before frame 600`)
    await this.look(plan, 'begin')
    for (const deed of this.deeds) {
      await this.do(deed)
      const frame = await this.game.frame()
      if (!(await until(frame + 30))) this.fault(`${plan}: does not go on behind ${deed}`)
    }
    if (!isRoom) await this.hurry(true)
    const end = minutes * 60 * 30, isWhole = await until(end - seconds * 30)
    await this.hurry(false)
    if (isWhole) await this.look(plan, 'end')
    else this.say(`${plan}: over after ${await this.game.frame()} frames`)
    if (!(await this.shows('ScoreScreen.wnd:ButtonOk')) && await isOn()) {
      await this.game.page.mouse.move(width / 2, height / 2)
      for (let tries = 0; !(await this.shows('QuitMenu.wnd:ButtonExit')) && !(await this.shows('QuitNoSave.wnd:ButtonExit')); tries++) {
        if (tries === 10) throw new Error('Escape opens no menu')
        await this.game.page.keyboard.press('Escape', { delay: 60 })
        await sleep(2000)
      }
      await this.press(await this.shows('QuitMenu.wnd:ButtonExit') ? 'QuitMenu.wnd:ButtonExit' : 'QuitNoSave.wnd:ButtonExit', 'QuitMessageBox.wnd:ButtonYes')
      await this.press('QuitMessageBox.wnd:ButtonYes')
    }
    const back = (await Promise.all(['ScoreScreen.wnd:ButtonOk', 'ReplayMenu.wnd:ButtonBack'].map(name => this.shows(name))))
    if (!back.some(Boolean)) await this.until('end of the game', async () => await this.shows('ScoreScreen.wnd:ButtonOk') || await this.shows('ReplayMenu.wnd:ButtonBack'))
    await sleep(3000)
    if (await this.shows('ScoreScreen.wnd:ButtonOk')) await this.press('ScoreScreen.wnd:ButtonOk')
    await sleep(2000)
    await this.look(plan, 'menu')
  }

  async run(plans: string[]): Promise<void> {
    for (const whole of plans) {
      const [plan = '', ...deeds] = whole.split('+'), [kind = '', ...words] = plan.split('/')
      this.say(`${whole} ...`)
      if (kind in DEEDS) {
        await this.do(plan)
        continue
      }
      this.deeds = deeds
      this.match++
      if (kind === 'skirmish') await this.skirmish(plan, words[0]!, Number(words[1]), Number(words[2]))
      else if (kind === 'room') await this.room(plan, words[0]!, Number(words[1]), Number(words[2]))
      else if (kind === 'recording') await this.recording(plan, Number(words[0]))
      else throw new Error(`there is no ${kind}`)
    }
  }
  close(): void {
    const { other } = this
    this.other = null
    other?.kill()
  }
}

const textOf = ({ match, plan, when, frame, speed, pictures, logic, picture, processes, engine, drawing, rust, size, card }: Moment): string =>
  `${match} ${plan} ${when}: ${when === 'menu' ? '' : `frame ${frame}, speed ${speed} %, ${pictures} pictures, logic ${logic.join(' ')} ms, picture ${picture.join(' ')} ms; `}MB ${Object.entries(processes).map(([name, size]) => `${name} ${size}`).join(' ')}; engine ${engine?.objects}+${engine?.buffers}, drawing ${drawing?.objects}+${drawing?.buffers}, page ${engine?.page}, rust ${rust}; ${Object.entries(size).map(([name, count]) => `${name} ${count}`).join(' ')}${card ? `; card ${card.megabytes} MB in ${card.things} things, the most of a picture ${card.most}` : ''}`

/** What happens in an evening beside the matches. Windows are opened only in a match. */
const DEEDS = {
  async pause(_game: Game, seconds: number): Promise<void> { await sleep(1000 * seconds) },
  /** Another tab is in front. Only a browser with a window hides the one behind it. */
  async hidden({ page }: Game, seconds: number): Promise<void> {
    const other = await page.context().newPage()
    await other.bringToFront()
    await sleep(1000 * seconds)
    if (await page.evaluate(() => !document.hidden)) throw new Error('the page was not hidden: --headed, with xvfb-run')
    await page.bringToFront()
    await other.close()
  },
  /** The lid is closed: no process of the browser runs, while the clock of the world goes on. */
  async sleep(_game: Game, seconds: number): Promise<void> {
    const all = processes()
    for (const { pid } of all) process.kill(pid, 'SIGSTOP')
    try {
      await sleep(1000 * seconds)
    } finally {
      for (const { pid } of all) process.kill(pid, 'SIGCONT')
    }
  },
  /** The browser's process for the graphics card ends, as with a driver that falls over, and comes anew. */
  async card({ page }: Game): Promise<void> {
    const gpu = processes().find(({ what }) => what === 'gpu')
    if (!gpu) throw new Error('there is no process for the graphics card')
    process.kill(gpu.pid, 'SIGKILL')
    await sleep(8000)
    const note = await page.locator('#stage').innerText()
    if (/graphics card is gone/i.test(note)) throw new Error('the card does not come back')
  },
  /** Full screen and out again */
  async full({ page }: Game, seconds: number): Promise<void> {
    const session = await page.context().newCDPSession(page), run = (expression: string): Promise<unknown> => session.send('Runtime.evaluate', { expression, userGesture: true, awaitPromise: true })
    await run("document.querySelector('#stage').requestFullscreen()")
    await sleep(1000 * Math.max(1, seconds))
    if (await page.evaluate(() => document.fullscreenElement === null)) throw new Error('no full screen')
    await run('document.exitFullscreen()')
    await sleep(1000)
    await session.detach()
  },
  /** The window comes to a larger screen with finer points, and back. */
  async monitor({ page }: Game, seconds: number): Promise<void> {
    const session = await page.context().newCDPSession(page)
    await session.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1.5, mobile: false })
    await sleep(1000 * Math.max(2, seconds))
    await session.send('Emulation.clearDeviceMetricsOverride')
    await page.setViewportSize({ width, height })
    await sleep(2000)
    await session.detach()
  },
  /** The menu of the game, its options, the reports of the players: open and shut. Escape closes what is in front. */
  async windows(game: Game, times: number): Promise<void> {
    for (let n = 0; n < Math.max(1, times); n++) {
      const count = (): Promise<number> => game.ask(() => eyes.layouts().length), before = await count()
      await game.page.keyboard.press('Escape', { delay: 60 })
      await sleep(1000)
      if (await count() <= before) throw new Error('Escape opens no menu')
      await game.page.keyboard.press('Escape', { delay: 60 })
      await sleep(1000)
      if (await count() !== before) throw new Error(`windows stay open: ${(await game.ask(() => eyes.layouts())).join(', ')}`)
    }
  },
}

mkdirSync(values.out, { recursive: true })
const said = new Map<string, number>()
const game = await openGame(folder, {
  hasWindow: values.headed, browser: values.browser as NonNullable<GameOptions['browser']>, width, height, rust: values.rust === '0' ? undefined : values.rust, isCardIdle: values['idle-card'], isCardCounted: values['idle-card'], enhance: values.enhance, words: ['-noshellmap', '-quickstart'], pictures: 60, settings: { ...BEST, ...JSON.parse(values.settings) as object },
  onMessage(text) {
    const count = (said.get(text) ?? 0) + 1
    said.set(text, count)
    if (count === 1 && !/swiftshader|GPU stall/i.test(text)) console.log(`[page] ${text.slice(0, 1000)}`)
  },
})
const evening = new Evening(game)
try {
  await game.until(0)
  await game.evaluate(`void (self.eyes = (${makeEyes})())`)
  // While the film of the maker is shown a match does not begin.
  for (let tries = 0; tries < 60 && (await game.ask(() => Engine.G.TheDisplay!.isMoviePlaying() || !eyes.layouts().includes('MainMenu.wnd'))); tries++) {
    await game.page.keyboard.press('Escape', { delay: 60 })
    await sleep(1000)
  }
  await sleep(3000)
  await game.page.mouse.move(width / 2, height / 2)
  await evening.look('', 'menu')
  await evening.run(values.evening.split(',').map(plan => plan.trim()))
} catch (error) {
  evening.fault(String((error as Error).stack ?? error))
  await game.shot(join(values.out, `${values.name}-fault.png`)).catch(() => {})
  console.log(await game.state().catch(() => 'the engine has stopped'))
} finally {
  evening.close()
  console.log(evening.moments.map(textOf).join('\n'))
  console.log(`${evening.faults.length} faults\n${evening.faults.join('\n')}`)
  await game.close()
  process.exitCode = evening.faults.length > 0 ? 1 : 0
}
