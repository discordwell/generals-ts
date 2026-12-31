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

// Translated to TypeScript and changed: LanguageFilter.h and LanguageFilter.cpp.

import { type File, File_access, G, LANGUAGE_XOR_KEY, type Ref, SubsystemInterface, nextToken, ref, toLower } from './all.ts'

const BadWordFileName = 'langdata.dat'

const ignoredChars = '-_*\'"'
const unHaxored: Record<string, string> = { 1: 'l', 3: 'e', 4: 'a', 5: 's', 6: 'b', 7: 't', 0: 'o', '@': 'a', $: 's', '+': 't' }

const WEOF = 0xffff
const SPACE = 0x20
const readWord_c = new Uint8Array(2)

export class LanguageFilter extends SubsystemInterface {
  /** The C++'s map passes over upper and lower case: the keys are in lower case here. */
  m_wordList: Map<string, boolean> = new Map()
  m_subWordList: Map<string, boolean> = new Map()
  override destroy(): void {
    this.m_wordList.clear()
    super.destroy()
  }
  override init(): void {
    this.m_wordList.clear()

    // read in the file already.
    const file1 = G.TheFileSystem!.openFile(BadWordFileName, File_access.READ | File_access.BINARY)
    if (file1 === null) {
      return
    }

    const word: number[] = []
    while (this.readWord(file1, word)) {
      if (word.length === 0) {
        continue
      }
      const uniword = ref(String.fromCharCode(...word.map(c => c ^ LANGUAGE_XOR_KEY)))
      this.unHaxor(uniword)
      this.m_wordList.set(toLower(uniword.value), true)
    }

    file1.close()
  }
  override reset(): void { this.init() }
  override update(): void {}
  filterLine(line: Ref<string>): void {
    let buf = line.value

    const newLine = ref(line.value)
    const token = ref('')

    while (nextToken(newLine, token, ' ;,.!?:=\\/><`~()&^%#\n\t')) {
      const pos = buf.indexOf(token.value)
      if (pos === -1) {
        continue
      }

      const len = token.value.length // need to get the length of the original word, not the unhaxor'd word.

      this.unHaxor(token)
      if (this.m_wordList.has(toLower(token.value))) {
        buf = buf.slice(0, pos) + '*'.repeat(len) + buf.slice(pos + len)
      }
    }

    line.value = buf
  }
  /** returning true means that there are more words in the file. So the last one is lost, unless a space comes behind it. */
  readWord(file1: File, buf: number[]): boolean {
    buf.length = 0

    for (;;) {
      const val = file1.read(readWord_c, 2)
      if (val === -1 || val === 0) return false

      const c = readWord_c[0]! | (readWord_c[1]! << 8)
      if (c === WEOF) return false
      if (c === SPACE) return true
      buf.push(c)
    }
  }
  unHaxor(word: Ref<string>): void {
    const len = word.value.length
    let newWord = ''
    for (let i = 0; i < len; ++i) {
      const c = word.value[i]!
      if (c === 'p' || c === 'P') {
        if (i + 1 < len && (word.value[i + 1] === 'h' || word.value[i + 1] === 'H')) {
          newWord += 'f'
          ++i // skip the h
        } else {
          // not a problem at all.
          newWord += c
        }
      } else if (c in unHaxored) {
        newWord += unHaxored[c]
      } else if (!ignoredChars.includes(c)) {
        newWord += c
      }
    }
    word.value = newWord
  }
}

export function createLanguageFilter(): LanguageFilter | null { return new LanguageFilter() }
