// Plays with ?rust, the logic in Rust under the client of the engine in TypeScript, as far as it has come, with nothing but the mouse: a click for each thing that a player can do by now. Behind every frame each twin has to stand where
// the thing stands in Rust, and with the same health. With --shots there is a picture of each step.
//
//   node tools/thin.ts FOLDER [--map NAME] [--threads 1] [--draw old] [--out .audit/thin] [--only NAME,NAME] [--shots] [--blind] [--all] [--pro RULES] [--set FILE]      FOLDER as for tools/play.ts
//   node tools/thin.ts FOLDER --armies 64 [--play 40] [--army China] [--seed 1] ...      the player is number 40 in a match of 64, all others are computers: src/rust/match
//
// --set plays with a balance set (docs/balance.md). `--set rules/wizards.json5 --only wizards`: what tools/thinsets.ts has.
// It draws nothing and goes as fast as it can, which takes a quarter of the time: but for `menu`, whose question is the picture, and all of it with --shots. --blind: that one neither.
// --typescript: the same clicks in the other engine, to see what that one does. --keep: beside each picture NAME.game, all since Rust was handed the game last, for rust/x run line again.
// --free: the rules have a thread and a clock of their own, as for a player (rust/engine/src/desk.rs), and the twins are looked at every second. Without it the page calls for each frame. --threads 2 at least.
// --all: nobody sleeps who is out of sight, and the client draws everybody (src/rust/eyes.ts, src/rust/lent.ts): so one sees whether a fault is theirs.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { middleOfMap } from './armies.ts'
import { type Eyes, makeEyes, type Role } from './eyes.ts'
import { RULES_LARGE_BATTLES, RULES_ORIGINAL } from '../src/engine/large.ts'
import { MOST } from '../src/rust/enhance.ts'
import { DRAWS_ITSELF } from '../src/browser/page/which.ts'
import { openGame } from './play.ts'
import { many } from './thinmany.ts'
import { guerrilla } from './thinguerrilla.ts'
import { powers } from './thinpowers.ts'
import { rules } from './thinrules.ts'
import { wizards } from './thinsets.ts'

type EngineType = typeof import('../src/engine/all.ts')
declare const Engine: EngineType
declare const rust: import('../src/rust/logic.ts').RustLogic
declare const eyes: Eyes

const { values: options, positionals: [folder] } = parseArgs({
  allowPositionals: true,
  options: { free: { type: 'boolean', default: false }, map: { type: 'string', default: 'Meridian' }, threads: { type: 'string', default: '1' }, draw: { type: 'string' }, out: { type: 'string', default: '.audit/thin' }, only: { type: 'string', default: '' }, original: { type: 'boolean', default: false }, set: { type: 'string' }, blind: { type: 'boolean', default: false }, shots: { type: 'boolean', default: false }, all: { type: 'boolean', default: false }, typescript: { type: 'boolean', default: false }, keep: { type: 'boolean', default: false }, armies: { type: 'string' }, play: { type: 'string', default: '1' }, army: { type: 'string', default: 'America' }, seed: { type: 'string', default: '1' }, pro: { type: 'string', default: '' }, slots: { type: 'string' } },
})
if (!folder) throw new Error('usage: node tools/thin.ts FOLDER [options], see the head of this file')
mkdirSync(options.out, { recursive: true })
const [width, height] = [800, 600]
let failures = 0
const isBlind = !options.shots

/**
 * As a player comes to it: main menu with its battle behind it, Solo Play, Skirmish, PLAY GAME, with whatever stands there. So the rules are those of the menu, and nobody has put the game together for the test. With all of the better graphics,
 * unless it is blind: a picture that the change from one map to the other has stopped is the same to the last byte some seconds later.
 */
async function byTheMenu(): Promise<void> {
  const game = await openGame(folder!, { width, height, rust: options.threads, draw: options.draw, isCardIdle: options.blind, words: ['-nologo'], settings: {}, ...(!options.blind && { enhance: MOST.toString(16) }), onMessage: text => console.log(`[page] ${text.slice(0, 1000)}`) })
  try {
    for (const name of ['MainMenu.wnd:ButtonSinglePlayer', 'MainMenu.wnd:ButtonSkirmish', 'SkirmishGameOptionsMenu.wnd:ButtonStart']) {
      for (let tries = 0; ; tries++) {
        const window = (await game.windows()).find(it => it.name === name)
        if (window) {
          // It slides in first.
          await new Promise(done => setTimeout(done, 2000))
          await game.page.mouse.click(window.x + window.width / 2, window.y + window.height / 2)
          break
        }
        if (tries === 200) throw new Error(`${name} does not come`)
        // The main menu waits for a move of the mouse.
        await game.page.mouse.move(300 + (tries % 2) * 100, 300)
        await new Promise(done => setTimeout(done, 1000))
      }
    }
    const now = () => game.ask(() => ({ isPlaying: Engine.G.TheGameLogic!.isInSkirmishGame() && !Engine.G.TheGameLogic!.isLoadingMap(), frame: Engine.G.TheGameLogic!.getFrame(), rules: Engine.G.TheSkirmishGameInfo!.getRules() }))
    for (let tries = 0; tries < 200; tries++) {
      const { isPlaying, frame, rules } = await now()
      if (isPlaying && frame >= 90) {
        console.log(`yes a game from the menu goes on to frame ${frame}, by the rules ${rules === RULES_ORIGINAL ? 'Original' : 'Optimized'}`)
        if (options.blind) return
        const before = await game.page.screenshot()
        let isMoving = false
        // Where a processor draws and has other work too one picture can take some seconds.
        for (let tries = 0; tries < 12 && !isMoving; tries++) {
          await new Promise(done => setTimeout(done, 5000))
          isMoving = !before.equals(await game.page.screenshot({ path: join(options.out, 'menu.png') }))
        }
        if (!isMoving) failures++
        return console.log(`${isMoving ? 'yes' : 'NO '} its picture goes on, with all of the better graphics`)
      }
      await new Promise(done => setTimeout(done, 1000))
    }
    throw new Error('the game does not begin')
  } finally {
    await game.close()
  }
}
if (!options.armies && options.only === '' || options.only.split(',').includes('menu')) {
  console.log('-- menu')
  await byTheMenu()
}
const game = await openGame(folder, {
  width, height, rust: options.typescript ? '0' : options.threads, draw: options.draw, isCardIdle: isBlind, fast: isBlind, isUnlimited: isBlind,
  ...options.armies ? { asked: { armies: options.armies, play: options.play, army: options.army, seed: options.seed, map: options.map }, settings: {} } : { skirmish: { map: options.map, seed: 1, slots: options.slots ?? `HPlayer,0,0,TT,-1,${options.only.includes('guerrilla') ? 4 : 2},0,-1,1:CE,-1,3,1,-1`, cash: 10000, speed: 30, rules: options.original ? RULES_ORIGINAL : RULES_LARGE_BATTLES, proRules: options.pro, set: options.set && readFileSync(options.set, 'utf8') } },
  onMessage(text) {
    console.log(`[page] ${text.slice(0, 1000)}`)
    if (!text.startsWith(DRAWS_ITSELF)) return
    console.log('NO  the worker that draws has given up, and the better graphics are gone')
    failures++
  },
})
const { mouse } = game.page
const only = options.only === '' ? null : new Set(options.only.split(',').filter(name => name !== 'menu'))

const click = async (x: number, y: number, button: 'left' | 'right' = 'left'): Promise<void> => {
  await mouse.move(x, y)
  await game.until((await game.frame()) + 3)
  await mouse.click(x, y, { button })
  await game.until((await game.frame()) + 6)
}
const wait = async (frames: number): Promise<void> => game.until((await game.frame()) + frames)
const check = (is: boolean, what: string): void => {
  console.log(`${is ? 'yes' : 'NO '} ${what}`)
  if (!is) failures++
}
const shot = async (name: string): Promise<void> => {
  if (!isBlind) await game.shot(join(options.out, `${name}.png`))
  if (!options.keep) return
  const kept = await game.ask(() => {
    const bytes = rust.history()
    let text = ''
    for (let at = 0; at < bytes.length; at += 0x8000) text += String.fromCharCode(...bytes.subarray(at, at + 0x8000))
    return btoa(text)
  })
  writeFileSync(join(options.out, `${name}.game`), Buffer.from(kept, 'base64'))
}

