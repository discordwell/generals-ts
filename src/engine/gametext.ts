/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

// Translated to TypeScript and changed: GameText.cpp and GameText.h. The functions that read the files are in src/formats/csf.ts.
//
// Left out, since nothing in the game sees them: m_maxLabelLen, m_language, the list of missing labels that a debug build prints,
// and the title of the window. A lookup table holds the StringInfo itself, where the C++ has a pointer to its label and one to it.

import { clearBuffers, getCSFInfo, getStringCount, parseCSF, parseStringFile, StringInfo, stricmp, type Readable } from '../formats/csf.ts'
import { G } from './globals.ts'
import { ref, type Ref } from './ref.ts'
import { GetRegistryLanguage } from './registry.ts'
import type { SubsystemInterface } from './subsysteminterface.ts'

const File = { READ: 0x01, TEXT: 0x20, BINARY: 0x40 } as const

// WinMain.cpp
const g_strFile = 'data\\Generals.str'
const g_csfFile = (language: string): string => `data\\${language}\\Generals.csf`
/** The last patch of the game brought it, in an archive of its own. Its texts go before all others. Electronic Arts' release does not read it, this is the reference's. */
const PATCH_STR_FILE = 'data\\patch.str'

/** Game text interface object for localised text. */
export interface GameTextInterface extends SubsystemInterface {
  /** Returns the associated labeled unicode text. */
  fetch(label: string, exists?: Ref<boolean> | null): string
  /** The reference's: a text of its own for a label that only Zero Hour's texts have. */
  fetchOrSubstitute(label: string, substituteText: string): string
  /** Returns the same array each time, with other labels in it. */
  getStringsWithLabelPrefix(label: string): string[]
  initMapStringFile(filename: string): void
  readonly m_ownStrings: Map<string, string>
}

export function CreateGameTextInterface(): GameTextInterface {
  return new GameTextManager()
}

/** What `read` makes of the file, or `null` if there is no such file. */
function readFile<T>(filename: string, access: number, read: (file: Readable) => T): T | null {
  const file = G.TheFileSystem!.openFile(filename, File.READ | access)
  if (file === null) return null
  const result = read(file)
  file.close()
  return result
}

const newStringInfo = (count: number): StringInfo[] => Array.from({ length: count }, () => new StringInfo())

const compareLUT = (a: StringInfo, b: StringInfo): number => stricmp(a.label, b.label)

/** As the C library of the reference does it: which of several equal labels is found depends on the way of the search. */
function bsearch(label: string, lut: StringInfo[], count: number): StringInfo | null {
  let l = 0
  let u = count
  while (l < u) {
    const idx = (l + u) >>> 1
    const comparison = stricmp(label, lut[idx]!.label)
    if (comparison < 0) u = idx
    else if (comparison > 0) l = idx + 1
    else return lut[idx]!
  }
  return null
}

export class GameTextManager implements GameTextInterface {
  m_name = ''
  m_textCount = 0
  m_stringInfo: StringInfo[] | null = null
  m_stringLUT: StringInfo[] | null = null
  m_initialized = false
  m_failed = '***FATAL*** String Manager failed to initilaize properly'
  m_patchStringLUT: StringInfo[] = []
  m_mapStringInfo: StringInfo[] | null = null
  m_mapStringLUT: StringInfo[] | null = null
  m_mapTextCount = 0
  /** Ours: what the players of a game have brought (changes.ts), by labels in small letters. What the language has of a name stays. */
  readonly m_ownStrings = new Map<string, string>()
  m_asciiStringVec: string[] = []

  constructor() {
    clearBuffers()
  }

  destroy(): void {
    this.deinit()
  }

