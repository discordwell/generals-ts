/** Says what compare.ts has found: on the screen with all names, in the repository without any, since these are the game's. */
import { readFileSync, writeFileSync } from 'node:fs'
import type { Comparison, Difference, Measured } from './compare.ts'

const ABOUT: Record<string, string> = {
  fire: 'Rate of fire, first shot, flight and harm, at each rank and with each upgrade', armour: 'Harm to each kind of armour', aim: 'First shot at what is behind, beside or far away; turrets', bonus: 'Each bonus of a weapon', notice: 'Who sees an enemy, and when he shoots',
  pause: 'What is loaded meanwhile', kill: 'Until somebody is dead', after: 'Fire, poison, sliding and disabling when the shooting is over', defend: 'Shooting down rockets, leading them away', rise: 'Ranks', drive: 'Setting off, speed, turning, stopping',
  leave: 'Driving on after shooting, packing up', march: 'Attacking on the way', fall: 'Falling', inside: 'Going in and out, shooting from inside', sortie: 'From the airfield and back, loading there', make: 'Units, from the click to the door', poor: 'Units with too little power', build: 'Buildings',
  research: 'Upgrades', sell: 'Selling', income: 'Money', heal: 'Healing by itself', mend: 'Healing and repair by others', hide: 'Hiding and being seen again', find: 'Finding who hides', die: 'Dying, wrecks', power: 'What special powers do', again: 'Until a power is ready again',
  see: 'What a power uncovers', chase: 'Shooting at who drives across', row: 'Four units one after the other', then: 'Orders while an ability is at work and after it', stand: 'Standing on mines', sneak: 'Thieves and saboteurs', life: 'How long fields, wrecks and crates stay', step: 'Mines, traps, crates',
}
const show = ({ here, there, unit }: Difference): string => `${[here, there].map(n => (Number.isNaN(n) ? 'nothing' : `${Number(n.toFixed(3))}${unit === 's' ? ' s' : ''}`)).join(' here, there ')}`
const part = (same: number, all: number): string => (all === 0 ? '-' : same === all ? 'all' : `${Math.floor((1000 * same) / all) / 10} of 100`)

export function tell({ same, byChance, sooner, differences, about, missing }: Comparison, isShort = false): void {
  const all = same + differences.length, red = process.stdout.isTTY ? (text: string): string => `\x1b[31m${text}\x1b[0m` : (text: string): string => text
  console.log(`${same} of ${all} numbers are the same (${byChance} of them differ from game to game, and agree within that${sooner ? `; ${sooner} come up to three steps of 60 sooner after an order, since it is taken up in half the time` : ''})${missing.length ? `, and ${missing.length} small games are missing` : ''}`)
  if (isShort) {
    // Each kind of number once: how often it is missing, too much or another one, and where it is worst.
    const clusters = new Map<string, { count: number; worst: Difference }>()
    for (const difference of differences) {
      const { about, what, here, there } = difference, key = `${about.padEnd(9)} ${what.slice(what.lastIndexOf(': ') + 1).trim().padEnd(30)} ${Number.isNaN(there) ? 'missing' : Number.isNaN(here) ? 'too much' : 'another'}`, one = clusters.get(key)
      if (one) one.count++
      else clusters.set(key, { count: 1, worst: difference })
    }
    for (const [key, { count, worst }] of [...clusters].sort((a, b) => b[1].count - a[1].count)) console.log(`${String(count).padStart(6)} ${key} ${worst.title}: ${worst.what}: ${show(worst)}`)
  }
  // First each thing once, with its worst, so that no long list of one hides the next.
  const seen = new Set<string>()
  if (!isShort) for (const difference of differences) {
    const key = `${difference.about} ${difference.kind} ${difference.what}`
    if (seen.has(key)) continue
    seen.add(key)
    const more = differences.filter(({ about, kind, what }) => `${about} ${kind} ${what}` === key).length - 1
    console.log(red(`${difference.title}: ${difference.what}: ${show(difference)}${difference.isChance ? ', by chance?' : ''}${more ? `, and ${more} more like it` : ''}`))
  }
  for (const [name, { same, all }] of about) console.log(`${name.padEnd(10)} ${String(same).padStart(7)} of ${String(all).padStart(7)}  ${ABOUT[name] ?? ''}`)
}