interface Seen { id: number; name: string; x: number; y: number; z: number; health: number; isSelected: boolean; screenX: number; screenY: number }
/** The thing, or null if it has gone, and where a player sees it. */
const look = (id: number): Promise<Seen | null> => game.ask(id => {
  const { G, Coord3D, ICoord2D } = Engine
  const thing = G.TheGameLogic!.findObjectByID(id)
  if (!thing) return null
  const at = new ICoord2D(), middle = new Coord3D()
  thing.getGeometryInfo().getCenterPosition(thing.getPosition()!, middle)
  G.TheTacticalView!.worldToScreen(middle, at)
  const { x, y, z } = thing.getPosition()!
  return { id, name: thing.getTemplate()!.getName(), x, y, z, health: thing.getBodyModule()?.getHealth() ?? 0, isSelected: thing.getDrawable()?.isSelected() ?? false, screenX: at.x, screenY: at.y }
}, id)
const lookAt = (x: number, y: number): Promise<void> => game.ask(({ x, y }) => {
  Engine.G.TheTacticalView!.lookAt(new Engine.Coord3D(x, y, 0))
}, { x, y })
const onScreen = (x: number, y: number): Promise<{ x: number; y: number }> => game.ask(({ x, y }) => {
  const at = new Engine.ICoord2D()
  Engine.G.TheTacticalView!.worldToScreen(new Engine.Coord3D(x, y, Engine.G.TheTerrainLogic!.getGroundHeight(x, y)), at)
  return { x: at.x, y: at.y }
}, { x, y })
/** Where the steps put their people: open ground beside somebody of ours, near enough to see him, and no building there to stand in or to take the clicks. */
const openGround = (by: { x: number; y: number }): Promise<{ x: number; y: number }> => game.ask(({ x, y }) => {
  const { G, KindOfType } = Engine, houses: { x: number; y: number; radius: number }[] = [], from = { x, y }
  for (let it = G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) if (it.isKindOf(KindOfType.KINDOF_STRUCTURE)) houses.push({ x: it.getPosition()!.x, y: it.getPosition()!.y, radius: it.getGeometryInfo().getBoundingCircleRadius() })
  const isOpen = (x: number, y: number): boolean => houses.every(it => Math.hypot(it.x - x, it.y - y) > it.radius + 150) &&
    [[0, 0], [100, 0], [-100, 0], [0, 100], [0, -100]].every(([dx, dy]) => { const at = eyes.reachable(from, x + dx!, y + dy!); return at.x === x + dx! && at.y === y + dy! })
  for (let radius = 0; radius < 1200; radius += 40) {
    for (let step = 0; step < 16; step++) {
      const at = { x: x - 60 + radius * Math.cos((step * Math.PI) / 8), y: y - 160 + radius * Math.sin((step * Math.PI) / 8) }
      if (isOpen(at.x, at.y)) return at
    }
  }
  return { x: x - 60, y: y - 160 }
}, { x: by.x, y: by.y })
/** By what they are, of the player here or of the others. */
const things = (kind: string, isMine: boolean): Promise<number[]> => game.ask(({ kind, isMine }) => {
  const { G, KindOfType } = Engine, found: number[] = [], me = G.ThePlayerList!.getLocalPlayer()
  for (let it = G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) {
    const player = it.getControllingPlayer()
    if (player?.isPlayableSide() && (player === me) === isMine && it.isKindOf(KindOfType[kind as keyof typeof KindOfType])) found.push(it.getID())
  }
  return found.sort((a, b) => a - b)
}, { kind, isMine })

await game.until(5)
if (options.all) await game.evaluate('void (rust.eyes.isOff = rust.lent.isOff = true, rust.lent.endAll())')
await game.evaluate(`void (self.eyes = (${makeEyes})())`)
if (options.typescript) await game.evaluate(`void (self.rust = { UPDATE() {}, again() {}, differences: () => [], sent: [] })`)
// Every frame from here on.
await game.ask(isFree => {
  const update = rust.UPDATE
  rust.isCalled = !isFree
  const found: string[] = ((self as unknown as { found: string[] }).found = [])
  if (isFree) return void setInterval(() => {
    const differences = Engine.G.TheGameLogic!.getFrame() < 3 ? [] : rust.differences()
    if (differences.length > 0 && found.length < 50) found.push(`frame ${Engine.G.TheGameLogic!.getFrame()}: ${differences.slice(0, 5).join('; ')}`)
  }, 1000)
  rust.UPDATE = function (this: typeof rust) {
    update.call(this)
    // In the first frame of a game nobody has been told yet where Rust has put him.
    const differences = Engine.G.TheGameLogic!.getFrame() < 3 ? [] : this.differences()
    if (differences.length > 0 && found.length < 50) found.push(`frame ${Engine.G.TheGameLogic!.getFrame()}: ${differences.slice(0, 5).join('; ')}`)
  }
}, options.free)

