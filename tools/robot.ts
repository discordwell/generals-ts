// A player for tests: it plays whole skirmishes in the page with nothing but mouse and keyboard, from the menu to the score screen and back. It reads the engine's state to find out where
// things stand, and what can be built, trained and used from the CommandSets of the game while it runs. What a player would call a fault it writes down.
//
//   node tools/robot.ts FOLDER [options]        FOLDER as for tools/play.ts
//   --generals        Generals, the first game
//   --armies 1,2,3    one game after the other, each with an entry of the list of armies in the skirmish menu; 0 is chance
//   --aim win         win, lose: sells everything and attacks with what is left, or wait: looks at what the enemy does to him
//   --map 5,9         entries of the list of maps, or how they begin, one for each game, --cash N entry of the list of starting cash
//   --foe 3,4         entries of the list of opponents, one for each game: 2 easy, 3 medium, 4 hard, --rivals 5,0 their armies, as in --armies
//   --names           says the lists of maps, armies and opponents with their numbers, and ends
//   --foes 3          so many computers, on the first map with room for them. On a map of --map no more than it has places
//   --large           by the rules for large battles
//   --among 64        begins by the address and not by the menu: one among so many, everybody against everybody (src/rust/match). --seat 40 is his number, --side China what he plays, --map Meridian the name of a folder in maps
//   --seed 1          of the robot's own choices
//   --lots 501,502    the seed of the game's own chance, one for each game: who stands where, and every throw of its dice. Without it that is the time at which the menu was opened
//   --minutes 14      stops then, wherever the game stands
//   --frames N        a game that lasts longer than this is given up through the menu
//   --keen            plays better: trains at more doors, goes with more, and meets whoever comes near his buildings. Against the strong computers
//   --on              whoever is beaten looks on until somebody has won. Without it he goes then
//   --peace           builds and trains, and leaves everybody to himself
//   --visit           in the middle of each game: pause, options, save and load
//   --away 9000,5400  in this frame a computer takes his place for so many frames, and he looks on. Then he plays on
//   --drill           no battle but each way to select, order, look and cancel, one after the other
//   --powers          no battle but every science and every special power of an army, for which the robot gets a rank and money for nothing
//   --everything      no battle but each building, unit and upgrade of an army once, by its button, with money for nothing: what does not come he names
//   --tour            no battle but the ways between games: restart, the reports of the players, save, quit, options, load from the main menu, the last recording
//   --every 20        draws every 20th picture only, goes as fast as it can and stands still while the robot thinks. 0 plays with the clock
//   --shots LIST      pictures of these moments of each game, and nothing else is drawn, in --out .audit/robot: menu, start, middle, often (each fifty seconds of the game, now at home and now where the fight is), quit-menu, options, save, loaded, away, won, lost, score, fault
//   --pictures 60     pictures a second, with --every 0
//   --keep            with --rust: keeps each game as NAME.game in --out. rust/x run line again FILE plays it once more without a page. A saved game that does not load is kept too, and --everything leaves one
//                     Without --shots nothing is drawn at all (--idle-card of tools/play.ts): several times as fast where there is no graphics card. --by-hand, --enhance and --graphics draw as a player has it
//   --drawn           draws each picture, or each 20th with --every. --blind: nothing, whatever else is asked for
//   --draw old        with ?draw=old behind the address of the page
//   --rust 1          the logic is the engine in Rust, on so many threads. 0: the one in TypeScript. Without it the usual one (src/browser/page/which.ts)
//   --settings best   the settings of a player who has changed none. Without it all is as in the original
//   --enhance 324     what of the better graphics is on, whatever the card can bear (src/rust/enhance.ts)
//   --words=-quickstart    of the game's command line
//   --graphics upscaled    with --by-hand: chooses that in the settings there
//   --textures 1      the game's own pictures turned down by so many steps, 0 to 2, as with the slider for them in its options. Without it as the page judges this machine: 1 where a processor draws
//   --link ADDRESS    plays a page that is handed out already, with its ticket: the download, when it was built with what tests need
//   --match ws://127.0.0.1:8100/play,TICKET   plays in a match that another machine plays (src/guest/match.ts), with the clock
//   --room 2          --link is that of a room: chooses an army in it and says that he is ready, or begins as the host when so many are there. The next game is in the same room
//   --hosted          as the host of that room he ticks Anti-maphack: a machine plays the match (docs/hosted.md). The relay needs one
//   --mods            with the mods in the folder that have other rules, as if the player had pressed "Use it"
//   --browser firefox  or webkit. With --by-hand and --blind, since neither of them draws on a machine without a graphics card
//   --by-hand         begins at the start page and chooses the folder there; films, the map behind the menu and all else are as a player gets them

import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { BEST } from '../src/browser/page/settings.ts'
import { lookAtFight } from './armies.ts'
import { USUAL } from '../src/browser/page/which.ts'
import { makeEyes, type Button, type Eyes, type Look, type Role, type Thing } from './eyes.ts'
import { DRAWS_ITSELF } from '../src/browser/page/which.ts'
import { matchOf, openGame, type Game } from './play.ts'

declare const eyes: Eyes
declare const rust: import('../src/rust/logic.ts').RustLogic
declare const Engine: typeof import('../src/engine/all.ts')

/** Else another tool has the robot play in a game of its own (tools/evening.ts). */
const isMain = process.argv[1] === fileURLToPath(import.meta.url)
const { values: options, positionals: [folder = ''] } = parseArgs({
  allowPositionals: true, args: isMain ? process.argv.slice(2) : [],
  options: {
    armies: { type: 'string', default: '1' }, aim: { type: 'string', default: 'win' }, map: { type: 'string', default: '' }, cash: { type: 'string', default: '-1' }, foe: { type: 'string', default: '' }, rivals: { type: 'string', default: '' }, names: { type: 'boolean', default: false }, foes: { type: 'string', default: '1' },
    textures: { type: 'string' }, generals: { type: 'boolean', default: false }, large: { type: 'boolean', default: false }, seed: { type: 'string', default: '1' }, lots: { type: 'string', default: '' }, minutes: { type: 'string', default: '14' }, frames: { type: 'string', default: '60000' }, keen: { type: 'boolean', default: false }, peace: { type: 'boolean', default: false }, on: { type: 'boolean', default: false }, away: { type: 'string', default: '' }, visit: { type: 'boolean', default: false }, tour: { type: 'boolean', default: false }, drill: { type: 'boolean', default: false }, powers: { type: 'boolean', default: false }, everything: { type: 'boolean', default: false }, 'by-hand': { type: 'boolean', default: false }, mods: { type: 'boolean', default: false }, every: { type: 'string', default: '20' }, pictures: { type: 'string', default: '30' }, blind: { type: 'boolean', default: false }, drawn: { type: 'boolean', default: false }, keep: { type: 'boolean', default: false },
    among: { type: 'string' }, seat: { type: 'string', default: '1' }, side: { type: 'string', default: 'America' },
    browser: { type: 'string' }, draw: { type: 'string' }, rust: { type: 'string' }, settings: { type: 'string' }, graphics: { type: 'string' }, link: { type: 'string' }, room: { type: 'string' }, hosted: { type: 'boolean', default: false }, match: { type: 'string' }, enhance: { type: 'string' }, shots: { type: 'string', default: '' }, size: { type: 'string', default: '800x600' }, words: { type: 'string', default: '-quickstart' }, out: { type: 'string', default: '.audit/robot' },
  },
})
if (isMain && !folder) throw new Error('usage: node tools/robot.ts FOLDER [options], see the head of this file')

const isBlind = options.blind || !(options.shots || options.drawn || options['by-hand'] || options.enhance || options.graphics)
/** Of the picture of the game. The options can change it. */
let [width, height] = options.size.split('x').map(Number) as [number, number]
/** Of the window of the browser, in which the picture lies as large as it fits. */
const pageWidth = width
const every = options.match ? 0 : Number(options.every)
const isRust = options.rust ? options.rust !== '0' : USUAL === 'rust'
const deadline = isMain ? performance.now() + Number(options.minutes) * 60000 : Infinity
/** Above this line of the picture is the world, below it the control bar. */
let FLOOR = Math.round(height * 0.74)