/** What was measured, thing by thing. What comes out alike is said once. */
export function print(all: readonly Measured[]): void {
  const groups = new Map<string, { title: string; hows: string[]; text: string }>()
  for (const { about, kind, how, values } of all) {
    const lines = new Map<string, string[]>()
    for (const name of new Set(values.flatMap(Object.keys))) {
      const list = values.flatMap(one => (one[name] ? [one[name][0]] : [])), unit = values.find(one => one[name])![name]![1], show = (n: number): string => `${Number(n.toFixed(3))}${unit === 's' ? ' s' : ''}`
      const [, weapon = '', what] = /^(?:(.*): )?(.*)$/.exec(name) as unknown as [string, string | undefined, string]
      ;(lines.get(weapon) ?? lines.set(weapon, []).get(weapon)!).push(`${what} ${[...new Set(list.map(show))].join(' or ')}`)
    }
    const text = [...lines].map(([weapon, says]) => `    ${weapon ? `${weapon}: ` : ''}${says.join(', ')}`).join('\n') || '    nothing happens'
    const title = `${kind}, ${about}`, key = title + text
    groups.get(key)?.hows.push(how) ?? groups.set(key, { title, hows: [how], text })
  }
  for (const { title, hows, text } of groups.values()) console.log(`${title}: ${hows.join('; ')}\n${text}`)
}

const HERE = ['by the rules Original, 30 steps', 'Optimized, 30 steps', 'Optimized, 60 steps', 'Optimized, 60 steps against 30']
/** The table of the document: how many numbers the engine in Rust has as the original has them, in each of its ways to play, and in the last column how many stay the same when nothing but the steps is another. Null is what is not measured yet. */
export function writeTable(path: string, isGenerals: boolean, comparisons: readonly (Comparison | null)[]): void {
  const columns = comparisons.flatMap((one, i) => (one ? [HERE[i]!] : [])), others = comparisons.filter(one => one !== null)
  const game = isGenerals ? 'Generals' : 'Zero Hour', begin = `<!-- judge/seconds.ts --table writes from here: ${game} -->`, end = `<!-- to here: ${game} -->`
  const count = (one: Comparison): number => one.same + one.differences.length, abouts = [...new Set(others.flatMap(({ about }) => [...about.keys()]))], [first] = others
  // What counts is a whole thing, and not each of its numbers: one with a single wrong number is wrong.
  const wrongs = (one: Comparison): number => new Set(one.differences.map(({ title }) => title)).size
  const times = (by: number): string => (by >= 2 || by <= 0.5 ? `${(by >= 2 ? by : 1 / by) >= 10 ? 'more than ten' : (by >= 2 ? by : 1 / by).toFixed(1)} times as ${by >= 2 ? 'much' : 'little'}` : `${(100 * Math.abs(by - 1)).toFixed(0)} of 100`)
  const worst = (one: Comparison, name: string): string => {
    const far = one.differences.filter(({ about, worth }) => about === name && Number.isFinite(worth)), [time] = far.filter(({ unit }) => unit === 's').sort((p, q) => Math.abs(q.there - q.here) - Math.abs(p.there - p.here)), [sum] = far.filter(({ unit, here }) => unit === 'x' && here !== 0)
    return [time && `${Math.abs(time.there - time.here).toFixed(2)} s`, sum && times(Math.abs(sum.there / sum.here))].filter(Boolean).join(', ')
  }
  const share = (one: Comparison, name: string): string => {
    const { same = 0, all = 0 } = one.about.get(name) ?? {}, far = worst(one, name)
    return `${part(same, all)}${far ? ` (${far})` : ''}`
  }
  const lines = [
    `**In ${game} ${others.map((one, i) => `${one.same.toLocaleString('en')} of ${count(one).toLocaleString('en')} numbers are the same ${columns[i]}`).join('; ')}.** ${others.map((one, i) => `${wrongs(one).toLocaleString('en')} small games have a number that differs ${columns[i]}`).join('; ')}.`, '',
    `| What | Numbers | ${others.map((_, i) => columns[i]).join(' | ')} |`, `|---|---:|${others.map(() => '---|').join('')}`,
    ...abouts.map(name => `| ${ABOUT[name] ?? name} | ${(first!.about.get(name)?.all ?? 0).toLocaleString('en')} | ${others.map(one => share(one, name)).join(' | ')} |`), '',
    `In brackets the worst of each kind: a time, and a sum.${others.some(({ sooner }) => sooner) ? ` With 60 steps in a second ${others.reduce((sum, { sooner }) => sum + sooner, 0).toLocaleString('en')} things come up to three steps sooner after an order, since it is taken up in half the time: they count as the same.` : ''}`,
  ]
  const text = readFileSync(path, 'utf8'), [before, rest] = text.split(begin) as [string, string | undefined]
  if (rest === undefined) throw new Error(`${path} has no place for the table: ${begin}`)
  writeFileSync(path, `${before}${begin}\n\n${lines.join('\n')}\n\n${end}${rest.split(end)[1]}`)
}
