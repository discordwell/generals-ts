// Plays with ?rust, the logic in Rust under the client of the engine in TypeScript, as far as it has come, with nothing but the mouse: a click for each thing that a player can do by now. Behind every frame each twin has to stand where
// the thing stands in Rust, and with the same health. Of each step there is a picture.
//
//   node tools/thin.ts FOLDER [--map NAME] [--threads 1] [--draw new] [--out .audit/thin] [--only NAME,NAME] [--blind]      FOLDER as for tools/play.ts
//
// --blind draws nothing and goes as fast as it can: in a quarter of the time, without pictures.

import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { openGame } from './play.ts'

type EngineType = typeof import('../src/engine/all.ts')
declare const Engine: EngineType
declare const rust: import('../src/rust/logic.ts').RustLogic

const { values: options, positionals: [folder] } = parseArgs({
  allowPositionals: true,
  options: { map: { type: 'string', default: 'Meridian' }, threads: { type: 'string', default: '1' }, draw: { type: 'string' }, out: { type: 'string', default: '.audit/thin' }, only: { type: 'string', default: '' }, blind: { type: 'boolean', default: false }, slots: { type: 'string', default: 'HPlayer,0,0,TT,-1,2,0,-1,1:CE,-1,3,1,-1' } },
})
if (!folder) throw new Error('usage: node tools/thin.ts FOLDER [options], see the head of this file')
mkdirSync(options.out, { recursive: true })
const [width, height] = [800, 600]
const game = await openGame(folder, {
  width, height, rust: options.threads, draw: options.draw, isCardIdle: options.blind, fast: options.blind, isUnlimited: options.blind, skirmish: { map: options.map, seed: 1, slots: options.slots, cash: 10000, speed: 30 },
  onMessage: text => console.log(`[page] ${text.slice(0, 1000)}`),
})
const { mouse } = game.page
const only = options.only === '' ? null : new Set(options.only.split(','))
let failures = 0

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
  if (!options.blind) await game.shot(join(options.out, `${name}.png`))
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
// Every frame from here on.
await game.ask(() => {
  const update = rust.UPDATE
  const found: string[] = ((self as unknown as { found: string[] }).found = [])
  rust.UPDATE = function (this: typeof rust) {
    update.call(this)
    const differences = this.differences()
    if (differences.length > 0 && found.length < 50) found.push(`frame ${Engine.G.TheGameLogic!.getFrame()}: ${differences.slice(0, 5).join('; ')}`)
  }
})

const steps: Record<string, () => Promise<void>> = {
  async start() {
    await wait(30)
    await shot('start')
    check((await game.frame()) > 20, 'the game goes on')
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
  async fight() {
    const [dozer] = await things('KINDOF_DOZER', true)
    const at = (await look(dozer!))!
    // As if they had been built: they are put there in TypeScript, and Rust gets all anew.
    await game.ask(putTanks, { count: 3, x: at.x - 60, y: at.y - 160 })
    await wait(4)
    const mine = (await things('KINDOF_CAN_ATTACK', true)).filter(id => id > dozer!), theirs = (await things('KINDOF_CAN_ATTACK', false)).filter(id => id > dozer!)
    const victim = (await look(theirs[0]!))!
    await lookAt(at.x - 60, at.y - 160)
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
  async win() {
    for (let left = 5; left > 0; left--) {
      const [building] = await things('KINDOF_STRUCTURE', false)
      if (!building) break
      const at = (await look(building))!
      const known = new Set(await things('KINDOF_CAN_ATTACK', true))
      await game.ask(putTanks, { count: 5, x: at.x + 190, y: at.y, isAlone: true })
      await wait(4)
      await lookAt(at.x + 60, at.y)
      await wait(10)
      for (const [index, id] of (await things('KINDOF_CAN_ATTACK', true)).filter(id => !known.has(id)).entries()) {
        const { screenX, screenY } = (await look(id))!
        if (index > 0) await game.page.keyboard.down('Shift')
        await click(screenX, screenY)
        await game.page.keyboard.up('Shift')
      }
      const { screenX, screenY } = (await look(building))!
      await click(screenX, screenY)
      for (let round = 0; round < 60 && (await look(building)) !== null; round++) await wait(20)
      await shot('base')
      check((await look(building)) === null, `a building of the enemy's is shot down: ${at.name}, health ${at.health}`)
    }
    await wait(20)
    await shot('won')
    check((await game.windows()).some(window => /Victorious/.test(window.name)), 'he has won, and it says so')
    for (let left = 60; left > 0 && !(await game.windows()).some(window => /ScoreScreen/.test(window.name)); left--) await new Promise(done => setTimeout(done, 1000))
    await new Promise(done => setTimeout(done, 3000))
    await shot('score')
    check((await game.windows()).some(window => /ScoreScreen/.test(window.name)), 'the score is there')
  },
}
/** Tanks of each of the two players in a row, opposite each other, or only of the one who sits here: those with the largest gun that his side builds. Runs in the worker. */
function putTanks({ count, x, y, isAlone = false }: { count: number; x: number; y: number; isAlone?: boolean }): void {
  const { BuildableStatus, Coord3D, DamageType, G, KindOfType, WeaponSetFlags } = Engine
  const players = Array.from({ length: G.ThePlayerList!.getPlayerCount() }, (_, index) => G.ThePlayerList!.getNthPlayer(index)!).filter(player => player.isPlayableSide() && !player.isPlayerObserver())
  players.forEach((player, side) => {
    if (isAlone && player !== G.ThePlayerList!.getLocalPlayer()) return
    let tank = null, most = 0
    for (let template = G.TheThingFactory!.firstTemplate(); template; template = template.friend_getNextTemplate()) {
      const isBuilt = template.isBuildableItem() && template.getBuildable() === BuildableStatus.BSTATUS_YES && template.getDefaultOwningSide() === player.getSide()
      const isTank = template.isKindOf(KindOfType.KINDOF_VEHICLE) && !template.isKindOf(KindOfType.KINDOF_TRANSPORT) && !template.isKindOf(KindOfType.KINDOF_AIRCRAFT)
      const weapon = template.findWeaponTemplateSet(new WeaponSetFlags())?.m_template[0]
      if (isBuilt && isTank && weapon && weapon.m_damageType === DamageType.DAMAGE_ARMOR_PIERCING && weapon.m_primaryDamage > most) [tank, most] = [template, weapon.m_primaryDamage]
    }
    for (let i = 0; i < count; i++) {
      const it = G.TheThingFactory!.newObject(tank, player.getDefaultTeam()), at = [x + (side * 2 - 1) * 90, y + (i - count / 2) * 35] as const
      it.setPosition(new Coord3D(...at, G.TheTerrainLogic!.getGroundHeight(...at)))
      it.setOrientation(side * Math.PI)
    }
  })
  rust.again()
}

try {
  for (const [name, step] of Object.entries(steps)) {
    if (only && !only.has(name)) continue
    console.log(`-- ${name}`)
    await step()
  }
  const found = await game.ask(() => (self as unknown as { found: string[] }).found)
  check(found.length === 0, `in every frame the twins are as Rust has them${found.length ? `\n${found.join('\n')}` : ''}`)
  console.log(`not there yet: ${await game.page.locator('#missing').getAttribute('data-all')}`)
  console.log(await game.times())
} finally {
  await game.close()
}
process.exitCode = failures > 0 ? 1 : 0