let state = Number(options.seed)
/** mulberry32 */
function dice(): number {
  state = (state + 0x6d2b79f5) | 0
  let t = Math.imul(state ^ (state >>> 15), 1 | state)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
/** One for each game: after the last one the first comes again. */
const ofGame = (list: string, game: number, otherwise: number): number => {
  const all = list.split(',')
  return list === '' ? otherwise : Number(all[game % all.length])
}
const oneOf = <T>(list: readonly T[]): T | undefined => list[Math.floor(dice() * list.length)]
/** With all that is needed to find him in a kept game. */
const who = ({ name, id, x, y, isIdle, isInside }: Thing): string => `${name} ${id} at ${Math.round(x)},${Math.round(y)}${isIdle ? ' idle' : ''}${isInside ? ' inside' : ''}`
const distance = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.hypot(a.x - b.x, a.y - b.y)

/** Nobody saves in a room, nor what another machine plays. */
const MENU = options.room || options.match ? 'QuitNoSave.wnd' : 'QuitMenu.wnd'

/** Frames until an order is seen to be carried out: to another machine and back it takes its time. */
const ANSWER = options.match ? 20 : 4

class OutOfTime extends Error {}

/** What he needs of the page that he plays in. */
export type Seat = Pick<Game, 'page' | 'ask' | 'check' | 'shot' | 'memory'>

export class Robot {
  readonly faults = new Map<string, { count: number; first: string }>()
  private readonly game: Seat
  private readonly did = new Map<string, number>()
  private frame = 0
  private name = ''
  /** Where units gather. */
  private camp = { x: 0, y: 0 }
  private rallied = new Set<number>()
  private lastAttack = 0
  private lastBuilding = 0
  /** What the building costs that is needed first: units have to leave him that much. */
  private saving = 0
  /** What an upgrade costs that he wants: no units until then, for some time. */
  private putBy = 0
  /** When each unfinished building has grown last. */
  private readonly begun = new Map<number, { built: number; frame: number }>()
  private refused = new Map<string, number>()
  private tried = new Map<string, number>()
  /** Where each unit stands that has something to do, and since when. */
  private readonly stood = new Map<number, { x: number; y: number; frame: number }>()
  /** So many places were taken in the last game. */
  private seats = 0
  /** Whom he has ordered to guard a place: they have something to do for ever, and stand. */
  private readonly guards = new Set<number>()
  /** All that he has had in this game, by name. */
  private readonly had = new Map<string, Set<number>>()
  /** Buildings of nobody's that he has gone for. */
  private readonly goals = new Map<number, string>()

  constructor(game: Seat) {
    this.game = game
  }

  // What a player does with his hands.

  private async ask<A, T>(question: (argument: A) => T | Promise<T>, argument: A): Promise<T> {
    if (performance.now() > deadline) throw new OutOfTime('The time is up.')
    let timer: ReturnType<typeof setTimeout> | undefined
    const isFrozen = new Promise<never>((_, reject) => void (timer = setTimeout(() => reject(new Error('The engine gives no answer for a minute.')), 60000)))
    return Promise.race([this.game.ask(question, argument) as Promise<T>, isFrozen]).finally(() => clearTimeout(timer))
  }

  async wait(pictures = 2, milliseconds = 0): Promise<void> {
    await this.ask(({ pictures, milliseconds }) => eyes.wait(pictures, milliseconds), { pictures, milliseconds })
  }

  /** Where a pixel of the picture is in the window. */
  private onPage(x: number, y: number): [number, number] {
    return [(x * pageWidth) / width, (y * pageWidth) / width]
  }

  private async move(x: number, y: number): Promise<void> {
    await this.game.page.mouse.move(...this.onPage(x, y))
    if (!(await this.ask(at => eyes.mouseAt(at), { x, y }))) this.fault('the mouse does not go where it should', `${x},${y}`)
  }

  private async click(x: number, y: number, { button = 'left', double = false }: { button?: 'left' | 'right'; double?: boolean } = {}): Promise<void> {
    const { mouse } = this.game.page
    await this.move(Math.round(x), Math.round(y))
    for (let count = 1; count <= (double ? 2 : 1); count++) {
      const begun = performance.now()
      await mouse.down({ button, clickCount: count })
      await mouse.up({ button, clickCount: count })
      if (performance.now() - begun > 150) this.count('slow click') // For the game that is no click: the button was held to pull something.
      if (count === (double ? 2 : 1)) await this.wait(6) // Nobody clicks faster than five times a second.
    }
  }

  /** Waits until a window can be clicked. Some come with the clock and some with the pictures. */
  private async find(name: string, isBox = false): Promise<{ x: number; y: number; width: number }> {
    const last = performance.now() + 15000
    for (;;) {
      const window = await this.ask(name => eyes.window(name), name)
      const inFront = window && (await this.ask(({ x, y }) => eyes.windowAt(x, y), window))
      if (window?.isEnabled && (isBox || inFront?.endsWith(name))) return window // Of a list or a combo box its parts are in front.
      if (performance.now() > last) {
        if (!window) throw new Error(`There is no window ${name}: ${(await this.ask(() => eyes.layouts(), null)).join(', ')}`)
        throw new Error(window.isEnabled ? `${name} is behind ${inFront || 'nothing'}` : `${name} cannot be pressed`)
      }
      await this.wait(10, 50)
    }
  }

  async press(name: string, pictures = 4): Promise<void> {
    const { x, y } = await this.find(name)
    this.count(`press ${name}`)
    await this.click(x, y)
    await this.wait(pictures)
  }

  private async key(name: Parameters<Eyes['key']>[0]): Promise<boolean> {
    const key = await this.ask(name => eyes.key(name), name)
    if (key === null) return false
    this.count(`key ${name}`)
    const { keyboard } = this.game.page
    const parts = key.split('+')
    for (const part of parts) await keyboard.down(part)
    await this.wait()
    for (const part of parts.reverse()) await keyboard.up(part)
    await this.wait()
    return true
  }

  /** Chooses from a combo box or a list box. */
  async choose(name: string, index: number, isCombo = true): Promise<string> {
    if (isCombo) {
      const window = await this.find(name, true)
      await this.click(window.x + window.width / 2 - 8, window.y) // The arrow at its right end.
      await this.wait(4)
    }
    if (!isCombo) await this.find(name, true)
    for (let tries = 0; tries < 200; tries++) {
      const rows = await this.ask(name => eyes.rows(name), name)
      const row = rows.at(index)
      if (!row) throw new Error(`${name} has ${rows.length} rows, and no ${index}`)
      if (row.x > 0) {
        await this.click(row.x, row.y)
        await this.wait(4)
        return row.text
      }
      const seen = rows.findIndex(({ x }) => x > 0)
      if (seen < 0) throw new Error(`The list of ${name} does not open.`)
      await this.move(rows[seen]!.x, rows[seen]!.y)
      await this.game.page.mouse.wheel(0, rows.indexOf(row) > seen ? 100 : -100)
      await this.wait(4)
    }
    throw new Error(`${name} does not scroll to row ${index}.`)
  }

  look(): Promise<Look> {
    return this.ask(() => eyes.look(), null).then(seen => {
      this.frame = seen.frame
      for (const { id, name, x, y, isBuilding, isIdle, isInside } of seen.mine) {
        if (!this.had.get(name)?.add(id)) this.had.set(name, new Set([id]))
        const before = this.stood.get(id)
        if (isBuilding || isIdle || isInside) this.stood.delete(id)
        else if (!before || distance(before, { x, y }) > 5) this.stood.set(id, { x, y, frame: seen.frame })
      }
      return seen
    })
  }

  private say(text: string): void {
    console.log(`[${this.name} ${this.frame}] ${text}`)
  }

  /** The first minutes one by one: there two engines are to be held beside each other, and what goes wrong there costs the game. */
  private tellEarly(text: string): void {
    if (this.frame < 6000) this.say(text)
  }

  private count(what: string): void {
    this.did.set(what, (this.did.get(what) ?? 0) + 1)
  }

  /** On a full machine a key or a click may need longer from the page to the engine than he waits. What has come a second and a half later was not lost, and is counted by itself. */
  private async comesLate(what: string, has: (now: Look) => boolean): Promise<boolean> {
    await this.wait(6, 1500)
    if (!has(await this.look())) return false
    this.count(`late: ${what}`)
    return true
  }

  /** Whether a click or a key was lost on its way to the game, or the game made nothing of it. */
  private async cameIn(): Promise<string> { return this.ask(() => eyes.letters(6), null) }

  fault(what: string, details = ''): void {
    const known = this.faults.get(what)
    if (known) return void known.count++
    this.faults.set(what, { count: 1, first: `${this.name} ${this.frame} ${details}` })
    this.say(`FAULT ${what} ${details}`)
  }

  /** At the end of a game. */
  async tellWhatHeHad(): Promise<void> {
    const { asked, came } = await this.ask(() => eyes.waited(), null)
    this.say(`orders and looks: ${[...this.did.values()].reduce((a, b) => a + b, 0)}, waited for ${asked} pictures, ${came} came`)
    this.say(`had: ${[...this.had].map(([name, all]) => `${all.size} ${name}`).join(', ')}`)
    for (const [kind, names] of Object.entries(await this.ask(() => eyes.witnessed(), null))) this.say(`${kind}: ${names}`)
  }

  /** With --keep: a saved game of this moment as NAME.sav, and with ?rust all that is needed to play this game again without a page as NAME.game (src/rust/logic.ts). */
  async keep(name: string, isOver = true): Promise<void> {
    if (!options.keep) return
    const files = await this.ask(isOver => {
      const files: Record<string, string> = {}
      const add = (ending: string, bytes: Uint8Array): void => {
        let text = ''
        for (let at = 0; at < bytes.length; at += 0x8000) text += String.fromCharCode(...bytes.subarray(at, at + 0x8000))
        files[ending] = btoa(text)
      }
      if (!isOver) {
        const state = Engine.G.TheGameState!
        state.saveGame('robot.sav', 'robot', Engine.SaveFileType.SAVE_FILE_TYPE_NORMAL)
        add('sav', Engine.XferDisk.files.get(state.getFilePathInSaveDirectory('robot.sav'))!)
      }
      if (typeof rust !== 'undefined' && rust.isPlaying) add('game', rust.history())
      return files
    }, isOver)
    for (const [ending, text] of Object.entries(files)) writeFileSync(join(options.out, `${this.name}-${name}.${ending}`), Buffer.from(text, 'base64'))
  }

  private async shot(name: string): Promise<void> {
    if (isBlind || !options.shots.split(',').includes(name)) return
    await this.ask(() => eyes.drawEvery(1), null)
    await this.wait(3, 1500) // Without a graphics card the worker that draws is some pictures behind.
    const taken = (this.did.get(`picture ${name}`) ?? 0) + 1
    this.count(`picture ${name}`)
    await this.game.shot(join(options.out, `${this.name}-${name}${taken > 1 && ['power', 'fault', 'away', 'often', 'on'].includes(name) ? taken : ''}.png`))
    if (every > 1) await this.ask(every => eyes.drawEvery(every), every)
  }

  // The menus.

  /** Escape ends each of the films before the menu. */
  async skipFilms(): Promise<void> {
    for (let tries = 0; tries < 60 && !(await this.ask(() => eyes.layouts(), null)).some(name => name === 'MainMenu.wnd' || name === 'LanGameOptionsMenu.wnd'); tries++) {
      await this.wait(1, 1000)
      if (tries % 3 === 2) await this.game.page.keyboard.press('Escape', { delay: 60 })
    }
  }

  private async forget(): Promise<void> {
    await this.ask(() => eyes.witnessed(), null)
    for (const kept of [this.rallied, this.begun, this.refused, this.tried, this.stood, this.had, this.goals, this.guards]) kept.clear()
    this.lastAttack = this.lastBuilding = this.saving = 0
  }

  /** From the main menu to the first frame of a skirmish. `game` counts them: what is chosen comes from the lists of the options. */
  async begin(army: number, game = 0): Promise<void> {
    this.name = `army ${army}`
    await this.forget()
    if (options.among) {
      this.name = `number ${options.seat} of ${options.among}`
      return this.untilPlaying()
    }
    await this.openSkirmish()
    const chosen: string[] = []
    const wanted = options.map.split(',')[game % options.map.split(',').length]!
    let foes = Number(options.foes), map = wanted === '' ? -1 : Number(wanted)
    const level = ofGame(options.foe, game, -1), rival = ofGame(options.rivals, game, 0)
    if (wanted !== '' || foes > 1) {
      await this.press('SkirmishGameOptionsMenu.wnd:ButtonSelectMap', 30)
      const plain = (name: string): string => name.toLowerCase().replace(/[^a-z0-9]/g, '')
      if (Number.isNaN(map)) map = (await this.ask(name => eyes.rows(name), 'SkirmishMapSelectMenu.wnd:ListboxMap')).findIndex(({ text }) => plain(text).startsWith(plain(wanted)))
      if (map < 0 && wanted !== '') throw new Error(`The menu has no map ${wanted}.`)
      if (map < 0) map = (await this.ask(name => eyes.rows(name), 'SkirmishMapSelectMenu.wnd:ListboxMap')).findIndex(({ text }) => text.includes(`(${foes + 1})`))
      const name = await this.choose('SkirmishMapSelectMenu.wnd:ListboxMap', map, false)
      chosen.push(name)
      foes = Math.min(foes, Number(/\((\d+)\)/.exec(name)?.[1] ?? 8) - 1) // The game does not begin with more players than the map has places.
      await this.press('SkirmishMapSelectMenu.wnd:ButtonOK', 30)
      // A map for more than eight opens "More" with the match of many, over the rows of the armies. Who wants eight closes it.
      const more = this.game.page.locator('details[open] > summary')
      if (foes < 8 && (await more.count()) > 0) {
        await more.first().click()
        await this.wait(6, 300)
      }
    }
    chosen.push(await this.choose('SkirmishGameOptionsMenu.wnd:ComboBoxPlayerTemplate0', army))
    for (let i = 1; i <= foes; i++) {
      if (level >= 0 || i > 1) chosen.push(await this.choose(`SkirmishGameOptionsMenu.wnd:ComboBoxPlayer${i}`, level >= 0 ? level : 2))
      if (rival > 0) chosen.push(await this.choose(`SkirmishGameOptionsMenu.wnd:ComboBoxPlayerTemplate${i}`, rival))
    }
    // Who sat there in a larger game before would sit there still, and a map does not begin with more players than it has places.
    for (let i = foes + 1; i < this.seats; i++) await this.choose(`SkirmishGameOptionsMenu.wnd:ComboBoxPlayer${i}`, 1)
    this.seats = foes + 1
    if (Number(options.cash) >= 0) chosen.push(await this.choose('SkirmishGameOptionsMenu.wnd:ComboBoxStartingCash', Number(options.cash)))
    await this.game.page.getByLabel('Rules', { exact: true }).filter({ visible: true }).selectOption(options.large ? 'Optimized' : 'Original')
    if (options.large) chosen.push('large battles')
    this.say(`chosen: ${chosen.join(', ')}`)
    const lot = ofGame(options.lots, game, -1)
    if (lot >= 0) {
      // The place too: the menu behind the button takes some of these numbers before the game does, now more and now fewer.
      await this.ask(lot => {
        const info = Engine.G.TheSkirmishGameInfo!
        info.setSeed(lot)
        info.getSlot(0)!.setStartPos(lot % Engine.G.TheMapCache!.findMap(info.getMap())!.m_numPlayers)
      }, lot)
      this.say(`lot ${lot}`)
    }
    await this.shot('menu')
    await this.press('SkirmishGameOptionsMenu.wnd:ButtonStart')
    await this.untilPlaying()
  }

  /** The lists of the menu of a skirmish, each entry with its number. */
  async names(): Promise<void> {
    await this.openSkirmish()
    await this.press('SkirmishGameOptionsMenu.wnd:ButtonSelectMap', 30)
    for (const name of ['SkirmishMapSelectMenu.wnd:ListboxMap', 'SkirmishGameOptionsMenu.wnd:ComboBoxPlayerTemplate0', 'SkirmishGameOptionsMenu.wnd:ComboBoxPlayer1']) {
      console.log(`${name}: ${(await this.ask(name => eyes.rows(name), name)).map(({ text }, i) => `${i} ${text}`).join(', ')}`)
    }
  }

  private async openSkirmish(): Promise<void> {
    if (!(await this.ask(() => eyes.window('SkirmishGameOptionsMenu.wnd:ButtonStart'), null))) {
      // The main menu waits for a move of the mouse.
      for (let tries = 0; tries < 40 && !(await this.ask(() => eyes.window('MainMenu.wnd:ButtonSinglePlayer'), null)); tries++) {
        await this.move(300 + (tries % 2) * 100, 300)
        await this.wait(1, 500)
      }
      await this.press('MainMenu.wnd:ButtonSinglePlayer', 40)
      await this.press('MainMenu.wnd:ButtonSkirmish', 60)
    }
  }

  /** In a room, before each of its games. The host waits until all are ready. */
  /** In a room for more than eight the page has the list, and not the game (src/browser/page/manyroom.ts). */
  async chooseArmy(place: number, army: number): Promise<string> {
    const list = this.game.page.locator('.many select[aria-label=Army]')
    if (!(await list.isVisible())) return this.choose(`LanGameOptionsMenu.wnd:ComboBoxPlayerTemplate${place}`, army)
    await list.selectOption({ index: army })
    return list.evaluate(select => (select as HTMLSelectElement).selectedOptions[0]!.text)
  }
  async sit(army: number, people: number): Promise<void> {
    this.name = `army ${army}`
    await this.forget()
    const start = 'LanGameOptionsMenu.wnd:ButtonStart'
    // It takes its time until a game that was played before is off the screen.
    for (let tries = 0; !(await this.ask(name => eyes.window(name), start)); tries++) {
      if (tries > 120) throw new Error(`The room does not come: ${(await this.ask(() => eyes.layouts(), null)).join(', ')}`)
      await this.wait(1, 1000)
    }
    await this.wait(20, 2000)
    const seats = (): Promise<{ mine: number; people: number; others: number; isReady: boolean; isHost: boolean }> => this.ask(() => {
      const game = Engine.G.TheLAN!.GetMyGame(), slots = Array.from({ length: Engine.MAX_SLOTS }, (_, i) => game.getSlot(i)!).filter(slot => slot.isHuman())
      const mine = game.getLocalSlotNum()
      return { mine, people: slots.length, others: slots.filter(slot => slot !== game.getSlot(mine) && slot.isAccepted()).length, isReady: game.getSlot(mine)!.isAccepted(), isHost: game.amIHost() }
    }, null)
    const { mine, isHost } = await seats()
    const chosen = await this.chooseArmy(mine, army)
    this.say(`in the room at place ${mine}${isHost ? ', as the host' : ''}: ${chosen}`)
    if (isHost) {
      if (options.hosted) await this.game.page.getByLabel('Anti-maphack').check()
      for (let tries = 0, now = await seats(); now.people < people || now.others < people - 1; tries++, now = await seats()) {
        if (tries % 60 === 59) this.say(`waits: ${now.people} of ${people} are here, ${now.others} of the others ready`)
        await this.wait(1, 1000)
      }
      await this.wait(1, 1500)
    }
    await this.shot('menu')
    await this.press(start)
    // The others may take a while, and whoever changes something takes everybody's yes back.
    for (let tries = 0; !(await this.look()).isInGame || (await this.look()).isShell; tries++) {
      if (tries > 900) throw new Error('the game in the room does not begin')
      if (tries % 20 === 19 && (await this.ask(name => eyes.window(name), start))?.isEnabled && (isHost || !(await seats()).isReady)) await this.press(start)
      await this.wait(1, 1000)
    }
    await this.untilPlaying()
  }

  async untilPlaying(from = 5, isRecording = false): Promise<void> {
    for (let tries = 0; tries < 600; tries++) {
      const seen = await this.look()
      if (seen.isInGame && !seen.isShell && !seen.isLoading && seen.frame > from && (seen.frame < from + 3000 || options.match !== undefined) && (seen.mine.length > 0 || isRecording)) {
        await this.wait(40) // The control bar slides in.
        // A page without a build of it plays with the other engine by itself, and then nothing that is said here is about Rust.
        if (isRust && !(await this.ask(() => typeof rust !== 'undefined', null))) this.fault('the engine in TypeScript plays, and not the one in Rust')
        return
      }
      await this.wait(2, 50)
    }
    this.fault('the game does not begin')
    throw new Error('the game does not begin')
  }

  // The world.

  /** Moves the camera until the place is in the picture with nothing in front of it, and says at which pixel. */
  private async bring(x: number, y: number, z: number | null = null): Promise<{ x: number; y: number } | null> {
    const where = (): Promise<ReturnType<Eyes['project']>> => this.ask(({ x, y, z }) => eyes.project(x, y, z), { x, y, z })
    const isGood = (at: Awaited<ReturnType<typeof where>>): boolean => at.isInside && at.x > 60 && at.x < width - 90 && at.y > 50 && at.y < FLOOR - 40 && at.isFree
    let at = await where()
    if (isGood(at)) return at
    const onRadar = await this.ask(({ x, y }) => eyes.onRadar(x, y), { x, y })
    if (onRadar) {
      this.count('look by radar')
      await this.click(onRadar.x, onRadar.y, { button: 'right' })
      await this.wait(3)
      at = await where()
      if (isGood(at)) return at
    }
    this.count('scroll')
    // With the arrow keys, or at the edge of the picture.
    const { mouse, keyboard } = this.game.page
    for (let tries = 0; tries < 12; tries++) {
      const seen = await this.ask(() => eyes.look().camera, null)
      const [dx, dy] = [x - seen.x, y - seen.y]
      const isAcross = Math.abs(dx) > Math.abs(dy)
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 40) break
      const key = isAcross ? (dx > 0 ? 'ArrowRight' : 'ArrowLeft') : dy > 0 ? 'ArrowUp' : 'ArrowDown'
      const byKeys = dice() < 0.5
      if (byKeys) await keyboard.down(key)
      else await mouse.move(...this.onPage(isAcross ? (dx > 0 ? width - 1 : 0) : width / 2, isAcross ? height / 3 : dy > 0 ? 0 : height - 1))
      await this.ask(({ isAcross, target, isMore }) => eyes.wait(120, 0, () => {
        const { camera } = eyes.look()
        return (isAcross ? camera.x : camera.y) - target > -30 === isMore || Math.abs((isAcross ? camera.x : camera.y) - target) < 30
      }), { isAcross, target: isAcross ? x : y, isMore: (isAcross ? dx : dy) > 0 })
      if (byKeys) await keyboard.up(key)
      else await mouse.move(...this.onPage(width / 2, height / 3))
      await this.wait(2)
      at = await where()
      if (isGood(at)) return at
      const now = await this.ask(() => eyes.look().camera, null)
      if (distance(now, seen) < 1 && tries > 2) break // At the end of the map.
    }
    return at.isInside && at.isFree ? at : null
  }

  /** Pulls a frame with the mouse from one pixel to another. */
  private async pull(x: number, y: number, x2: number, y2: number, button: 'left' | 'right' = 'left', pictures = 2): Promise<void> {
    const { mouse } = this.game.page
    await this.move(x, y)
    await mouse.down({ button })
    await this.wait()
    await mouse.move(...this.onPage((x + x2) / 2, (y + y2) / 2))
    await this.wait()
    await this.move(x2, y2)
    await this.wait(pictures)
    await mouse.up({ button })
    await this.wait(4)
  }

  private async deselect(): Promise<void> {
    await this.click(width / 2, 20, { button: 'right' })
    await this.wait(2)
  }

  /** Clicks somebody of ours. */
  private async select(thing: Thing, double = false): Promise<boolean> {
    for (let tries = 0; tries < 4; tries++) {
      const seen = (await this.look()).mine.find(({ id }) => id === thing.id)
      if (!seen || seen.isInside) return false
      if (seen.isSelected && (await this.look()).mine.filter(({ isSelected }) => isSelected).length === 1) return true
      if (tries === 0) await this.deselect()
      if (!(await this.bring(seen.x, seen.y, seen.z))) return false
      const now = (await this.look()).mine.find(({ id }) => id === thing.id)
      if (!now) return false
      const at = await this.ask(({ x, y, z }) => eyes.project(x, y, z), { x: now.x, y: now.y, z: now.z + (now.isBuilding ? tries * 8 : 4 + tries * 2) })
      if (!at.isInside || !at.isFree) continue
      await this.click(at.x, at.y, { double })
      await this.wait(3)
      if ((await this.look()).mine.find(({ id }) => id === thing.id)?.isSelected) {
        this.count('select')
        return true
      }
    }
    this.count('select missed')
    return false
  }

  /** The button of the bar, the pointer first over it, as a player reads what it is. */
  private async use(button: Button): Promise<void> {
    this.count(`${button.row} ${button.command}`)
    await this.click(button.x, button.y)
    await this.wait(2)
  }

  /** Takes back a command that waits for a target. */
  private async cancel(): Promise<void> {
    const seen = await this.look()
    if (seen.pendingPlace === '' && seen.pendingCommand === '') return
    await this.click(width / 2, 60, { button: 'right' })
    await this.wait(3)
    const after = await this.look()
    if (after.pendingPlace !== '' || after.pendingCommand !== '') this.fault('a right click does not take back a command', `${after.pendingPlace}${after.pendingCommand}`)
  }

  // What he does with them.

  private async science(now: Look): Promise<boolean> {
    if (now.sciencePoints === 0 || this.isRefused('science')) return false
    await this.press('ControlBar.wnd:ButtonGeneral')
    await this.ask(() => eyes.wait(200, 0, () => eyes.look().buttons.some(({ row }) => row === 'science')), null) // At the beginning of a game it waits for the control bar.
    await this.wait(20)
    const before = await this.look(), choices = before.buttons.filter(({ row, isEnabled }) => row === 'science' && isEnabled)
    const button = oneOf(choices)
    if (button) {
      await this.use(button)
      await this.wait(4)
      const after = await this.look()
      if (after.sciencePoints >= before.sciencePoints && after.rank === before.rank) this.fault('a science is not bought', `${button.window}, rank ${after.rank}, points ${before.sciencePoints} and ${after.sciencePoints}`)
      else this.count('science')
    } else this.refuse('science', 1500)
    await this.press('GeneralsExpPoints.wnd:ButtonExit', 20)
    if ((await this.look()).buttons.some(({ row }) => row === 'science')) this.fault('the window of the sciences does not close')
    return button !== undefined
  }

  private refuse(what: string, frames: number): void {
    this.refused.set(what, this.frame + frames)
  }

  private isRefused(what: string): boolean {
    return (this.refused.get(what) ?? 0) > this.frame
  }

  /** What to build next, the most urgent first. */
  private plans(now: Look): Role[] {
    const count = (role: Role): number => now.mine.filter(thing => thing.role === role).length
    const wanted: [Role, number][] = [
      ['power', 1], ['supply', 1], ['barracks', 1], ['factory', 1], ['defense', 1], ['supply', 2], ['tech', 1], ['factory', 2], ['money', 1], ['airfield', 1], ['superweapon', 1], ['defense', 3], ['money', 3], ['power', 4], ['building', 2],
    ]
    // Without supplies nothing else makes sense.
    const plans = wanted.slice(0, count('supply') === 0 ? 3 : wanted.length).filter(([role, number]) => count(role) < number).map(([role]) => role)
    return now.power < 0 ? ['power', ...plans] : plans
  }

  private async build(now: Look): Promise<boolean> {
    const dozers = now.mine.filter(({ role, isInside, isReady }) => role === 'dozer' && !isInside && isReady)
    const isBuilding = now.mine.some(({ isBuilding, isReady }) => isBuilding && !isReady)
    const idle = dozers.filter(({ isIdle }) => isIdle)
    // Whoever was called away from his building has left it as it is.
    const left = now.mine.find(({ id, built, builder, isBuilding, isReady }) => {
      if (!isBuilding || isReady || now.mine.some(other => other.id === builder && !other.isIdle)) return false // He may have a long way to it.
      const before = this.begun.get(id)
      if (!before || built > before.built) this.begun.set(id, { built, frame: now.frame })
      return before !== undefined && built <= before.built && now.frame - before.frame > 450 && !this.isRefused(`go on with ${id}`)
    })
    if (left && idle.length > 0) {
      this.refuse(`go on with ${left.id}`, 600)
      return this.goOn(left, idle[0]!)
    }
    // Workers who have nothing to build bring supplies, where they can do both. One of them stays.
    if (idle.length > 1 && now.mine.some(({ role }) => role === 'supply') && !now.mine.some(({ role }) => role === 'harvester') && !this.isRefused('gather')) {
      this.refuse('gather', 200)
      for (const worker of idle.slice(1, options.keen ? 5 : 2)) await this.gather(now, worker)
      return true
    }
    const dozer = idle[0] ?? (!isBuilding && now.frame - this.lastBuilding > 200 ? dozers[0] : undefined)
    if (!dozer || this.isRefused('build')) return false
    if (now.hasIdleWorker && dozer.isIdle && dice() < 0.4) {
      try {
        await this.press('ControlBar.wnd:ButtonIdleWorker', 6)
      } catch (error) {
        if ((await this.look()).hasIdleWorker) throw error
        return false // He has got something to do meanwhile, or is gone, and the button is grey.
      }
      // Whom the button took may have died since, and who was idle may be at work: neither is the button's fault.
      const { mine } = await this.look(), workers = mine.filter(({ role }) => role === 'dozer')
      // A worker who has brought supplies and finds no more stands about and is not among those whom the button goes through, until he has had another order: so in the original, and in both engines here.
      const isListed = await this.ask(() => Engine.G.TheInGameUI!.m_idleWorkers[Engine.G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex()]!.length > 0, null)
      if (isListed && !workers.some(({ isSelected }) => isSelected) && workers.some(({ isIdle }) => isIdle) && dozers.every(({ id }) => workers.some(it => it.id === id))) {
        if (await this.comesLate('the button of the idle worker', now => now.mine.some(({ role, isSelected }) => role === 'dozer' && isSelected))) return false
        this.fault('the button of the idle worker selects nobody', `${mine.filter(({ role, isSelected }) => role === 'dozer' || isSelected).map(who).join(', ')}; ${await this.ask(() => {
          // What the button goes by: whom the client counts as idle, and whom it has chosen and when.
          const { G } = Engine, ui = G.TheInGameUI!, me = G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex()
          return `idle for the client: ${ui.m_idleWorkers[me]!.map(it => `${it.getID()}${it.isEffectivelyDead() ? ' dead' : ''}${it.getContainedBy() ? ` in ${it.getContainedBy()!.getID()}` : ''}`).join(' ')}; chosen: ${ui.getSelectCount()}, changed at ${ui.m_frameSelectionChanged}, now ${G.TheGameLogic!.getFrame()}`
        }, null)}`)
      }
    } else if (!(await this.select(dozer))) return false
    const seen = await this.look()
    const builder = seen.mine.find(({ isSelected, role }) => isSelected && role === 'dozer')
    if (!builder) return false
    const buttons = seen.buttons.filter(({ row, command, isEnabled }) => row === 'bar' && command === 'DOZER_CONSTRUCT' && isEnabled)
    // Without a supply center there is never any money again.
    const center = seen.mine.some(({ role }) => role === 'supply') ? 0 : Math.max(0, ...seen.buttons.filter(({ command, role }) => command === 'DOZER_CONSTRUCT' && role === 'supply').map(({ cost }) => cost))
    const isFree = ({ thing, cost, role }: Button): boolean => !this.isRefused(thing) && cost <= seen.money - (role === 'power' || role === 'supply' ? 0 : center)
    const plans = this.plans(seen)
    const first = seen.buttons.find(({ command, role }) => command === 'DOZER_CONSTRUCT' && role === plans[0])
    this.saving = first && first.cost > seen.money && ['power', 'supply', 'barracks', 'factory'].includes(first.role) ? first.cost : 0
    if (this.saving > 0) {
      this.refuse('build', 200)
      return false
    }
    const button = plans.map(role => oneOf(buttons.filter(button => button.role === role && isFree(button)))).find(Boolean) ??
      // One of each, at last.
      buttons.find(button => isFree(button) && button.role !== 'center' && !seen.mine.some(({ name }) => name === button.thing))
    if (!button) {
      this.refuse('build', 300)
      return false
    }
    const home = seen.mine.find(({ role }) => role === 'center') ?? seen.mine.find(({ isBuilding }) => isBuilding) ?? builder
    const foe = this.nearestFoe(seen, home) ?? home
    let near = { x: home.x, y: home.y }
    if (button.role === 'supply') {
      const taken = seen.mine.filter(({ role }) => role === 'supply')
      near = (await this.ask(({ x, y }) => eyes.supplies(x, y), home)).find(place => taken.every(other => distance(other, place) > 400)) ?? near
    } else if (button.role === 'defense') near = { x: home.x + (foe.x - home.x) * 0.15, y: home.y + (foe.y - home.y) * 0.15 }
    return this.place(builder, button, near)
  }

  /** The button of a building, and a click on a place for it. */
  private async place(builder: Thing, button: Button, near: { x: number; y: number }): Promise<boolean> {
    const before = (await this.look()).mine.filter(({ name }) => name === button.thing).length
    const site = await this.ask(({ id, thing, near }) => eyes.site(id, thing, near.x, near.y), { id: builder.id, thing: button.thing, near })
    if (!site) {
      this.refuse(button.thing, 2000)
      return false
    }
    await this.use(button)
    const pressed = await this.look()
    if (pressed.pendingPlace !== button.thing) {
      if (await this.comesLate('a button to build', now => now.pendingPlace === button.thing)) {
        await this.cancel()
        return false
      }
      if (pressed.mine.some(({ id }) => id === builder.id)) this.fault('a button to build does nothing', `${button.thing} of ${who(builder)}, money ${pressed.money}, now ${pressed.mine.filter(({ isSelected }) => isSelected).map(who).join(', ')}; the button ${JSON.stringify(pressed.buttons.find(({ thing }) => thing === button.thing) ?? 'is gone')}, before ${button.x},${button.y} for ${button.cost}; waits for a place: ${pressed.pendingPlace || 'nothing'}, command: ${pressed.pendingCommand || 'none'}; chosen anew at ${await this.ask(() => Engine.G.TheInGameUI!.m_frameSelectionChanged, null)}, now ${pressed.frame}; came in: ${await this.cameIn()}`)
      this.refuse(button.thing, 2000)
      return false
    }
    const at = await this.bring(site.x, site.y)
    if (at) {
      await this.click(at.x, at.y)
      await this.wait(8)
      const after = await this.look()
      if (after.mine.filter(({ name }) => name === button.thing).length > before) {
        this.count(`build ${button.role}`)
        this.tellEarly(`begins ${button.thing}, ${Math.round(distance(builder, site))} away, money ${pressed.money}`)
        this.lastBuilding = after.frame
        await this.cancel()
        return true
      }
      this.count('place refused')
    }
    this.refuse(button.thing, 300)
    await this.cancel()
    return false
  }

  /** Sends somebody to a building that nobody builds. */
  private async goOn(building: Thing, dozer: Thing): Promise<boolean> {
    if (!(await this.select(dozer))) return false
    const at = await this.bring(building.x, building.y, building.z)
    if (!at) return false
    const met = await this.ask(({ x, y }) => eyes.pick(x, y), at)
    await this.click(at.x, at.y)
    await this.wait(8)
    const after = (await this.look()).mine, site = after.find(({ id }) => id === building.id)
    if (site && !site.isReady && after.find(({ id }) => id === dozer.id)?.isIdle) this.fault('nobody goes on with a building', `${building.name} ${building.id}, built ${site.built} of 100, ${dozer.name} ${dozer.id}, the click met ${met}`)
    else this.count('go on with a building')
    return true
  }

  private async gather(now: Look, worker: Thing): Promise<boolean> {
    const center = now.mine.find(({ role, isReady }) => role === 'supply' && isReady)
    const [dock] = center ? await this.ask(({ x, y }) => eyes.supplies(x, y), center) : []
    if (!dock || !(await this.select(worker))) return false
    const at = await this.bring(dock.x, dock.y)
    if (!at) return false
    await this.click(at.x, at.y)
    this.count('gather')
    return true
  }

  private async train(now: Look): Promise<boolean> {
    const count = (role: Role): number => now.mine.filter(thing => thing.role === role).length
    const makers = now.mine.filter(({ isBuilding, isReady, queue, role, id }) => isBuilding && isReady && queue < 2 && ['center', 'supply', 'barracks', 'factory', 'airfield'].includes(role) && !this.isRefused(`train ${id}`))
    const areWorkers = now.mine.some(({ role, isInfantry }) => role === 'dozer' && isInfantry)
    const needsTrucks = options.keen && (areWorkers ? count('dozer') < 3 + 4 * count('supply') : count('harvester') < 1 + 2 * count('supply')) // Money first.
    const maker = (needsTrucks ? makers.find(({ role }) => role === 'supply') : undefined) ?? oneOf(makers)
    if (!maker || (count('supply') === 0 && now.money < 4000)) return false
    this.refuse(`train ${maker.id}`, options.keen && now.money > 1500 ? 100 : 250)
    if (!(await this.select(maker))) return false
    let seen = await this.look()
    if (!this.rallied.has(maker.id) && ['barracks', 'factory', 'supply'].includes(maker.role)) {
      this.rallied.add(maker.id)
      await this.rally(maker, seen)
      seen = await this.look()
    }
    // Nobody saves for a building who has nobody to build it.
    const kept = (count('dozer') > 0 ? this.saving : 0) + (this.isRefused('put by') ? this.putBy : 0)
    const units = seen.buttons.filter(({ row, command, isEnabled, cost, role }) => row === 'bar' && command === 'UNIT_BUILD' && isEnabled && cost <= seen.money - (needsTrucks && (role === 'harvester' || (areWorkers && role === 'dozer')) ? 0 : kept))
    const wanted = units.filter(({ role, cost }) =>
      // Workers bring the supplies too, where nobody else does.
      role === 'dozer' ? (count('dozer') < 2 || cost * (options.keen ? 3 : 12) < seen.money) && count('dozer') < (count('harvester') > 0 ? 3 : options.keen ? 3 + 5 * count('supply') : 7) :
      role === 'harvester' ? count('harvester') < 2 + 2 * count('supply') :
      count('fighter') + count('aircraft') < (options.keen ? 90 : 45))
    const best = wanted.toSorted((a, b) => b.cost - a.cost).filter(({ cost, role }) => cost < 1500 && role === 'fighter')
    const button = dice() < 0.7 ? (best[0] ?? oneOf(wanted)) : oneOf(wanted)
    if (!button) return false
    const before = (await this.look()).mine.find(({ id }) => id === maker.id)?.queue ?? 0
    for (let n = button.role === 'fighter' && seen.money > (options.keen ? 2000 : 5000) ? 3 : 1; n > 0; n--) await this.use(button)
    await this.wait(4)
    const after = (await this.look()).mine.find(({ id }) => id === maker.id)
    if (after && after.queue === 0 && before === 0 && after.isReady) this.fault('a unit is not queued', `${button.thing} at ${maker.name}`)
    this.count(`train ${button.role}`)
    this.tellEarly(`orders ${button.thing} at ${maker.name}, money ${seen.money}`)
    return true
  }

  private async rally(maker: Thing, seen: Look): Promise<void> {
    const button = seen.buttons.find(({ command, isEnabled }) => command === 'SET_RALLY_POINT' && isEnabled)
    if (!button) return
    await this.use(button)
    if ((await this.look()).pendingCommand !== 'SET_RALLY_POINT') return this.fault('the button of the rally point does nothing')
    const { x, y } = await this.ask(({ from, camp }) => eyes.reachable(from, camp.x, camp.y), { from: maker, camp: { x: this.camp.x + dice() * 80 - 40, y: this.camp.y + dice() * 80 - 40 } })
    const at = await this.bring(x, y)
    if (at) {
      const before = await this.ask(() => eyes.message(), null)
      await this.click(at.x, at.y)
      await this.wait(6)
      const said = await this.ask(() => eyes.message(), null)
      if ((await this.look()).mine.find(({ id }) => id === maker.id)?.hasRallyPoint) this.count('rally point')
      else if (said === before) this.fault('a rally point is not set', maker.name)
      else this.say(`no rally point: ${said}`)
    }
    await this.cancel()
  }

  private nearestFoe(now: Look, to: { x: number; y: number }): Thing | undefined {
    const near = (list: Thing[]): Thing | undefined => list.toSorted((a, b) => distance(a, to) - distance(b, to))[0]
    return near(now.enemies.filter(({ isBuilding }) => isBuilding)) ?? near(now.enemies)
  }

  /** All who come near our buildings are met by all who can fight. */
  private async defend(now: Look): Promise<boolean> {
    const army = this.army(now), houses = now.mine.filter(({ isBuilding }) => isBuilding)
    const threats = now.enemies.filter(foe => !foe.isBuilding && !foe.isStealthed && houses.some(house => distance(house, foe) < 350))
    if (threats.length === 0 || army.length < 3 || this.isRefused('defend')) return false
    this.refuse('defend', 300)
    return this.strike(now, army, threats.toSorted((a, b) => distance(a, army[0]!) - distance(b, army[0]!))[0])
  }

  private army(now: Look): Thing[] {
    return now.mine.filter(({ role, isInside, isReady, isSelectable, isLeftOut }) => role === 'fighter' && isSelectable && !isLeftOut && !isInside && isReady) // The soldiers of a Stinger Site go nowhere.
  }

  private async fight(now: Look, atLeast = options.keen ? 30 : now.frame < 9000 ? 12 : 8): Promise<boolean> {
    const army = this.army(now)
    const idle = army.filter(({ isIdle }) => isIdle)
    const isUnderway = this.lastAttack > 0 && now.frame - this.lastAttack < 900
    if (army.length < (this.lastAttack > 0 ? (options.keen ? 15 : Math.min(6, atLeast)) : atLeast) || (isUnderway && idle.length < army.length * 0.6) || now.frame - this.lastAttack < 400) return false
    return this.strike(now, army)
  }

  /** Sends the army to `threat`, or else to the nearest of the others. */
  private async strike(now: Look, army: Thing[], threat?: Thing): Promise<boolean> {
    const isGroup = !threat && this.lastAttack > 0 && dice() < 0.3
    await this.deselect()
    if (!(await this.key(isGroup ? 'MSG_META_SELECT_TEAM1' : 'MSG_META_SELECT_ALL'))) return false
    await this.wait(4)
    // The first time the key takes those in the picture, the second time all.
    if (!isGroup && (await this.look()).mine.filter(({ isSelected }) => isSelected).length < army.length) {
      await this.key('MSG_META_SELECT_ALL')
      await this.wait(4)
    }
    const seen = await this.look()
    const selected = seen.mine.filter(({ isSelected }) => isSelected)
    if (selected.length === 0) {
      const alive = this.army(seen).filter(({ id }) => army.some(other => other.id === id))
      if (!isGroup && alive.length > 0 && !(await this.comesLate('the key for all units', now => now.mine.some(({ isSelected }) => isSelected)))) this.fault('the key for all units selects nobody', `${alive.map(who).join(', ')}; came in: ${await this.cameIn()}`)
      this.lastAttack = now.frame
      return false
    }
    if (!isGroup) await this.key('MSG_META_CREATE_TEAM1')
    const lead = selected.find(({ role }) => role === 'fighter') ?? selected[0]!
    // What makes him strong comes before a derrick on the way.
    const heart = options.keen ? seen.enemies.filter(({ role }) => ['center', 'supply', 'barracks', 'factory', 'airfield', 'tech', 'superweapon', 'money', 'power'].includes(role)) : []
    const foe = threat ?? this.nearestFoe(heart.length > 0 ? { ...seen, enemies: heart } : seen, lead)
    if (!foe) return false
    // On the way they fight whom they meet, and a building that is near is theirs to destroy: a click on it.
    const isNear = !threat && distance(lead, foe) < 450
    const attackMove = isNear ? undefined : seen.buttons.find(({ command, isEnabled }) => command === 'ATTACK_MOVE' && isEnabled)
    if (attackMove) await this.use(attackMove)
    else if (!isNear) await this.key('MSG_META_TOGGLE_ATTACKMOVE')
    const onRadar = !isNear && dice() < 0.5 ? await this.ask(({ x, y }) => eyes.onRadar(x, y), foe) : null
    const at = onRadar ?? (await this.bring(foe.x, foe.y, isNear ? foe.z + 8 : null))
    if (at) {
      await this.click(at.x, at.y)
      await this.wait(6)
      const after = await this.look()
      const alive = after.mine.filter(({ id }) => selected.some(other => other.id === id))
      const how = isNear ? 'by a click on it' : `${onRadar ? 'by radar' : 'in the picture'}, ${attackMove ? 'button' : 'key'}`
      // Who has no weapon, as a saboteur, stays where he is at such a click, in both engines.
      const isArmed = await this.ask(ids => ids.some(id => Engine.G.TheGameLogic!.findObjectByID(id as 0)?.hasAnyWeapon()), alive.map(({ id }) => id))
      if (isArmed && alive.every(({ isIdle }) => isIdle) && after.enemies.some(({ id }) => id === foe.id)) this.fault('an attack moves nobody', `${selected.length} selected, ${how} ${who(foe)}: ${alive.map(who).join(', ')}`)
      this.count(`attack ${how}`)
      this.say(`${threat ? 'defends' : 'attack'} with ${selected.length} at ${foe.name}, ${Math.round(distance(lead, foe))} away, ${how}; ${seen.enemies.filter(({ isBuilding }) => isBuilding).length} buildings and ${seen.enemies.filter(({ isBuilding }) => !isBuilding).length} units left`)
    }
    if (!threat) this.lastAttack = now.frame
    await this.cancel()
    return true
  }

  /** The row of special powers at the edge. */
  private async powers(now: Look): Promise<boolean> {
    const button = oneOf(now.buttons.filter(({ row, isEnabled, isCharged, window }) => row === 'shortcut' && isEnabled && isCharged && !this.isRefused(window)))
    if (!button) return false
    this.refuse(button.window, 400)
    return this.aim(button, now)
  }

  /** Presses a button and gives the command the target that it asks for. */
  private async aim(button: Button, now: Look, goal?: Thing): Promise<boolean> {
    await this.use(button)
    const seen = await this.look()
    if (seen.pendingCommand === '' && seen.pendingPlace === '') return true
    const foe = this.nearestFoe(now, this.camp)
    const own = oneOf(now.mine)
    const target = goal ?? (dice() < 0.8 ? foe : own) ?? own
    if (target) {
      const at = await this.bring(target.x, target.y, target.z)
      if (at) {
        await this.click(at.x, at.y)
        await this.wait(6)
        const after = await this.look()
        this.count(`${after.pendingCommand === '' ? 'aimed' : 'refused'} ${button.power || button.command}`)
        if (/GUARD/.test(button.command)) for (const { id } of seen.mine.filter(({ isSelected }) => isSelected)) this.guards.add(id)
      }
    }
    await this.cancel()
    return true
  }

  /** What lies about on the map: a soldier takes the oil and the other buildings of nobody's, somebody fetches the crates, and somebody goes into a house. */
  private async seek(now: Look): Promise<boolean> {
    if (this.isRefused('seek')) return false
    this.refuse('seek', 500)
    const home = now.mine.find(({ role }) => role === 'center') ?? now.mine[0]
    const soldiers = now.mine.filter(({ isInfantry, role, isInside, isReady, isIdle, isSelectable }) => isInfantry && isSelectable && role === 'fighter' && !isInside && isReady && isIdle)
    if (!home || soldiers.length === 0) return false
    const treasures = await this.ask(({ x, y }) => eyes.treasures(x, y), home)
    const crate = treasures.find(({ isCrate, id }) => isCrate && !this.isRefused(`crate ${id}`))
    if (crate) {
      this.refuse(`crate ${crate.id}`, 2000)
      const one = soldiers.toSorted((a, b) => distance(a, crate) - distance(b, crate))[0]!
      if (!(await this.select(one))) return true
      const at = await this.bring(crate.x, crate.y)
      if (at) await this.click(at.x, at.y)
      this.count('sent for a crate')
      return true
    }
    const goal = treasures.find(({ isCrate, id }) => !isCrate && !this.isRefused(`take ${id}`))
    if (goal) {
      const barracks = now.mine.find(({ role, isReady }) => role === 'barracks' && isReady)
      const capture = (buttons: Button[]): Button | undefined => buttons.find(({ row, power }) => row === 'bar' && /capture/i.test(power))
      for (const one of soldiers.toSorted((a, b) => distance(a, goal) - distance(b, goal)).slice(0, 2)) {
        if (!(await this.select(one))) continue
        const button = capture((await this.look()).buttons)
        if (!button) continue
        if (!button.isEnabled) {
          if (!barracks || !(await this.select(barracks))) return true
          const upgrade = (await this.look()).buttons.find(({ command, upgrade }) => command === 'PLAYER_UPGRADE' && /capture/i.test(upgrade))
          if (upgrade?.isEnabled) await this.use(upgrade)
          else if (upgrade) {
            this.putBy = upgrade.cost
            this.refuse('put by', 2000)
          }
          return true
        }
        // What is only remembered nobody can take: first he goes there, and when he sees it he has the order.
        this.refuse(`take ${goal.id}`, goal.isSeen ? 2500 : 600)
        if (goal.isSeen) await this.use(button)
        const at = await this.bring(goal.x, goal.y, goal.z + 4)
        if (at) await this.click(at.x, at.y)
        await this.wait(6)
        this.count(goal.isSeen ? 'sent to take' : 'sent to look')
        this.goals.set(goal.id, goal.name)
        if ((await this.look()).pendingCommand !== '') this.count(`refused to take ${goal.name}`)
        await this.cancel()
        return true
      }
    }
    if (dice() < 0.5) return false
    const one = oneOf(soldiers)!, door = (await this.ask(id => eyes.doors(id), one.id)).find(({ isMine, id }) => !isMine && !this.isRefused(`house ${id}`))
    if (!door || distance(door, home) > 900 || !(await this.select(one))) return false
    this.refuse(`house ${door.id}`, 4000)
    const at = await this.bring(door.x, door.y, door.z + 8)
    if (at) await this.click(at.x, at.y)
    this.count('sent into a house')
    return true
  }

  /** What has become of those he wanted to take. */
  async tellGoals(): Promise<void> {
    if (this.goals.size === 0) return
    const mine = new Set((await this.look()).mine.map(({ id }) => id))
    this.say(`wanted ${this.goals.size} buildings of nobody's: ${[...this.goals].map(([id, name]) => `${name} ${id}${mine.has(id) ? ' is ours' : ''}`).join(', ')}`)
  }

  /** Tries something that he has not tried so often. */
  private async explore(): Promise<boolean> {
    const now = await this.look() // Who was idle a moment ago may build since: nobody is to call him away.
    const kinds = new Map<string, Thing>()
    // Who brings the money or builds is left alone: he would stand still from then on.
    for (const thing of now.mine) if (thing.isSelectable && !thing.isInside && thing.isReady && thing.role !== 'harvester' && (thing.role !== 'dozer' || thing.isIdle)) kinds.set(thing.name, thing)
    const thing = [...kinds.values()].map(thing => ({ thing, tries: (this.tried.get(thing.name) ?? 0) + dice() * 2 })).toSorted((a, b) => a.tries - b.tries)[0]?.thing
    if (!thing) return false
    this.tried.set(thing.name, (this.tried.get(thing.name) ?? 0) + 1)
    const isDozer = thing.role === 'dozer' // A double click would call the others away from what they build.
    if (!(await this.select(thing, !thing.isBuilding && !isDozer && dice() < 0.2))) return false
    const seen = await this.look()
    const buttons = seen.buttons.filter(({ row, isEnabled, command }) => row === 'bar' && isEnabled && !['DOZER_CONSTRUCT', 'UNIT_BUILD', 'SELL', 'EXIT_CONTAINER', 'DOZER_CONSTRUCT_CANCEL', 'SET_RALLY_POINT', ...(thing.role === 'dozer' ? ['STOP'] : []), ...(seen.money < 4000 ? ['PLAYER_UPGRADE', 'OBJECT_UPGRADE'] : [])].includes(command))
    const button = buttons.map(button => ({ button, tries: (this.tried.get(button.window + button.command + button.upgrade + button.power) ?? 0) + dice() })).toSorted((a, b) => a.tries - b.tries)[0]?.button
    if (!button) return false
    const key = button.window + button.command + button.upgrade + button.power
    this.tried.set(key, (this.tried.get(key) ?? 0) + 1)
    return this.aim(button, seen, isDozer ? oneOf(seen.mine.filter(({ isBuilding }) => isBuilding)) : undefined) // And clear mines at home, not in the enemy's base.
  }

  private async sellAll(now: Look): Promise<void> {
    const building = now.mine.find(({ isBuilding, isReady, isSelectable, id }) => isBuilding && isReady && isSelectable && !this.isRefused(`sell ${id}`))
    if (building) {
      this.refuse(`sell ${building.id}`, 400)
      if (!(await this.select(building))) return
      const button = (await this.look()).buttons.find(({ command, isEnabled }) => command === 'SELL' && isEnabled)
      if (!button) return
      await this.use(button)
      await this.wait(4)
      if ((await this.look()).mine.find(({ id }) => id === building.id)?.isReady) this.fault('a building is not sold', building.name)
      else this.count('sell')
      return
    }
    const unit = now.mine.find(({ isBuilding, isInside, isIdle }) => !isBuilding && !isInside && isIdle)
    const foe = unit && this.nearestFoe(now, unit)
    if (unit && foe && (await this.select(unit))) {
      const at = await this.bring(foe.x, foe.y)
      if (at) await this.click(at.x, at.y)
    }
    await this.wait(30)
  }

  // A whole game.

  async play(): Promise<{ how: string; frame: number }> {
    const start = await this.look()
    const home = start.mine.find(({ role }) => role === 'center') ?? start.mine[0]!
    const foe = this.nearestFoe(start, home) ?? home
    const length = Math.max(1, distance(home, foe))
    this.say(`begins with ${start.mine.map(who).join(', ')}`)
    this.camp = await this.ask(({ from, x, y }) => eyes.reachable(from, x, y), { from: { x: home.x + 100, y: home.y }, x: home.x + ((foe.x - home.x) / length) * 260, y: home.y + ((foe.y - home.y) / length) * 260 })
    await this.ask(() => eyes.slowest(), null)
    await this.shot('start')
    let lastSaid = 0, lastUnit = 0, lastKept = 0
    let halfway = false, isOften = false
    const known = new Set<number>()
    for (;;) {
      const now = await this.look()
      // The end and the score may come while he looks elsewhere.
      if (!now.isInGame || now.isShell) return { how: (await this.shows('ScoreScreen.wnd:ButtonOk')) ? 'over' : 'left', frame: now.frame }
      if (now.hasWon || now.hasLost) return { how: now.hasWon ? 'won' : 'lost', frame: now.frame }
      if (now.frame > Number(options.frames)) return { how: 'too long', frame: now.frame }
      if (isRust && now.frame - lastKept > 200) {
        lastKept = now.frame
        await this.keep('running') // The page takes an engine that has stopped away, with all it knew.
      }
      for (const { id, name, role, isReady } of now.mine) {
        if (!isReady || known.has(id)) continue
        known.add(id)
        this.tellEarly(`has ${name} (${role})`)
      }
      if (now.frame - lastSaid > 1500) {
        lastSaid = now.frame
        const list = new Map<string, number>()
        for (const { role, isBuilding, isReady } of now.mine) {
          const what = isBuilding && !isReady ? `unfinished ${role}` : role
          list.set(what, (list.get(what) ?? 0) + 1)
        }
        this.say(`money ${now.money}, earned ${now.earned}, trained ${now.trained}, lost ${now.lost}, killed ${now.killed}, power ${now.power}, rank ${now.rank}, mine: ${[...list].map(([role, count]) => `${count} ${role}`).join(' ')}; enemies ${now.enemies.length}; orders and looks ${[...this.did.values()].reduce((a, b) => a + b, 0)}, pictures ${(await this.ask(() => eyes.waited(), null)).came}`)
        await this.tellGoals()
        if (options.peace) this.say(`harvesters: ${now.mine.filter(({ role }) => role === 'harvester').map(({ id }) => id).join(' ')}, earned ${now.earned}; ${await this.ask(() => eyes.harvesters(), null)}`)
        const still = now.mine.filter(({ id }) => !this.guards.has(id) && now.frame - (this.stood.get(id)?.frame ?? now.frame) > 1800)
        if (still.length > 0) this.say(`have something to do and have stood for a minute: ${still.map(({ id, name, x, y }) => `${name} ${id} at ${Math.round(x)},${Math.round(y)}`).join('; ')}`)
        await this.checkTexts()
        if (options.shots.split(',').includes('often')) {
          const toFoe = (it: Thing): number => Math.min(...now.enemies.map(foe => distance(foe, it)))
          const place = (isOften = !isOften) ? this.army(now).toSorted((a, b) => toFoe(a) - toFoe(b))[0] : undefined // whoever is in the fight
          await this.bring((place ?? home).x, (place ?? home).y)
          await this.shot('often')
        }
        if (!halfway && now.frame > 5000) {
          halfway = true
          await this.shot('middle')
          if (options.visit) await this.visit()
        }
      }
      if (options.away && now.frame > Number(options.away.split(',')[0]) && !this.did.has('away')) await this.goAway(Number(options.away.split(',')[1] ?? 5400), home)
      if (options.aim === 'wait') {
        await this.key('MSG_META_VIEW_LAST_RADAR_EVENT')
        await this.wait(200)
        continue
      }
      // With houses alone and nobody to send there is nothing to be won.
      if (now.mine.some(({ isBuilding, isSelectable }) => !isBuilding && isSelectable)) lastUnit = now.frame
      if (options.aim === 'lose' || now.frame - lastUnit > 3600) {
        await this.sellAll(now)
        continue
      }
      const acts = options.peace ? [this.build, this.train] : [this.build, ...(options.keen ? [this.train, this.train, this.defend] : []), this.train, this.fight, this.science, this.powers, this.seek, ...(dice() < 0.4 ? [this.explore] : [])]
      for (const act of acts) {
        await act.call(this, now)
        const { hasWon, hasLost, isInGame } = await this.look()
        if (hasWon || hasLost || !isInGame) break
      }
      await this.wait(10)
    }
  }

  /** Somebody else has his army meanwhile. He can look at it, and no order of his counts. */
  private async goAway(frames: number, home: Thing): Promise<void> {
    this.count('away')
    const tell = ({ frame, money, earned, mine, enemies }: Look): void => this.say(`${frame}: money ${money}, earned ${earned}, ${mine.length} of ours, ${enemies.length} of theirs`)
    const until = (await this.look()).frame + frames
    await this.bring(home.x, home.y)
    await this.shot('away')
    await this.ask(() => eyes.away(1), null)
    for (let now = await this.look(); now.isInGame && now.frame < until; now = await this.look()) {
      tell(now)
      await this.bring(home.x, home.y)
      await this.wait(600)
      await this.shot('away')
    }
    await this.ask(() => eyes.away(null), null)
    await this.wait(60)
    tell(await this.look())
    await this.shot('away')
  }

  async checkTexts(): Promise<void> {
    for (const text of await this.ask(() => eyes.brokenTexts(), null)) this.fault(`broken text ${text}`)
  }

  /** Everything that the menu of a running game offers. */
  private async visit(): Promise<void> {
    const frames = async (): Promise<number> => (await this.look()).frame
    // The description of a button comes and goes with the mouse.
    const layouts = (): Promise<string[]> => this.ask(() => eyes.layouts().filter(name => name !== 'ControlBarPopupDescription.wnd'), null)
    const { keyboard } = this.game.page
    const open = async (): Promise<void> => {
      await keyboard.press('Escape', { delay: 60 })
      await this.wait(20)
      if (!(await this.ask(() => eyes.window('QuitMenu.wnd:ButtonReturn'), null))) this.fault('Escape does not open the menu', (await layouts()).join(', '))
    }
    const before = (await layouts()).join(', ')

    await this.deselect()
    await open()
    const paused = await frames()
    await this.wait(30)
    if ((await frames()) !== paused) this.fault('the menu does not stop the game')
    await this.checkTexts()
    await this.shot('quit-menu')
    await this.press('QuitMenu.wnd:ButtonOptions', 20)
    await this.checkTexts()
    await this.shot('options')
    await this.press('OptionsMenu.wnd:ButtonAccept', 20)
    if (await this.ask(() => eyes.window('OptionsMenu.wnd:ButtonAccept'), null)) this.fault('the options do not close')
    if (!(await this.ask(() => eyes.window('QuitMenu.wnd:ButtonReturn'), null))) await open()
    await this.press('QuitMenu.wnd:ButtonReturn', 20)
    await this.wait(20)
    if ((await frames()) === paused) this.fault('the game does not go on behind the menu')
    if ((await layouts()).join(', ') !== before) this.fault('windows stay behind the menu', `${(await layouts()).join(', ')} and not ${before}`)

    // Saves, plays on, and loads what was saved.
    await open()
    await this.press('QuitMenu.wnd:ButtonSaveLoad', 20)
    await this.checkTexts()
    await this.choose('PopupSaveLoad.wnd:ListboxGames', 0, false)
    await this.press('PopupSaveLoad.wnd:ButtonSave', 20)
    await this.shot('save')
    for (const button of ['PopupSaveLoad.wnd:ButtonSaveDescConfirm', 'PopupSaveLoad.wnd:ButtonOverwriteConfirm']) {
      if (await this.ask(name => eyes.window(name), button)) await this.press(button, 20)
    }
    if (await this.ask(() => eyes.window('MessageBox.wnd:ButtonOk'), null)) await this.press('MessageBox.wnd:ButtonOk', 20)
    if (await this.ask(() => eyes.window('PopupSaveLoad.wnd:ButtonBack'), null)) await this.press('PopupSaveLoad.wnd:ButtonBack', 20)
    if (await this.ask(() => eyes.window('QuitMenu.wnd:ButtonReturn'), null)) await this.press('QuitMenu.wnd:ButtonReturn', 20)
    const saved = await this.look()
    this.say(`saved: ${saved.mine.length} of ours, ${saved.enemies.length} of theirs, money ${saved.money}`)
    await this.wait(300)
    await this.load('PopupSaveLoad.wnd', open, saved)
    this.count('visit')
  }

  private async load(layout: string, open: () => Promise<void>, saved: Look): Promise<void> {
    await open()
    await this.press('QuitMenu.wnd:ButtonSaveLoad', 20)
    await this.choose(`${layout}:ListboxGames`, 1, false)
    await this.press(`${layout}:ButtonLoad`, 10)
    if (await this.ask(name => eyes.window(name), `${layout}:ButtonLoadConfirm`)) await this.press(`${layout}:ButtonLoadConfirm`, 10)
    for (let tries = 0; tries < 300; tries++) {
      const seen = await this.look()
      if (seen.isInGame && !seen.isLoading && !seen.isPaused && seen.mine.length > 0 && seen.frame >= saved.frame && seen.frame < saved.frame + 200) {
        this.say(`loaded: ${seen.mine.length} of ours, ${seen.enemies.length} of theirs, money ${seen.money}, frame ${seen.frame}`)
        if (Math.abs(seen.mine.length - saved.mine.length) > 2) this.fault('what was loaded is not what was saved', `${seen.mine.length} and not ${saved.mine.length}`)
        await this.shot('loaded')
        return
      }
      await this.wait(2, 50)
    }
    this.fault('a saved game does not load')
    if (options.keep) {
      const file = await this.ask(() => {
        const bytes = [...Engine.XferDisk.files.keys()].filter(name => /\.sav$/i.test(name)).map(name => Engine.XferDisk.files.get(name)!).at(-1)
        let text = ''
        for (let at = 0; bytes && at < bytes.length; at += 0x8000) text += String.fromCharCode(...bytes.subarray(at, at + 0x8000))
        return btoa(text)
      }, null)
      writeFileSync(join(options.out, `${this.name}-does-not-load.sav`), Buffer.from(file, 'base64'))
    }
  }

  /** From the last frame through the score screen to the menu. */
  async leave(how: string): Promise<void> {
    if (how !== 'too long') await this.shot(how)
    // Whoever is beaten while others fight on sees the whole map from then on, and his score when it is over or when he goes.
    if (how === 'too long' || (how === 'lost' && !(await this.lookOn()))) {
      await this.game.page.keyboard.press('Escape', { delay: 60 })
      await this.wait(20)
      // Nobody saves in a room.
      await this.press(`${MENU}:ButtonExit`, 20)
      if (await this.ask(() => eyes.window('QuitMessageBox.wnd:ButtonYes'), null)) await this.press('QuitMessageBox.wnd:ButtonYes', 20)
    }
    for (let tries = 0; !(await this.ask(() => eyes.window('ScoreScreen.wnd:ButtonOk'), null)); tries++) {
      if (tries > 200) {
        this.fault('the score screen does not come', (await this.ask(() => eyes.layouts(), null)).join(', '))
        throw new Error('the score screen does not come')
      }
      await this.wait(10)
    }
    await this.wait(60)
    await this.checkTexts()
    await this.shot('score')
    await this.press('ScoreScreen.wnd:ButtonOk', 60)
    this.say(`the longest steps of the logic: ${await this.ask(() => eyes.slowest(), null)}`)
    const size = { ...(await this.game.memory()), ...(await this.ask(() => eyes.size(), null)) }
    this.say(`${how}. ${Object.entries(size).map(([name, value]) => `${name} ${value}`).join(', ')}. Windows: ${(await this.ask(() => eyes.layouts(), null)).join(', ')}. Copies: ${await this.ask(() => eyes.copies(), null)}`)
  }

  /** Whether the score screen has come. With --on he looks at the fights until somebody has won. */
  private async lookOn(): Promise<boolean> {
    const isOver = (): Promise<boolean> => this.shows('ScoreScreen.wnd:ButtonOk')
    for (let tries = 0; tries < 60; tries++) {
      if (await isOver()) return true
      await this.wait(10)
    }
    for (let saidAt = -Infinity, shown = 0; options.on && this.frame < Number(options.frames); ) {
      await this.ask(look => (0, eval)(`(${look})`)(Engine) as boolean, String(lookAtFight))
      await this.wait(300)
      if (await isOver()) return true
      if ((await this.look()).frame - saidAt < 5400) continue
      saidAt = this.frame
      this.say(`looks on: ${await this.ask(() => eyes.standing(), null)}`)
      if (shown++ % 2 === 0 && shown < 12) await this.shot('on')
    }
    return false
  }

  /** Presses a button of the main menu until `window` is there: while the menu slides in, the original does not take a click. */
  private async enter(button: string, window: string): Promise<void> {
    for (let tries = 0; tries < 5 && !(await this.shows(window)); tries++) {
      if (await this.shows(button)) await this.press(button, 20)
      await this.wait(10, 1500)
    }
  }

  shows(name: string): Promise<boolean> {
    return this.ask(name => eyes.window(name) !== null, name)
  }

  async openMenu(): Promise<void> {
    await this.game.page.keyboard.press('Escape', { delay: 60 })
    await this.wait(10, 1500)
  }

  /** Each way to select, order, look and cancel, once, with a look at what came of it. */
  async drill(army: number): Promise<void> {
    await (options.match ? this.untilPlaying(5) : this.begin(army))
    const { keyboard, mouse } = this.game.page
    const start = await this.look()
    const home = start.mine.find(({ role }) => role === 'center')!
    this.camp = await this.ask(({ from, x, y }) => eyes.reachable(from, x, y), { from: { x: home.x + 100, y: home.y }, x: home.x + 200, y: home.y - 150 })
    const units = async (): Promise<Thing[]> => (await this.look()).mine.filter(({ role, isInside, isSelectable }) => role === 'fighter' && !isInside && isSelectable) // Who sits in a Stinger Site is nobody's to choose.
    const selected = async (): Promise<Thing[]> => (await this.look()).mine.filter(({ isSelected }) => isSelected)
    const pixel = (of: { x: number; y: number; z: number }): Promise<ReturnType<Eyes['project']>> => this.ask(({ x, y, z }) => eyes.project(x, y, z + 5), of)
    const buttonOf = async (command: string): Promise<Button | undefined> => (await this.look()).buttons.find(button => button.row === 'bar' && button.command === command && button.isEnabled)
    const step = async (name: string, act: () => Promise<void>): Promise<void> => {
      const before = this.faults.size
      try {
        await act()
        if (this.faults.size > before) await this.shot('fault')
        this.say(`did: ${name}`)
      } catch (error) {
        if (error instanceof OutOfTime) throw error
        await this.game.check()
        this.fault(`${name}: ${(error as Error).message}`)
      }
      await this.cancel()
      await this.deselect()
    }
    const expect = (holds: boolean, what: string): void => {
      if (!holds) this.fault(what)
    }

    // A base with something of everything.
    for (let tries = 0; tries < 400; tries++) {
      const now = await this.look()
      const has = (role: Role): boolean => now.mine.some(thing => thing.role === role && thing.isReady)
      if (has('barracks') && has('factory') && now.mine.filter(({ role }) => role === 'fighter').length >= 8) break
      if (!(await this.build(now)) && !(await this.train(now))) await this.wait(40)
    }
    await this.wait(300)
    await this.checkTexts()

    await step('a frame around units selects them', async () => {
      const one = (await units()).find(({ isIdle }) => isIdle)
      if (!one || !(await this.bring(one.x, one.y))) return
      const inPicture: { x: number; y: number; id: number; name: string }[] = []
      for (const unit of await units()) {
        const at = await pixel(unit)
        if (at.isInside && at.isFree && at.y < FLOOR - 20 && unit.isSelectable && unit.isIdle) inPicture.push({ ...at, id: unit.id, name: unit.name })
      }
      if (inPicture.length === 0) return
      const xs = inPicture.map(({ x }) => x), ys = inPicture.map(({ y }) => y)
      await this.pull(Math.max(2, Math.min(...xs) - 25), Math.max(2, Math.min(...ys) - 25), Math.min(width - 3, Math.max(...xs) + 25), Math.min(FLOOR - 12, Math.max(...ys) + 25))
      const now = await selected()
      const left = inPicture.filter(({ id }) => !now.some(other => other.id === id))
      expect(left.length === 0, `a frame around ${inPicture.length} units leaves out ${left.map(({ name }) => name).join(', ')}`)
      await this.shot('selected')
    })
    await step('a double click selects all of a kind', async () => {
      const all = await units()
      const one = all.find(({ name, isIdle }) => isIdle && all.filter(other => other.name === name).length > 1)
      if (!one) return
      await this.bring(one.x, one.y)
      const at = await pixel(one)
      await this.click(at.x, at.y, { double: true })
      const now = await selected()
      expect(now.length > 1 && now.every(({ name }) => name === one.name), `a double click selects ${now.length} of ${new Set(now.map(({ name }) => name)).size} kinds`)
    })
    await step('Shift adds and takes away', async () => {
      const [one] = await units()
      if (!(await this.select(one!))) return
      const other = await (async () => {
        for (const unit of await units()) {
          const at = await pixel(unit)
          if (unit.id !== one!.id && at.isInside && at.isFree && at.y < FLOOR - 20 && (await this.ask(({ x, y }) => eyes.pick(x, y), at)) === unit.id) return { unit, at }
        }
        return null
      })()
      if (!other) return
      await keyboard.down('Shift')
      await this.wait()
      await this.click(other.at.x, other.at.y)
      const more = (await selected()).length
      await this.click(other.at.x, other.at.y)
      const less = (await selected()).length
      await keyboard.up('Shift')
      await this.wait()
      expect(more >= 2, `with Shift a second unit is not added: ${one!.name}, ${other.unit.name} at ${other.at.x},${other.at.y}`)
      expect(less < more, `with Shift a unit is not taken away: ${less} of ${more}`)
    })
    await step('groups', async () => {
      await this.key('MSG_META_SELECT_ALL')
      await this.key('MSG_META_SELECT_ALL')
      const all = (await selected()).length
      await this.key('MSG_META_CREATE_TEAM3')
      await this.deselect()
      expect((await selected()).length === 0, 'a right click does not let go of the selection')
      await this.key('MSG_META_SELECT_TEAM3')
      expect((await selected()).length === all, `the group has ${(await selected()).length} of ${all}`)
      await this.key('MSG_META_SELECT_TEAM3')
      await this.key('MSG_META_SELECT_TEAM3')
      const [one] = await selected()
      expect(!one || (await pixel(one)).isInside || (await selected()).length > 1, 'the camera does not go to the group')
    })
    await step('keys of the camera', async () => {
      await this.key('MSG_META_VIEW_COMMAND_CENTER')
      await this.wait(10)
      expect(distance((await this.look()).camera, home) < 300, 'the key for the command center does not go there')
      await this.key('MSG_META_SAVE_VIEW1')
      const saved = (await this.look()).camera
      await keyboard.down('ArrowLeft')
      await this.wait(20)
      await keyboard.up('ArrowLeft')
      await this.wait(4)
      expect(distance((await this.look()).camera, saved) > 50, 'the arrow keys do not scroll')
      await this.key('MSG_META_VIEW_VIEW1')
      await this.wait(4)
      expect(distance((await this.look()).camera, saved) < 20, 'a view that was saved does not come back')
      await this.move(width / 2, height / 3)
      await mouse.wheel(0, -300)
      await this.wait(20)
      const near = (await this.look()).camera.zoom
      await mouse.wheel(0, 300)
      await this.wait(20)
      expect((await this.look()).camera.zoom > near, 'the wheel does not zoom')
      await this.key('MSG_META_BEGIN_CAMERA_ROTATE_LEFT')
      await this.wait(10)
      await this.key('MSG_META_CAMERA_RESET')
      await this.wait(30)
      expect(Math.abs((await this.look()).camera.angle) < 0.1, 'the camera does not turn back')
      const before = (await this.look()).camera
      await this.pull(width / 2, height / 2, width / 2 + 120, height / 2, 'right', 20)
      expect(distance((await this.look()).camera, before) > 20, 'the right button does not scroll')
      await this.key('MSG_META_VIEW_LAST_RADAR_EVENT')
      await this.key('MSG_META_VIEW_COMMAND_CENTER')
      await this.wait(10)
    })
    await step('the control bar goes and comes', async () => {
      const at = await this.ask(() => eyes.window('ControlBar.wnd:ButtonLarge'), null)
      await this.press('ControlBar.wnd:ButtonLarge', 40)
      const lower = await this.ask(() => eyes.window('ControlBar.wnd:ButtonLarge'), null)
      expect(lower !== null && at !== null && lower.y > at.y, 'the control bar does not go down')
      await this.shot('low')
      await this.press('ControlBar.wnd:ButtonLarge', 40)
      expect((await this.ask(() => eyes.window('ControlBar.wnd:ButtonLarge'), null))?.y === at?.y, 'the control bar does not come up again')
    })
    await step('orders for units', async () => {
      const one = (await units()).find(({ isInfantry }) => isInfantry) ?? (await units())[0]!
      if (!(await this.select(one))) return
      const at = await this.ask(from => eyes.ground(from), one)
      const order = async (what: string, act: () => Promise<void>): Promise<void> => {
        await act()
        await this.wait(ANSWER)
        const now = (await this.look()).mine.find(({ id }) => id === one.id)
        expect(!now || !now.isIdle, `${what} does nothing`)
        await this.key('MSG_META_STOP')
        await this.wait(ANSWER + 2)
        const stopped = (await this.look()).mine.find(({ id }) => id === one.id)
        expect(!stopped || stopped.isIdle, `${what}: the key to stop does not stop him`)
      }
      if (!at) return
      await order('a click on the ground', () => this.click(at.x, at.y))
      await order('Control and a click', async () => {
        await keyboard.down('Control')
        await this.wait()
        await this.click(at.x, at.y)
        await keyboard.up('Control')
      })
      await keyboard.down('Alt')
      await this.wait()
      await this.click(at.x, at.y)
      await this.click(at.x + 40, at.y)
      await this.click(at.x + 40, at.y - 40)
      await this.shot('waypoints')
      await keyboard.up('Alt')
      await order('a way with three points', () => this.wait(2))
      await order('to guard', async () => {
        const button = await buttonOf('GUARD')
        if (!button) return void this.key('MSG_META_SCATTER')
        await this.use(button)
        await this.click(at.x, at.y)
      })
      await this.key('MSG_META_SCATTER')
      await this.key('MSG_META_CREATE_FORMATION')
      await this.key('MSG_META_ALL_CHEER')
      await this.key('MSG_META_FOLLOW')
      await this.key('MSG_META_SELECT_MATCHING_UNITS')
      await this.key('MSG_META_SELECT_NEXT_UNIT')
      await this.key('MSG_META_SELECT_PREV_UNIT')
      await this.key('MSG_META_SELECT_NEXT_WORKER')
      await this.key('MSG_META_SELECT_HERO')
    })
    await step('the other way to use the mouse', async () => {
      const set = async (): Promise<void> => {
        await this.openMenu()
        await this.press(`${MENU}:ButtonOptions`, 20)
        await this.press('OptionsMenu.wnd:CheckAlternateMouse', 10)
        await this.press('OptionsMenu.wnd:ButtonAccept', 20)
        await this.press(`${MENU}:ButtonReturn`, 30)
      }
      await set()
      const one = (await units())[0]!
      if (await this.select(one)) {
        const at = await this.ask(from => eyes.ground(from), one)
        if (at) {
          await this.click(at.x, at.y, { button: 'right' })
          await this.wait(4)
          const now = (await this.look()).mine.find(({ id }) => id === one.id)
          expect(!now || (!now.isIdle && now.isSelected), 'with the other mouse a right click does not send him')
          await this.click(at.x, at.y)
          await this.wait(4)
          expect((await selected()).length === 0, 'with the other mouse a left click on the ground does not let go of him')
        }
      }
      await set()
    })
    await step('into a building and out again', async () => {
      for (const one of (await units()).filter(({ isInfantry }) => isInfantry).slice(0, 4)) {
        const doors = await this.ask(id => eyes.doors(id), one.id)
        const door = doors.find(({ isMine }) => !isMine) ?? doors[0]
        if (!door || !(await this.select(one))) continue
        const at = await this.bring(door.x, door.y, door.z + 8)
        if (!at) continue
        await this.click(at.x, at.y)
        for (let tries = 0; tries < 60 && !(await this.look()).mine.find(({ id }) => id === one.id)?.isInside; tries++) await this.wait(30)
        const now = await this.look()
        if (!now.mine.find(({ id }) => id === one.id)?.isInside) return this.fault('he does not go in', `${one.name} into ${door.name}`)
        const house = now.mine.find(({ id }) => id === door.id)
        if (!house) return this.fault('a house with somebody inside is not ours', door.name)
        if (!(await this.select(house))) return this.fault('a house with somebody inside cannot be selected', door.name)
        await this.checkTexts()
        await this.shot('garrison')
        const out = (await buttonOf('EXIT_CONTAINER')) ?? (await buttonOf('EVACUATE'))
        if (!out) return this.fault('a house with somebody inside has no button to let him out', (await this.look()).buttons.map(({ command }) => command).join(' '))
        await this.use(out)
        await this.wait(60)
        expect(!(await this.look()).mine.find(({ id }) => id === one.id)?.isInside, 'the button to let him out does nothing')
        return
      }
    })
    await step('what is made can be taken back', async () => {
      const maker = (await this.look()).mine.find(({ role, isReady, queue }) => role === 'barracks' && isReady && queue === 0)
      if (!maker || !(await this.select(maker))) return
      const before = await this.look()
      const button = before.buttons.find(({ command, isEnabled }) => command === 'UNIT_BUILD' && isEnabled)
      if (!button) return
      for (let n = 0; n < 4; n++) await this.use(button)
      const full = await this.look()
      expect((full.mine.find(({ id }) => id === maker.id)?.queue ?? 0) >= 3, 'four clicks do not queue four')
      expect(full.money < before.money, 'what is queued costs nothing')
      await this.shot('queue')
      for (let n = 0; n < 4 && (await this.shows('ControlBar.wnd:ButtonQueue01')) && ((await this.look()).mine.find(({ id }) => id === maker.id)?.queue ?? 0) > 0; n++) await this.press('ControlBar.wnd:ButtonQueue01', 6)
      const empty = await this.look()
      expect((empty.mine.find(({ id }) => id === maker.id)?.queue ?? 0) === 0, 'the queue does not become empty')
      expect(empty.money > full.money, 'what is taken back gives no money')
    })
    await step('a building is begun, turned, taken back, and another one sold', async () => {
      const dozer = (await this.look()).mine.find(({ role, isInside }) => role === 'dozer' && !isInside)
      if (!dozer || !(await this.select(dozer))) return
      const before = await this.look()
      const button = before.buttons.filter(({ command, isEnabled, role, cost }) => command === 'DOZER_CONSTRUCT' && isEnabled && role !== 'supply' && cost < before.money).toSorted((a, b) => b.cost - a.cost)[0]
      if (!button) return
      const site = await this.ask(({ id, thing, near }) => eyes.site(id, thing, near.x, near.y), { id: dozer.id, thing: button.thing, near: this.camp })
      if (!site) return
      await this.use(button)
      const at = await this.bring(site.x, site.y)
      if (!at) return
      await this.pull(at.x, at.y, at.x + 30, at.y + 30)
      await this.wait(10)
      const begun = (await this.look()).mine.find(({ name, isReady, id }) => name === button.thing && !isReady && !before.mine.some(other => other.id === id))
      if (!begun) return this.say(`a building that is turned was not begun: ${await this.ask(() => eyes.message(), null)}`)
      const paid = (await this.look()).money
      if (!(await this.select(begun))) return this.fault('a building that is begun cannot be selected')
      await this.shot('begun')
      await this.press('ControlBar.wnd:ButtonCancelConstruction', 10)
      const after = await this.look()
      expect(!after.mine.some(({ id }) => id === begun.id), 'a building that is begun is not taken back')
      expect(after.money > paid, 'a building that is taken back gives no money')
    })
    await step('sounds', async () => {
      const { page } = this.game
      await page.evaluate(() => {
        const { context, output } = (window as unknown as { miles: { context: AudioContext; output: AudioNode } }).miles
        const analyser = context.createAnalyser()
        output.connect(analyser)
        Object.assign(window, { analyser })
      })
      /** How loud the next second is, from 0 to 1, and what the engine began in it. */
      const listen = async (act: () => Promise<unknown>): Promise<{ loud: number; began: string[] }> => {
        await this.ask(() => eyes.sounds(), null)
        await act()
        let loud = 0
        for (let n = 0; n < 12; n++) {
          await this.wait(3, 80)
          loud = Math.max(loud, await page.evaluate(() => {
            const analyser = (window as unknown as { analyser: AnalyserNode }).analyser
            const wave = new Float32Array(analyser.fftSize)
            analyser.getFloatTimeDomainData(wave)
            return wave.reduce((most, value) => Math.max(most, Math.abs(value)), 0)
          }))
        }
        return { loud, began: await this.ask(() => eyes.sounds(), null) }
      }
      const streams = await this.ask(() => eyes.streams(), null)
      const quiet = await listen(() => this.wait(2))
      this.say(`plays: ${streams.join(', ')}; loudness ${quiet.loud.toFixed(3)}`)
      expect(streams.length > 0, 'there is no music')
      expect(quiet.loud > 0.001, 'nothing is to be heard')
      const [one] = await units()
      await this.deselect()
      const hear = async (what: string, act: () => Promise<unknown>): Promise<void> => {
        const { loud, began } = await listen(act)
        this.say(`${what}: ${began.join(', ')}; loudness ${loud.toFixed(3)}`)
        expect(began.length > 0, `${what} is not heard`)
      }
      const at = one && (await this.bring(one.x, one.y, one.z + 5))
      if (one && at) {
        await hear('a unit that is selected', () => this.select(one))
        const ground = await this.ask(from => eyes.ground(from), one)
        if (ground) await hear('a unit that is sent away', () => this.click(ground.x, ground.y))
      }
      const dozer = (await this.look()).mine.find(({ role, isInside }) => role === 'dozer' && !isInside)
      if (dozer && (await this.select(dozer))) {
        const button = await buttonOf('DOZER_CONSTRUCT')
        if (button) await hear('a button of the control bar', () => this.click(button.x, button.y))
      }
      await this.cancel()
      await hear('the button of the generals', () => this.press('ControlBar.wnd:ButtonGeneral'))
      await this.press('GeneralsExpPoints.wnd:ButtonExit', 20)
    })
    await step('texts at the mouse', async () => {
      const center = (await this.look()).mine.find(({ role }) => role === 'center')!
      if (!(await this.select(center))) return
      for (const { x, y, command } of (await this.look()).buttons) {
        await this.move(x, y)
        await this.wait(10, 1200)
        const { description, text } = await this.ask(() => eyes.tooltip(), null)
        expect(description !== '' || text !== '', `no description for ${command}`)
        await this.checkTexts()
      }
      await this.shot('description')
      const at = await this.bring(center.x, center.y, center.z + 10)
      if (at) {
        await this.move(at.x, at.y)
        await this.wait(10, 1500)
        expect((await this.ask(() => eyes.tooltip(), null)).text !== '', 'no name at the mouse over a building')
        await this.shot('name')
      }
    })
    await this.sellAll({ ...(await this.look()), mine: (await this.look()).mine.filter(({ role }) => role === 'defense' || role === 'power' || role === 'barracks') })
    this.say(`${(await this.ask(() => eyes.layouts(), null)).join(', ')}`)
    await this.openMenu()
    await this.press(`${MENU}:ButtonExit`, 10)
    await this.press('QuitMessageBox.wnd:ButtonYes', 10)
    await this.leave('left')
  }

  /** Every science and every special power. */
  async unleash(army: number): Promise<void> {
    await this.begin(army)
    await this.ask(() => eyes.indulge(), null)
    const start = await this.look()
    const home = start.mine.find(({ role }) => role === 'center')!
    this.camp = await this.ask(({ from, x, y }) => eyes.reachable(from, x, y), { from: { x: home.x + 100, y: home.y }, x: home.x + 200, y: home.y - 150 })
    for (let tries = 0; tries < 40 && (await this.science(await this.look())); tries++);
    await this.shot('sciences')
    for (let tries = 0; tries < 500; tries++) {
      const now = await this.look()
      const has = (role: Role): boolean => now.mine.some(thing => thing.role === role && thing.isReady)
      if (now.power >= 0 && has('superweapon') && has('tech') && now.mine.filter(({ role }) => role === 'fighter').length > 6) break
      if (!(await this.build(now)) && !(await this.train(now))) await this.wait(60)
    }
    const used = new Map<string, number>()
    const where = await this.look()
    this.say(`power ${where.power}, powers at the edge: ${where.buttons.filter(({ row }) => row === 'shortcut').map(({ power, command, isEnabled, isCharged }) => `${power || command}${isEnabled ? '' : ' disabled'}${isCharged ? '' : ' not ready'}`).join(', ')}`)
    for (let round = 0, charged = 0; round < 60; round++) {
      let now = await this.look()
      const isAnyReady = now.buttons.some(({ row, isEnabled, isCharged, power }) => row === 'shortcut' && isEnabled && isCharged && (used.get(power) ?? 0) <= charged - 1)
      if (!isAnyReady && charged < 2) {
        // Seldom: with ?rust it hands all over anew, and whoever was on his way then does not know it any more.
        charged++
        await this.ask(() => eyes.charge(), null)
        await this.wait(3)
        now = await this.look()
      }
      if (!now.isInGame || now.hasWon || now.hasLost) break
      const next = now.buttons.filter(({ row, isEnabled, isCharged, power }) => row === 'shortcut' && isEnabled && isCharged && (used.get(power) ?? 0) < 2).toSorted((a, b) => (used.get(a.power) ?? 0) - (used.get(b.power) ?? 0))[0]
      if (next) {
        used.set(next.power, (used.get(next.power) ?? 0) + 1)
        await this.aim(next, now, this.nearestFoe(now, home))
        await this.wait(150)
        await this.shot('power')
        await this.wait(750) // Until the planes have come and gone.
        await this.checkTexts()
        continue
      }
      if (!(await this.explore())) await this.wait(60)
    }
    this.say(`used: ${[...used].map(([power, times]) => `${times} ${power}`).join(', ')}`)
    await this.tellWhatHeHad()
    const end = await this.look()
    const how = end.hasWon ? 'won' : end.hasLost ? 'lost' : end.isInGame ? 'left' : 'over' // A computer that is hit by all of them may be gone by now, and the score is there.
    if (how === 'left') {
      await this.openMenu()
      await this.press('QuitMenu.wnd:ButtonExit', 10)
      await this.press('QuitMessageBox.wnd:ButtonYes', 10)
    }
    await this.leave(how)
  }

  /** Each building, unit and upgrade that an army has a button for, once. */
  async everything(army: number, game: number): Promise<void> {
    await this.begin(army, game)
    await this.ask(() => eyes.indulge(), null)
    const home = (await this.look()).mine.find(({ role }) => role === 'center')!
    this.camp = await this.ask(({ from, x, y }) => eyes.reachable(from, x, y), { from: { x: home.x + 100, y: home.y }, x: home.x + 200, y: home.y - 150 })
    for (let tries = 0; tries < 40 && (await this.science(await this.look())); tries++);
    const came = new Set<string>(), asked = new Map<string, { times: number; frame: number; why: string }>()
    let last = this.frame
    for (;;) {
      const now = await this.look()
      if (!now.isInGame || now.hasWon || now.hasLost) break
      if (now.money < 20000) await this.ask(() => eyes.indulge(), null)
      const wishes = await this.ask(() => eyes.wishes(), null), known = (wish: (typeof wishes)[number]): string => wish.thing || wish.upgrade
      for (const wish of wishes.filter(({ isDone }) => isDone)) {
        if (came.has(known(wish))) continue
        came.add(known(wish))
        last = now.frame
      }
      for (const wish of wishes) if (!asked.has(known(wish))) asked.set(known(wish), { times: 0, frame: -9000, why: 'nobody has pressed its button' })
      if (now.frame - last > 7200 || [...asked.keys()].every(name => came.has(name))) break
      if (now.power < 0 && (await this.build(now))) continue
      const free = (id: number): Thing | undefined => now.mine.find(it => it.id === id && it.isReady && !it.isInside && (it.role === 'dozer' ? it.isIdle : it.queue < 2))
      const wanted = (wish: (typeof wishes)[number]): boolean => (wish.command === 'UNIT_BUILD' && now.mine.some(({ name, role }) => name === wish.thing && role === 'dozer') && now.mine.filter(({ role }) => role === 'dozer').length < 4) || !came.has(known(wish))
      const next = wishes.filter(wish => wanted(wish) && free(wish.maker) && now.frame - asked.get(known(wish))!.frame > 1200).toSorted((a, b) => asked.get(known(a))!.times - asked.get(known(b))!.times)[0]
      if (!next) {
        await this.wait(30)
        continue
      }
      const maker = free(next.maker)!, note = asked.get(known(next))!
      note.times++
      note.frame = now.frame
      if (!(await this.select(maker))) continue
      const seen = await this.look()
      const button = seen.buttons.find(({ row, command, thing, upgrade }) => row === 'bar' && command === next.command && (next.thing ? thing === next.thing : upgrade === next.upgrade))
      if (!button?.isEnabled) {
        note.why = button ? 'its button is grey' : 'there is no button'
        continue
      }
      if (next.command === 'DOZER_CONSTRUCT') {
        const near = button.role === 'supply' ? ((await this.ask(({ x, y }) => eyes.supplies(x, y), home))[0] ?? home) : home
        note.why = (await this.place(maker, button, near)) ? 'it was begun and is not there' : 'it was not begun'
        continue
      }
      await this.use(button)
      await this.wait(4)
      const after = await this.look()
      note.why = `ordered, and it is not there: money ${seen.money} before and ${after.money} behind it, ${after.mine.find(({ id }) => id === maker.id)?.queue} in the queue of ${maker.name}`
    }
    const end = await this.look()
    this.say(`${came.size} of ${asked.size} came`)
    for (const [name, { times, why }] of asked) if (!came.has(name)) this.fault(`does not come: ${name}`, `${why}, tried ${times} times`)
    await this.tellWhatHeHad()
    await this.keep('everything', end.hasWon || end.hasLost)
    if (end.hasWon || end.hasLost) return this.leave(end.hasWon ? 'won' : 'lost')
    await this.openMenu()
    await this.press('QuitMenu.wnd:ButtonExit', 10)
    await this.press('QuitMessageBox.wnd:ButtonYes', 10)
    await this.leave('left')
  }

  /** Everything around the games, twice, so that what is left of the first is seen in the second. */
  async tour(army: number): Promise<void> {
    for (let round = 0; round < 2; round++) {
      await this.begin(army)
      const start = await this.look()
      await this.wait(200)

      await this.press('ControlBar.wnd:PopupCommunicator', 20)
      await this.wait(10, 1000)
      await this.checkTexts()
      await this.shot('reports')
      if (!(await this.shows('Diplomacy.wnd:ButtonHide'))) this.fault('the reports of the players do not open', (await this.ask(() => eyes.layouts(), null)).join(', '))
      else await this.press('Diplomacy.wnd:ButtonHide', 20)
      await this.wait(10, 1000)
      if (await this.shows('Diplomacy.wnd:ButtonHide')) this.fault('the reports of the players do not close')

      await this.openMenu()
      await this.press('QuitMenu.wnd:ButtonRestart', 10)
      await this.press('MessageBox.wnd:ButtonYes', 0)
      await this.wait(3)
      await this.untilPlaying()
      const again = await this.look()
      this.say(`restarted: ${again.mine.length} of ours, money ${again.money}, before ${start.mine.length} and ${start.money}`)
      if (again.money !== start.money || again.mine.length !== start.mine.length) this.fault('a game that is restarted is not as it was at first')
      await this.wait(300)

      await this.openMenu()
      await this.press('QuitMenu.wnd:ButtonSaveLoad', 20)
      await this.choose('PopupSaveLoad.wnd:ListboxGames', 0, false)
      await this.press('PopupSaveLoad.wnd:ButtonSave', 10)
      await this.press('PopupSaveLoad.wnd:ButtonSaveDescConfirm', 10)
      await this.wait(10, 1000)
      for (const button of ['MessageBox.wnd:ButtonOk', 'PopupSaveLoad.wnd:ButtonBack']) if (await this.shows(button)) await this.press(button, 10)
      const saved = await this.look()
      if (!(await this.shows('QuitMenu.wnd:ButtonExit'))) await this.openMenu()
      await this.press('QuitMenu.wnd:ButtonExit', 10)
      await this.press('QuitMessageBox.wnd:ButtonYes', 10)
      await this.leave('left')

      // Back to the main menu, and through it.
      await this.press('SkirmishGameOptionsMenu.wnd:ButtonBack', 20)
      await this.press('MainMenu.wnd:ButtonOptions', 20)
      await this.checkTexts()
      const size = await this.choose('OptionsMenu.wnd:ComboBoxResolution', round === 0 ? 2 : 1) // The first row is the size of the window.
      await this.press('OptionsMenu.wnd:ButtonAccept', 20)
      await this.wait(10, 1000)
      ;[width, height] = await this.ask(() => eyes.picture(), null)
      if (await this.shows('MessageBox.wnd:ButtonOk')) await this.press('MessageBox.wnd:ButtonOk', 20)
      FLOOR = Math.round(height * 0.74)
      this.say(`chose ${size}, the picture has ${width}x${height}`)
      if (!size.includes(String(width))) this.fault('the resolution that was chosen does not come')
      await this.wait(10, 2000)
      await this.enter('MainMenu.wnd:ButtonLoadReplay', 'MainMenu.wnd:ButtonLoadGame')
      await this.enter('MainMenu.wnd:ButtonLoadGame', 'SaveLoad.wnd:ListboxGames')
      await this.checkTexts()
      await this.choose('SaveLoad.wnd:ListboxGames', 0, false)
      await this.shot('load')
      await this.press('SaveLoad.wnd:ButtonLoad', 0)
      await this.wait(3)
      await this.untilPlaying(saved.frame)
      const loaded = await this.look()
      this.say(`loaded: ${loaded.mine.length} of ours, money ${loaded.money}, saved ${saved.mine.length} and ${saved.money}`)
      if (loaded.money !== saved.money || loaded.mine.length !== saved.mine.length) this.fault('what the main menu loads is not what was saved')
      await this.wait(300)
      await this.openMenu()
      await this.press('QuitMenu.wnd:ButtonExit', 10)
      await this.press('QuitMessageBox.wnd:ButtonYes', 10)
      await this.leave('left')
      this.say(`behind the loaded game: ${(await this.ask(() => eyes.layouts(), null)).join(', ')}`)

      if (await this.shows('SaveLoad.wnd:ButtonBack')) await this.press('SaveLoad.wnd:ButtonBack', 20)
      if (await this.shows('SkirmishGameOptionsMenu.wnd:ButtonBack')) await this.press('SkirmishGameOptionsMenu.wnd:ButtonBack', 20)
      await this.enter('MainMenu.wnd:ButtonLoadReplay', 'MainMenu.wnd:ButtonReplay')
      await this.enter('MainMenu.wnd:ButtonReplay', 'ReplayMenu.wnd:ListboxReplayFiles')
      await this.checkTexts()
      this.say(`recordings: ${(await this.ask(name => eyes.rows(name), 'ReplayMenu.wnd:ListboxReplayFiles')).length}`)
      await this.choose('ReplayMenu.wnd:ListboxReplayFiles', 0, false)
      await this.shot('recordings')
      await this.press('ReplayMenu.wnd:ButtonLoadReplay', 0)
      await this.wait(3)
      await this.untilPlaying(0, true)
      await this.wait(200)
      await this.checkTexts()
      await this.shot('recording')
      await this.openMenu()
      await this.press('QuitNoSave.wnd:ButtonExit', 10)
      await this.press('QuitMessageBox.wnd:ButtonYes', 10)
      await this.wait(10, 3000)
      this.say(`behind the recording: ${(await this.ask(() => eyes.layouts(), null)).join(', ')}`)
      if (await this.shows('ScoreScreen.wnd:ButtonOk')) await this.press('ScoreScreen.wnd:ButtonOk', 20)
      if (await this.shows('ReplayMenu.wnd:ButtonBack')) await this.press('ReplayMenu.wnd:ButtonBack', 20)
      if (await this.shows('MainMenu.wnd:ButtonLoadReplayBack')) await this.press('MainMenu.wnd:ButtonLoadReplayBack', 20)
    }
  }

  /** Leaves the game through its menu for the start page, and begins it again there. */
  async quit(): Promise<void> {
    const { page } = this.game
    for (const back of ['SkirmishGameOptionsMenu.wnd:ButtonBack', 'MainMenu.wnd:ButtonSingleBack']) if (await this.shows(back)) await this.press(back, 20)
    await this.find('MainMenu.wnd:ButtonExit').then(({ x, y }) => this.click(x, y))
    const yes = await this.find('QuitMessageBox.wnd:ButtonYes')
    await this.move(yes.x, yes.y)
    const begun = page.waitForEvent('worker') // The page has the next one ready as soon as this one ends.
    await page.mouse.down()
    await page.mouse.up()
    await this.ask(() => eyes.wait(20), null).catch(() => {}) // The worker goes in the middle of it.
    await page.locator('#start').waitFor({ timeout: 15000 })
    const said = await page.locator('#note').textContent()
    if (said) this.fault('the start page says something after the end of a game', said)
    await page.locator('#play').click()
    const worker = await begun
    const IS_THERE = 'typeof Engine !== "undefined" && Engine.G.TheShell?.top() != null'
    // Firefox crashes when its debugger asks a worker that reads a file: there the page asks, as in tools/play.ts.
    const menu = async (): Promise<boolean> => (options.browser ? await page.evaluate(code => (window as unknown as { ask(code: string): Promise<boolean> }).ask(code), IS_THERE) : await worker.evaluate(IS_THERE)) as boolean
    for (let tries = 0; !(await menu()); tries++) {
      if (tries > 60) return this.fault('a second start from the start page does not reach the menu')
      await new Promise(resolve => setTimeout(resolve, 1000))
      if (tries % 3 === 2) await page.keyboard.press('Escape', { delay: 60 })
    }
    this.say('begun again from the start page')
  }

  report(): void {
    console.log(`did: ${[...this.did].sort(([a], [b]) => a.localeCompare(b)).map(([what, count]) => `${count} ${what}`).join(', ')}`)
    console.log(`${this.faults.size} kinds of faults`)
    for (const [what, { count, first }] of this.faults) console.log(`  ${count} times: ${what} (first: ${first})`)
  }
}

