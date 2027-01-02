// Checks the names in src/supporters.ts and writes them at the foot of the README. The credits of the game take them from there by themselves.
//
//   node tools/supporters.ts

import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { cleanLine } from '../src/net/words.ts'
import { SUPPORTERS, type Supporters } from '../src/supporters.ts'

/** So many letters go into one line of the credits, also on the smallest screen. */
const MOST = 40
const ADDRESS = /[@/\\]|\.\p{Ll}{2}|[\p{L}\p{N}]{2}\.\p{L}{2}/u, SITE = /\.(com|net|org|info|me|io|gg|tv)$/i
/** The credits have one colour, and some of these would not be seen in it. */
const PICTURE = /[\p{Extended_Pictographic}\p{Regional_Indicator}\p{So}]/u
/** What firms end with, without its dots. The short ones only in capitals, or behind an &, since there are people who are called Sa or Co. */
const FIRM = /[ ,](gmbh|inc|incorporated|ltd|limited|llc|llp|plc|corp|corporation|company|sarl)$/i, SHORT_FIRM = /[ ,](AG|KG|UG|SA|BV|NV|AB)$|& Co( KG)?$/

/** What is wrong with the names, a line for each. */
export function mistakes(groups: readonly Supporters[]): string[] {
  const found: string[] = [], seen = new Set<string>()
  for (const name of groups.flatMap(({ names }) => names)) {
    const say = (what: string): void => void found.push(`${JSON.stringify(name)}: ${what}`)
    const wide = name.normalize('NFKC'), bare = name.replaceAll('.', '')
    if (!/\p{L}/u.test(name)) say('no letter is in it')
    else if (name.length > MOST) say(`${name.length} letters, and ${MOST} have room`)
    else if (name !== cleanLine(name.normalize('NFC'), MOST)) say(`signs that nobody sees, or a space too many: ${JSON.stringify(cleanLine(name.normalize('NFC'), MOST))} would do`)
    else if (PICTURE.test(name)) say('a picture is in it, and only letters are drawn')
    else if (ADDRESS.test(wide) || SITE.test(wide)) say('it looks like an address, and only names stand here')
    else if (FIRM.test(bare) || SHORT_FIRM.test(bare)) say('it looks like a firm, and only persons stand here')
    else if (seen.has(name)) say('it stands here twice')
    seen.add(name)
  }
  return found
}

/** So that no sign of a name is one of Markdown or HTML. */
const plain = (name: string): string => name.replace(/[!-/:-@[-`{-~]/g, sign => /[-'.,()]/.test(sign) ? sign : `&#${sign.charCodeAt(0)};`)

const BEGINS = '<!-- Supporters: node tools/supporters.ts -->\n', ENDS = '\n---\n'

/** The README with these names at its foot, and with nothing there when there are none. */
export function withSupporters(readme: string, groups: readonly Supporters[]): string {
  const from = readme.indexOf(BEGINS) + BEGINS.length, to = readme.indexOf(ENDS, from)
  if (from < BEGINS.length || to < 0) throw new Error(`the README has lost its line ${BEGINS}`)
  const parts = groups.filter(({ names }) => names.length > 0).map(({ title, names }) => `\n**${title}**<br>${names.map(plain).join(' · ')}\n`)
  return readme.slice(0, from) + parts.join('') + readme.slice(to)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const wrong = mistakes(SUPPORTERS), readme = new URL('../README.md', import.meta.url)
  if (wrong.length > 0) {
    console.error(wrong.join('\n'))
    process.exit(1)
  }
  writeFileSync(readme, withSupporters(readFileSync(readme, 'utf8'), SUPPORTERS))
  console.log(SUPPORTERS.map(({ title, names }) => `${title}: ${names.length}`).join(', '))
}
