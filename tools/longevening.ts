// An evening in one page that is never loaded anew: matches one after the other, skirmishes and rooms, on small and large maps, recordings between them, and what else happens in an evening. At the beginning and at the end of each
// match it writes down the memory of every process, the pictures a second and the milliseconds of a frame. Matches of the same kind are then held against each other: what has grown from the first to the last is a fault.
//
//   node tools/longevening.ts FOLDER [--evening LIST] [--browser chromium] [--rust 4] [--drawn] [--name evening]
//
// FOLDER as for tools/play.ts.
//   --evening LIST    what is played, with a comma between. KIND/MAP/COMPUTERS/MINUTES, minutes of the game: skirmish/Tournament Lake/3/10 or room/Tournament Desert/0/5, where the other player is a robot without an engine
//                     (tools/netrobot.ts). recording/2 shows the last recording for so many minutes. What else happens in an evening is a word with its seconds, such as hidden/60: DEEDS below has them. It stands between two
//                     matches, or behind a + in the middle of one: room/Tournament Desert/0/5+sleep/60+card
//   --rules original  Optimized without it
//   --rust 4          the logic is the engine in Rust, on so many threads. 0: the one in TypeScript
//   --drawn           draws with the processor. Without it, and without --card, --shots and --headed, nothing is drawn: a picture would take so long that nothing else can be measured. What is kept on the card is counted (cardcount.ts)
//   --enhance 324     so much of the better graphics and not what the card bears: src/rust/enhance.ts
//   --seconds 10      so long it looks at each of the two moments of a match, at the speed of a player. What lies between them goes as fast as the machine, but in a room
//   --card            Chromium with the graphics card of this machine, as in tools/play.ts.
//   --art ADDRESS     with the set of enlarged pictures that package.json names, as a player has it. Without it the page makes them
//   --headed          a browser with a window, which xvfb-run gives it: only there a tab is hidden
//   --weigh           between two matches also who holds the largest buffers in the engine's worker
//   --out FOLDER      a line of JSON for each moment in NAME.jsonl, and the pictures of --shots. build/longevening if it is not said

import { execFileSync, spawn, type ChildProcess } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import type { Page } from 'playwright'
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
    browser: { type: 'string', default: 'chromium' }, rust: { type: 'string', default: '4' }, rules: { type: 'string', default: 'optimized' }, 'idle-card': { type: 'boolean', default: false }, drawn: { type: 'boolean', default: false }, seconds: { type: 'string', default: '10' }, headed: { type: 'boolean', default: false }, card: { type: 'boolean', default: false }, enhance: { type: 'string' }, art: { type: 'string' },
    size: { type: 'string', default: '1024x768' }, name: { type: 'string', default: 'evening' }, out: { type: 'string', default: 'build/longevening' }, shots: { type: 'boolean', default: false }, weigh: { type: 'boolean', default: false }, settings: { type: 'string', default: '{}' },
  },
})
if (!given) throw new Error('usage: node tools/longevening.ts FOLDER [--evening LIST], see the head of this file')
const folder = resolve(given), seconds = Number(values.seconds), rules = values.rules === 'original' ? RULES_ORIGINAL : RULES_LARGE_BATTLES
const [width, height] = values.size.split('x').map(Number) as [number, number]
const sleep = (ms: number): Promise<void> => new Promise(done => setTimeout(done, ms))
const clock = (): string => new Date().toISOString().slice(11, 19)

// Memory