if (isMain) {
  mkdirSync(options.out, { recursive: true })
  const said = new Map<string, number>()
  let hasLostPainter = false
  const game = await openGame(folder, {
    ...(options.generals && { isGenerals: true }),
    width, height, words: options.words.split(' ').filter(word => word !== ''), fast: every > 0, isUnlimited: every > 0, pictures: Number(options.pictures), isByHand: options['by-hand'], ...(options.mods && { withMods: true }), isCardIdle: isBlind, ...(options.browser && { browser: options.browser as 'firefox' | 'webkit' }), ...((options.drawn || options['by-hand']) && { isDrawn: true }), draw: options.draw, rust: options.rust, link: options.link, match: matchOf(options.match), graphics: options.graphics as 'upscaled' | 'original' | undefined, enhance: options.enhance, ...(options.settings === 'best' && { settings: BEST }),
    ...(options.among && { asked: { armies: options.among, play: options.seat, army: options.side, seed: options.seed, ...(options.map && { map: options.map }) }, settings: options.settings === 'best' ? BEST : {} }),
    onMessage(text) {
      const count = (said.get(text) ?? 0) + 1
      said.set(text, count)
      if (count === 1) console.log(`[page] ${text.slice(0, 2000)}`)
      if (text.startsWith(DRAWS_ITSELF)) hasLostPainter = true
    },
  })
  const robot = new Robot(game)
  let hasFailed = false
  try {
    await game.until(0)
    await game.evaluate(`void (self.eyes = (${makeEyes})())`)
    console.log(`the game's own pictures are turned down by ${await game.ask((steps: number | null) => {
      const data = Engine.G.TheWritableGlobalData!
      if (steps !== null) Engine.G.TheGameClient!.adjustLOD(steps - data.m_textureReductionFactor)
      return data.m_textureReductionFactor
    }, options.textures === undefined ? null : Number(options.textures))} steps`)
    if (every > 1) {
      await game.ask(every => eyes.drawEvery(every), every)
      await game.ask(() => eyes.hold())
    }
    await game.page.mouse.move(width / 2, height / 2)
    if (!options.match && !options.among) await robot.skipFilms()
    const results: string[] = []
    if (options.names) await robot.names()
    else if (options.tour) await robot.tour(Number(options.armies.split(',')[0]))
    else if (options.drill) await robot.drill(Number(options.armies.split(',')[0]))
    else if (options.everything) for (const [i, army] of options.armies.split(',').map(Number).entries()) await robot.everything(army, i)
    else if (options.powers) for (const army of options.armies.split(',').map(Number)) await robot.unleash(army)
    else for (const [i, army] of options.armies.split(',').map(Number).entries()) {
      if (options.match) await robot.untilPlaying(5)
      else if (options.room) await robot.sit(army, Number(options.room))
      else await robot.begin(army, i)
      const { how, frame } = await robot.play()
      await robot.tellWhatHeHad()
      await robot.keep(how)
      await robot.leave(how)
      results.push(`army ${army} ${how} at frame ${frame}`)
      if (isRust) console.log(`not there yet: ${(await game.page.locator('#missing').getAttribute('data-all').catch(() => null)) ?? 'nothing'}`)
      console.log(await game.times())
    }
    console.log(results.join('; '))
    if (options['by-hand']) await robot.quit()
  } catch (error) {
    hasFailed = !(error instanceof OutOfTime)
    console.log(hasFailed ? error : 'The time is up.')
    if (!isBlind) await game.shot(join(options.out, 'end.png')).catch(() => {})
    await robot.keep('fault').catch(() => {})
    console.log(await game.state().catch(() => 'the engine has stopped'))
  } finally {
    if (hasLostPainter) robot.fault('the worker that draws has given up, and the better graphics are gone')
    robot.report()
    console.log(await game.times().catch(() => 'the engine has stopped'))
    await game.close()
    process.exitCode = hasFailed || robot.faults.size > 0 ? 1 : 0
  }
}
