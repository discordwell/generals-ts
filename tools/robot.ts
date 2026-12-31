// A player for tests: it plays whole skirmishes in the page with nothing but mouse and keyboard, from the menu to the score screen and back. It reads the engine's state to find out where
// things stand, and what can be built, trained and used from the CommandSets of the game while it runs. What a player would call a fault it writes down.
//
//   node tools/robot.ts FOLDER [options]        FOLDER as for tools/play.ts
//   --armies 1,2,3    one game after the other, each with an entry of the list of armies in the skirmish menu; 0 is chance
//   --aim win         win, or lose: sells everything and attacks with what is left
//   --map N           entry of the list of maps, --cash N entry of the list of starting cash, --foe N entry of the list of opponents
//   --seed 1          of the robot's own choices
//   --minutes 14      stops then, wherever the game stands
//   --frames N        a game that lasts longer than this is given up through the menu
//   --visit           on the way: pause, options, save, load, restart and quit to the menu
//   --every 20        draws every 20th picture only, goes as fast as it can and stands still while the robot thinks. 0 plays with the clock
//   --shots LIST      pictures of these moments of each game, in --out .audit/robot: menu, start, middle, quit-menu, options, save, loaded, won, lost, score
//   --words=-quickstart    of the game's command line
//   --by-hand         begins at the start page and chooses the folder there; films, the map behind the menu and all else are as a player gets them

import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { makeEyes, type Button, type Eyes, type Look, type Role, type Thing } from './eyes.ts'
import { openGame, type Game } from './play.ts'

declare const eyes: Eyes

const { values: options, positionals: [folder] } = parseArgs({
  allowPositionals: true,
  options: {
    armies: { type: 'string', default: '1' }, aim: { type: 'string', default: 'win' }, map: { type: 'string', default: '-1' }, cash: { type: 'string', default: '-1' }, foe: { type: 'string', default: '-1' },
    seed: { type: 'string', default: '1' }, minutes: { type: 'string', default: '14' }, frames: { type: 'string', default: '60000' }, visit: { type: 'boolean', default: false }, 'by-hand': { type: 'boolean', default: false }, every: { type: 'string', default: '20' },
    shots: { type: 'string', default: '' }, size: { type: 'string', default: '800x600' }, words: { type: 'string', default: '-quickstart' }, out: { type: 'string', default: '.audit/robot' },
  },
})
if (!folder) throw new Error('usage: node tools/robot.ts FOLDER [options], see the head of this file')

const [width, height] = options.size.split('x').map(Number) as [number, number]
const every = Number(options.every)
const deadline = performance.now() + Number(options.minutes) * 60000
/** Above this line of the picture is the world, below it the control bar. */
const FLOOR = Math.round(height * 0.74)