  init(): void {
    const csfFile = g_csfFile(GetRegistryLanguage())
    if (this.m_initialized) return
    this.m_initialized = true

    let textCount = readFile(g_strFile, File.TEXT, getStringCount)
    const isStringFile = textCount !== null
    if (!isStringFile) textCount = readFile(csfFile, File.BINARY, getCSFInfo)
    if (textCount === null) return
    this.m_textCount = textCount
    if (this.m_textCount === 0) return

    const stringInfo = (this.m_stringInfo = newStringInfo(this.m_textCount))
    const parsed = isStringFile
      ? readFile(g_strFile, File.TEXT, (file) => parseStringFile(file, stringInfo))
      : readFile(csfFile, File.BINARY, (file) => parseCSF(file, stringInfo))
    if (!parsed) {
      this.deinit()
      return
    }
    this.m_stringLUT = stringInfo.toSorted(compareLUT)

    const patchStringInfo = newStringInfo(readFile(PATCH_STR_FILE, File.TEXT, getStringCount) ?? 0)
    readFile(PATCH_STR_FILE, File.TEXT, (file) => parseStringFile(file, patchStringInfo))
    this.m_patchStringLUT = patchStringInfo.filter(({ label }) => label !== '').sort(compareLUT)
  }

  deinit(): void {
    this.m_stringInfo = null
    this.m_stringLUT = null
    this.m_patchStringLUT = []
    this.m_textCount = 0
    this.m_initialized = false
  }

  update(): void {}

  // What the C++ inherits. This file imports only what it needs, and SubsystemInterface comes with the whole engine.
  getName(): string {
    return this.m_name
  }
  setName(name: string): void {
    this.m_name = name
  }
  postProcessLoad(): void {}
  draw(): void {}
  UPDATE(): void {
    this.update()
  }
  DRAW(): void {
    this.draw()
  }

  reset(): void {
    this.m_mapStringInfo = null
    this.m_mapStringLUT = null
  }

  initMapStringFile(filename: string): void {
    this.m_mapTextCount = readFile(filename, File.TEXT, getStringCount) ?? 0
    const mapStringInfo = (this.m_mapStringInfo = newStringInfo(this.m_mapTextCount))
    readFile(filename, File.TEXT, (file) => parseStringFile(file, mapStringInfo, filterLine))
    this.m_mapStringLUT = mapStringInfo.toSorted(compareLUT)
  }

  fetch(label: string, exists: Ref<boolean> | null = null): string {
    if (this.m_stringInfo === null) {
      if (exists) exists.value = false
      return this.m_failed
    }
    let lookUp = bsearch(label, this.m_patchStringLUT, this.m_patchStringLUT.length) ?? bsearch(label, this.m_stringLUT!, this.m_textCount)
    if (lookUp === null && this.m_mapStringLUT && this.m_mapTextCount) {
      lookUp = bsearch(label, this.m_mapStringLUT, this.m_mapTextCount)
    }
    const own = lookUp === null && this.m_ownStrings.size > 0 ? this.m_ownStrings.get(label.toLowerCase()) : undefined
    if (exists) exists.value = lookUp !== null || own !== undefined
    return lookUp === null ? own ?? `MISSING: '${label}'` : lookUp.text
  }

  fetchOrSubstitute(label: string, substituteText: string): string {
    const exists = ref(false)
    const text = this.fetch(label, exists)
    return exists.value ? text : substituteText
  }

  getStringsWithLabelPrefix(label: string): string[] {
    this.m_asciiStringVec.length = 0
    if (this.m_stringLUT) {
      for (let i = 0; i < this.m_textCount; ++i) {
        if (this.m_stringLUT[i]!.label.startsWith(label)) this.m_asciiStringVec.push(this.m_stringLUT[i]!.label)
      }
    }
    for (const info of this.m_patchStringLUT) {
      if (info.label.startsWith(label) && !this.m_asciiStringVec.includes(info.label)) this.m_asciiStringVec.push(info.label)
    }
    if (this.m_mapStringLUT) {
      for (let i = 0; i < this.m_mapTextCount; ++i) {
        if (this.m_mapStringLUT[i]!.label.startsWith(label)) this.m_asciiStringVec.push(this.m_mapStringLUT[i]!.label)
      }
    }
    return this.m_asciiStringVec
  }
}

function filterLine(text: string): string {
  if (G.TheLanguageFilter === null) return text
  const line = ref(text)
  G.TheLanguageFilter.filterLine(line)
  return line.value
}
