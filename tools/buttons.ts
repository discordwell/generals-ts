// Presses every button of an army: one of each thing that it can build stands on a field, and the mouse goes through the buttons of its control bar, one after the other. What comes of each is written down
// (money, what is new and what has gone, upgrades, what the thing is at, what is heard), and what is another in the engine in Rust than in the one in TypeScript is said at the end.
//
//   node tools/buttons.ts FOLDER [options]       FOLDER as for tools/play.ts
//   --armies 2,3      by their places in the list of armies: 2 USA, 3 China, 4 GLA, and the generals behind them
//   --only Airfield   only things and buttons with this in their names
//   --engine both     rust, typescript, or both beside each other
//   --all             says every button, and not only those that differ
//   --original        by the rules of the original, and not by those of Optimized
//   --out FOLDER      where all that was seen goes as lines of JSON, .audit/buttons if it is not said

import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { RULES_LARGE_BATTLES, RULES_ORIGINAL } from '../src/engine/large.ts'
import { type Button, type Eyes, makeEyes } from './eyes.ts'
import { type Game, openGame } from './play.ts'

declare const Engine: typeof import('../src/engine/all.ts')
declare const eyes: Eyes

const { values: options, positionals: [folder] } = parseArgs({
  allowPositionals: true,
  options: { armies: { type: 'string', default: '2' }, only: { type: 'string', default: '' }, engine: { type: 'string', default: 'both' }, all: { type: 'boolean', default: false }, original: { type: 'boolean', default: false }, out: { type: 'string', default: '.audit/buttons' } },
})
if (!folder) throw new Error('usage: node tools/buttons.ts FOLDER [options], see the head of this file')
mkdirSync(options.out, { recursive: true })

/** What a player sees of his side at one moment. */
interface Sight {
  money: number
  power: number
  upgrades: string[]
  /** Of all that is his: how many of each kind. */
  things: Record<string, number>
  /** Of all that is his, whatever upgrades change: health at most, the sets of weapons, bonuses. */
  strength: { health: number; weapons: number; bonus: number }
  /** Of the thing whose buttons are pressed. */
  it: { x: number; y: number; health: number; load: number; queue: number; isIdle: boolean; status: string[]; shape: string[]; weapon: number; upgrades: string[] } | null
}
/** A button, and what came of it: soon, and when all was over that it had begun. */
interface Pressed {
  army: string
  thing: string
  button: string
  isEnabled: boolean
  before: Sight
  soon: Sight
  later: Sight
  /** Frames until what was ordered had come. */
  took: number
  heard: string[]
  said: string
}

const NEED_ENEMY = 1, NEED_NEUTRAL = 2, NEED_ALLY = 4, NEED_PLACE = 0x20