interface Process { pid: number; what: string; megabytes: number }
/** All processes below this one that belong to the browser, by what they are. */
function processes(): Process[] {
  const all = execFileSync('ps', ['-axo', 'pid=,ppid=,rss=,args='], { encoding: 'utf8', maxBuffer: 1 << 26 }).split('\n').flatMap(line => {
    const [, pid, parent, kilobytes, words] = /^\s*(\d+)\s+(\d+)\s+(\d+)\s+(.*)$/.exec(line) ?? []
    return words === undefined ? [] : [{ pid: Number(pid), parent: Number(parent), megabytes: Number(kilobytes) / 1000, words }]
  })
  const below = new Set([process.pid])
  for (let size = 0; size < below.size;) {
    size = below.size
    for (const { pid, parent } of all) if (below.has(parent)) below.add(pid)
  }
  return all.filter(({ pid, words }) => below.has(pid) && pid !== process.pid && /^\S*(chrom|firefox|webkit|minibrowser|wpe|playwright)/i.test(words)).map(({ pid, words, megabytes }) => {
    const type = /--type=([\w-]+)/.exec(words)?.[1] ?? (words.includes('-contentproc') ? words.trim().split(' ').at(-1)! : /^\S*?(\w*Process)\b/.exec(words)?.[1] ?? 'browser')
    return { pid, what: type === 'gpu-process' ? 'gpu' : type, megabytes: shareOf(pid) ?? megabytes }
  })
}
/** Of the memory that several share its part, with what a full machine has put onto its disk. Only Linux says it. */
function shareOf(pid: number): number | null {
  try {
    const text = readFileSync(`/proc/${pid}/smaps_rollup`, 'utf8')
    return ['Pss', 'SwapPss'].reduce((sum, name) => sum + Number(new RegExp(`^${name}:\\s+(\\d+)`, 'm').exec(text)![1]) / 1000, 0)
  } catch {
    return null
  }
}
function megabytesOfProcesses(): Record<string, number> {
  const sums: Record<string, number> = {}
  for (const { what, megabytes } of processes()) sums[what] = (sums[what] ?? 0) + megabytes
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
  /** The same of the crate that draws */
  crate: number
  size: Record<string, number>
  /** Where nothing is drawn: megabytes that the game keeps on the graphics card, how many things they are, and the most that one picture has sent since the last moment (cardcount.ts). */
  card: { megabytes: number; things: number; most: number; /** What takes the most of it */ by: string[] } | null
}
const parts = (list: number[]): number[] => {
  const sorted = list.toSorted((a, b) => a - b)
  return [0.5, 0.95, 1].map(part => Math.round((sorted[Math.min(sorted.length - 1, Math.floor(part * sorted.length))] ?? 0) * 10) / 10)
}

