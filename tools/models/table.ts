// The table of traits (models/traits.json5) as the tools have it: that of a folder with models, or of the pack in whose assets/ they lie, or else ours.

import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { asksOf, type Condition, wordOf } from '../../src/formats/conditions.ts'
import { readOwnModel } from '../../src/formats/ownmodel.ts'
import { type Drawn, type Trait, traitsIn } from '../../src/formats/traits.ts'
import { linesFor, readTraitsTable, type TableSaid, type TraitLine, type TraitsTable } from '../../src/formats/traitstable.ts'
import { readStore, type Stored } from './list.ts'

export const TABLE = 'traits.json5'
const OURS = fileURLToPath(new URL('../../models', import.meta.url))

export function tableIn(folder = OURS): { table: TraitsTable; mistakes: TableSaid[] } {
  const isOfPack = existsSync(join(folder, '../pack.json5')), own = join(folder, isOfPack ? '..' : '', TABLE)
  return readTraitsTable(existsSync(own) ? readFileSync(own, 'utf8') : isOfPack ? 'traits: {}' : readFileSync(join(OURS, TABLE), 'utf8'))
}
/** All models that a table may name, and what the names of their meshes say: those of the folder and of its towns/, and with ours those of the store */
export function modelsIn(folder = OURS, store: readonly Stored[] = folder === OURS ? readStore() : []): Map<string, readonly Drawn[]> {
  const lying = ['', 'towns'].map(below => join(folder, below)).filter(below => existsSync(below)).flatMap(below => readdirSync(below).filter(name => name.endsWith('.glb')).map(name => join(below, name)))
  return new Map([
    ...store.filter(({ replaces }) => replaces).map(({ name, traits = [] }) => [basename(name), traitsIn(traits)] as const),
    ...lying.map(path => [basename(path), readOwnModel(readFileSync(path), path).traits] as const),
  ])
}
/** For one file, as the page gets it */
export function traitsFor(table: TraitsTable, file: string): { traits?: TraitLine[] } {
  const traits = linesFor(table, basename(file))
  return traits.length > 0 ? { traits } : {}
}

/** How a trait is called for people: `shade (parked)` */
export const calledWith = ({ name, when }: Pick<Trait, 'name' | 'when'>): string => (when.length > 0 ? `${name} (${when.map(wordOf).join(', ')})` : name)
/** As a tool shows it: whatever something waits for, here it waits for a bit of `UnitLook.answers`, and each of several steps for one of its own. */
export const waitsForRow = (lines: readonly TraitLine[]): TraitLine[] => lines.map(line => ({ ...line, when: line.when.some(isInSteps) ? line.when.filter(isInSteps) : line.when.length > 0 ? [{ name: 'parked', value: '' }] : [] }))
const isInSteps = ({ name, value }: Condition): boolean => name === 'shot' && value.includes(',')
/** These bits when all of it is so, and of several steps the one with this number, from 0 on */
export const allSo = (lines: readonly TraitLine[], step = 0): number => {
  const asks = asksOf(waitsForRow(lines)), steps = asks.filter(({ name }) => name === 'shot')
  return asks.reduce((bits, one, at) => (one.name !== 'shot' || one === steps[step % steps.length] ? bits | (1 << at) : bits), 0) >>> 0
}
/** Without the steps that are not shown then */
export const shownAt = <One extends Pick<Trait, 'steps'>>(worn: readonly One[], step: number): One[] => worn.filter(one => {
  const all = worn.filter(({ steps }) => one.steps !== '' && steps === one.steps)
  return all.length === 0 || all[step % all.length] === one
})
/** How many pictures it takes to show all steps of what somebody wears */
export const stepsIn = (worn: readonly Pick<Trait, 'steps'>[]): number => Math.max(1, ...worn.map(one => worn.filter(({ steps }) => one.steps !== '' && steps === one.steps).length))