const steps: Record<string, () => Promise<void>> = {
  async start() {
    await wait(30)
    await shot('start')
    const steps = await game.ask(() => (Engine.G.TheGameEngine as unknown as { m_logicElsewhere: { steps: number } | null }).m_logicElsewhere?.steps ?? 30) // The engine in TypeScript has 30 by both rules.
    check((await game.frame()) > 20 && steps === (options.original || options.typescript ? 30 : 60), `the game goes on with ${steps} steps a second`)
  },
  async drive() {
    const [dozer] = await things('KINDOF_DOZER', true)
    const before = (await look(dozer!))!
    await lookAt(before.x, before.y)
    await wait(5)
    const seen = (await look(dozer!))!
    await click(seen.screenX, seen.screenY)
    check((await look(dozer!))!.isSelected, `a click selects ${before.name}`)
    const goal = { x: before.x + 80, y: before.y - 60 }, at = await onScreen(goal.x, goal.y)
    await click(at.x, at.y)
    await wait(20)
    await shot('drive')
    await wait(130)
    const after = (await look(dozer!))!
    check(Math.hypot(after.x - goal.x, after.y - goal.y) < 25, `it drives where he clicks: from ${before.x.toFixed()},${before.y.toFixed()} to ${after.x.toFixed()},${after.y.toFixed()}, ${Math.hypot(after.x - goal.x, after.y - goal.y).toFixed()} from the click`)
    await shot('driven')
  },
  /** His command center stands between the dozer and the place where he clicks. */
  async around() {
    const [dozer] = await things('KINDOF_DOZER', true), [center] = await things('KINDOF_COMMANDCENTER', true)
    const before = (await look(dozer!))!, home = (await look(center!))!
    const far = Math.hypot(home.x - before.x, home.y - before.y), by = (far + 130) / far
    const goal = { x: before.x + (home.x - before.x) * by, y: before.y + (home.y - before.y) * by }
    await selectIt(dozer!)
    await lookAt(home.x, home.y)
    await wait(5)
    const at = await onScreen(goal.x, goal.y)
    await click(at.x, at.y)
    let nearest = Infinity, now = before
    for (let left = 80; left > 0 && Math.hypot(now.x - goal.x, now.y - goal.y) > 30; left--) {
      await wait(10)
      now = (await look(dozer!))!
      nearest = Math.min(nearest, Math.hypot(now.x - home.x, now.y - home.y))
      if (left === 60) await shot('around')
    }
    check(Math.hypot(now.x - goal.x, now.y - goal.y) <= 30 && nearest > 50, `it goes around the command center: from ${before.x.toFixed()},${before.y.toFixed()} to ${now.x.toFixed()},${now.y.toFixed()}, never nearer to the middle of it than ${nearest.toFixed()}`)
  },
  async build() {
    for (const [role, size] of [['power', 120], ['barracks', 130], ['supply', 140], ['factory', 150]] as const) await construct(role, size)
    await produce('barracks', button => button.role === 'fighter')
    await produce('factory', button => button.role === 'fighter')
    await shot('army')
  },
  async enemy() {
    // What the computer has done by himself: he begins with a command center and a dozer, and an easy one takes his time.
    for (let round = 0; round < 8; round++) {
      const { enemies } = await lookAround(), buildings = enemies.filter(it => it.isBuilding).length
      console.log(`    frame ${await game.frame()}: he has ${buildings} buildings and ${enemies.length - buildings} units`)
      if (buildings > 3 && enemies.length - buildings > 3) break
      await wait(600)
    }
    const { enemies } = await lookAround(), buildings = enemies.filter(it => it.isBuilding).length
    check(buildings > 3 && enemies.length - buildings > 3, `the computer builds and trains: ${buildings} buildings and ${enemies.length - buildings} units`)
    await shot('enemy')
  },
  /** On the page of a player whom he does not see has no twin (src/rust/eyes.ts). The steps of this program ask for everybody, so it is so here only. */
  async unseen() {
    const [center] = await things('KINDOF_COMMANDCENTER', true), home = (await look(center!))!, to = await game.evaluate<{ x: number; y: number }>(`(({ x, y }) => ({ x, y }))((${middleOfMap})(Engine))`)
    const known = new Set(await things('KINDOF_VEHICLE', false)), count = (): Promise<{ twins: number; far: number; unseen: number; isAlive: boolean }> => game.ask(known => {
      const { G, KindOfType } = Engine, me = G.ThePlayerList!.getLocalPlayer()!, of = { twins: 0, far: 0, unseen: 0, isAlive: true }
      for (let it = G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) if (it.isKindOf(KindOfType.KINDOF_VEHICLE) && it.getControllingPlayer()?.isSkirmishAIPlayer() && !known.includes(it.getID())) of.twins++
      rust.forEachFar(({ player }) => { if (player !== me && player.isPlayableSide()) of.far++ })
      for (let at = 0; at < G.ThePlayerList!.getPlayerCount(); at++) {
        const player = G.ThePlayerList!.getNthPlayer(at)!
        if (!player.isSkirmishAIPlayer()) continue
        of.unseen += player.m_unseen
        of.isAlive &&= player.hasAnyUnits()
      }
      return of
    }, [...known])
    await lookAt(home.x, home.y)
    await game.evaluate('void (globalThis.hasAllTwins = false)')
    await game.ask(putTanks, { count: 0, theirs: 20, ...to })
    await wait(8)
    const far = await count()
    check(far.twins === 0 && far.far >= 20 && far.unseen === far.far && far.isAlive, `twenty tanks that nobody sees have no twin, and the page knows that they are there: ${JSON.stringify(far)}`)
    await lookAt(to.x, to.y)
    await wait(3)
    const near = await count()
    check(near.twins === 20 && near.far === far.far - 20, `he looks there, and they have: ${JSON.stringify(near)}`)
    await game.evaluate('void (globalThis.hasAllTwins = true)')
    await lookAt(home.x, home.y)
    await wait(8)
    check((await count()).far === 0, 'a tool finds everybody')
    await game.ask(known => {
      const { G, KindOfType } = Engine
      for (let it = G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) if (it.isKindOf(KindOfType.KINDOF_VEHICLE) && it.getControllingPlayer()?.isSkirmishAIPlayer() && !known.includes(it.getID())) G.TheGameLogic!.destroyObject(it)
      rust.again()
    }, [...known])
    await wait(4)
  },
  async save() {
    // While somebody is on his way: after loading he goes on from there.
    const [dozer] = await things('KINDOF_DOZER', true), all = (await things('KINDOF_SELECTABLE', true)).length
    await selectIt(dozer!)
    const from = (await look(dozer!))!, at = await onScreen(from.x - 150, from.y - 120)
    await click(at.x, at.y)
    await wait(20)
    const frame = await game.ask(() => {
      const { G, SaveFileType } = Engine
      G.TheGameState!.saveGame('thin.sav', 'thin', SaveFileType.SAVE_FILE_TYPE_NORMAL)
      return G.TheGameLogic!.getFrame()
    })
    const saved = (await look(dozer!))!
    await wait(200)
    const gone = (await look(dozer!))!
    await game.ask(() => {
      const { G, AvailableGameInfo } = Engine, info = new AvailableGameInfo()
      info.filename = 'thin.sav'
      G.TheGameState!.getSaveGameInfoFromFile(G.TheGameState!.getFilePathInSaveDirectory('thin.sav'), info.saveGameInfo)
      G.TheGameState!.loadGame(info)
    })
    const after = await game.ask(() => Engine.G.TheGameLogic!.getFrame()), loaded = (await look(dozer!))!
    check(after < frame + 30 && Math.hypot(loaded.x - saved.x, loaded.y - saved.y) < 40, `a saved game brings back frame ${frame} (it is ${after}), and the dozer stands where he was, ${Math.hypot(loaded.x - saved.x, loaded.y - saved.y).toFixed()} away`)
    await wait(200)
    const again = (await look(dozer!))!
    check(Math.hypot(again.x - gone.x, again.y - gone.y) < 20 && (await things('KINDOF_SELECTABLE', true)).length === all, `he goes on to where he was sent: ${Math.hypot(again.x - gone.x, again.y - gone.y).toFixed()} from where he came to before`)
  },
  async march() {
    // The command center of the enemy is far away: once with a click on it alone, then with the button for an attack on the way
    const [unit] = (await things('KINDOF_CAN_ATTACK', true)).slice(-1), [building] = await things('KINDOF_STRUCTURE', false)
    if (!unit || !building) return check(false, 'there is somebody to send, and somebody to attack')
    for (const command of [null, 'ATTACK_MOVE']) {
      await selectIt(unit)
      await game.page.keyboard.press('s') // Stop
      await wait(20)
      const before = (await look(unit))!, foe = (await look(building))!
      const button = (await lookAround()).buttons.find(it => it.command === command)
      await lookAt(foe.x, foe.y)
      await wait(4)
      const at = (await look(building))!
      if (button) await click(button.x, button.y)
      await click(at.screenX, at.screenY)
      await wait(150)
      const after = await look(unit)
      const gone = after ? Math.hypot(after.x - before.x, after.y - before.y) : NaN
      check(gone > 50, `${before.name} goes for ${foe.name}, ${Math.hypot(foe.x - before.x, foe.y - before.y).toFixed()} away, by ${command ?? 'a click'}: ${gone.toFixed()} in 150 frames. ${await said()}`)
    }
  },
  async fight() {
    const [dozer] = await things('KINDOF_DOZER', true)
    const at = (await look(dozer!))!
    // As if they had been built: they are put there in TypeScript, and Rust gets all anew.
    // Whoever is shot at shoots back, so the other side has only one.
    const field = await openGround(at)
    await game.ask(putTanks, { count: 4, theirs: 1, ...field })
    await wait(4)
    const mine = (await things('KINDOF_CAN_ATTACK', true)).filter(id => id > dozer!), theirs = (await things('KINDOF_CAN_ATTACK', false)).filter(id => id > dozer!)
    // By now the computer has soldiers of his own somewhere.
    const victim = (await Promise.all(theirs.map(look))).filter(it => it !== null).sort((a, b) => Math.hypot(a.x - at.x, a.y - at.y) - Math.hypot(b.x - at.x, b.y - at.y))[0]!
    await lookAt(field.x, field.y)
    await wait(5)
    await shot('armies')
    for (const [index, id] of mine.entries()) {
      const { screenX, screenY } = (await look(id))!
      if (index > 0) await game.page.keyboard.down('Shift')
      await click(screenX, screenY)
      await game.page.keyboard.up('Shift')
    }
    const { screenX, screenY } = (await look(victim.id))!
    await click(screenX, screenY)
    for (let round = 0; round < 60 && (await look(victim.id)) !== null; round++) {
      await wait(10)
      if (round === 3) await shot('fight')
    }
    const after = await look(victim.id)
    check(after === null, `the one that he clicks on is shot and gone: ${victim.name}, health ${victim.health}, then ${after?.health ?? 'gone'}`)
    await shot('fought')
  },
  /** Soldiers into a transport by a click, out of it by its button, into a house, and out of that one. */
  async inside() {
    const [dozer] = await things('KINDOF_DOZER', true)
    const at = (await look(dozer!))!
    const field = await openGround(at), put = await game.ask(putRiders, { count: 4, ...field })
    if (!put) return check(false, 'there are soldiers, a transport and a house for them')
    await wait(4)
    const into = async (holder: number, what: string): Promise<void> => {
      await lookAt(field.x, field.y)
      await wait(5)
      // Who stands behind another is hit beside him: with Shift a click on somebody who is chosen takes him out again.
      const chosen = async (): Promise<number[]> => (await Promise.all(put.soldiers.map(look))).flatMap((it, at) => (it!.isSelected ? [put.soldiers[at]!] : []))
      for (let tries = 0; tries < 16 && (await chosen()).length < put.soldiers.length; tries++) {
        const before = await chosen(), id = put.soldiers.find(id => !before.includes(id))!, { screenX, screenY } = (await look(id))!
        const [aside, up] = ([[0, 0], [0, -12], [7, -6], [-7, -6]] as const)[tries % 4]!
        if (before.length > 0) await game.page.keyboard.down('Shift')
        await click(screenX + aside, screenY + up)
        await game.page.keyboard.up('Shift')
      }
      check((await chosen()).length === put.soldiers.length, `clicks with Shift choose ${put.soldiers.length} soldiers: ${(await chosen()).length}`)
      const { screenX, screenY } = (await look(holder))!
      await click(screenX, screenY)
      await wait(8)
      await shot(`into-${what}`)
      for (let round = 0; round < 40 && (await insideOf(holder)).length < put.soldiers.length; round++) await wait(15)
      check((await insideOf(holder)).length === put.soldiers.length, `a click sends ${put.soldiers.length} soldiers into the ${what}: ${(await insideOf(holder)).length} are in there`)
      await shot(`in-${what}`)
    }
    const outOf = async (holder: number, what: string): Promise<void> => {
      await selectIt(holder)
      await wait(6)
      const button = (await lookAround()).buttons.find(it => it.command === 'EVACUATE')
      if (!button?.isEnabled) return check(false, `the ${what} has a button to let them out`)
      await shot(`of-${what}`)
      await click(button.x, button.y)
      for (let round = 0; round < 40 && (await insideOf(holder)).length > 0; round++) await wait(10)
      await wait(what === 'house' ? 150 : 40) // They go as one at first, since all begin in its middle.
      const places = await Promise.all(put.soldiers.map(async id => (await look(id))!)), one = places[0]!
      check((await insideOf(holder)).length === 0, `its button lets all out of the ${what}: ${(await insideOf(holder)).length} are left, and they stand ${places.map(it => Math.hypot(it.x - one.x, it.y - one.y).toFixed()).join(', ')} from each other`)
      check(places.every((it, at) => places.slice(at + 1).every(other => Math.hypot(it.x - other.x, it.y - other.y) > 3)), `each of them stands in a place of his own beside the ${what}`)
      await shot(`out-${what}`)
    }
    await into(put.transport, 'transport')
    await outOf(put.transport, 'transport')
    await into(put.house, 'house')
    await game.ask(putTarget, put.house)
    const guns = { most: 0, flashing: 0 }
    for (let round = 0; round < 60 && guns.flashing === 0; round++) {
      await wait(1)
      const { all, flashing } = await game.ask(gunsOf)
      guns.most = Math.max(guns.most, all)
      if (flashing > 0) guns.flashing = flashing
    }
    check(guns.most > 0 && guns.flashing > 0, `with an enemy before it ${guns.most} guns look out of its windows, and ${guns.flashing} flash at once`)
    await shot('guns-house')
    await outOf(put.house, 'house')
    check((await game.ask(gunsOf)).all === 0, 'no gun is left at the windows when all are out')

    const yard = await openGround({ x: at.x, y: at.y - 100 }), ride = await game.ask(putBike, yard)
    if (!ride) return check(false, 'there is a bike, and somebody else who can ride it')
    await wait(4)
    await lookAt(yard.x, yard.y)
    await wait(5)
    const [first] = await insideOf(ride.bike)
    for (const id of [ride.rider, ride.bike]) {
      const { screenX, screenY } = (await look(id))!
      await click(screenX, screenY)
      await wait(3)
    }
    for (let round = 0; round < 40 && !(await insideOf(ride.bike)).includes(ride.rider); round++) await wait(10)
    await wait(5)
    const riders = await insideOf(ride.bike), chosen = await game.ask(() => Engine.G.TheInGameUI!.getAllSelectedDrawables()!.map(it => it!.getObject()?.getID()))
    check(riders.length === 1 && riders[0] === ride.rider, `a click puts another rider on a bike, and the first one off: ${riders.join()} of ${ride.rider}`)
    check(chosen.length === 1 && chosen[0] === ride.bike, `who rides on is chosen with his bike: ${chosen.join()} is, the bike is ${ride.bike}`)
    await shot('on-bike')
    // The one who was thrown off gets on again: the bike has not fallen over for the page.
    for (const id of [first!, ride.bike]) {
      const { screenX, screenY } = (await look(id))!
      await click(screenX, screenY)
      await wait(3)
    }
    for (let round = 0; round < 40 && !(await insideOf(ride.bike)).includes(first!); round++) await wait(10)
    check((await insideOf(ride.bike)).join() === `${first}`, `and the first one gets on again by a click: ${(await insideOf(ride.bike)).join()} of ${first}`)

    const fall = await game.ask(putParachute, await openGround(at))
    if (!fall) return check(false, 'there is a parachute')
    let most = 0
    for (let round = 0; round < 90 && (await insideOf(fall.parachute)).length > 0; round++) {
      await wait(4)
      const now = await game.ask(leanOf, fall.man)
      if (now > most) most = now
      if (round === 12) await shot('parachute')
    }
    await wait(5)
    const standing = await game.ask(leanOf, fall.man)
    check(most > 0.01 && standing === 0, `who hangs on a parachute sways, by ${(most * 57.3).toFixed(1)} degrees at most, and stands upright when he is down: ${standing}`)
  },
  /** What lies about and who slips in: a crate of money, a thief of tanks, somebody who hides and somebody who finds him. All of them are chosen by what they can do. */
  async small() {
    const [dozer] = await things('KINDOF_DOZER', true), home = (await look(dozer!))!
    const { x, y } = await openGround(home), money = (): Promise<number> => game.ask(() => Engine.G.ThePlayerList!.getLocalPlayer()!.getMoney().countMoney())
    const put = await game.ask(putSmall, { x, y })
    if (!put) return check(false, 'there are a crate, a thief, somebody who hides and somebody who finds him')
    await wait(6)
    await lookAt(x, y)
    await wait(6)
    const send = async (who: number, to: number): Promise<void> => {
      await selectIt(who)
      const at = await look(to)
      if (at) await click(at.screenX, at.screenY)
      else check(false, 'whom he shall go to is still there')
    }
    const before = await money()
    await shot('small')
    await send(put.collector, put.crate)
    for (let left = 40; left > 0 && (await look(put.crate)); left--) await wait(10)
    await shot('small-crate')
    check(!(await look(put.crate)) && (await money()) === before + put.worth, `a click on a crate brings its money: from ${before} to ${await money()}`)

    await send(put.thief, put.tank)
    const isMine = (id: number): Promise<boolean> => game.ask(id => Engine.G.TheGameLogic!.findObjectByID(id)?.getControllingPlayer() === Engine.G.ThePlayerList!.getLocalPlayer(), id)
    for (let left = 60; left > 0 && !(await isMine(put.tank)); left--) await wait(10)
    await wait(20)
    await shot('small-thief')
    const [thief, tank] = [await look(put.thief), await look(put.tank)]
    check(await isMine(put.tank), `a click sends the thief into the tank of the enemy, and it is his: the tank ${tank ? `has ${tank.health}` : 'is gone'}, the thief ${thief ? `stands at ${thief.x.toFixed()},${thief.y.toFixed()}, ${tank ? Math.hypot(thief.x - tank.x, thief.y - tank.y).toFixed() : '-'} away` : 'is inside or gone'}. ${await said()}`)

    // StealthLookType: 5 is invisible, 3 is found out.
    const seen = (id: number): Promise<number> => game.ask(id => Engine.G.TheGameLogic!.findObjectByID(id)?.getDrawable()?.m_stealthLook ?? -1, id)
    for (let left = 40; left > 0 && (await seen(put.ghost)) !== 5; left--) await wait(10)
    check((await seen(put.ghost)) === 5, `somebody of the enemy's hides, and is not seen: ${await seen(put.ghost)}`)
    await shot('small-hidden')
    await game.ask(putFinder, put.ghost)
    for (let left = 40; left > 0 && (await seen(put.ghost)) === 5; left--) await wait(10)
    await wait(10)
    await shot('small-found')
    check((await seen(put.ghost)) === 3, `somebody who finds him comes, and he is seen: ${await seen(put.ghost)}. ${await said()}`)
  },
  async win() {
    for (let left = 15; left > 0; left--) {
      const [building] = await things('KINDOF_STRUCTURE', false)
      if (!building) break
      const at = (await look(building))!
      const known = new Set(await things('KINDOF_CAN_ATTACK', true))
      await game.ask(putTanks, { count: 8, x: at.x + 190, y: at.y, theirs: 0 })
      await wait(4)
      await lookAt(at.x + 60, at.y)
      await wait(10)
      for (const [index, id] of (await things('KINDOF_CAN_ATTACK', true)).filter(id => !known.has(id)).entries()) {
        const { screenX, screenY } = (await look(id))!
        if (index > 0) await game.page.keyboard.down('Shift')
        await click(screenX, screenY)
        await game.page.keyboard.up('Shift')
      }
      // Those who stand nearby may have shot it down by now.
      const there = await look(building)
      if (there) await click(there.screenX, there.screenY)
      for (let round = 0; round < 90 && (await look(building)) !== null; round++) await wait(20)
      await shot('base')
      check((await look(building)) === null, `a building of the enemy's is shot down: ${at.name}, health ${at.health}`)
    }
    // The map's own scripts say who has won, and they look only now and then.
    const sign = async (): Promise<string> => (await game.windows()).find(window => /Victorious|Defeat/.test(window.name))?.name ?? ''
    for (let left = 30; left > 0 && !(await sign()); left--) await wait(10)
    await shot('won')
    check(/Victorious/.test(await sign()), `he has won, and it says so: ${await sign()}`)
    for (let left = 60; left > 0 && !(await game.windows()).some(window => /ScoreScreen/.test(window.name)); left--) await new Promise(done => setTimeout(done, 1000))
    await new Promise(done => setTimeout(done, 3000))
    await shot('score')
    check((await game.windows()).some(window => /ScoreScreen/.test(window.name)), 'the score is there')
  },
}
/** Only when asked for by name, on a map that has such a thing */
const extra: typeof steps = {
  /** A helicopter lets soldiers down on ropes. */
  async ropes() {
    const [dozer] = await things('KINDOF_DOZER', true), home = (await look(dozer!))!, to = { x: home.x + 40, y: home.y - 240 }
    const put = await game.ask(putDroppers, { count: 4, ...to })
    if (!put) return check(false, 'there is a helicopter with ropes and soldiers for it')
    await wait(150)
    await selectIt(put.ship)
    await lookAt(to.x, to.y)
    await game.ask(({ x, y }) => {
      const { Coord3D, G, GameMessage_Type } = Engine
      G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_COMBATDROP_AT_LOCATION).appendLocationArgument(new Coord3D(x, y, G.TheTerrainLogic!.getGroundHeight(x, y)))
    }, to)
    let ropes = 0, between = 0
    for (let round = 0; round < 120 && !(ropes > 0 && (await insideOf(put.ship)).length === 0 && round % 10 === 0); round++) {
      await wait(6)
      const now = await game.ask(countRopes, put.ship), soldiers = (await Promise.all(put.soldiers.map(look))).filter(it => it !== null), ship = (await look(put.ship))!
      const hanging = soldiers.filter(it => it.z > home.z + 8 && it.z < ship.z - 8).length
      if (now > ropes || hanging > between) await shot(`ropes-${now}-${hanging}`)
      ropes = Math.max(ropes, now)
      between = Math.max(between, hanging)
    }
    check(ropes > 0, `ropes are seen: ${ropes}`)
    check(between > 0, `soldiers come down on them: ${between} at once`)
    await wait(300)
    const down = (await Promise.all(put.soldiers.map(look))).filter(it => it !== null && Math.abs(it.z - home.z) < 30).length
    check(down === put.soldiers.length && (await insideOf(put.ship)).length === 0, `all are on the ground: ${down} of ${put.soldiers.length}`)
    await wait(360)
    check((await game.ask(countRopes, put.ship)) === 0, 'and the ropes are gone')
    await shot('ropes-after')
  },
  /** An airfield, a jet out of it that flies somewhere and comes home, and what its command center calls over the edge of the map: soldiers and a gunship. */
  async air() {
    const [dozer] = await things('KINDOF_DOZER', true), home = (await look(dozer!))!
    const x = home.x + 40, y = home.y - 260, to = { x: home.x + 60, y: home.y + 330 }
    const put = await game.ask(putAirfield, { x, y })
    if (!put) return check(false, 'there is an airfield that makes jets')
    await wait(10)
    const known = new Set(await things('KINDOF_AIRCRAFT', true))
    await selectIt(put.airfield)
    await shot('air-0-airfield')
    const { buttons } = await lookAround(), button = buttons.find(it => it.command === 'UNIT_BUILD' && it.thing === put.jet)
    if (!button?.isEnabled) return check(false, `the airfield has a button for ${put.jet}, and these: ${buttons.map(it => `${it.command} ${it.thing} ${it.isEnabled}`).join(', ')}`)
    await click(button.x, button.y)
    let jet: number | undefined
    for (let round = 0; round < 120 && jet === undefined; round++) {
      await wait(20)
      jet = (await things('KINDOF_AIRCRAFT', true)).find(id => !known.has(id))
    }
    check(jet !== undefined, `the airfield makes ${put.jet}`)
    if (jet === undefined) return
    await wait(150)
    await lookAt(x, y)
    await wait(6)
    await shot('air-1-parked')
    const parked = (await look(jet))!
    await selectIt(jet)
    await lookAt(to.x, to.y)
    await wait(6)
    const at = await onScreen(to.x, to.y)
    await click(at.x, at.y)
    await lookAt(x, y)
    let highest = 0, farthest = 0
    for (let round = 0; round < 130; round++) {
      await wait(10)
      const now = await look(jet)
      if (!now) break
      if (highest < 15 && now.z - parked.z >= 15) await shot('air-2-takes-off')
      highest = Math.max(highest, now.z - parked.z)
      farthest = Math.max(farthest, Math.hypot(now.x - parked.x, now.y - parked.y))
      if (farthest > 200 && now.z - parked.z < 30 && highest > 60) await shot('air-3-lands')
      if (farthest > 200 && Math.hypot(now.x - parked.x, now.y - parked.y) < 3 && now.z - parked.z < 2) break
    }
    const back = await look(jet)
    check(highest > 60 && farthest > 200, `it takes off and flies: ${highest.toFixed()} high, ${farthest.toFixed()} away`)
    check(back !== null && Math.hypot(back.x - parked.x, back.y - parked.y) < 3, `it comes home and stands where it stood: ${back && Math.hypot(back.x - parked.x, back.y - parked.y).toFixed(1)} beside it`)
    await shot('air-4-home')
    for (const [power, name, kind] of [['SPECIAL_PARADROP_AMERICA', 'soldiers', 'KINDOF_INFANTRY'], ['SPECIAL_SPECTRE_GUNSHIP', 'gunship', 'KINDOF_AIRCRAFT']] as const) {
      const before = new Set(await things(kind, true))
      if (!(await game.ask(callPower, { power, ...to }))) {
        check(false, `the command center has ${power}`)
        continue
      }
      await lookAt(to.x, to.y)
      // They come from the edge of the map, the gunship from the farthest, and a map can be wide.
      let most = 0, hanging = 0
      for (let round = 0, there = 0; round < 300 && there < 24; round++) {
        await wait(15)
        const news = (await Promise.all((await things(kind, true)).filter(id => !before.has(id)).map(look))).filter(it => it !== null)
        most = Math.max(most, news.filter(it => Math.hypot(it.x - to.x, it.y - to.y) < 400).length)
        if (name === 'soldiers') hanging = Math.max(hanging, await game.ask(hangOnParachutes, null))
        if (most > 0 && there++ % 6 === (name === 'soldiers' ? 0 : 5)) await shot(`air-5-${name}-${there}`)
      }
      check(most > 0, `${name} come: ${most} near the place`)
      if (name === 'soldiers') check(hanging > 0, `open parachutes are seen over them, ${hanging} at once`)
    }
  },
  async attacked() {
    // Nobody does anything here, until the computer comes: some of his who fight, at the player's base. By --only, since it takes him some ten minutes of the game.
    const comes = (): Promise<{ frame: number, who: string[], harm: number }> => game.ask(() => {
      const { G, KindOfType } = Engine, here = G.ThePlayerList!.getLocalPlayer()!, mine: { x: number, y: number }[] = [], who: string[] = []
      const all = []
      for (let it = G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) if (!it.isEffectivelyDead()) all.push(it)
      for (const it of all) if (it.getControllingPlayer() === here && it.isKindOf(KindOfType.KINDOF_STRUCTURE)) mine.push(it.getPosition()!)
      for (const it of all) {
        const { x, y } = it.getPosition()!
        if (!it.getControllingPlayer()?.isSkirmishAIPlayer() || it.isKindOf(KindOfType.KINDOF_STRUCTURE) || it.isKindOf(KindOfType.KINDOF_DOZER) || !it.isKindOf(KindOfType.KINDOF_SELECTABLE)) continue
        if (mine.some(at => Math.hypot(at.x - x, at.y - y) < 350)) who.push(it.getTemplate()!.getName())
      }
      // What his buildings lack. An idle dozer repairs them again and again, so it may be that nothing ever falls.
      const buildings = all.filter(it => it.getControllingPlayer() === here && it.isKindOf(KindOfType.KINDOF_STRUCTURE)).map(it => it.getBodyModule()!)
      const score = here.getScoreKeeper()!, lacks = buildings.reduce((sum, body) => sum + body.getMaxHealth() - body.getHealth(), 0)
      return { frame: G.TheGameLogic!.getFrame(), who, harm: lacks + 1000 * (score.m_totalBuildingsLost + score.m_totalUnitsLost) }
    }, null)
    let now = await comes()
    for (let most = 0, round = 0; round < 90 && !(now.harm > 100 && most > 0); round++) {
      await wait(300)
      now = await comes()
      if (now.who.length > most) {
        most = now.who.length
        console.log(`    frame ${now.frame}: ${now.who.join(', ')} are at the base`)
        await shot('attacked')
      }
    }
    check(now.harm > 100, `the computer comes and shoots: in frame ${now.frame} the player's base lacks ${now.harm.toFixed(0)} health`)
  },
  /** A train goes its way with all its cars, and what is seen of it goes with it: --map NAME --only train */
  async train() {
    interface Car { id: number; isEngine: boolean; x: number; y: number; away: number; isHidden: boolean }
    const train = (): Promise<Car[]> => game.ask(() => {
      const all: Car[] = []
      for (let it = Engine.G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) {
        const rails = it.getBehaviorModules().find(module => module instanceof Engine.RailroadBehavior) as InstanceType<typeof Engine.RailroadBehavior> | undefined
        if (!rails) continue
        const { x, y } = it.getPosition()!, draw = it.getDrawable(), seen = draw?.getPosition()
        all.push({ id: it.getID(), isEngine: rails.m_isLocomotive, x, y, away: seen ? Math.hypot(seen.x - x, seen.y - y) : Infinity, isHidden: draw?.isDrawableEffectivelyHidden() ?? true })
      }
      return all
    }, null)
    let before = await train()
    if (!before.length) return check(false, 'the map has a train')
    let [went, apart, seen] = [0, 0, false]
    for (let round = 0; round < 60; round++) {
      await wait(20)
      const now = await train(), engine = now.find(car => car.isEngine), last = before.find(car => car.id === engine?.id)
      if (engine && last) went += Math.hypot(engine.x - last.x, engine.y - last.y)
      apart = Math.max(apart, ...now.map(car => car.away))
      before = now
      seen ||= now.length > 1 && now.every(car => !car.isHidden)
    }
    check(went > 200, `the train of ${before.length} goes: ${went.toFixed()} in 1200 frames`)
    check(seen, `on the map none of it is hidden any more: ${before.map(car => `${car.id} ${car.x.toFixed()},${car.y.toFixed()}${car.isHidden ? ' hidden' : ''}`).join(', ')}`)
    check(apart < 1, `and where it is its picture is: ${apart.toFixed(2)} away at most`)
  },
  /** A bridge that has towers falls to whoever fires at the ground beside one of them: --map NAME --only broken */
  async broken() {
    const put = await game.ask(() => {
      const { Coord3D, G, KindOfType, WeaponSetFlags } = Engine, me = G.ThePlayerList!.getLocalPlayer()!
      let it = G.TheTerrainLogic!.getFirstBridge(), gun = null, most = 0
      while (it && !it.peekBridgeInfo().towerObjectID[0]) it = it.getNext()
      if (!it) return null
      for (let one = G.TheThingFactory!.firstTemplate(); one; one = one.friend_getNextTemplate()) {
        const weapon = one.findWeaponTemplateSet(new WeaponSetFlags())?.m_template[0]
        if (!one.isBuildableItem() || !one.isKindOf(KindOfType.KINDOF_VEHICLE) || one.isKindOf(KindOfType.KINDOF_AIRCRAFT)) continue
        if (!weapon || weapon.m_primaryDamageRadius < 10 || weapon.m_attackRange > 400 || weapon.m_primaryDamage <= most) continue
        [gun, most] = [one, weapon.m_primaryDamage]
      }
      const { from, to, towerObjectID } = it.peekBridgeInfo(), { x, y } = G.TheGameLogic!.findObjectByID(towerObjectID[0]!)!.getPosition()!, length = Math.hypot(to.x - from.x, to.y - from.y)
      const at = { x: x - (to.x - from.x) / length * 130, y: y - (to.y - from.y) / length * 130 }
      for (const aside of [-40, 0, 40]) G.TheThingFactory!.newObject(gun!, me.getDefaultTeam()).setPosition(new Coord3D(at.x + aside, at.y + aside, G.TheTerrainLogic!.getGroundHeight(at.x + aside, at.y + aside)))
      rust.again()
      return { x, y, at }
    }, null)
    if (!put) return check(false, 'the map has a bridge with towers')
    const state = (): Promise<number> => game.ask(() => {
      let it = Engine.G.TheTerrainLogic!.getFirstBridge()
      while (it && !it.peekBridgeInfo().towerObjectID[0]) it = it.getNext()
      return it!.peekBridgeInfo().curDamageState
    }, null)
    await wait(6)
    const guns = (await Promise.all((await things('KINDOF_CAN_ATTACK', true)).map(look))).filter(it => it && Math.hypot(it.x - put.at.x, it.y - put.at.y) < 100)
    await lookAt(put.x, put.y)
    await wait(6)
    await shot('broken-before')
    for (const gun of guns) {
      await selectIt(gun!.id)
      const at = await onScreen(put.x, put.y)
      await game.page.keyboard.down('Control')
      await click(at.x, at.y)
      await game.page.keyboard.up('Control')
    }
    await lookAt(put.x, put.y)
    for (let round = 0; round < 120 && (await state()) < 3; round++) await wait(15)
    await wait(30)
    check((await state()) === 3, `${guns.length} guns fire at the ground beside its tower, and it breaks: its state is ${await state()} of 3`)
    await shot('broken')
  },
  /** Special powers by their buttons: a building taken, a particle cannon, a missile, battle plans. */
  async powers() {
    const [dozer] = await things('KINDOF_DOZER', true), { x, y } = (await look(dozer!))!
    await powers({ game, look, lookAt, lookAround, onScreen, selectIt, click, wait, check, shot, said }, { x, y: y - 260 })
  },
  /** What the rules of the game forbid: --pro noSuperweapons,noAuroras,humvees1 --only rules */
  async rules() {
    const [dozer] = await things('KINDOF_DOZER', true), { x, y } = (await look(dozer!))!
    await rules({ game, look, lookAt, lookAround, onScreen, selectIt, click, wait, check, shot, said }, { x: x - 200, y: y - 260 })
  },
  /** --set rules/wizards.json5 --only wizards */
  async wizards() {
    await construct('power', 120)
    await construct('barracks', 130)
    await wizards({ game, look, lookAt, lookAround, onScreen, selectIt, click, wait, check, shot, said })
  },
  /** What an army does that fights out of hiding: tunnels, holes, fakes, scrap, mobs, thieves, disguises, traps, bikes. */
  async guerrilla() {
    const [dozer] = await things('KINDOF_DOZER', true), { x, y } = (await look(dozer!))!
    await guerrilla({ game, look, lookAt, lookAround, onScreen, selectIt, click, wait, check, shot, said, insideOf }, { x, y: y - 700 })
  },
  /** Over a bridge, and back to its middle: --map NAME --only bridge */
  async bridge() {
    const bridge = await game.ask(() => {
      const it = Engine.G.TheTerrainLogic!.getFirstBridge()
      if (!it) return null
      const { from, to } = it.peekBridgeInfo(), z = it.getBridgeHeight(new Engine.Coord3D((from.x + to.x) / 2, (from.y + to.y) / 2, 0), null)
      return { name: it.getBridgeTemplateName(), from: { x: from.x, y: from.y }, to: { x: to.x, y: to.y }, z }
    })
    if (!bridge) return check(false, 'the map has a bridge')
    const { from, to } = bridge, length = Math.hypot(to.x - from.x, to.y - from.y), along = { x: (to.x - from.x) / length, y: (to.y - from.y) / length }
    /** So far from its beginning, along it */
    const on = (far: number): { x: number; y: number } => ({ x: from.x + along.x * far, y: from.y + along.y * far })
    const farAlong = async (thing: number): Promise<number> => {
      const at = (await look(thing))!
      return (at.x - from.x) * along.x + (at.y - from.y) * along.y
    }
    const known = new Set(await things('KINDOF_CAN_ATTACK', true)), begin = on(-120)
    await game.ask(putTanks, { count: 1, theirs: 0, x: begin.x, y: begin.y })
    await wait(4)
    const [first] = (await things('KINDOF_CAN_ATTACK', true)).filter(id => !known.has(id))
    await selectIt(first!)
    const beyond = on(length + 60)
    await lookAt(beyond.x, beyond.y)
    await wait(4)
    let at = await onScreen(beyond.x, beyond.y)
    await click(at.x, at.y)
    let least = Infinity
    for (let round = 0; round < 80 && (await farAlong(first!)) < length + 30; round++) {
      await wait(10)
      const where = await farAlong(first!)
      if (where > 30 && where < length - 30) least = Math.min(least, (await look(first!))!.z - bridge.z)
      if (round === 15) await lookAt(on(length / 2).x, on(length / 2).y)
      if (where > length / 2 - 30 && where < length / 2 + 30) await shot('bridge-over')
    }
    check((await farAlong(first!)) >= length + 30, `over the bridge ${bridge.name} to the other side: ${(await farAlong(first!)).toFixed()} along its ${length.toFixed()}`)
    check(Math.abs(least) < 8, `and on top of it: ${least.toFixed(1)} beside its height`)
    // Back again, and stop in the middle
    const middle = on(length / 2), home = on(-60)
    await selectIt(first!)
    await lookAt(home.x, home.y)
    await wait(4)
    at = await onScreen(home.x, home.y)
    await click(at.x, at.y)
    for (let round = 0; round < 200 && (await farAlong(first!)) > length / 2 + 15; round++) await wait(2)
    await game.page.keyboard.press('s')
    await wait(20)
    check(Math.abs((await farAlong(first!)) - length / 2) < 60, `it stops on the bridge: ${(await farAlong(first!)).toFixed()} along its ${length.toFixed()}`)
    await shot('bridge-on')
  },
}
const lookAround = () => game.ask(() => eyes.look())
/** What the game tells the player at this moment, what waits for a place, and the last orders. */
const said = (): Promise<string> => game.ask(() => {
  const names = Object.entries(Engine.GameMessage_Type)
  return `The screen says: "${eyes.message()}", waiting for a place: "${eyes.look().pendingPlace}", last orders: ${rust.sent.slice(-6).map(type => names.find(([, number]) => number === type)?.[0]).join(' ')}`
})
/** Somebody else may stand before him: then beside his middle. */
const selectIt = async (id: number): Promise<void> => {
  const it = await look(id)
  if (!it) return check(false, 'whom he shall choose is still there')
  await lookAt(it.x, it.y)
  await wait(4)
  for (const [aside, up] of [[0, 0], [12, 0], [-12, 0], [0, -10], [0, 10], [20, 8]] as const) {
    const { screenX, screenY } = (await look(id))!
    await click(screenX + aside, screenY + up)
    if ((await look(id))?.isSelected) return
  }
  check(false, `a click selects ${(await look(id))?.name}`)
}
const insideOf = (holder: number): Promise<number[]> => game.ask(holder => {
  const { G } = Engine, found: number[] = []
  for (let it = G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) if (it.getContainedBy()?.getID() === holder) found.push(it.getID())
  return found
}, holder)
/** With the dozer that is there, near the command center. */
async function construct(role: Role, frames: number): Promise<void> {
  const before = await lookAround(), dozer = before.mine.find(it => it.role === 'dozer')!, home = before.mine.find(it => it.role === 'center')!
  await selectIt(dozer.id)
  const button = (await lookAround()).buttons.find(it => it.command === 'DOZER_CONSTRUCT' && it.role === role)
  if (!button?.isEnabled) return check(false, `there is a button to build: ${role}`)
  const site = await game.ask(({ id, thing, x, y }) => eyes.site(id, thing, x, y), { id: dozer.id, thing: button.thing, x: home.x, y: home.y })
  if (!site) return check(false, `there is room for ${role}`)
  await click(button.x, button.y)
  await lookAt(site.x, site.y)
  await wait(6)
  const at = await onScreen(site.x, site.y)
  await click(at.x, at.y)
  await wait(20)
  await shot(`build-${role}`)
  const placed = (await lookAround()).mine.find(it => it.name === button.thing)
  if (!placed) return check(false, `${button.thing} is begun. ${await said()}`)
  await wait(100)
  await selectIt(dozer.id)
  const others = (await lookAround()).buttons.filter(it => it.command === 'DOZER_CONSTRUCT')
  check(others.length > 0 && !others.some(it => it.isEnabled), `while he builds all ${others.length} buttons for other buildings are grey: ${others.filter(it => it.isEnabled).map(it => it.thing).join()}`)
  for (let left = frames; left > 0 && !(await lookAround()).mine.find(it => it.id === placed.id)?.isReady; left--) await wait(20)
  const after = await lookAround()
  check(after.mine.find(it => it.id === placed.id)?.isReady ?? false, `the dozer builds ${button.thing} for ${button.cost}: the money went from ${before.money} to ${after.money}, the power from ${before.power} to ${after.power}`)
  const words = await game.ask(() => eyes.message())
  check(words !== '', `and the screen says "${words}"`)
  await shot(`built-${role}`)
}
async function produce(role: Role, isWanted: (button: { role: Role; cost: number }) => boolean): Promise<void> {
  const maker = (await lookAround()).mine.find(it => it.role === role && it.isReady)
  if (!maker) return check(false, `there is a ${role} that makes something`)
  await selectIt(maker.id)
  const before = await lookAround(), button = before.buttons.find(it => it.command === 'UNIT_BUILD' && it.isEnabled && isWanted(it))
  if (!button) return check(false, `the ${role} has a button for a unit`)
  await click(button.x, button.y)
  await wait(10)
  await shot(`train-${role}`)
  const isNew = (it: { name: string; id: number }): boolean => it.name === button.thing && !before.mine.some(({ id }) => id === it.id)
  for (let left = 60; left > 0 && !(await lookAround()).mine.some(isNew); left--) await wait(20)
  await wait(60)
  const after = await lookAround(), unit = after.mine.find(isNew)
  check(unit !== undefined && !unit.isInside, `${maker.name} makes ${button.thing} for ${button.cost}: the money went from ${before.money} to ${after.money}, and it comes out to ${unit?.x.toFixed()},${unit?.y.toFixed()}`)
}

