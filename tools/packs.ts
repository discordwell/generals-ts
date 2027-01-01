/**
 * Writes the tables of words in docs/balance.md and the ends of each number in rust/rules/src/ends.rs from src/packs/fields.ts, those of docs/events.md from src/packs/events.ts, what events can come to in rust/rules/src/deeds.rs from src/packs/deeds.ts, and the ready sets of rules/ into src/packs/ready.ts, where the page and the engine find them. test/packs.test.ts looks whether all are new.
 *
 *   node tools/packs.ts
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { LOOKS, SORTS } from '../src/packs/assets.ts'
import { ACTIONS, CONDITIONS, type Place } from '../src/packs/deeds.ts'
import { ASKS, DOES, type EventWordSays, SETTINGS, TIMES } from '../src/packs/events.ts'
import { ALSO, ARMOR, BLOCKS, BODY, type Field, POWER, RANK, SCIENCE, THING, type Unit, UPGRADE, WAY, WEAPON } from '../src/packs/fields.ts'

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

/** What of a thing can be a file of its pack: docs/pack-brand.md */
const LOOKS_FILE = join(import.meta.dirname, '../docs/pack-brand.md')
export const looks = (): string => readFileSync(LOOKS_FILE, 'utf8').replace(/(<!-- looks -->\n)[^]*(<!-- \/looks -->)/, (_, before: string, after: string) => {
  const rows = Object.entries(LOOKS).map(([what, { sort, says }]) => `| \`${sort === 'sound' ? `sounds: ${what}` : what}\` | ${says} | ${SORTS[sort].endings.join(', ')}, ${SORTS[sort].most >> 20} MB |`)
  return `${before}\n${['| Word | | File |', '|---|---|---|', ...rows].join('\n')}\n${after}`
})

/** In the order in which the page offers them */
const READY = ['usual', 'free-for-all', 'teams']
export const READY_FILE = join(import.meta.dirname, '../src/packs/ready.ts')
export const ready = (): string => `// The ready sets of rules/, written by tools/packs.ts.\n\nexport const READY: readonly string[] = [\n${READY.map(name => `  ${JSON.stringify(readFileSync(join(import.meta.dirname, `../rules/${name}.json5`), 'utf8'))},\n`).join('')}]\n`

export const ENDS_FILE = join(import.meta.dirname, '../rust/rules/src/ends.rs')
/** What a balance set can say, for the engine in Rust: a program that plays for a room has nobody beside it who looks at a set before. */
export function ends(): string {
  const float = (n: number): string => `${Number.isInteger(n) ? n.toFixed(1) : Number(n.toPrecision(6))}`
  const row = (of: string, { least, most, places, row = 1 }: Field): string[] => places.map(({ ini, form }, i) => `    ("${of}", "${ini}", Form::${form[0]!.toUpperCase()}${form.slice(1)}, ${i === 0}, ${float(least)}, ${float(most)}, ${row}),`)
  const kinds: [string, readonly Field[]][] = [['Object', THING], ['Body', BODY], ['Locomotor', WAY], ['Weapon', WEAPON], ['Armor', [ARMOR]], ['Upgrade', UPGRADE], ['Science', SCIENCE], ['SpecialPower', POWER]]
  return [
    '//! Written by tools/packs.ts from src/packs/fields.ts: what a balance set can say, and the ends of each number (docs/balance.md).', '', 'use crate::changes::Form;', '',
    '/// The kind of a template or the class of a module, the word of the files, what kind of number it is, whether it is the one that a set names and not one that goes along, the least and the most, and how many stand side by side',
    'pub(crate) const ENDS: &[(&str, &str, Form, bool, f64, f64, usize)] = &[', ...kinds.flatMap(([of, fields]) => fields.flatMap(field => row(of, field))),
    ...BLOCKS.flatMap(({ of, fields }) => [of, ...ALSO[of] ?? []].flatMap(of => fields.flatMap(field => row(of, field)))), '];',
    '/// Lines with which a thing begins to do something by itself', 'pub(crate) const BEGINS: &[(&str, &str, &str)] = &[',
    ...BLOCKS.flatMap(({ of, begins = [] }) => begins.map(([ini, value]) => `    ("${of}", "${ini}", "${value}"),`)), '];', '',
  ].join('\n')
}

export const EVENTS_FILE = join(import.meta.dirname, '../docs/events.md')
/** The words of events, out of the tables by which they are read */
export function eventWords(): string {
  const table = (title: string, words: Record<string, EventWordSays>): string[] => [`**${title}**`, '', '| Word | | For example |', '|---|---|---|', ...Object.entries(words).map(([word, { says, as }]) => `| \`${word}\` | ${says} | \`${word}: ${as}\` |`), '']
  return [...table('Beside the events', SETTINGS), ...table('An event', TIMES), ...table('What `when` and `if` ask', ASKS), ...table('What is done', DOES)].join('\n')
}
const BETWEEN_WORDS = /(<!-- words -->\n)[^]*(<!-- \/words -->)/
export const eventsWritten = (): string => readFileSync(EVENTS_FILE, 'utf8').replace(BETWEEN_WORDS, (_, before: string, after: string) => `${before}\n${eventWords()}${after}`)

export const DEEDS_FILE = join(import.meta.dirname, '../rust/rules/src/deeds.rs')
/** What an event of a pack can come to, for the same program */
export function deeds(): string {
  const place = (it: Place): string => (typeof it === 'string' ? `Place::${it[0]!.toUpperCase()}${it.slice(1)}` : `Place::Number(${it[0]}, ${it[1]})`)
  const table = (name: string, says: string, all: Record<string, readonly Place[]>): string[] => [`/// ${says}`, `pub(crate) const ${name}: &[(&str, &[Place])] = &[`, ...Object.entries(all).map(([deed, places]) => `    ("${deed}", &[${places.map(place).join(', ')}]),`), '];']
  return [
    '//! Written by tools/packs.ts from src/packs/deeds.ts: which conditions and actions of scripts the events of a pack can come to, and what may stand in each of their places (docs/events.md).', '', 'use crate::events::Place;', '',
    ...table('CONDITIONS', 'What can be asked', CONDITIONS), ...table('ACTIONS', 'What can be done', ACTIONS), '',
  ].join('\n')
}

if (process.argv[1] === import.meta.filename) {
  writeFileSync(DEEDS_FILE, deeds())
  writeFileSync(EVENTS_FILE, eventsWritten())
  writeFileSync(FILE, written())
  writeFileSync(LOOKS_FILE, looks())
  writeFileSync(READY_FILE, ready())
  writeFileSync(ENDS_FILE, ends())
}
