// The table of traits (models/traits.json5) as the tools have it: that of a folder with models, or of the pack in whose assets/ they lie, or else ours.

import { existsSync, readFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { wordOf } from '../../src/formats/conditions.ts'
import type { Trait } from '../../src/formats/traits.ts'
import { linesFor, readTraitsTable, type TableSaid, type TraitLine, type TraitsTable } from '../../src/formats/traitstable.ts'

export const TABLE = 'traits.json5'
const OURS = fileURLToPath(new URL('../../models', import.meta.url))

export function tableIn(folder = OURS): { table: TraitsTable; mistakes: TableSaid[] } {
  const isOfPack = existsSync(join(folder, '../pack.json5')), own = join(folder, isOfPack ? '..' : '', TABLE)
  return readTraitsTable(existsSync(own) ? readFileSync(own, 'utf8') : isOfPack ? 'traits: {}' : readFileSync(join(OURS, TABLE), 'utf8'))
}
/** For one file, as the page gets it */
export function traitsFor(table: TraitsTable, file: string): { traits?: TraitLine[] } {
  const traits = linesFor(table, basename(file))
  return traits.length > 0 ? { traits } : {}
}

/** How a trait is called for people: `shade (parked)` */
export const calledWith = ({ name, when }: Pick<Trait, 'name' | 'when'>): string => (when.length > 0 ? `${name} (${when.map(wordOf).join(', ')})` : name)
/** As a tool shows it: whatever something waits for, here it waits for bit 0 of `UnitLook.answers`. */
export const waitsForRow = (lines: readonly TraitLine[]): TraitLine[] => lines.map(line => (line.when.length > 0 ? { ...line, when: [{ name: 'parked', value: '' }] } : line))
