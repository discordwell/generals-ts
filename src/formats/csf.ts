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

// Translated to TypeScript and changed: GameText.cpp, the functions of GameTextManager that read the two kinds of files,
// compiled (CSF) and plain text (STR). The class itself is in src/engine/gametext.ts.

/** What is used here of the C++'s `File`. `read` returns how many bytes it has put into the buffer. */
export interface Readable {
  read(buffer: Uint8Array, bytes: number): number
}

/** One label with its text. The C++ also keeps the name of the spoken version, which nothing asks for. */
export class StringInfo {
  label = ''
  text = ''
  speech = ''
}

const CSF_ID = 0x43534620 // 'CSF '
const CSF_LABEL = 0x4c424c20 // 'LBL '
const CSF_STRING = 0x53545220 // 'STR '
const CSF_STRINGWITHWAVE = 0x53545257 // 'STRW'
const sizeofCSFHeader = 24

const MAX_UITEXT_LENGTH = 10 * 1024
const EOF = 0xff // The C++ compares a signed char with -1, so a byte 255 in a text counts as the end of the file.
const NEWLINE = 10
const SPACE = 32
const QUOTE = 34
const SLASH = 47
const BACKSLASH = 92

// The buffers of the C++'s class, one behind the other as there. A text that is too long runs on into the next one, and one that
// breaks off keeps the end of the text before it. Pointers into them are offsets.
const m_buffer = 0
const m_buffer2 = MAX_UITEXT_LENGTH
const m_buffer3 = 2 * MAX_UITEXT_LENGTH
const memory = new Uint8Array(3 * MAX_UITEXT_LENGTH + (2 * MAX_UITEXT_LENGTH + 1) * 2)
const m_tbuffer = new Uint16Array(memory.buffer, 3 * MAX_UITEXT_LENGTH)
const m_tbufferBytes = memory.subarray(3 * MAX_UITEXT_LENGTH)

/** The constructor of GameTextManager does this. */
export function clearBuffers(): void {
  memory.fill(0)
}

const byte = new Uint8Array(1)
const int = new Int32Array(1)
const intBytes = new Uint8Array(int.buffer)

const iswspace = (ch: number): boolean => ch === SPACE || (ch >= 9 && ch <= 13)
const isdigit = (ch: number): boolean => ch >= 48 && ch <= 57
const isalpha = (ch: number): boolean => (ch >= 97 && ch <= 122) || (ch >= 65 && ch <= 90)

/** Compares without regard to upper and lower case of A to Z, and of no other letter. */
export function stricmp(a: string, b: string): number {
  for (let i = 0; ; i++) {
    let x = i < a.length ? a.charCodeAt(i) : 0
    let y = i < b.length ? b.charCodeAt(i) : 0
    if (x >= 65 && x <= 90) x += 32
    if (y >= 65 && y <= 90) y += 32
    if (x !== y || x === 0) return x - y
  }
}

function strlen(at: number): number {
  return memory.indexOf(0, at) - at
}

function asciiString(at: number): string {
  let s = ''
  for (let ch; (ch = memory[at]!) !== 0; at++) s += String.fromCharCode(ch)
  return s
}

function unicodeString(string: Uint16Array): string {
  let s = ''
  for (let i = 0; string[i] !== 0; i++) s += String.fromCharCode(string[i]!)
  return s
}

/** Reads an `Int`. At the end of the file the old value stays. */
function readInt(file: Readable, old: number): number {
  int[0] = old
  file.read(intBytes, 4)
  return int[0]!
}

function stripSpaces(string: Uint16Array): void {
  let last = 0
  let skipall = true
  let str = 0
  let ptr = 0
  let ch
  while ((ch = string[ptr++]!) !== 0) {
    if (ch === SPACE) {
      if (last === SPACE || skipall) continue
    }
    if (ch === NEWLINE || ch === 9) {
      // remove last space
      if (last === SPACE) str--
      skipall = true // skip all spaces
      last = string[str++] = ch
      continue
    }
    last = string[str++] = ch
    skipall = false
  }
  if (last === SPACE) str--
  string[str] = 0
}