/** In the worker of the engine. */
async function watchFrames(seconds: number): Promise<{ frame: number; speed: number; shown: number; logic: number[] }> {
  const logic = Engine.G.TheGameLogic!, from = logic.getFrame(), begun = performance.now()
  times.logic.length = 0
  await new Promise(done => setTimeout(done, seconds * 1000))
  return { frame: logic.getFrame(), speed: Math.round((logic.getFrame() - from) / (performance.now() - begun) * 1000 / 0.3), shown: Engine.G.TheFramePacer!.m_shownFPS, logic: [...times.logic] }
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
    // Firefox may crash when its debugger asks a worker. There the engine says how many pictures are shown.
    const screen = values.browser === 'chromium' ? this.game.screen() : null, isPlaying = when !== 'menu'
    if (isPlaying) await this.game.evaluate(`void (${lookAtFight})(Engine)`)
    const [frames, pictures] = isPlaying ? await Promise.all([this.ask(watchFrames, seconds), screen?.evaluate(watchPictures, seconds)]) : [{ frame: 0, speed: 0, shown: 0, logic: [] }, undefined]
    const engine = await this.game.memory(), drawing = screen && await this.game.memory(true)
    const moment: Moment = {
      match: this.match, plan, when, frame: frames.frame, speed: frames.speed, pictures: Math.round(pictures?.count ?? frames.shown), logic: parts(frames.logic), picture: parts(pictures?.picture ?? []), processes: megabytesOfProcesses(), engine, drawing: drawing && { objects: drawing.objects, buffers: drawing.buffers },
      rust: Math.round(await this.ask(() => (typeof rust === 'undefined' ? 0 : rust.program.memory.buffer.byteLength / 1e6), null)), crate: Math.round(await screen?.evaluate(() => {
        const { player } = self as unknown as { player: { crate: { drawing: { crate: { memory: WebAssembly.Memory } } | null } | null } }
        return (player.crate?.drawing?.crate.memory.buffer.byteLength ?? 0) / 1e6
      }) ?? 0),
      size: await this.ask(() => eyes.size(), null),
      card: await screen?.evaluate(() => {
        const look = typeof count === 'undefined' || !count ? null : count.look()
        return look && { megabytes: Math.round(look.bytes / 1e6), things: Object.values(look.kinds).reduce((sum, { alive }) => sum + alive, 0), most: Math.round((look.most.copied + look.most.staged) / 1e6), by: look.makers.toSorted((a, b) => b.bytes - a.bytes).slice(0, 10).map(({ kind, who, count, bytes, what }) => `${(bytes / 1e6).toFixed()} MB in ${count} ${kind} of ${who} [${what}]`) }
      }) ?? null,
    }
    this.moments.push(moment)
    appendFileSync(this.file, `${JSON.stringify(moment)}\n`)
    this.say(textOf(moment))
    if (values.weigh && !isPlaying) console.log(await this.ask(weigh, null))
    if (values.shots && isPlaying) await this.game.shot(join(values.out, `${values.name}-${this.match}-${when}.png`))
  }

  /** From wherever a match has left him: out of the room, the list of recordings or the skirmish, and back to the first buttons of the main menu. */
  private async toMainMenu(): Promise<void> {
    const backs = ['LanGameOptionsMenu.wnd:ButtonBack', 'ReplayMenu.wnd:ButtonBack', 'SkirmishGameOptionsMenu.wnd:ButtonBack', 'MainMenu.wnd:ButtonMultiBack', 'MainMenu.wnd:ButtonLoadReplayBack', 'MainMenu.wnd:ButtonSingleBack']
    for (let tries = 0; !(await this.shows('MainMenu.wnd:ButtonMultiplayer')); tries++) {
      if (tries === 40) throw new Error(`no way to the main menu: ${(await this.ask(() => eyes.layouts(), null)).join(', ')}`)
      await this.game.page.mouse.move(width / 2 + (tries % 2) * 40, height / 2) // It shows its buttons when the mouse moves.
      for (const back of backs) if (await this.shows(back)) await this.press(back)
      await sleep(1000)
    }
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
    // Whoever changes something in a room takes the yes of the others back. The button of the menu would ask the other one for his map and his program, and he has none.
    const isReady = (): Promise<boolean> => this.ask(() => {
      const players = Engine.G.TheLAN!.m_lobby.room!.seats.filter(({ kind }) => kind === 'player')
      return players.length === 2 && players[1]!.isReady
    }, null)
    await this.until('other player who is ready', isReady)
    await sleep(2000)
    await this.until('game in the room', () => this.ask(() => {
      const { G } = Engine, { room } = G.TheLAN!.m_lobby
      if (room!.phase !== 'room') return true
      G.TheLAN!.RequestGameStart()
      return false
    }, null))
    await this.play(plan, minutes, true)
    this.other?.kill()
    this.other = null
  }

  /** The other player, a program without an engine. */
  private invite(address: string, code: string, map: string): void {
    const options: PlayerOptions = { address, code, token: [...randomBytes(16)], name: 'Other', isLight: true, people: 2, computers: 0, map, isGenerals: false, isLarge: rules === RULES_LARGE_BATTLES, cash: 20000, pace: 0.1, seed: this.match, last: 1e9, every: 1e9, slower: 1, least: 0, patience: 5, watch: 0, isSingle: false, keeps: false }
    const other = this.other = spawn(process.execPath, [fileURLToPath(new URL('netrobot.ts', import.meta.url)), folder, '--player', JSON.stringify({ place: 'light', options })], { stdio: ['ignore', 'pipe', 'inherit'] })
    createInterface(other.stdout).on('line', line => { if (line.includes('"closed"')) this.say(`the other player: ${line}`) })
    other.on('exit', code => { if (this.other === other) this.fault(`the other player has ended with ${code}`) })
  }

  async recording(plan: string, minutes: number): Promise<void> {
    await this.press('MainMenu.wnd:ButtonLoadReplay', 'MainMenu.wnd:ButtonReplay')
    await this.press('MainMenu.wnd:ButtonReplay', 'ReplayMenu.wnd:ButtonLoadReplay')
    await sleep(1000)
    const row = (await this.ask(name => eyes.rows(name), 'ReplayMenu.wnd:ListboxReplayFiles'))[0]
    if (!row) throw new Error('there is no recording')
    await this.game.page.mouse.click(row.x, row.y, { delay: 60 })
    await sleep(500)
    await this.press('ReplayMenu.wnd:ButtonLoadReplay')
    await this.play(plan, minutes)
  }

  private async memory(): Promise<string> {
    const engine = await this.game.memory(), drawing = await this.game.memory(true)
    return `MB ${Object.entries(megabytesOfProcesses()).map(([name, size]) => `${name} ${size}`).join(' ')}; engine ${engine?.objects}+${engine?.buffers}, drawing ${drawing?.objects}+${drawing?.buffers}`
  }

  private async do(deed: string): Promise<void> {
    const [name = '', seconds = '0'] = deed.split('/')
    if (!(name in DEEDS)) throw new Error(`there is no ${name}: ${Object.keys(DEEDS).join(', ')}`)
    const before = await this.game.frame()
    const look = async (): Promise<void> => this.say(`${deed}, ${await this.memory()}`)
    await DEEDS[name as keyof typeof DEEDS](this.game, Number(seconds), look)
    this.say(`${deed}: from frame ${before} to ${await this.game.frame()}, ${await this.memory()}`)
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
      await this.toMainMenu()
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

/** In the worker of the engine: who holds its large buffers, by the shortest way from a global of the engine, in megabytes. What only a function knows is not found. */
function weigh(): string {
  const seen = new Set<object>(), buffers = new Map<object, { way: string; size: number }>()
  let now: [object, string][] = [[Engine.G, 'G'], [Engine, 'Engine'], ...Object.entries(globalThis).filter(([name, it]) => it !== null && typeof it === 'object' && !['Engine', 'self', 'globalThis', 'eyes'].includes(name)).map(([name, it]): [object, string] => [it as object, name])]
  while (now.length > 0) {
    const next: [object, string][] = []
    for (const [it, way] of now) {
      if (seen.has(it)) continue
      seen.add(it)
      if (ArrayBuffer.isView(it) || it instanceof ArrayBuffer) {
        const buffer = ArrayBuffer.isView(it) ? it.buffer : it
        if (!buffers.has(buffer)) buffers.set(buffer, { way: way.replace(/\[\d+\]|\{[^}]*\}/g, '[]'), size: buffer.byteLength })
        continue
      }
      const add = (value: unknown, name: string): void => { if (value !== null && (typeof value === 'object' || typeof value === 'function')) next.push([value as object, way + name]) }
      if (it instanceof Map) for (const [key, value] of it) { add(key, '{key}'); add(value, '{value}') }
      else if (it instanceof Set) for (const value of it) add(value, '{}')
      else for (const name of Object.getOwnPropertyNames(it)) {
        const { value } = Object.getOwnPropertyDescriptor(it, name)!
        add(value, Array.isArray(it) ? '[0]' : `.${name}`)
      }
    }
    now = next
  }
  const sums = new Map<string, { size: number; count: number }>()
  for (const { way, size } of buffers.values()) {
    const sum = sums.get(way) ?? { size: 0, count: 0 }
    sums.set(way, { size: sum.size + size, count: sum.count + 1 })
  }
  return [...sums].sort(([, a], [, b]) => b.size - a.size).slice(0, 16).map(([way, { size, count }]) => `  ${(size / 1e6).toFixed(1)} in ${count}: ${way}`).join('\n')
}

