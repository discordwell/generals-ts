// Events of a pack by chance, as somebody writes them who tries everything: test/spoil.test.ts reads them, and judge/balance.ts plays them.

import type { Dice } from './dice.ts'

/** Words and numbers that nobody expects */
export const STRANGE = ['', ' ', '\0', '\n', '"', '\\', '*', '|', ':', '%', '%00', '/*', '//', '\u202E', '\uD800', '\uFEFF', '🧙', 'e\u0301\u0301\u0301\u0301\u0301', '__proto__', 'constructor', 'toString', '<b>', '../', 'NaN', 'x'.repeat(200)]
export const NUMBERS = ['0', '-0', '-1', '1', '0.001', '33.34', '7', '200', '1e9', '1e-9', '1e999', '.5', '99999999999999999999', 'true', 'NaN', '0x10']

const quoted = (text: string): string => JSON.stringify(text)
const PLACES = ['"middle"', '"north"', '"gate"', '"hill"', '"road"', '"his start"', '"edge near his start"', '["50%", "50%"]', '[100, 200]', '"nowhere"', '""'], WHOM = ['"him"', '"his enemies"', '"everybody"', '"the dead"', '"his allies"', '"the killer"', '"nobody"']
const nodeBy = (dice: Dice, all: readonly string[]): string => (dice.chance(0.93) ? dice.one(all) : dice.chance(0.5) ? quoted(dice.one(STRANGE)) : dice.one(NUMBERS))
function askBy(dice: Dice): string {
  return dice.one([
    () => `money: ${nodeBy(dice, ['500', '"< 5"', '">= 7"'])}`, () => `has: ${nodeBy(dice, ['"Soldier"', '{ "Archer": 3 }', '["Hut", "Soldier"]'])}`, () => 'last: true', () => `in: ${nodeBy(dice, PLACES)}`, () => `alone: ${nodeBy(dice, PLACES)}`, () => `loses: "Hut"`, () => `night: ${nodeBy(dice, ['3', '[1, 2, 3]'])}`,
    () => `points: ${nodeBy(dice, ['3'])}`, () => `gone: ${nodeBy(dice, ['"the dead"', '"Archer"'])}`, () => `dies: ${nodeBy(dice, ['"any"', '"Soldier"'])}`, () => `enters: ${nodeBy(dice, PLACES)}`, () => `brings: { "Soldier": 2, to: ${nodeBy(dice, PLACES)} }`, () => `upgrade: "Flag"`, () => `happened: "E1"`,
  ])()
}
function deedBy(dice: Dice): string {
  const words = [dice.one([
    () => `say: ${nodeBy(dice, ['"Night {night}"', '"{player} has {points}"', '"{killer}"', '"x"'])}`, () => `spawn: ${nodeBy(dice, ['"Soldier"', '"Archer"', '"Hut"'])}, at: ${nodeBy(dice, PLACES)}, count: ${nodeBy(dice, ['3', '"3 + 2 * night"', '"night"', '"2 * points - 5"', '100'])}, most: ${nodeBy(dice, ['20', '500'])}`, () => `give: ${nodeBy(dice, ['500', '{ money: 5, upgrade: "Flag", experience: 9 }'])}`,
    () => 'take: 50', () => `add: { ${dice.one(['night', 'points'])}: ${nodeBy(dice, ['1', '-1'])} }`, () => 'set: { night: 0 }', () => `win: ${nodeBy(dice, WHOM)}`, () => `lose: ${nodeBy(dice, WHOM)}`, () => `remove: ${nodeBy(dice, ['"it"', '"everything"'])}`, () => `reveal: ${nodeBy(dice, PLACES)}`, () => 'may: { build: false, train: true }',
  ])()]
  if (dice.chance(0.5)) words.push(`${dice.one(['owner', 'owner', 'to', 'for'])}: ${nodeBy(dice, words[0]!.startsWith('spawn') ? ['"the dead"'] : [...WHOM, '"each player"'])}`)
  for (const word of [`go: ${nodeBy(dice, [...PLACES, '"hunt"'])}`, `attack: ${nodeBy(dice, PLACES)}`, `apart: ${nodeBy(dice, ['2', '0.1'])}`, `if: { ${askBy(dice)} }`]) if (dice.chance(0.12)) words.push(word)
  return `{ ${words.join(', ')} }`
}
/** As an author might write it who tries everything: two units, a building and an upgrade, "Soldier", "Archer", "Hut" and "Flag" */
export function eventsBy(dice: Dice): string {
  const events = Array.from({ length: 1 + dice.below(3) }, (_, i) => {
    const words = [dice.one([() => `at: ${nodeBy(dice, ['0', '5', '3600'])}`, () => `every: ${nodeBy(dice, ['1', '30'])}`, () => `when: { ${askBy(dice)} }`, () => `when: [{ ${askBy(dice)} }, { ${askBy(dice)} }]`, () => `again: 5, when: { ${askBy(dice)} }`])(), `do: [${Array.from({ length: 1 + dice.below(2) }, () => deedBy(dice)).join(', ')}]`]
    for (const word of ['for: "each player"', 'for: "each player"', 'times: 3', 'after: 2', 'shows: "Next"']) if (dice.chance(0.25)) words.push(word)
    return `"E${i}": { ${[...new Map(words.map(word => [word.split(':')[0], word])).values()].join(', ')} }`
  })
  return `events: { counters: { night: 0, points: { each: "player", begins: 0 } }, show: ["night"], places: { gate: ["1%", "2%"], hill: { at: [500, 500], wide: 90 }, road: [["1%", "1%"], [9, 9], ["5%", "5%"]] },\n${events.join(',\n')} }`
}