async function press(army: number, isRust: boolean): Promise<Pressed[]> {
  const found: Pressed[] = [], foe = army === 3 ? 4 : 3
  const game: Game = await openGame(folder!, {
    width: 800, height: 600, fast: true, isUnlimited: true, isCardIdle: true, rust: isRust ? '1' : undefined,
    skirmish: { map: 'tournament desert', seed: 5, slots: `HPlayer,0,0,TT,0,${army},0,0,1:HOther,1,0,TT,1,${foe},1,1,1`, cash: 100000, speed: 30, rules: options.original ? RULES_ORIGINAL : RULES_LARGE_BATTLES },
    onMessage: text => { if (!/GL Driver/.test(text)) console.log(`[page] ${text.slice(0, 1000)}`) },
  })
  const { mouse } = game.page
  /** Exactly to this frame, and there it stands while the mouse moves. */
  const until = (frame: number): Promise<void> => game.ask(async frame => {
    const logic = Engine.G.TheGameLogic!
    Engine.WinMainFile.IsIconic = false
    while (logic.getFrame() < frame) await new Promise(done => setTimeout(done, 0))
    Engine.WinMainFile.IsIconic = true
  }, frame)
  const wait = async (frames: number): Promise<void> => until((await game.frame()) + frames)
  const click = async (x: number, y: number, button: 'left' | 'right' = 'left'): Promise<void> => {
    await mouse.move(x, y)
    await wait(2)
    await mouse.down({ button })
    await wait(1)
    await mouse.up({ button })
    await wait(2)
  }
  try {
    await game.until(5)
    await game.evaluate(`void (self.eyes = (${makeEyes})())`)
    await until(20)
    /** One of each thing stands there, buildings around the command center and units on the free field before it, and targets for whoever wants one. */
    const field = await game.ask(() => {
      const { G, Coord3D, KindOfType: K, GUICommandType: C } = Engine, logic = G.TheGameLogic!, me = G.ThePlayerList!.getLocalPlayer()!
      const seen = new Set<string>(), houses: string[] = [], units: string[] = []
      const visit = (name: string): void => {
        if (seen.has(name)) return
        seen.add(name)
        const template = G.TheThingFactory!.findTemplate(name)!
        ;(template.isKindOf(K.KINDOF_STRUCTURE) ? houses : units).push(name)
        const set = G.TheControlBar!.findCommandSet(template.friend_getCommandSetString())
        for (let i = 0; set && i < Engine.MAX_COMMANDS_PER_SET; i++) {
          const button = set.getCommandButton(i), thing = button?.getThingTemplate()
          if (thing && (button!.getCommandType() === C.GUI_COMMAND_UNIT_BUILD || button!.getCommandType() === C.GUI_COMMAND_DOZER_CONSTRUCT)) visit(thing.getName())
        }
      }
      let home = new Coord3D()
      const enemy = Array.from({ length: G.ThePlayerList!.getPlayerCount() }, (_, i) => G.ThePlayerList!.getNthPlayer(i)!).find(player => player !== me && player.isPlayableSide())!
      for (let it = logic.getFirstObject(); it; it = it.getNextObject()) {
        if (it.getControllingPlayer() === me) visit(it.getTemplate()!.getName())
        if (it.getControllingPlayer() === me && it.isKindOf(K.KINDOF_COMMANDCENTER)) home = it.getPosition()!.clone()
      }
      me.setRankLevel(G.TheRankInfoStore!.getRankLevelCount())
      me.addSciencePurchasePoints(60)
      for (let round = 0; round < 4; round++) for (const science of G.TheScienceStore!.m_sciences) me.attemptToPurchaseScience(science.m_science)
      G.ThePartitionManager!.revealMapForPlayerPermanently(me.getPlayerIndex())

      const made: { name: string; id: number; isBuilding: boolean }[] = [], dozer = (() => { for (let it = logic.getFirstObject(); it; it = it.getNextObject()) if (it.getControllingPlayer() === me && it.isKindOf(K.KINDOF_DOZER)) return it.getID() as number; return 0 })()
      const put = (name: string, x: number, y: number, team = me.getDefaultTeam()!): number => {
        const it = G.TheThingFactory!.newObject(G.TheThingFactory!.findTemplate(name)!, team)
        it.setPosition(new Coord3D(x, y, G.TheTerrainLogic!.getGroundHeight(x, y)))
        it.setOrientation(it.isKindOf(K.KINDOF_STRUCTURE) ? it.getTemplate()!.getPlacementViewAngle() : 0)
        if (it.isKindOf(K.KINDOF_STRUCTURE)) {
          G.TheAI!.pathfinder()!.addObjectToPathfindMap(it)
          for (const module of it.getBehaviorModules()) module.getCreate()?.onBuildComplete()
        }
        return it.getID() as number
      }
      for (const name of houses) {
        const own = (() => { for (let it = logic.getFirstObject(); it; it = it.getNextObject()) if (it.getControllingPlayer() === me && it.getTemplate()!.getName() === name) return it; return null })()
        if (own) { made.push({ name, id: own.getID(), isBuilding: true }); continue }
        const site = eyes.site(dozer, name, home.x + 250, home.y + 250)
        if (site) made.push({ name, id: put(name, site.x, site.y), isBuilding: true })
      }
      // Where nobody stands in the way, far from the computer
      let best = { x: 0, y: 0, free: -1 }
      const extent = new Engine.Region3D(), pathfinder = G.TheAI!.pathfinder()!
      G.TheTerrainLogic!.getExtent(extent)
      for (let x = extent.lo.x + 60; x < extent.hi.x - 700; x += 50) for (let y = extent.lo.y + 60; y < extent.hi.y - 500; y += 50) {
        let free = 0
        for (let i = 0; i < 640; i += 20) for (let j = 0; j < 440; j += 20) {
          const cell = pathfinder.getCell(1, Math.floor((x + i) / 10), Math.floor((y + j) / 10))
          if (cell && cell.getType() === 0 && cell.getFlags() === 0) free++
        }
        free -= Math.hypot(x - home.x, y - home.y) / 100
        if (free > best.free) best = { x, y, free }
      }
      // Whoever earns by himself comes first and is sold at the end of his buttons, so that no money comes by chance.
      const earns = ({ name }: { name: string }): number => { const modules = G.TheThingFactory!.findTemplate(name)!.getBehaviorModuleInfo(); return Array.from({ length: modules.getCount() }, (_, i) => modules.getNthName(i)).some(module => ['OCLUpdate', 'AutoDepositUpdate', 'InternetHackContain'].includes(module)) ? 0 : 1 }
      made.sort((a, b) => earns(a) - earns(b))
      units.forEach((name, i) => made.push({ name, id: put(name, Math.round(best.x + 40 + (i % 8) * 70), Math.round(best.y + 40 + Math.floor(i / 8) * 70)), isBuilding: false }))
      const of = (player: typeof enemy, is: (template: NonNullable<ReturnType<NonNullable<typeof G.TheThingFactory>['firstTemplate']>>) => boolean): string => {
        for (let t = G.TheThingFactory!.firstTemplate(); t; t = t.friend_getNextTemplate()) if (t.getDefaultOwningSide() === player.getSide() && is(t) && t.getBuildable() === Engine.BuildableStatus.BSTATUS_YES) return t.getName()
        return ''
      }
      const x = Math.round(best.x + 320), y = Math.round(best.y + 400)
      const targets = { vehicle: put(of(enemy, t => t.isKindOf(K.KINDOF_HARVESTER)), x, y, enemy.getDefaultTeam()!), house: put(of(enemy, t => t.isKindOf(K.KINDOF_FS_BARRACKS)), x + 200, y, enemy.getDefaultTeam()!), place: { x: x - 200, y } }
      // Every power is ready. With Rust this hands all over, and only here: later it would take back what Rust has done since.
      eyes.charge()
      return { side: me.getSide(), made, targets }
    })
    await wait(30)
    console.log(`${isRust ? 'Rust' : 'TypeScript'}, ${field.side}: ${field.made.length} things`)

    const look = (id: number): Promise<Sight> => game.ask(id => {
      const { G, ObjectStatusTypes, ModelConditionFlagType } = Engine, me = G.ThePlayerList!.getLocalPlayer()!, logic = G.TheGameLogic!
      const names = (of: { test(at: number): boolean; getBitNameIfSet(at: number): string | null }, count: number): string[] => Array.from({ length: count }, (_, at) => of.getBitNameIfSet(at)).filter(name => name !== null) as string[]
      const upgrades = (mask: { testForAll?(other: unknown): boolean }): string[] => {
        const found: string[] = []
        for (let it = G.TheUpgradeCenter!.firstUpgradeTemplate(); it; it = it.friend_getNext()) if ((mask as unknown as { testForAll(other: unknown): boolean }).testForAll(it.getUpgradeMask())) found.push(it.getUpgradeName())
        return found.sort()
      }
      const ones = (bits: number): number => bits.toString(2).replace(/[^1]/g, '').length
      const things: Record<string, number> = {}, strength = { health: 0, weapons: 0, bonus: 0 }
      for (let it = logic.getFirstObject(); it; it = it.getNextObject()) {
        if (it.getControllingPlayer() !== me || it.isEffectivelyDead()) continue
        const name = it.getTemplate()!.getName()
        things[name] = (things[name] ?? 0) + 1
        strength.health += it.getBodyModule()?.getMaxHealth() ?? 0
        strength.weapons += ones(it.m_curWeaponSetFlags.m_bits[0]!)
        strength.bonus += ones(it.getWeaponBonusCondition() >>> 0)
      }
      const thing = logic.findObjectByID(id as never), ai = thing?.getAIUpdateInterface(), at = thing?.getPosition()
      return {
        money: me.getMoney().countMoney(), power: me.getEnergy().getProduction() - me.getEnergy().getConsumption(), upgrades: upgrades(me.getCompletedUpgradeMask()), things, strength,
        it: !thing || thing.isEffectivelyDead() ? null : {
          x: at!.x, y: at!.y, health: thing.getBodyModule()?.getHealth() ?? 0, load: thing.getContain()?.getContainCount() ?? 0, queue: thing.getProductionUpdateInterface()?.getProductionCount() ?? 0, isIdle: ai ? ai.isIdle() : true,
          status: names(thing.getStatusBits(), ObjectStatusTypes.OBJECT_STATUS_COUNT), shape: names(thing.getDrawable()!.getModelConditionFlags(), ModelConditionFlagType.MODELCONDITION_COUNT),
          weapon: thing.getCurrentWeapon() ? 1 + (thing.m_weaponSet.m_curWeapon as number) : 0, upgrades: upgrades(thing.getObjectCompletedUpgradeMask()),
        },
      }
    }, id)
    /** As a click on it does, and the camera goes there. */
    const select = async (id: number): Promise<boolean> => {
      await game.ask(id => {
        const { G, GameMessage_Type } = Engine, it = G.TheGameLogic!.findObjectByID(id as never)
        G.TheInGameUI!.deselectAllDrawables()
        if (!it || it.isEffectivelyDead()) return
        G.TheTacticalView!.lookAt(it.getPosition()!)
        const message = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_CREATE_SELECTED_GROUP_NO_SOUND)
        message.appendBooleanArgument(true)
        message.appendObjectIDArgument(it.getID())
        G.TheInGameUI!.selectDrawable(it.getDrawable())
      }, id)
      await wait(4)
      return game.ask(id => Engine.G.TheGameLogic!.findObjectByID(id as never)?.getDrawable()?.isSelected() ?? false, id)
    }
    const nameOf = ({ command, upgrade, power, thing, window }: Button): string => `${command} ${upgrade || power || thing || ''}`.trim() + (upgrade || power || thing ? '' : ` ${window.replace(/^.*Command/, '')}`)
    const LAST = ['SELL', 'SELF_DESTRUCT', 'EXIT_CONTAINER']
    for (const { name, id, isBuilding } of field.made) {
      const done = new Set<string>()
      for (let count = 0; count < 24; count++) {
        if (!(await select(id))) break
        const now = await game.ask(() => eyes.look().buttons.filter(({ row }) => row === 'bar'), null)
        const next = now.filter(button => !done.has(nameOf(button)) && button.command !== 'DOZER_CONSTRUCT' && (options.only === '' || `${name} ${nameOf(button)}`.includes(options.only)))
          .sort((a, b) => Number(LAST.includes(a.command)) - Number(LAST.includes(b.command)))[0]
        if (!next) break
        done.add(nameOf(next))
        await game.ask(() => void eyes.sounds(), null)
        const before = await look(id), from = await game.frame()
        await click(next.x, next.y)
        const waits = await game.ask(() => eyes.look().pendingCommand !== '', null)
        if (waits) {
          const needs = next.options
          const goal = await game.ask(({ targets, needs, id, NEED_ENEMY, NEED_ALLY, NEED_PLACE }) => {
            const { G, Coord3D } = Engine, logic = G.TheGameLogic!, view = G.TheTacticalView!
            const target = needs & NEED_ENEMY ? (logic.findObjectByID(targets.house as never) ?? logic.findObjectByID(targets.vehicle as never)) : needs & NEED_ALLY && !(needs & NEED_PLACE) ? logic.findObjectByID(id as never) : null
            const at = target ? target.getPosition()!.clone() : new Coord3D(targets.place.x, targets.place.y, G.TheTerrainLogic!.getGroundHeight(targets.place.x, targets.place.y))
            view.lookAt(at)
            return { x: at.x, y: at.y, z: at.z + (target ? 6 : 0) }
          }, { targets: field.targets, needs, id, NEED_ENEMY, NEED_ALLY, NEED_PLACE })
          await wait(3)
          const at = await game.ask(({ x, y, z }) => eyes.project(x, y, z), goal)
          await click(at.x, at.y)
          if (await game.ask(() => eyes.look().pendingCommand !== '', null)) await click(400, 60, 'right')
        }
        await until(from + 40)
        const soon = await look(id)
        // What is made or looked for is waited for, all else has ten seconds.
        let later = soon
        const makes = ['UNIT_BUILD', 'PLAYER_UPGRADE', 'OBJECT_UPGRADE'].includes(next.command) && soon.it !== null && soon.it.queue > 0, last = from + (makes ? 4500 : 240)
        const took = (await game.ask(async ({ id, last, makes }) => {
          const logic = Engine.G.TheGameLogic!
          Engine.WinMainFile.IsIconic = false
          while (logic.getFrame() < last && !(makes && (logic.findObjectByID(id as never)?.getProductionUpdateInterface()?.getProductionCount() ?? 0) === 0)) await new Promise(done => setTimeout(done, 0))
          Engine.WinMainFile.IsIconic = true
          return logic.getFrame()
        }, { id, last, makes })) - from
        if (makes) await wait(20) // Whoever was made has come out of the door.
        later = await look(id)
        found.push({ army: field.side, thing: name, button: nameOf(next), isEnabled: next.isEnabled, before, soon, later, took, heard: await game.ask(() => [...new Set(eyes.sounds())].sort(), null), said: await game.ask(() => eyes.message(), null) })
        if (!isBuilding) await game.ask(() => {
          const { G, GameMessage_Type } = Engine
          G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_DO_STOP)
        }, null)
      }
    }
  } catch (error) {
    console.log(`${isRust ? 'Rust' : 'TypeScript'}, army ${army}: ${String((error as Error).stack ?? error).slice(0, 1500)}`)
  }
  await game.close()
  return found
}