const textOf = ({ match, plan, when, frame, speed, pictures, logic, picture, processes, engine, drawing, rust, crate, size, card }: Moment): string =>
  `${match} ${plan} ${when}: ${when === 'menu' ? '' : `frame ${frame}, speed ${speed} %, ${pictures} pictures, logic ${logic.join(' ')} ms, picture ${picture.join(' ')} ms; `}MB ${Object.entries(processes).map(([name, size]) => `${name} ${size}`).join(' ')}; engine ${engine?.objects}+${engine?.buffers}, drawing ${drawing?.objects}+${drawing?.buffers}, page ${engine?.page}, rust ${rust}, crate ${crate}; ${Object.entries(size).map(([name, count]) => `${name} ${count}`).join(' ')}${card ? `; card ${card.megabytes} MB in ${card.things} things, the most of a picture ${card.most}${when === 'menu' ? `\n    ${card.by.join('\n    ')}` : ''}` : ''}`

/** Playwright lets every page believe that it is in front, and no other session can take that back but its own. */
async function believeTheTruth(page: Page): Promise<void> {
  const own = (page as unknown as { _connection: { toImpl(page: Page): { delegate: { _mainFrameSession?: { _client: { send(method: string, words: object): Promise<void> } } } } } })._connection.toImpl(page)
  await own.delegate._mainFrameSession?._client.send('Emulation.setFocusEmulationEnabled', { enabled: false })
}