function removeLeadingAndTrailing(buffer: number): void {
  let first = buffer
  let ptr = buffer
  while (iswspace(memory[first]!)) first++
  while ((memory[ptr++] = memory[first++]!) !== 0);
  ptr -= 2
  while (ptr > buffer && iswspace(memory[ptr]!)) ptr--
  ptr++
  memory[ptr] = 0
}

/** `input` is the rest of the line that has been read already. */
function readToEndOfQuote(file: Readable, input: number, out: number, wavefile: number, maxBufLen: number): void {
  let inLine = true
  const next = (): number | null => {
    if (inLine) {
      const ch = memory[input++]
      // A line that fills m_buffer can make this read what it writes to `wavefile` for ever. The C++ crashes then.
      if (ch === undefined) throw new Error('readToEndOfQuote: line too long')
      if (ch !== 0) return ch
      inLine = false // have exhausted the input buffer
    }
    return readChar(file)
  }

  let slash = false
  while (maxBufLen) {
    let ch = next()
    // Changed: at the end of the file the C++ reads zeros for ever, here or below, and the game hangs. A text ends with its file.
    if (ch === null) break
    if (ch === EOF) return
    if (ch === NEWLINE) {
      slash = false
      ch = SPACE
    } else if (ch === BACKSLASH && !slash) {
      slash = true
    } else if (ch === BACKSLASH && slash) {
      slash = false
    } else if (ch === QUOTE && !slash) {
      break // done
    } else {
      slash = false
    }
    if (iswspace(ch)) ch = SPACE
    memory[out++] = ch
    maxBufLen--
  }
  memory[out] = 0

  let state = 0
  let len = 0
  for (;;) {
    const ch = next()
    if (ch === null || ch === NEWLINE || ch === EOF) break
    switch (state) {
      case 0:
        if (iswspace(ch) || ch === 61 /* = */) break
        state = 1
      case 1:
        if (isalpha(ch) || isdigit(ch) || ch === 95 /* _ */) {
          memory[wavefile++] = ch
          len++
          break
        }
        state = 2
      case 2:
        break
    }
  }
  memory[wavefile] = 0
  if (len) {
    if (isdigit(memory[wavefile - 1]!)) {
      memory[wavefile++] = 101 // e
      memory[wavefile] = 0
    }
  }
}

function translateCopy(outbuf: Uint16Array, inbuf: number): void {
  let slash = false
  let out = 0
  for (let ch; (ch = memory[inbuf]!) !== 0; inbuf++) {
    if (slash) {
      slash = false
      if (ch === 116 /* t */) outbuf[out++] = 9
      else if (ch === 110 /* n */) outbuf[out++] = NEWLINE
      else outbuf[out++] = ch
    } else if (ch !== BACKSLASH) {
      outbuf[out++] = ch
    } else {
      slash = true
    }
  }
  outbuf[out] = 0
}

function readLine(buffer: number, max: number, file: Readable): boolean {
  let ok = false
  while (max && file.read(byte, 1) === 1) {
    memory[buffer] = byte[0]!
    ok = true
    if (memory[buffer] === NEWLINE) break
    buffer++
    max--
  }
  memory[buffer] = 0
  return ok
}

/** `null` at the end of the file, where the C++ returns 0. */
function readChar(file: Readable): number | null {
  return file.read(byte, 1) === 1 ? byte[0]! : null
}

/** Reads the quoted text whose first line stands in m_buffer. */
function readQuotedLine(file: Readable): void {
  const len = strlen(m_buffer)
  memory[m_buffer + len] = NEWLINE
  memory[m_buffer + len + 1] = 0
  readToEndOfQuote(file, m_buffer + 1, m_buffer2, m_buffer3, MAX_UITEXT_LENGTH)
}

/** How many labels an STR file can hold: 500 more than it has lines END. */
export function getStringCount(file: Readable): number {
  let textCount = 0
  for (;;) {
    if (!readLine(m_buffer, MAX_UITEXT_LENGTH - 1, file)) break
    removeLeadingAndTrailing(m_buffer)
    if (memory[m_buffer] === QUOTE) readQuotedLine(file)
    else if (stricmp(asciiString(m_buffer), 'END') === 0) textCount++
  }
  textCount += 500
  return textCount
}

/** Not in the C++. The game has 7,000, and a header can promise any number. */
const MOST_LABELS = 1 << 20

