// What the engine has read of a folder of the game, with a mod or without one: all things, upgrades, powers and points with the numbers that a pack can say, and each block of the INI files as it stands there.
//
//   node tools/modpack/read.ts GAME OUT [MOD]     in a process of its own, since an engine reads one game

import { statSync, writeFileSync } from 'node:fs'
import { basename, resolve } from 'node:path'
import { rulesOf } from '../../judge/battles-rules.ts'
import { nodeFolder } from '../../judge/disk.ts'
import { type CommandButton, G, GlobalDataFile, GUICommandType, INI, KindOfType, startsLocked, type ThingTemplate, theTypeTable } from '../../src/engine/all.ts'
import type { DiskFolder } from '../../src/engine/disk.ts'
import { cellsOfFound, type Found, Names } from '../../src/packs/names.ts'
import type { Block } from './ini.ts'

/** A number of a thing: `primary.damage` */
export interface Cell { path: string; now: readonly number[]; isLater: boolean; least: number; most: number }
export interface Known extends Found { cells: Cell[] }
export interface Thing extends Known {
  /** Those who have a button for it, out of an army that somebody can play: whatever its first building and its first units can build, and what that can. */
  builders: string[]
  /** On its own bar, in the order of the buttons: what it builds */
  builds: string[]
  /** One of these for each line: those of a line do for each other. Inner names */
  needs: string[][]
  isBuilding: boolean
  isMan: boolean
  isProjectile: boolean
  about: string
}
export interface Reading {
  sides: [title: string, side: string][]
  things: Thing[]
  others: Known[]
  blocks: Block[]
  /** What a label says */
  texts: [label: string, text: string][]
}

/** A mod beside the game: its files go before the game's of the same path, also where the game has them open and the mod in an archive (src/browser/page/mods.ts). */
export function withMod(game: DiskFolder, mod: DiskFolder): DiskFolder {
  const own = (path: string): DiskFolder | null => {
    const at = path.lastIndexOf('/'), name = path.slice(at + 1).toLowerCase(), folder = at < 0 ? '' : path.slice(0, at)
    return folderIn(mod, folder)?.some(entry => entry.name.toLowerCase() === name) ? mod : null
  }
  return {
    ...game,
    list(path) {
      const mine = folderIn(mod, path) ?? [], names = new Set(mine.map(({ name }) => name.toLowerCase())), theirs = folderIn(game, path) ?? []
      const kept = new Map(theirs.map(entry => [entry.name.toLowerCase(), entry]))
      // A folder that both have keeps the game's name, and both are looked through.
      return [...theirs.filter(({ name }) => !names.has(name.toLowerCase())), ...mine.map(entry => (entry.isDirectory ? kept.get(entry.name.toLowerCase()) ?? entry : entry))]
    },
    read: (path, offset, buffer) => (own(path) ?? game).read(pathIn(own(path) ?? game, path), offset, buffer),
  }
}
/** The path with the letters that this folder has, or null */
const spelled = new WeakMap<DiskFolder, Map<string, string | null>>()
function spelledIn(folder: DiskFolder, path: string): string | null {
  if (path === '') return ''
  const known = spelled.get(folder) ?? new Map<string, string | null>(), key = path.toLowerCase()
  spelled.set(folder, known)
  let found = known.get(key)
  if (found === undefined) {
    const at = path.lastIndexOf('/'), above = spelledIn(folder, at < 0 ? '' : path.slice(0, at)), name = path.slice(at + 1).toLowerCase()
    const entry = above === null ? undefined : folder.list(above).find(entry => entry.name.toLowerCase() === name)
    known.set(key, (found = entry ? (above === '' ? entry.name : `${above}/${entry.name}`) : null))
  }
  return found
}
const pathIn = (folder: DiskFolder, path: string): string => spelledIn(folder, path) ?? path
function folderIn(folder: DiskFolder, path: string): ReturnType<DiskFolder['list']> | null {
  const at = spelledIn(folder, path)
  return at === null ? null : folder.list(at)
}
/** One archive, or a folder as its maker has it */
function modAt(path: string): DiskFolder {
  if (statSync(path).isDirectory()) return nodeFolder(path)
  const { size, mtimeMs } = statSync(path), above = nodeFolder(resolve(path, '..'))
  return { ...above, list: inside => (inside === '' ? [{ name: basename(path), isDirectory: false, size, time: mtimeMs }] : []) }
}