/** In words, of what a button has done: only what is another than before, so that both engines can be held against each other. */
function outcome({ before, soon, later, took, said, isEnabled }: Pressed): Record<string, string | number> {
  const to: Record<string, string | number> = { enabled: String(isEnabled) }
  const less = (a: readonly string[], b: readonly string[]): string => a.filter(name => !b.includes(name)).join(' ')
  for (const [when, now] of [['', soon], ['later ', later]] as const) {
    const kinds = new Set([...Object.keys(before.things), ...Object.keys(now.things)])
    to[`${when}money`] = now.money - before.money
    to[`${when}power`] = now.power - before.power
    to[`${when}upgrades`] = less(now.upgrades, before.upgrades)
    to[`${when}things`] = [...kinds].map(kind => [kind, (now.things[kind] ?? 0) - (before.things[kind] ?? 0)] as const).filter(([, more]) => more !== 0).map(([kind, more]) => `${more > 0 ? '+' : ''}${more} ${kind}`).sort().join(', ')
    to[`${when}things`] = String(to[`${when}things`]).split(', ').filter(name => !/Missile|Shell|Projectile|Ping|Crate|Debris|Hulk|Cargo|Stream|Bomb|Rocket$/.test(name)).join(', ')
    for (const what of ['weapons', 'bonus'] as const) to[`${when}${what} of all`] = Math.round(now.strength[what] - before.strength[what])
    if (!before.it || !now.it) to[`${when}is there`] = String(now.it !== null)
    else {
      to[`${when}way`] = Math.round(Math.hypot(now.it.x - before.it.x, now.it.y - before.it.y))
      to[`${when}health`] = Math.round(now.it.health - before.it.health)
      to[`${when}load`] = now.it.load - before.it.load
      to[`${when}queue`] = now.it.queue - before.it.queue
      to[`${when}weapon`] = now.it.weapon
      to[`${when}own upgrades`] = less(now.it.upgrades, before.it.upgrades)
    }
  }
  to['took'] = took
  to['said'] = said
  return to
}
/** So much may a number be another: who drives is a little farther on. */
const isSame = (what: string, a: string | number, b: string | number): boolean =>
  typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) <= (what.endsWith('way') ? Math.max(25, 0.2 * Math.abs(a)) : what === 'took' ? 30 : what.endsWith('health') ? 0.1 * Math.abs(a) + 2 : 0) : a === b

