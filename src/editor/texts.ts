// The texts of a mission, as they stand in map.str beside the map: a name, the text in quotation marks, and END. The game reads one byte a letter there. Texts with others, as Russian ones, are written in UTF-8, and the first line says so.

import { inOrder } from './doc.ts'
import type { Text } from './map.ts'

/** csf.ts looks for it. */
const SAYS = '// UTF-8'
/** What programs make of ', " and ... while one writes, and what every letter of the game has */
const PLAIN: Readonly<Record<string, string>> = { '‘': "'", '’': "'", '‚': ',', '“': '"', '”': '"', '„': '"', '–': '-', '—': '-', '…': '...', '\u00a0': ' ' }

export function writeTexts(texts: ReadonlyMap<number, Text>): Uint8Array {
  const all = inOrder(texts).map(({ name, text }) => `${name}\n"${text.replace(/[\\"]/g, '\\$&').replace(/\r?\n/g, '\\n')}"\nEND\n`).join('\n')
  const plain = all.replace(/[‘’‚“”„–—…\u00a0]/g, letter => letter === '“' || letter === '”' || letter === '„' ? '\\"' : PLAIN[letter]!)
  return /^[\0-\xfe]*$/.test(plain) ? Uint8Array.from(plain, letter => letter.charCodeAt(0)) : new TextEncoder().encode(`${SAYS}\n\n${all}`)
}

export function readTexts(file: Uint8Array): Omit<Text, 'id'>[] {
  const isUtf8 = new TextDecoder('latin1').decode(file.subarray(0, SAYS.length)) === SAYS
  let all = ''
  if (isUtf8) all = new TextDecoder().decode(file)
  else for (const byte of file) all += String.fromCharCode(byte)
  const texts: Omit<Text, 'id'>[] = []
  for (const [, name = '', text = ''] of all.replace(/^[ \t]*\/\/.*$/gm, '').matchAll(/^[ \t]*(\S[^\n"]*?)\s*\n\s*"((?:[^"\\]|\\[^])*)"[^\n]*\n\s*END\b/gim)) {
    texts.push({ name, text: text.replace(/\s*\n\s*/g, ' ').replace(/\\([^])/g, (_, letter: string) => letter === 'n' ? '\n' : letter === 't' ? '\t' : letter) })
  }
  return texts
}