/** A helicopter of the player's side, with soldiers in it who can go down a rope. Runs in the worker. */
function putDroppers({ count, x, y }: { count: number; x: number; y: number }): { ship: number; soldiers: number[] } | null {
  const { ChinookAIUpdateModuleData, Coord3D, G, KindOfType } = Engine, me = G.ThePlayerList!.getLocalPlayer()!
  let soldier = null, ship = null
  for (let it = G.TheThingFactory!.firstTemplate(); it; it = it.friend_getNextTemplate()) {
    const template = it.getFinalOverride()
    if (template.getDefaultOwningSide() !== me.getSide() || !template.isBuildableItem()) continue
    if (!soldier && template.isKindOf(KindOfType.KINDOF_CAN_RAPPEL)) soldier = template
    if (!ship && template.getBehaviorModuleInfo().m_info.some(({ second }) => second instanceof ChinookAIUpdateModuleData)) ship = template
  }
  if (!soldier || !ship) return null
  const put = (template: typeof soldier): ReturnType<NonNullable<typeof G.TheThingFactory>['newObject']> => {
    const it = G.TheThingFactory!.newObject(template, me.getDefaultTeam())!
    it.setPosition(new Coord3D(x, y, G.TheTerrainLogic!.getGroundHeight(x, y)))
    return it
  }
  const helicopter = put(ship)!, soldiers = Array.from({ length: count }, () => put(soldier)!)
  for (const it of soldiers) helicopter.getContain()!.addToContain(it)
  rust.again()
  return { ship: helicopter.getID(), soldiers: soldiers.map(it => it.getID()) }
}
/** Of the kind that this helicopter has. Runs in the worker. */
function countRopes(ship: number): number {
  const { ChinookAIUpdate, G } = Engine, ai = G.TheGameLogic!.findObjectByID(ship)?.getAIUpdateInterface()
  let count = 0
  if (ai instanceof ChinookAIUpdate) for (let it = G.TheGameClient!.firstDrawable(); it; it = it.getNextDrawable()) if (it.getTemplate()!.getName() === ai.friend_getData().m_ropeName) count++
  return count
}
/** An airfield of the player's side, finished, and the first jet that it can make. Runs in the worker. */
function putAirfield({ x, y }: { x: number; y: number }): { airfield: number; jet: string } | null {
  const { BuildableStatus, Coord3D, G, KindOfType, ParkingPlaceBehaviorModuleData } = Engine, me = G.ThePlayerList!.getLocalPlayer()!
  for (let it = G.TheThingFactory!.firstTemplate(); it; it = it.friend_getNextTemplate()) {
    const template = it.getFinalOverride()
    // A carrier is of the same kind.
    if (!template.getBehaviorModuleInfo().m_info.some(({ second }) => second instanceof ParkingPlaceBehaviorModuleData) || !template.isKindOf(KindOfType.KINDOF_FS_AIRFIELD) || template.getDefaultOwningSide() !== me.getSide() || template.getBuildable() !== BuildableStatus.BSTATUS_YES) continue
    const airfield = G.TheThingFactory!.newObject(template, me.getDefaultTeam())!
    airfield.setPosition(new Coord3D(x, y, G.TheTerrainLogic!.getGroundHeight(x, y)))
    G.TheAI!.pathfinder()!.addObjectToPathfindMap(airfield)
    for (const module of airfield.getBehaviorModules()) module.getCreate()?.onBuildComplete()
    const set = G.TheControlBar!.findCommandSet(airfield.getCommandSetString()), jets: string[] = []
    for (let i = 0; i < 12; i++) {
      const jet = set?.getCommandButton(i)?.getThingTemplate()
      if (jet?.isKindOf(KindOfType.KINDOF_AIRCRAFT) && !jet.isKindOf(KindOfType.KINDOF_PRODUCED_AT_HELIPAD)) jets.push(jet.getName())
    }
    rust.again()
    return jets[0] === undefined ? null : { airfield: airfield.getID(), jet: jets[0] }
  }
  return null
}
/** How many of the player here hang on a parachute that is seen. Runs in the worker. */
function hangOnParachutes(): number {
  const { G, KindOfType } = Engine
  let count = 0
  for (let it = G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) {
    const parachute = it.getContainedBy()
    if (parachute?.isKindOf(KindOfType.KINDOF_PARACHUTE) && parachute.getDrawable()?.isDrawableEffectivelyHidden() === false) count++
  }
  return count
}
/** He has the science for it and need not wait, and his command center is told to do it there, as its button does. Runs in the worker. */
function callPower({ power, x, y }: { power: string; x: number; y: number }): boolean {
  const { Coord3D, G, GameMessage_Type, KindOfType, SpecialPowerType } = Engine, me = G.ThePlayerList!.getLocalPlayer()!
  for (let it = G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) {
    if (it.getControllingPlayer() !== me || !it.isKindOf(KindOfType.KINDOF_COMMANDCENTER)) continue
    for (const module of it.getBehaviorModules()) {
      const its = module.getSpecialPower(), template = its?.getSpecialPowerTemplate()
      if (!its || !template || template.getSpecialPowerType() !== SpecialPowerType[power as keyof typeof SpecialPowerType]) continue
      me.grantScience(template.getRequiredScience())
      its.setReadyFrame(0)
      rust.again()
      const msg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_DO_SPECIAL_POWER_AT_LOCATION)!
      msg.appendIntegerArgument(template.getID())
      msg.appendLocationArgument(new Coord3D(x, y, G.TheTerrainLogic!.getGroundHeight(x, y)))
      msg.appendRealArgument(0)
      msg.appendObjectIDArgument(0)
      msg.appendIntegerArgument(0)
      msg.appendObjectIDArgument(it.getID())
      return true
    }
  }
  return false
}