const blocks: Block[] = []
/** Each block goes through the table of its kinds: whatever is read while one is at work belongs to it. */
function listenToBlocks(): void {
  interface Inside { m_buffer: string; readLine(): void }
  const inner = INI.prototype as unknown as Inside, { readLine } = inner
  let lines: string[] | null = null
  inner.readLine = function (this: Inside): void {
    readLine.call(this)
    lines?.push(this.m_buffer)
  }
  for (const [kind, parse] of Object.entries(theTypeTable)) theTypeTable[kind] = ini => {
    const head = (ini as unknown as Inside).m_buffer.replaceAll('\t', ' ').trim().split(/[ =]+/), own: string[] = (lines = [])
    try {
      parse(ini)
    } finally {
      lines = null
    }
    blocks.push({ kind, name: head.slice(1).join(' '), lines: own })
  }
}

const { GUI_COMMAND_DOZER_CONSTRUCT, GUI_COMMAND_UNIT_BUILD } = GUICommandType
const builds = (button: CommandButton | null): string | null => {
  const it = button?.getFinalOverride()
  return it?.getCommandType() === GUI_COMMAND_DOZER_CONSTRUCT || it?.getCommandType() === GUI_COMMAND_UNIT_BUILD ? it.getThingTemplate()?.getName() ?? null : null
}
const known = (found: Found): Known => ({ ...found, cells: cellsOfFound(found).map(({ path, now, isLater, field: { least, most } }) => ({ path, now, isLater, least, most })) })

/** What the engine that runs has read */
export function reading(): Reading {
  const names = new Names(), things: Thing[] = [], builders = new Map<string, string[]>(), bars = new Map<string, string[]>()
  const all = [...names.things()].map((thing): ThingTemplate => thing.getFinalOverride()), sides = G.ThePlayerTemplateStore!.m_playerTemplates.filter(side => side.isPlayableSide() && !startsLocked(side))
  for (const thing of all) bars.set(thing.getName(), G.TheControlBar!.findCommandSet(thing.friend_getCommandSetString())?.getFinalOverride().m_command.map(builds).filter(name => name !== null) ?? [])
  const met = new Set(sides.flatMap(side => [side.getStartingBuilding(), ...side.m_startingUnits]).filter(name => bars.has(name)))
  for (const name of met) for (const other of bars.get(name)!) {
    builders.set(other, [...builders.get(other) ?? [], name])
    // One that comes in several forms is made as one of them.
    for (const one of [other, ...G.TheThingFactory!.findTemplate(other, false)!.getBuildVariations()]) if (bars.has(one)) met.add(one)
  }
  for (const thing of all) {
    const name = thing.getName(), button = names.buttonThatBuilds(name)
    things.push({
      ...known({ kind: 'Object', name, title: thing.getDisplayName(), side: thing.getDefaultOwningSide() }), builders: builders.get(name) ?? [], builds: bars.get(name)!,
      needs: thing.m_prereqInfo.flatMap(need => [need.m_prereqUnits.map(({ unit }) => unit?.getName() ?? '').filter(name => name !== ''), ...need.m_prereqSciences.map(science => [G.TheScienceStore!.getInternalNameForScience(science)])]).filter(names => names.length > 0),
      isBuilding: thing.isKindOf(KindOfType.KINDOF_STRUCTURE), isMan: thing.isKindOf(KindOfType.KINDOF_INFANTRY), isProjectile: thing.isKindOf(KindOfType.KINDOF_PROJECTILE),
      about: button && button.getDescriptionLabel() !== '' ? G.TheGameText!.fetch(button.getDescriptionLabel()) : '',
    })
  }
  return {
    sides: sides.map(side => [side.getDisplayName(), side.getSide()]),
    things, others: names.all().filter(({ kind }) => kind !== 'Object').map(known), blocks: [...blocks], texts: (G.TheGameText as unknown as { m_stringInfo: { label: string; text: string }[] }).m_stringInfo.map(({ label, text }) => [label, text]),
  }
}
/** Lets the engine of this process read `game`, and `mod` over it */
export function read(game: string, mod?: string, isGenerals = false): Reading {
  GlobalDataFile.SHGetSpecialFolderPath = () => 'C:\\Documents'
  listenToBlocks()
  rulesOf(game, isGenerals, mod === undefined ? undefined : folder => withMod(folder, modAt(mod)))
  return reading()
}

if (process.argv[1] === import.meta.filename) {
  const [game, out, mod, isGenerals] = process.argv.slice(2)
  if (!game || !out) throw new Error('usage: node tools/modpack/read.ts GAME OUT [MOD]')
  writeFileSync(out, JSON.stringify(read(game, mod, isGenerals === 'generals')))
}
