/**
 * Writes the tables of words in docs/balance.md from src/packs/fields.ts, and the ready sets of rules/ into src/packs/ready.ts, where the page and the engine find them. test/packs.test.ts looks whether both are new.
 *
 *   node tools/packs.ts
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ARMOR, BLOCKS, BODY, type Field, POWER, RANK, SCIENCE, THING, type Unit, UPGRADE, WAY, WEAPON } from '../src/packs/fields.ts'

const number = (n: number, unit: Unit): string => (unit === '%' ? `${n * 100}%` : unit === '$' ? `$${n}` : unit === 's' && n > 0 ? `${Number(n.toPrecision(2))} s` : String(n))
const row = ({ name, says, unit, least, most, row }: Field, before = ''): string => `| \`${before}${name}\` | ${says}${row ? `, as a list of ${row} numbers` : ''} | ${number(least, unit)} to ${number(most, unit)} |`
const table = (fields: readonly Field[]): string[] => ['| Word | | Ends |', '|---|---|---|', ...fields.map(field => row(field)), '']

export function tables(): string {
  const lines = [
    '**A unit or a building**', '', ...table([...THING, ...BODY, ...WAY]),
    '`needs: ["War Factory", "Strategy Center"]` is what its owner has to have, all of them, and `[]` nothing. `atOnce: 3` is how many he may have.', '',
    '**Its weapons**', '', ...table(WEAPON),
    `**Its armor**, as \`armor: { flame: "50%", "small arms": "-20%" }\`: ${ARMOR.says.toLowerCase()}. ${number(ARMOR.least, '%')} to ${number(ARMOR.most, '%')}. \`all\` is every kind. The kinds are those of the files: explosion, crush, armor piercing, small arms, gattling, radiation, flame, laser, sniper, poison, healing, water, melee, toxin, and so on.`, '',
    '**What it does by itself**, as `heals: { amount: 5, every: 1 }`. Those with a * only for things that do it already.', '',
    '| Word | | Ends |', '|---|---|---|',
    ...BLOCKS.flatMap(({ name, says, isFixed, fields }) => [`| \`${name}\`${isFixed ? ' *' : ''} | **${says}** | |`, ...fields.map(field => row(field, `${name}: `))]), '',
    '**An upgrade**', '', ...table(UPGRADE), '**What a general chooses for his points**', '', ...table([...SCIENCE, RANK]), '**A power**', '', ...table(POWER),
  ]
  return lines.join('\n')
}
const FILE = join(import.meta.dirname, '../docs/balance.md'), BETWEEN = /(<!-- fields -->\n)[^]*(<!-- \/fields -->)/
export const written = (): string => readFileSync(FILE, 'utf8').replace(BETWEEN, (_, before: string, after: string) => `${before}\n${tables()}${after}`)

/** In the order in which the page offers them */
const READY = ['usual', 'free-for-all', 'teams']
export const READY_FILE = join(import.meta.dirname, '../src/packs/ready.ts')
export const ready = (): string => `// The ready sets of rules/, written by tools/packs.ts.\n\nexport const READY: readonly string[] = [\n${READY.map(name => `  ${JSON.stringify(readFileSync(join(import.meta.dirname, `../rules/${name}.json5`), 'utf8'))},\n`).join('')}]\n`

if (process.argv[1] === import.meta.filename) {
  writeFileSync(FILE, written())
  writeFileSync(READY_FILE, ready())
}