let differ = 0, all = 0
for (const army of options.armies.split(',').map(Number)) {
  const both: Partial<Record<'rust' | 'typescript', Pressed[]>> = {}
  await Promise.all((['rust', 'typescript'] as const).filter(name => options.engine === 'both' || options.engine === name).map(async name => {
    const pressed = (both[name] = await press(army, name === 'rust'))
    writeFileSync(join(options.out, `${army}-${name}.jsonl`), pressed.map(one => JSON.stringify(one)).join('\n'))
  }))
  const { rust, typescript } = both
  for (const one of typescript ?? rust ?? []) {
    all++
    const other = typescript && rust?.find(({ thing, button }) => thing === one.thing && button === one.button), here = outcome(one), name = `${one.army}, ${one.thing}, ${one.button}`
    const say = (of: Record<string, string | number>): string => Object.entries(of).filter(([, value]) => value !== '' && value !== 0 && value !== '+  - ').map(([what, value]) => `${what}: ${value}`).join('; ')
    if (options.all) console.log(`${name}: ${say(here)}`)
    if (!typescript || !rust) continue
    if (!other) {
      differ++
      console.log(`DIFFERS ${name}: nobody has pressed it in Rust`)
      continue
    }
    const there = outcome(other), parts = Object.keys(here).filter(what => !isSame(what, here[what]!, there[what] ?? '(nothing)'))
    if (parts.length === 0) continue
    differ++
    console.log(`DIFFERS ${name}:\n${parts.map(what => `    ${what}: ${here[what] === '' ? 'nothing' : here[what]} | Rust ${there[what] === '' ? 'nothing' : there[what]}`).join('\n')}`)
  }
  // What comes and goes by chance from one moment to the next is looked at as a whole: what one engine never shows or plays.
  if (typescript && rust) {
    const kinds: [string, (one: Pressed) => [string, string][]][] = [
      ['sounds', ({ heard }) => heard.map(name => [name, ''])],
      ...(['shape', 'status'] as const).map((what): [string, (one: Pressed) => [string, string][]] => [what, ({ thing, before, soon, later }) => [before, soon, later].flatMap(({ it }) => (it?.[what] ?? []).map((name): [string, string] => [name, thing]))]),
    ]
    for (const [what, of] of kinds) for (const [where, a, b] of [['Rust', typescript, rust], ['TypeScript', rust, typescript]] as const) {
      const count = (list: readonly Pressed[]): Map<string, { times: number; name: string; things: Set<string> }> => {
        const all = new Map<string, { times: number; name: string; things: Set<string> }>()
        for (const [name, thing] of list.flatMap(of)) {
          const one = all.get(name) ?? { times: 0, name, things: new Set<string>() }
          all.set(name, one)
          one.times++
          if (thing) one.things.add(thing)
        }
        return all
      }
      const there = count(b), never = [...count(a).values()].filter(({ name }) => !there.has(name)).sort((x, y) => y.times - x.times)
      if (never.length > 0) console.log(`NEVER in ${where}, ${what}: ${never.map(({ name, times, things }) => `${name} (${times}${things.size > 0 ? `, ${[...things].slice(0, 3).join(' ')}` : ''})`).join(', ')}`)
    }
  }
  for (const one of typescript ? rust ?? [] : []) if (!typescript!.some(({ thing, button }) => thing === one.thing && button === one.button)) console.log(`DIFFERS ${one.army}, ${one.thing}, ${one.button}: only in Rust`)
}
console.log(`${all} buttons, ${differ} with another end in Rust`)
