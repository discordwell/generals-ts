// A scene that somebody has set for the camera, where no match has what one wants to see from near by: who stands where, and what they are told when (docs/film.md). The functions for the page are sent to its engine's worker as they stand here.

import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { readOwnModel } from '../../src/formats/ownmodel.ts'
import { type Drawn, mixed, OUTFIT_BITS, wornBy } from '../../src/formats/traits.ts'
import { byTable } from '../../src/formats/traitstable.ts'
import { tableIn, traitsFor } from '../models/table.ts'

type EngineType = typeof import('../../src/engine/all.ts')
declare const Engine: EngineType

/** Some of a kind in rows, each row behind the one before it. All places of a scene are beside its middle. */
export interface Troop {
  name: string
  /** As the player's files call it */
  thing: string
  count?: number
  /** So many in a row, so far from each other */
  wide?: number
  apart?: number
  x: number
  y: number
  /** Degrees to the left from east: where they look */
  turn?: number
  /** Above the ground */
  high?: number
  rank?: 0 | 1 | 2 | 3
  /** Of the second player, and else of the first */
  isOther?: boolean
  /** Inside the first one of these, or, if that is an airfield, in a place of it */
  within?: string
  /** What of models/traits.json5 the one with this number has, { "0": "ace, photograph" }, and what nobody else has */
  wears?: Record<string, string>
  without?: string[]
}
/** At this second of the cut, before it begins with a minus */
export interface Command {
  at: number
  who: string
  /** go: each so far from where he stands, or all as one group; attack: who is called so; shoot: at this place; unload: lands or stops there and lets all out */
  do: 'go' | 'march' | 'attack' | 'shoot' | 'unload' | 'stop' | 'die'
  to?: [x: number, y: number] | string
}
export interface Stage {
  at: [x: number, y: number]
  hasSky?: boolean
  troops: Troop[]
  commands: Command[]
}

const known = new Map<string, readonly Drawn[]>()
/** What a thing that is drawn with this model may wear */
function traitsOf(thing: string, model: string): readonly Drawn[] {
  const file = `${model}.glb`, path = join(import.meta.dirname, '../../models', file)
  const read = (): readonly Drawn[] => (existsSync(path) ? byTable(readOwnModel(readFileSync(path), file), traitsFor(tableIn().table, file).traits ?? [], thing).traits : [])
  return known.get(thing) ?? known.set(thing, read()).get(thing)!
}
/** What the thing with this number wears, by its names */
export const wornOf = (number: number, thing: string, model: string, rank: number): string[] => wornBy(mixed(number) >>> (32 - OUTFIT_BITS), traitsOf(thing, model), rank).map(one => one.name)

/** Numbers of things, each behind the last, that make those look as the scene wants them: what somebody wears comes out of his number (src/engine/outfit.ts). `model`: what he is drawn with */
export function numbersOf({ count = 1, wears = {}, without = [], rank = 0 }: Troop, thing: string, model: string, after: number): number[] {
  const isAny = Object.keys(wears).length === 0 && without.length === 0, traits = isAny ? [] : traitsOf(thing, model)
  for (const name of [...without, ...Object.values(wears).flatMap(names => names.split(', '))]) if (!traits.some(one => one.name === name)) throw new Error(`${model} has no ${name}, but ${traits.map(one => one.name).join(', ')}`)
  let last = after
  return Array.from({ length: count }, (_, i) => {
    const wanted = wears[i]?.split(', ') ?? []
    // What comes into the world with somebody gets the numbers behind his.
    for (last += 20; !isAny; last++) {
      const worn = wornOf(last, thing, model, rank)
      if (wanted.every(name => worn.includes(name)) && !without.some(name => !wanted.includes(name) && worn.includes(name))) break
    }
    return last
  })
}

/** In the page: what it draws these with, as the files call it */
export function modelsOf(things: string[]): string[] {
  return things.map(name => {
    const thing = Engine.G.TheThingFactory!.findTemplate(name)
    if (!thing) throw new Error(`There is no ${name} in these files.`)
    const drawn = thing.getDrawModuleInfo().getNthData(0) as { m_conditionStates?: { m_modelName: string }[] } | null
    return drawn?.m_conditionStates?.[0]?.m_modelName.toLowerCase() ?? ''
  })
}