/** Soldiers of the player here, something of his that carries as many, and a house of nobody's that lets them in, chosen by what they are. Runs in the worker. */
function putRiders({ count, x, y }: { count: number; x: number; y: number }): { soldiers: number[]; transport: number; house: number } | null {
  const { BuildableStatus, Coord3D, G, GarrisonContainModuleData, KindOfType, TransportContainModuleData } = Engine
  const me = G.ThePlayerList!.getLocalPlayer()!, neutral = G.ThePlayerList!.getNeutralPlayer()!
  let soldier = null, transport = null, house = null
  for (let it = G.TheThingFactory!.firstTemplate(); it; it = it.friend_getNextTemplate()) {
    const template = it.getFinalOverride(), modules = template.getBehaviorModuleInfo().m_info.map(({ second }) => second)
    const isMine = template.isBuildableItem() && template.getBuildable() === BuildableStatus.BSTATUS_YES && template.getDefaultOwningSide() === me.getSide()
    const carries = modules.find(data => data instanceof TransportContainModuleData), garrison = modules.find(data => data instanceof GarrisonContainModuleData)
    if (isMine && !soldier && template.isKindOf(KindOfType.KINDOF_INFANTRY) && template.isKindOf(KindOfType.KINDOF_CAN_ATTACK) && !template.isKindOf(KindOfType.KINDOF_HERO) && template.getRawTransportSlotCount() === 1) soldier = template
    if (isMine && !transport && carries && carries.m_slotCapacity >= count && template.isKindOf(KindOfType.KINDOF_VEHICLE) && !template.isKindOf(KindOfType.KINDOF_AIRCRAFT)) transport = template
    if (!house && garrison && garrison.m_containMax >= count && template.isKindOf(KindOfType.KINDOF_STRUCTURE) && !template.isBuildableItem() && template.getTemplateGeometryInfo().getBoundingCircleRadius() < 60) house = template
  }
  if (!soldier || !transport || !house) return null
  const put = (template: typeof soldier, player: typeof me, dx: number, dy: number): number => {
    const it = G.TheThingFactory!.newObject(template, player.getDefaultTeam())!, at = [x + dx, y + dy] as const
    it.setPosition(new Coord3D(...at, G.TheTerrainLogic!.getGroundHeight(...at)))
    if (it.isKindOf(KindOfType.KINDOF_STRUCTURE)) G.TheAI!.pathfinder()!.addObjectToPathfindMap(it)
    return it.getID()
  }
  const found = { soldiers: Array.from({ length: count }, (_, i) => put(soldier!, me, i * 22 - 40, 40)), transport: put(transport, me, -40, -40), house: put(house, neutral, 90, -60) }
  rust.again()
  return found
}