let state = Number(options.seed)
/** mulberry32 */
function dice(): number {
  state = (state + 0x6d2b79f5) | 0
  let t = Math.imul(state ^ (state >>> 15), 1 | state)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const oneOf = <T>(list: readonly T[]): T | undefined => list[Math.floor(dice() * list.length)]
const distance = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.hypot(a.x - b.x, a.y - b.y)

class OutOfTime extends Error {}

class Robot {
  readonly faults = new Map<string, { count: number; first: string }>()
  private readonly game: Game
  private readonly did = new Map<string, number>()
  private frame = 0
  private name = ''
  /** Where units gather. */
  private camp = { x: 0, y: 0 }
  private rallied = new Set<number>()
  private lastAttack = 0
  private lastBuilding = 0
  private refused = new Map<string, number>()
  private tried = new Map<string, number>()

  constructor(game: Game) {
    this.game = game
  }

  // What a player does with his hands.

  private async ask<A, T>(question: (argument: A) => T | Promise<T>, argument: A): Promise<T> {
    if (performance.now() > deadline) throw new OutOfTime('The time is up.')
    let timer: ReturnType<typeof setTimeout> | undefined
    const isFrozen = new Promise<never>((_, reject) => void (timer = setTimeout(() => reject(new Error('The engine gives no answer for a minute.')), 60000)))
    return Promise.race([this.game.ask(question, argument) as Promise<T>, isFrozen]).finally(() => clearTimeout(timer))
  }

  private async wait(pictures = 2, milliseconds = 0): Promise<void> {
    await this.ask(({ pictures, milliseconds }) => eyes.wait(pictures, milliseconds), { pictures, milliseconds })
  }

  private async move(x: number, y: number): Promise<void> {
    await this.game.page.mouse.move(x, y)
    if (!(await this.ask(at => eyes.mouseAt(at), { x, y }))) this.fault('the mouse does not go where it should', `${x},${y}`)
  }

  private async click(x: number, y: number, { button = 'left', double = false }: { button?: 'left' | 'right'; double?: boolean } = {}): Promise<void> {
    const { mouse } = this.game.page
    await this.move(Math.round(x), Math.round(y))
    for (let count = 1; count <= (double ? 2 : 1); count++) {
      await mouse.down({ button, clickCount: count })
      await new Promise(resolve => setTimeout(resolve, 40)) // A button that is held longer pulls something.
      await mouse.up({ button, clickCount: count })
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

  private async press(name: string, pictures = 4): Promise<void> {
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
  private async choose(name: string, index: number, isCombo = true): Promise<string> {
    if (isCombo) {
      const window = await this.find(name, true)
      await this.click(window.x + window.width / 2 - 8, window.y) // The arrow at its right end.
      await this.wait(4)
    }
    if (!isCombo) await this.find(name, true)
    for (let tries = 0; tries < 60; tries++) {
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
      await this.game.page.mouse.move(rows[seen]!.x, rows[seen]!.y)
      await this.game.page.mouse.wheel(0, rows.indexOf(row) > seen ? 100 : -100)
      await this.wait(4)
    }
    throw new Error(`${name} does not scroll to row ${index}.`)
  }

  private look(): Promise<Look> {
    return this.ask(() => eyes.look(), null).then(seen => {
      this.frame = seen.frame
      return seen
    })
  }

  private say(text: string): void {
    console.log(`[${this.name} ${this.frame}] ${text}`)
  }

  private count(what: string): void {
    this.did.set(what, (this.did.get(what) ?? 0) + 1)
  }

  fault(what: string, details = ''): void {
    const known = this.faults.get(what)
    if (known) return void known.count++
    this.faults.set(what, { count: 1, first: `${this.name} ${this.frame} ${details}` })
    this.say(`FAULT ${what} ${details}`)
  }

  private async shot(name: string): Promise<void> {
    if (!options.shots.split(',').includes(name)) return
    await this.ask(() => eyes.drawEvery(1), null)
    await this.wait(3)
    await this.game.shot(join(options.out, `${this.name}-${name}.png`))
    if (every > 1) await this.ask(every => eyes.drawEvery(every), every)
  }

  // The menus.

  /** Escape ends each of the films before the menu. */
  async skipFilms(): Promise<void> {
    for (let tries = 0; tries < 60 && !(await this.ask(() => eyes.layouts(), null)).includes('MainMenu.wnd'); tries++) {
      await this.wait(1, 1000)
      if (tries % 3 === 2) await this.game.page.keyboard.press('Escape', { delay: 60 })
    }
  }

  /** From the main menu to the first frame of a skirmish. */
  async begin(army: number): Promise<void> {
    this.name = `army ${army}`
    this.rallied.clear()
    this.refused.clear()
    this.tried.clear()
    this.lastAttack = this.lastBuilding = 0
    if (!(await this.ask(() => eyes.window('SkirmishGameOptionsMenu.wnd:ButtonStart'), null))) {
      // The main menu waits for a move of the mouse.
      for (let tries = 0; tries < 40 && !(await this.ask(() => eyes.window('MainMenu.wnd:ButtonSinglePlayer'), null)); tries++) {
        await this.move(300 + (tries % 2) * 100, 300)
        await this.wait(1, 500)
      }
      await this.press('MainMenu.wnd:ButtonSinglePlayer', 40)
      await this.press('MainMenu.wnd:ButtonSkirmish', 60)
    }
    const chosen: string[] = []
    if (Number(options.map) >= 0) {
      await this.press('SkirmishGameOptionsMenu.wnd:ButtonSelectMap', 30)
      chosen.push(await this.choose('SkirmishMapSelectMenu.wnd:ListboxMap', Number(options.map), false))
      await this.press('SkirmishMapSelectMenu.wnd:ButtonOK', 30)
    }
    chosen.push(await this.choose('SkirmishGameOptionsMenu.wnd:ComboBoxPlayerTemplate0', army))
    if (Number(options.foe) >= 0) chosen.push(await this.choose('SkirmishGameOptionsMenu.wnd:ComboBoxPlayer1', Number(options.foe)))
    if (Number(options.cash) >= 0) chosen.push(await this.choose('SkirmishGameOptionsMenu.wnd:ComboBoxStartingCash', Number(options.cash)))
    this.say(`chosen: ${chosen.join(', ')}`)
    await this.shot('menu')
    await this.press('SkirmishGameOptionsMenu.wnd:ButtonStart')
    await this.untilPlaying()
  }

  private async untilPlaying(): Promise<void> {
    for (let tries = 0; tries < 600; tries++) {
      const seen = await this.look()
      if (seen.isInGame && !seen.isShell && !seen.isLoading && seen.frame > 5 && seen.frame < 3000 && seen.mine.length > 0) {
        await this.wait(40) // The control bar slides in.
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
      else await mouse.move(isAcross ? (dx > 0 ? width - 1 : 0) : width / 2, isAcross ? height / 3 : dy > 0 ? 0 : height - 1)
      await this.ask(({ isAcross, target, isMore }) => eyes.wait(120, 0, () => {
        const { camera } = eyes.look()
        return (isAcross ? camera.x : camera.y) - target > -30 === isMore || Math.abs((isAcross ? camera.x : camera.y) - target) < 30
      }), { isAcross, target: isAcross ? x : y, isMore: (isAcross ? dx : dy) > 0 })
      if (byKeys) await keyboard.up(key)
      else await mouse.move(width / 2, height / 3)
      await this.wait(2)
      at = await where()
      if (isGood(at)) return at
      const now = await this.ask(() => eyes.look().camera, null)
      if (distance(now, seen) < 1 && tries > 2) break // At the end of the map.
    }
    return at.isInside && at.isFree ? at : null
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
    await this.press('ControlBar.wnd:ButtonGeneral', 20)
    const choices = (await this.look()).buttons.filter(({ row, isEnabled }) => row === 'science' && isEnabled)
    const button = oneOf(choices)
    if (button) {
      await this.use(button)
      await this.wait(4)
      const after = await this.look()
      if (after.sciencePoints >= now.sciencePoints) this.fault('a science is not bought', button.window)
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
      ['power', 1], ['supply', 1], ['barracks', 1], ['factory', 1], ['defense', 1], ['supply', 2], ['tech', 1], ['factory', 2], ['airfield', 1], ['money', 1], ['superweapon', 1], ['defense', 3], ['money', 2], ['power', 4], ['building', 2],
    ]
    const plans = wanted.filter(([role, number]) => count(role) < number).map(([role]) => role)
    return now.power < 0 ? ['power', ...plans] : plans
  }

  private async build(now: Look): Promise<boolean> {
    const dozers = now.mine.filter(({ role, isInside, isReady }) => role === 'dozer' && !isInside && isReady)
    const isBuilding = now.mine.some(({ isBuilding, isReady }) => isBuilding && !isReady)
    const dozer = dozers.find(({ isIdle }) => isIdle) ?? (!isBuilding && now.frame - this.lastBuilding > 200 ? dozers[0] : undefined)
    if (!dozer || this.isRefused('build')) return false
    if (now.hasIdleWorker && dozer.isIdle && dice() < 0.4) {
      await this.press('ControlBar.wnd:ButtonIdleWorker', 6)
      if (!(await this.look()).mine.some(({ isSelected, role }) => isSelected && role === 'dozer')) this.fault('the button of the idle worker selects nobody')
    } else if (!(await this.select(dozer))) return false
    const seen = await this.look()
    const builder = seen.mine.find(({ isSelected, role }) => isSelected && role === 'dozer')
    if (!builder) return false
    const buttons = seen.buttons.filter(({ row, command, isEnabled }) => row === 'bar' && command === 'DOZER_CONSTRUCT' && isEnabled)
    const isFree = ({ thing, cost }: Button): boolean => !this.isRefused(thing) && cost <= seen.money
    const button = this.plans(seen).map(role => oneOf(buttons.filter(button => button.role === role && isFree(button)))).find(Boolean) ??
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
    const site = await this.ask(({ id, thing, near }) => eyes.site(id, thing, near.x, near.y), { id: builder.id, thing: button.thing, near })
    if (!site) {
      this.refuse(button.thing, 2000)
      return false
    }
    await this.use(button)
    if ((await this.look()).pendingPlace !== button.thing) {
      this.fault('a button to build does nothing', button.thing)
      this.refuse(button.thing, 2000)
      return false
    }
    const at = await this.bring(site.x, site.y)
    if (at) {
      await this.click(at.x, at.y)
      await this.wait(8)
      const after = await this.look()
      if (after.mine.filter(({ name }) => name === button.thing).length > seen.mine.filter(({ name }) => name === button.thing).length) {
        this.count(`build ${button.role}`)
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

  private async train(now: Look): Promise<boolean> {
    const count = (role: Role): number => now.mine.filter(thing => thing.role === role).length
    const makers = now.mine.filter(({ isBuilding, isReady, queue, role, id }) => isBuilding && isReady && queue < 2 && ['center', 'supply', 'barracks', 'factory', 'airfield'].includes(role) && !this.isRefused(`train ${id}`))
    const maker = oneOf(makers)
    if (!maker) return false
    this.refuse(`train ${maker.id}`, 250)
    if (!(await this.select(maker))) return false
    let seen = await this.look()
    if (!this.rallied.has(maker.id) && ['barracks', 'factory', 'supply'].includes(maker.role)) {
      this.rallied.add(maker.id)
      await this.rally(maker, seen)
      seen = await this.look()
    }
    const units = seen.buttons.filter(({ row, command, isEnabled, cost }) => row === 'bar' && command === 'UNIT_BUILD' && isEnabled && cost <= seen.money)
    const wanted = units.filter(({ role }) =>
      role === 'dozer' ? count('dozer') < (seen.mine.some(({ role }) => role === 'harvester') ? 3 : 7) :
      role === 'harvester' ? count('harvester') < 2 + 2 * count('supply') :
      count('fighter') + count('aircraft') < 45)
    const best = wanted.toSorted((a, b) => b.cost - a.cost).filter(({ cost, role }) => cost < 1500 && role === 'fighter')
    const button = dice() < 0.7 ? (best[0] ?? oneOf(wanted)) : oneOf(wanted)
    if (!button) return false
    const before = (await this.look()).mine.find(({ id }) => id === maker.id)?.queue ?? 0
    for (let n = button.role === 'fighter' && seen.money > 5000 ? 3 : 1; n > 0; n--) await this.use(button)
    await this.wait(4)
    const after = (await this.look()).mine.find(({ id }) => id === maker.id)
    if (after && after.queue === 0 && before === 0 && after.isReady) this.fault('a unit is not queued', `${button.thing} at ${maker.name}`)
    this.count(`train ${button.role}`)
    return true
  }

  private async rally(maker: Thing, seen: Look): Promise<void> {
    const button = seen.buttons.find(({ command, isEnabled }) => command === 'SET_RALLY_POINT' && isEnabled)
    if (!button) return
    await this.use(button)
    if ((await this.look()).pendingCommand !== 'SET_RALLY_POINT') return this.fault('the button of the rally point does nothing')
    const at = await this.bring(this.camp.x, this.camp.y)
    if (at) {
      await this.click(at.x, at.y)
      await this.wait(6)
      if (!(await this.look()).mine.find(({ id }) => id === maker.id)?.hasRallyPoint) this.fault('a rally point is not set', `${maker.name}, from ${maker.x.toFixed()},${maker.y.toFixed()} to ${this.camp.x.toFixed()},${this.camp.y.toFixed()}`)
      else this.count('rally point')
    }
    await this.cancel()
  }

  private nearestFoe(now: Look, to: { x: number; y: number }): Thing | undefined {
    const near = (list: Thing[]): Thing | undefined => list.toSorted((a, b) => distance(a, to) - distance(b, to))[0]
    return near(now.enemies.filter(({ isBuilding }) => isBuilding)) ?? near(now.enemies)
  }

  private async fight(now: Look, atLeast = 12): Promise<boolean> {
    const army = now.mine.filter(({ role, isInside, isReady }) => role === 'fighter' && !isInside && isReady)
    const idle = army.filter(({ isIdle }) => isIdle)
    const isUnderway = this.lastAttack > 0 && now.frame - this.lastAttack < 900
    if (army.length < (this.lastAttack > 0 ? Math.min(6, atLeast) : atLeast) || (isUnderway && idle.length < army.length * 0.6) || now.frame - this.lastAttack < 400) return false
    const isGroup = this.lastAttack > 0 && dice() < 0.3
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
      if (!isGroup) this.fault('the key for all units selects nobody', `of ${army.length}`)
      this.lastAttack = now.frame
      return false
    }
    if (!isGroup) await this.key('MSG_META_CREATE_TEAM1')
    const lead = selected.find(({ role }) => role === 'fighter') ?? selected[0]!
    const foe = this.nearestFoe(seen, lead)
    if (!foe) return false
    // On the way they fight whom they meet, and a building that is near is theirs to destroy: a click on it.
    const isNear = distance(lead, foe) < 450
    const attackMove = isNear ? undefined : seen.buttons.find(({ command, isEnabled }) => command === 'ATTACK_MOVE' && isEnabled)
    if (attackMove) await this.use(attackMove)
    else if (!isNear) await this.key('MSG_META_TOGGLE_ATTACKMOVE')
    const onRadar = !isNear && dice() < 0.5 ? await this.ask(({ x, y }) => eyes.onRadar(x, y), foe) : null
    const at = onRadar ?? (await this.bring(foe.x, foe.y, isNear ? foe.z + 8 : null))
    if (at) {
      await this.click(at.x, at.y)
      await this.wait(6)
      const moving = (await this.look()).mine.filter(({ isIdle, id }) => !isIdle && selected.some(other => other.id === id)).length
      const how = isNear ? 'by a click on it' : `${onRadar ? 'by radar' : 'in the picture'}, ${attackMove ? 'button' : 'key'}`
      if (moving === 0) this.fault('an attack moves nobody', `${selected.length} selected, ${how}`)
      this.count(`attack ${how}`)
      this.say(`attack with ${selected.length} at ${foe.name}, ${Math.round(distance(lead, foe))} away, ${how}; ${seen.enemies.filter(({ isBuilding }) => isBuilding).length} buildings and ${seen.enemies.filter(({ isBuilding }) => !isBuilding).length} units left`)
    }
    this.lastAttack = now.frame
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
  private async aim(button: Button, now: Look): Promise<boolean> {
    await this.use(button)
    const seen = await this.look()
    if (seen.pendingCommand === '' && seen.pendingPlace === '') return true
    const foe = this.nearestFoe(now, this.camp)
    const own = oneOf(now.mine)
    const target = (dice() < 0.8 ? foe : own) ?? own
    if (target) {
      const at = await this.bring(target.x, target.y, target.z)
      if (at) {
        await this.click(at.x, at.y)
        await this.wait(6)
        const after = await this.look()
        this.count(`${after.pendingCommand === '' ? 'aimed' : 'refused'} ${button.power || button.command}`)
      }
    }
    await this.cancel()
    return true
  }

  /** Tries something that he has not tried so often. */
  private async explore(now: Look): Promise<boolean> {
    const kinds = new Map<string, Thing>()
    for (const thing of now.mine) if (thing.isSelectable && !thing.isInside && thing.isReady) kinds.set(thing.name, thing)
    const thing = [...kinds.values()].map(thing => ({ thing, tries: (this.tried.get(thing.name) ?? 0) + dice() * 2 })).toSorted((a, b) => a.tries - b.tries)[0]?.thing
    if (!thing) return false
    this.tried.set(thing.name, (this.tried.get(thing.name) ?? 0) + 1)
    if (!(await this.select(thing, !thing.isBuilding && dice() < 0.2))) return false
    const seen = await this.look()
    const buttons = seen.buttons.filter(({ row, isEnabled, command }) => row === 'bar' && isEnabled && !['DOZER_CONSTRUCT', 'UNIT_BUILD', 'SELL', 'EXIT_CONTAINER', 'DOZER_CONSTRUCT_CANCEL', 'SET_RALLY_POINT'].includes(command))
    const button = buttons.map(button => ({ button, tries: (this.tried.get(button.window + button.command + button.upgrade + button.power) ?? 0) + dice() })).toSorted((a, b) => a.tries - b.tries)[0]?.button
    if (!button) return false
    const key = button.window + button.command + button.upgrade + button.power
    this.tried.set(key, (this.tried.get(key) ?? 0) + 1)
    return this.aim(button, seen)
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

  async play(isToWin: boolean): Promise<{ how: string; frame: number }> {
    const start = await this.look()
    const home = start.mine.find(({ role }) => role === 'center') ?? start.mine[0]!
    const foe = this.nearestFoe(start, home) ?? home
    const length = Math.max(1, distance(home, foe))
    this.camp = await this.ask(({ from, x, y }) => eyes.reachable(from, x, y), { from: { x: home.x + 100, y: home.y }, x: home.x + ((foe.x - home.x) / length) * 260, y: home.y + ((foe.y - home.y) / length) * 260 })
    await this.shot('start')
    let lastSaid = 0
    let halfway = false
    for (;;) {
      const now = await this.look()
      if (!now.isInGame || now.isShell) return { how: 'left', frame: now.frame }
      if (now.hasWon || now.hasLost) return { how: now.hasWon ? 'won' : 'lost', frame: now.frame }
      if (now.frame > Number(options.frames)) return { how: 'too long', frame: now.frame }
      if (now.frame - lastSaid > 1500) {
        lastSaid = now.frame
        const list = new Map<string, number>()
        for (const { role } of now.mine) list.set(role, (list.get(role) ?? 0) + 1)
        this.say(`money ${now.money}, power ${now.power}, rank ${now.rank}, mine: ${[...list].map(([role, count]) => `${count} ${role}`).join(' ')}; enemies ${now.enemies.length}`)
        await this.checkTexts()
        if (!halfway && now.frame > 5000) {
          halfway = true
          await this.shot('middle')
          if (options.visit) await this.visit()
        }
      }
      if (!isToWin) {
        await this.sellAll(now)
        continue
      }
      for (const act of [() => this.build(now), () => this.train(now), () => this.fight(now), () => this.science(now), () => this.powers(now), () => (dice() < 0.4 ? this.explore(now) : Promise.resolve(false))]) {
        await act()
        const { hasWon, hasLost, isInGame } = await this.look()
        if (hasWon || hasLost || !isInGame) break
      }
      await this.wait(10)
    }
  }

  private async checkTexts(): Promise<void> {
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
  }

  /** From the last frame through the score screen to the menu. */
  async leave(how: string): Promise<void> {
    if (how === 'too long') {
      await this.game.page.keyboard.press('Escape', { delay: 60 })
      await this.wait(20)
      await this.press('QuitMenu.wnd:ButtonExit', 20)
      if (await this.ask(() => eyes.window('QuitMessageBox.wnd:ButtonYes'), null)) await this.press('QuitMessageBox.wnd:ButtonYes', 20)
    } else await this.shot(how)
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
    const size = { ...(await this.game.memory()), ...(await this.ask(() => eyes.size(), null)) }
    this.say(`${how}. ${Object.entries(size).map(([name, value]) => `${name} ${value}`).join(', ')}. Windows: ${(await this.ask(() => eyes.layouts(), null)).join(', ')}`)
  }

  report(): void {
    console.log(`did: ${[...this.did].sort(([a], [b]) => a.localeCompare(b)).map(([what, count]) => `${count} ${what}`).join(', ')}`)
    console.log(`${this.faults.size} kinds of faults`)
    for (const [what, { count, first }] of this.faults) console.log(`  ${count} times: ${what} (first: ${first})`)
  }
}

mkdirSync(options.out, { recursive: true })
const said = new Map<string, number>()
const game = await openGame(folder, {
  width, height, words: options.words.split(' ').filter(word => word !== ''), fast: every > 0, isUnlimited: every > 0, isByHand: options['by-hand'],
  onMessage(text) {
    const count = (said.get(text) ?? 0) + 1
    said.set(text, count)
    if (count === 1) console.log(`[page] ${text.slice(0, 2000)}`)
  },
})
const robot = new Robot(game)
let hasFailed = false
try {
  await game.until(0)
  await game.evaluate(`void (self.eyes = (${makeEyes})())`)
  if (every > 1) {
    await game.ask(every => eyes.drawEvery(every), every)
    await game.ask(() => eyes.hold())
  }
  await game.page.mouse.move(width / 2, height / 2)
  await robot.skipFilms()
  const results: string[] = []
  for (const army of options.armies.split(',').map(Number)) {
    await robot.begin(army)
    const { how, frame } = await robot.play(options.aim !== 'lose')
    await robot.leave(how)
    results.push(`army ${army} ${how} at frame ${frame}`)
    console.log(await game.times())
  }
  console.log(results.join('; '))
} catch (error) {
  hasFailed = !(error instanceof OutOfTime)
  console.log(hasFailed ? error : 'The time is up.')
  await game.shot(join(options.out, 'end.png')).catch(() => {})
  console.log(await game.state().catch(() => 'the engine has stopped'))
} finally {
  robot.report()
  console.log(await game.times().catch(() => 'the engine has stopped'))
  await game.close()
  process.exitCode = hasFailed || robot.faults.size > 0 ? 1 : 0
}