declare const stage: { at: [number, number]; troops: Record<string, number[]> }
/** In the page: all of them in their places. */
export function setStage({ at, hasSky, troops, numbers }: Stage & { numbers: number[][] }): void {
  const { Coord3D, G, KindOfType } = Engine, logic = G.TheGameLogic!, was = logic.m_isInUpdate, here = G.ThePlayerList!.getLocalPlayer()!
  const other = Array.from({ length: G.ThePlayerList!.getPlayerCount() }, (_, i) => G.ThePlayerList!.getNthPlayer(i)!).find(player => player !== here && player.isPlayableSide() && !player.isPlayerObserver()) ?? here
  const set: typeof stage = { at, troops: {} }
  Object.assign(globalThis, { stage: set })
  if (hasSky) G.TheWritableGlobalData!.m_drawSkyBox = 1
  G.ThePartitionManager!.revealMapForPlayerPermanently(here.getPlayerIndex())
  // Or a flash that is hidden when somebody is born stays to be seen.
  logic.m_isInUpdate = true
  for (const [which, { name, thing, wide = 10, apart = 14, x, y, turn = 0, high = 0, rank = 0, isOther = false, within }] of troops.entries()) {
    const template = G.TheThingFactory!.findTemplate(thing)!, towards = (turn * Math.PI) / 180
    set.troops[name] = numbers[which]!.map((number, i) => {
      logic.m_nextObjID = number
      const it = G.TheThingFactory!.newObject(template, (isOther ? other : here).getDefaultTeam())!
      if (rank > 0) it.getExperienceTracker()?.setVeterancyLevel(rank, false)
      // The first row is ahead, and who comes first in it on the left.
      const back = Math.floor(i / wide) * apart, left = ((wide - 1) / 2 - (i % wide)) * apart
      const [east, north] = [Math.fround(at[0] + x - back * Math.cos(towards) - left * Math.sin(towards)), Math.fround(at[1] + y - back * Math.sin(towards) + left * Math.cos(towards))]
      it.setPosition(new Coord3D(east, north, Math.fround(G.TheTerrainLogic!.getGroundHeight(east, north) + high)))
      it.setOrientation(Math.fround(towards))
      const host = within ? logic.findObjectByID(set.troops[within]![0]!)! : null, exit = host?.getObjectExitInterface()
      if (host?.isKindOf(KindOfType.KINDOF_FS_AIRFIELD)) {
        it.setProducer(host)
        exit!.exitObjectViaDoor(it, exit!.reserveDoorForExit(it.getTemplate(), it))
      } else host?.getContain()!.addToContain(it)
      return it.getID()
    })
  }
  logic.m_isInUpdate = was
  Engine.HideControlBar(true)
  G.TheTacticalView!.setHeight(G.TheDisplay!.getHeight())
}
/** In the page: what somebody is told. */
export function command({ who, do: what, to }: Command): void {
  const { CommandSourceType, Coord3D, G, NO_MAX_SHOTS_LIMIT } = Engine, logic = G.TheGameLogic!, by = CommandSourceType.CMD_FROM_PLAYER
  const named = (name: string): import('../../src/engine/all.ts').Object[] => (stage.troops[name] ?? []).flatMap(id => logic.findObjectByID(id) ?? [])
  const place = (x: number, y: number): import('../../src/engine/all.ts').Coord3D => new Coord3D(Math.fround(x), Math.fround(y), G.TheTerrainLogic!.getGroundHeight(x, y))
  const all = named(who), [x, y] = typeof to === 'object' ? to : [0, 0], there = place(stage.at[0] + x, stage.at[1] + y)
  if (what === 'march') {
    const group = G.TheAI!.createGroup()!
    for (const it of all) group.add(it)
    return group.groupMoveToPosition(there, false, by)
  }
  for (const [i, it] of all.entries()) {
    const ai = it.getAIUpdateInterface(), from = it.getPosition()!, victims = typeof to === 'string' ? named(to) : []
    if (what === 'die') it.kill()
    else if (what === 'go') ai?.aiMoveToPosition(place(from.x + x, from.y + y), by)
    else if (what === 'attack') ai?.aiAttackObject(victims[i % victims.length] ?? null, NO_MAX_SHOTS_LIMIT, by)
    else if (what === 'shoot') ai?.aiAttackPosition(there, NO_MAX_SHOTS_LIMIT, by)
    else if (what === 'unload') ai?.aiMoveToAndEvacuate(there, by)
    else ai?.aiIdle(by)
  }
}
/** In the page, for whoever sets a scene: where the first of each troop is, beside its middle and above the ground, and how many live */
export const standing = (): string => Object.entries(stage.troops).map(([name, ids]) => {
  const all = ids.flatMap(id => Engine.G.TheGameLogic!.findObjectByID(id) ?? []), at = all[0]?.getPosition()
  return `${name} ${all.length}${at ? ` ${(at.x - stage.at[0]).toFixed(0)},${(at.y - stage.at[1]).toFixed(0)},${(at.z - Engine.G.TheTerrainLogic!.getGroundHeight(at.x, at.y)).toFixed(0)}` : ''}`
}).join('; ')