/** A bike with its rider, and beside it somebody of another kind who can ride it. Runs in the worker. */
function putBike({ x, y }: { x: number; y: number }): { bike: number; rider: number } | null {
  const { Coord3D, G, RiderChangeContainModuleData } = Engine, me = G.ThePlayerList!.getLocalPlayer()!
  for (let it = G.TheThingFactory!.firstTemplate(); it; it = it.friend_getNextTemplate()) {
    const data = it.getBehaviorModuleInfo().m_info.map(({ second }) => second).find(data => data instanceof RiderChangeContainModuleData)
    const first = data?.m_initialPayload.name, other = data?.m_riders.map(({ m_templateName }) => m_templateName).find(name => name !== '' && name !== first), rider = other && G.TheThingFactory!.findTemplate(other)
    if (!first || !rider) continue
    const [bike, man] = [it, rider].map((template, i) => {
      const thing = G.TheThingFactory!.newObject(template, me.getDefaultTeam())!, at = [x + 70 * i, y] as const
      thing.setPosition(new Coord3D(...at, G.TheTerrainLogic!.getGroundHeight(...at)))
      return thing.getID()
    })
    rust.again()
    return { bike: bike!, rider: man! }
  }
  return null
}
/** Somebody of the player's, high above the ground on a parachute. Runs in the worker. */
function putParachute({ x, y }: { x: number; y: number }): { parachute: number; man: number } | null {
  const { BuildableStatus, Coord3D, G, KindOfType, ParachuteContainModuleData } = Engine, me = G.ThePlayerList!.getLocalPlayer()!
  let parachute = null, man = null
  for (let it = G.TheThingFactory!.firstTemplate(); it; it = it.friend_getNextTemplate()) {
    if (it.getBehaviorModuleInfo().m_info.some(({ second }) => second instanceof ParachuteContainModuleData)) parachute ??= it
    if (it.isKindOf(KindOfType.KINDOF_INFANTRY) && it.isKindOf(KindOfType.KINDOF_CAN_ATTACK) && it.isBuildableItem() && it.getBuildable() === BuildableStatus.BSTATUS_YES && it.getDefaultOwningSide() === me.getSide()) man ??= it
  }
  if (!parachute || !man) return null
  const [chute, soldier] = [parachute, man].map(template => {
    const thing = G.TheThingFactory!.newObject(template, me.getDefaultTeam())!
    thing.setPosition(new Coord3D(x, y, G.TheTerrainLogic!.getGroundHeight(x, y) + 250))
    return thing
  })
  chute!.getContain()!.addToContain(soldier!)
  rust.again()
  return { parachute: chute!.getID(), man: soldier!.getID() }
}
/** How far his picture leans, as the sine of the angle. Runs in the worker. */
function leanOf(id: number): number {
  const row = Engine.G.TheGameLogic!.findObjectByID(id)?.getDrawable()?.getInstanceMatrix().Row
  return row ? Math.hypot(row[2]!, row[6]!) : 0
}
/** Somebody of the enemy's, before the house. Runs in the worker. */
function putTarget(house: number): void {
  const { Coord3D, G, KindOfType } = Engine
  const me = G.ThePlayerList!.getLocalPlayer()!, at = G.TheGameLogic!.findObjectByID(house)!.getPosition()!
  const foe = Array.from({ length: G.ThePlayerList!.getPlayerCount() }, (_, index) => G.ThePlayerList!.getNthPlayer(index)!).find(player => player !== me && player.isPlayableSide())!
  let tank = null
  for (let it = G.TheThingFactory!.firstTemplate(); it && !tank; it = it.friend_getNextTemplate()) if (it.isKindOf(KindOfType.KINDOF_VEHICLE) && it.isKindOf(KindOfType.KINDOF_DOZER)) tank = it
  const it = G.TheThingFactory!.newObject(tank!, foe.getDefaultTeam())!
  it.setPosition(new Coord3D(at.x, at.y - 100, G.TheTerrainLogic!.getGroundHeight(at.x, at.y - 100)))
  rust.again()
}
/** The guns that look out of windows now. Runs in the worker. */
function gunsOf(): { all: number; flashing: number } {
  const { G, ModelConditionFlagType } = Engine, gun = G.TheThingFactory!.findTemplate('GarrisonGun')
  let all = 0, flashing = 0
  for (let draw = G.TheGameClient!.firstDrawable(); draw; draw = draw.getNextDrawable()) {
    if (draw.getTemplate() !== gun) continue
    all++
    if (draw.getModelConditionFlags().test(ModelConditionFlagType.MODELCONDITION_FIRING_A)) flashing++
  }
  return { all, flashing }
}