/** What happens in an evening beside the matches. Windows are opened only in a match. `look` says how much memory there is in the midst of it. */
const DEEDS = {
  async pause(_game: Game, seconds: number): Promise<void> { await sleep(1000 * seconds) },
  /** Another tab is in front. Only a browser with a window hides the one behind it. */
  async hidden({ page }: Game, seconds: number, look: () => Promise<void>): Promise<void> {
    await believeTheTruth(page)
    const other = await page.context().newPage()
    await other.bringToFront()
    for (let part = 0; part < 4; part++) {
      await sleep(250 * seconds)
      await look()
    }
    const wasHidden = await page.evaluate(() => document.hidden)
    await page.bringToFront()
    await other.close()
    if (!wasHidden) throw new Error('the page was not hidden: --headed, with xvfb-run')
  },
  /** A browser that saves power or memory puts a tab to sleep that nobody has looked at for a while: nothing of the page runs, and the browser does. */
  async frozen({ page }: Game, seconds: number): Promise<void> {
    const session = await page.context().newCDPSession(page)
    await session.send('Page.setWebLifecycleState', { state: 'frozen' })
    await sleep(1000 * seconds)
    await session.send('Page.setWebLifecycleState', { state: 'active' })
    await session.detach()
    // That has hidden it too, and only another tab in between shows it again.
    await believeTheTruth(page)
    const other = await page.context().newPage()
    await other.bringToFront()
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
  /** The loudspeakers are pulled out and others are there, by PulseAudio, which has to run: two that nobody hears, one after the other. */
  async speakers({ page }: Game): Promise<void> {
    const pactl = (...words: string[]): string => execFileSync('pactl', words, { encoding: 'utf8' }).trim()
    const old = pactl('list', 'short', 'modules').split('\n').filter(line => line.includes('sink_name=evening')).map(line => line.split('\t')[0]!)
    const name = `evening${Date.now()}`
    pactl('load-module', 'module-null-sink', `sink_name=${name}`)
    pactl('set-default-sink', name)
    for (const module of old) pactl('unload-module', module)
    await sleep(6000)
    const time = (): Promise<number> => page.evaluate(() => (window as unknown as { miles: { context: AudioContext } }).miles.context.currentTime), before = await time()
    await sleep(2000)
    const passed = await time() - before
    if (passed < 1.5) throw new Error(`the sound stands: ${passed.toFixed(2)} s in 2`)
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
const isIdle = values['idle-card'] || !(values.drawn || values.card || values.shots || values.headed || values.browser !== 'chromium')
const game = await openGame(folder, {
  hasWindow: values.headed, hasCard: values.card, enhance: values.enhance, art: values.art, browser: values.browser as NonNullable<GameOptions['browser']>, width, height, rust: values.rust === '0' ? undefined : values.rust, isCardIdle: isIdle, isCardCounted: isIdle, isDrawn: true, words: ['-noshellmap', '-quickstart'], pictures: 60, settings: { ...BEST, ...JSON.parse(values.settings) as object },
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