/** How many labels a CSF file holds, or `null` if it is none. */
export function getCSFInfo(file: Readable): number | null {
  const header = new Int32Array(sizeofCSFHeader / 4) // id, version, num_labels, num_strings, skip, langid
  if (file.read(new Uint8Array(header.buffer), sizeofCSFHeader) !== sizeofCSFHeader) return null
  return header[0] === CSF_ID && header[2]! <= MOST_LABELS ? header[2]! : null
}

/** Fills `stringInfo`, which has as many places as getCSFInfo has counted. */
export function parseCSF(file: Readable, stringInfo: StringInfo[]): boolean {
  let listCount = 0
  let len = 0
  let num_strings = 0
  if (file.read(new Uint8Array(sizeofCSFHeader), sizeofCSFHeader) !== sizeofCSFHeader) return false
  while (file.read(intBytes, 4) === 4) {
    let id = int[0]!
    if (id !== CSF_LABEL) return false
    num_strings = readInt(file, num_strings)
    len = readInt(file, len)
    if (len) file.read(memory.subarray(m_buffer, m_buffer + len), len)
    memory[m_buffer + len] = 0
    stringInfo[listCount]!.label = asciiString(m_buffer)
    let num = 0
    while (num < num_strings) {
      if (file.read(intBytes, 4) !== 4) return false // The C++ reads the last word again, as often as the file says.
      id = int[0]!
      if (id !== CSF_STRING && id !== CSF_STRINGWITHWAVE) return false
      len = readInt(file, len)
      if (len) file.read(m_tbufferBytes.subarray(0, len * 2), len * 2)
      if (num === 0) {
        // only use the first string found
        m_tbuffer[len] = 0
        for (let ptr = 0; m_tbuffer[ptr] !== 0; ptr++) m_tbuffer[ptr] = ~m_tbuffer[ptr]!
        stripSpaces(m_tbuffer)
        stringInfo[listCount]!.text = unicodeString(m_tbuffer)
      }
      if (id === CSF_STRINGWITHWAVE) {
        len = readInt(file, len)
        if (len) file.read(memory.subarray(m_buffer, m_buffer + len), len)
        memory[m_buffer + len] = 0
        if (num === 0 && len) {
          // only use the first string found
          stringInfo[listCount]!.speech = asciiString(m_buffer)
        }
      }
      num++
    }
    listCount++
  }
  return true
}

/**
 * Fills `stringInfo`, which has as many places as getStringCount has counted. False if the file ends before an END.
 * `filterLine` is what parseMapStringFile does with a text besides, which is the same function otherwise.
 */
export function parseStringFile(file: Readable, stringInfo: StringInfo[], filterLine?: (text: string) => string): boolean {
  let listCount = 0, isUtf8 = false
  for (;;) {
    if (!readLine(m_buffer, MAX_UITEXT_LENGTH, file)) break
    removeLeadingAndTrailing(m_buffer)
    // Not in the C++, where each byte is a letter: the editor of this page says it so when a text has others (src/editor/texts.ts).
    if (listCount === 0 && asciiString(m_buffer) === '// UTF-8') isUtf8 = true
    if ((memory[m_buffer] === SLASH && memory[m_buffer + 1] === SLASH) || !memory[m_buffer]) continue
    stringInfo[listCount]!.label = asciiString(m_buffer)
    let readString = false
    for (;;) {
      if (!readLine(m_buffer, MAX_UITEXT_LENGTH - 1, file)) return false
      removeLeadingAndTrailing(m_buffer)
      if (memory[m_buffer] === QUOTE) {
        readQuotedLine(file)
        if (!readString) {
          // Copy string into new home
          translateCopy(m_tbuffer, m_buffer2)
          stripSpaces(m_tbuffer)
          const letters = unicodeString(m_tbuffer), text = isUtf8 ? new TextDecoder().decode(Uint8Array.from(letters, letter => letter.charCodeAt(0))) : letters
          stringInfo[listCount]!.text = filterLine ? filterLine(text) : text
          stringInfo[listCount]!.speech = asciiString(m_buffer3)
          readString = true
        }
      } else if (stricmp(asciiString(m_buffer), 'END') === 0) {
        break
      }
    }
    listCount++
  }
  return true
}