/** Of the player here: somebody who collects crates, a thief of vehicles. Of the enemy: a tank, and somebody who hides. And a crate of money. Runs in the worker. */
function putSmall({ x, y }: { x: number; y: number }): { crate: number; worth: number; collector: number; thief: number; tank: number; ghost: number } | null {
  const { ConvertToHijackedVehicleCrateCollideModuleData, Coord3D, G, KindOfType, MoneyCrateCollideModuleData, ScienceType, StealthUpdateModuleData, VeterancyCrateCollideModuleData } = Engine
  type Template = NonNullable<ReturnType<NonNullable<typeof G.TheThingFactory>['firstTemplate']>>
  const me = G.ThePlayerList!.getLocalPlayer()!
  const foe = Array.from({ length: G.ThePlayerList!.getPlayerCount() }, (_, index) => G.ThePlayerList!.getNthPlayer(index)!).find(player => player !== me && player.isPlayableSide())
  const find = (isOne: (it: Template) => boolean): Template | null => {
    for (let it = G.TheThingFactory!.firstTemplate(); it; it = it.friend_getNextTemplate()) if (isOne(it)) return it
    return null
  }
  // Whoever is left of the steps before, tanks too, would shoot at them.
  for (let it = G.TheGameLogic!.getFirstObject(); it;) {
    const one = it
    it = it.getNextObject()
    if ((one.isKindOf(KindOfType.KINDOF_INFANTRY) || (one.isKindOf(KindOfType.KINDOF_CAN_ATTACK) && !one.isKindOf(KindOfType.KINDOF_STRUCTURE))) && one.getControllingPlayer() === me) G.TheGameLogic!.destroyObject(one)
  }
  const datas = (it: Template): unknown[] => it.getBehaviorModuleInfo().m_info.map(({ second }) => second)
  const has = (it: Template, Data: new () => object): boolean => datas(it).some(data => data instanceof Data)
  const isHidden = (it: Template): boolean => datas(it).some(data => data instanceof StealthUpdateModuleData && data.m_innateStealth && !data.m_teamDisguised && !data.m_grantedBySpecialPower)
  const isVehicle = (it: Template): boolean => it.isKindOf(KindOfType.KINDOF_VEHICLE) && it.isKindOf(KindOfType.KINDOF_SELECTABLE) && !it.isKindOf(KindOfType.KINDOF_AIRCRAFT) && !it.isKindOf(KindOfType.KINDOF_TRANSPORT) && !it.isKindOf(KindOfType.KINDOF_DRONE) && !it.isKindOf(KindOfType.KINDOF_DOZER) && it.isBuildableItem()
  const isSoldier = (it: Template): boolean => it.isKindOf(KindOfType.KINDOF_INFANTRY) && it.isKindOf(KindOfType.KINDOF_SELECTABLE) && it.isBuildableItem()
  let worth = 0
  const crate = find(it => it.isKindOf(KindOfType.KINDOF_CRATE) && datas(it).some(data => {
    const isOne = data instanceof MoneyCrateCollideModuleData && data.m_moneyProvided > 0 && !data.m_isBuildingPickup && data.m_pickupScience === ScienceType.SCIENCE_INVALID && !data.m_kindof.any()
    if (isOne) worth = data.m_moneyProvided
    return isOne
  }))
  const tank = find(it => isVehicle(it) && it.isKindOf(KindOfType.KINDOF_CAN_ATTACK) && !isHidden(it))
  const thief = find(it => has(it, ConvertToHijackedVehicleCrateCollideModuleData) && isSoldier(it)), collector = find(it => isSoldier(it) && !isHidden(it) && !has(it, VeterancyCrateCollideModuleData) && it.isKindOf(KindOfType.KINDOF_CAN_ATTACK))
  const ghost = find(it => isSoldier(it) && isHidden(it))
  if (!foe || !crate || !tank || !thief || !collector || !ghost) {
    console.log(`There is no ${Object.entries({ foe, crate, tank, thief, collector, ghost }).filter(([, it]) => !it).map(([name]) => name).join()}`)
    return null
  }
  const put = (template: Template, player: typeof me | null, dx: number, dy: number): number => {
    const it = G.TheThingFactory!.newObject(template, player?.getDefaultTeam() ?? null), at = [x + dx, y + dy] as const
    it.setPosition(new Coord3D(...at, G.TheTerrainLogic!.getGroundHeight(...at)))
    return it.getID()
  }
  const made = { crate: put(crate, null, 0, 0), worth, collector: put(collector, me, -60, 10), thief: put(thief, me, 20, 40), tank: put(tank, foe, 80, 40), ghost: put(ghost, foe, 60, -50) }
  // Nobody shoots, so that each can be looked at.
  for (const id of [made.tank, made.ghost]) G.TheGameLogic!.findObjectByID(id)!.setDisabled(Engine.DisabledType.DISABLED_HELD)
  rust.again()
  return made
}
/** Somebody of the player here who finds who hides, beside him. Runs in the worker. */
function putFinder(ghost: number): void {
  const { Coord3D, G, KindOfType, StealthDetectorUpdateModuleData } = Engine, { x, y } = G.TheGameLogic!.findObjectByID(ghost)!.getPosition()!
  for (let it = G.TheThingFactory!.firstTemplate(); it; it = it.friend_getNextTemplate()) {
    if (!it.isBuildableItem() || !it.isKindOf(KindOfType.KINDOF_SELECTABLE) || it.isKindOf(KindOfType.KINDOF_STRUCTURE) || it.isKindOf(KindOfType.KINDOF_AIRCRAFT)) continue
    if (!it.getBehaviorModuleInfo().m_info.some(({ second }) => second instanceof StealthDetectorUpdateModuleData && !second.m_initiallyDisabled)) continue
    G.TheThingFactory!.newObject(it, G.ThePlayerList!.getLocalPlayer()!.getDefaultTeam()).setPosition(new Coord3D(x - 40, y, G.TheTerrainLogic!.getGroundHeight(x - 40, y)))
    return rust.again()
  }
}

/** Tanks of the player here and of one other in a row, opposite each other, or only of the one who sits here: those with the largest gun that his side builds. Runs in the worker. */
function putTanks({ count, theirs = count, x, y }: { count: number; theirs?: number; x: number; y: number }): void {
  const { BuildableStatus, Coord3D, DamageType, G, KindOfType, WeaponSetFlags } = Engine
  const me = G.ThePlayerList!.getLocalPlayer(), all = Array.from({ length: G.ThePlayerList!.getPlayerCount() }, (_, index) => G.ThePlayerList!.getNthPlayer(index)!).filter(player => player.isPlayableSide() && !player.isPlayerObserver())
  const foe = all.find(player => player !== me), players = all.filter(player => player === me || player === foe)
  players.forEach((player, side) => {
    const many = player === G.ThePlayerList!.getLocalPlayer() ? count : theirs
    let tank = null, most = 0
    for (let template = G.TheThingFactory!.firstTemplate(); template; template = template.friend_getNextTemplate()) {
      const isBuilt = template.isBuildableItem() && template.getBuildable() === BuildableStatus.BSTATUS_YES && template.getDefaultOwningSide() === player.getSide()
      const isTank = template.isKindOf(KindOfType.KINDOF_VEHICLE) && !template.isKindOf(KindOfType.KINDOF_TRANSPORT) && !template.isKindOf(KindOfType.KINDOF_AIRCRAFT)
      const weapon = template.findWeaponTemplateSet(new WeaponSetFlags())?.m_template[0]
      if (isBuilt && isTank && weapon && weapon.m_damageType === DamageType.DAMAGE_ARMOR_PIERCING && weapon.m_primaryDamage > most) [tank, most] = [template, weapon.m_primaryDamage]
    }
    for (let i = 0; i < many; i++) {
      const it = G.TheThingFactory!.newObject(tank, player.getDefaultTeam()), at = [x + (side * 2 - 1) * 90, y + (i - many / 2) * 35] as const
      it.setPosition(new Coord3D(...at, G.TheTerrainLogic!.getGroundHeight(...at)))
      it.setOrientation(side * Math.PI)
    }
  })
  rust.again()
}

try {
  const hands = { game, things, look, lookAt, lookAround, onScreen, selectIt, click, wait, check, shot, said, count: Number(options.armies), seat: Number(options.play) }
  // Among many he does what one does among two, and gives up at the end instead of beating them all.
  const { surrender, ...first } = Object.fromEntries(Object.entries(many).map(([name, step]) => [name, () => step(hands)])), { small, inside, air } = steps
  const mine = { ...first, drive: steps.drive, around: steps.around, build: steps.build, save: steps.save, small, inside, air, fight: steps.fight, march: steps.march, powers: extra.powers }
  for (const [name, step] of Object.entries(options.armies ? { ...mine, ...extra, surrender } : { ...steps, ...extra })) {
    if (only ? !only.has(name) : options.armies ? !(name in mine && name !== 'steps' && name !== 'recording' || name === 'surrender') : name in extra) continue
    console.log(`-- ${name}`)
    await step!()
  }
  const found = await game.ask(() => (self as unknown as { found: string[] }).found)
  check(found.length === 0, `in every frame the twins are as Rust has them${found.length ? `\n${found.join('\n')}` : ''}`)
  console.log(`not there yet: ${await game.page.locator('#missing').getAttribute('data-all', { timeout: 2000 }).catch(() => '')}`)
  console.log(await game.times())
} finally {
  await game.close()
}
process.exitCode = failures > 0 ? 1 : 0
