/** Says what compare.ts has found: on the screen with all names, in the repository without any, since these are the game's. */
import { readFileSync, writeFileSync } from 'node:fs'
import { compare, type Comparison, type Difference, type Measured, titleOf } from './compare.ts'

const ABOUT: Record<string, string> = {
  fire: 'Rate of fire, first shot, flight and harm, at each rank and with each upgrade', armour: 'Harm to each kind of armour', aim: 'First shot at what is behind, beside or far away; turrets', bonus: 'Each bonus of a weapon', notice: 'Who sees an enemy, and when he shoots',
  arms: 'Weapons that need a button, a rider, a plan or a neighbour', pause: 'What is loaded meanwhile', kill: 'Until somebody is dead', after: 'Fire, poison, sliding and disabling when the shooting is over', defend: 'Shooting down rockets, leading them away', rise: 'Ranks', drive: 'Setting off, speed, turning, stopping',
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

/** Generals have the same things under names of their own, and count once. What only missions and films have counts not at all. */
const general = /^(Chem|Demo|Slth|Tank|Infa|Nuke|AirF|Lazr|SupW)_/, ofFilms = /^(CINE|GC|Boss|MISSION)_|^Test/i, ofWeapons = new Set(['fire', 'arms', 'armour', 'aim', 'bonus', 'kill', 'chase'])
/** What its victim loses in ten seconds, or in the whole small game where it fires too seldom for that: then `isAll`. */
function harmOf(cell: Measured | undefined, isAll: boolean): number {
  const of = (what: string): number[] => (cell?.values ?? []).flatMap(one => Object.keys(one).filter(key => key.endsWith(what)).map(key => one[key]![0])).sort((a, b) => a - b)
  const all = of(isAll ? 'harm in all' : 'harm in 10 s')
  return all.length ? all[all.length >> 1]! : 0
}
/**
 * The weapons that differ most from the original, by name: how much harm each does. The files are those of --table. With Optimized in TypeScript among them it says why: what both engines have is a repair, what only 60 steps have comes of these, and the rest
 * is this engine's own.
 */
export function tellWorst(files: readonly (Measured[] | null)[], most: number): void {
  const [original, , coarse, fine, typescript] = files.map(all => new Map((all ?? []).map(cell => [titleOf(cell), cell]))) as [Map<string, Measured>, Map<string, Measured>, Map<string, Measured>, Map<string, Measured>, Map<string, Measured> | undefined]
  const by = new Map<string, Map<string, { size: number; text: string; count: number }>>(), found = compare([...original.values()], [...fine.values()], true).differences.filter(({ about, kind, what }) => ofWeapons.has(about) && /harm in (10 s|all)$/.test(what) && !ofFilms.test(kind))
  for (const title of new Set(found.map(it => it.title))) {
    const cells = [original, fine, coarse, typescript].map(all => all?.get(title)), { kind, about } = cells[0]!, isChance = found.filter(it => it.title === title).every(it => it.isChance)
    const isAll = cells.slice(0, 2).every(cell => harmOf(cell, true) > 0) || cells.slice(0, 2).some(cell => !harmOf(cell, false)), [was, is, at30, there] = cells.map(cell => harmOf(cell, isAll) || harmOf(cell, !isAll)) as [number, number, number, number]
    const apart = (a: number, b: number): number => (a === b ? 0 : Math.abs(a - b) / Math.max(a, b)), size = apart(was, is), close = Math.max(0.03, size / 4), say = (n: number): string => String(Number(n.toPrecision(3)))
    const why = !typescript ? 'the worst' : apart(is, there) <= close ? 'a repair: the engine in TypeScript has it too' : apart(at30, there) <= close ? 'comes of 60 steps' : isChance ? 'this engine alone, and differs from game to game' : 'this engine alone'
    const text = `${about} | ${kind} | ${cells[0]!.how}: harm in ${isAll ? 'all' : '10 s'}: the original ${say(was)}, Optimized ${say(is)}, with 30 steps ${say(at30)}${typescript ? `, in TypeScript ${say(there)}` : ''}`
    const name = kind.replace(general, ''), whys = by.get(why) ?? by.set(why, new Map()).get(why)!, one = whys.get(name) ?? whys.set(name, { size: 0, text, count: 0 }).get(name)!
    one.count++
    if (size > one.size) Object.assign(one, { size, text })
  }
  for (const [why, things] of [...by].sort()) {
    console.log(`\n== ${why}: ${things.size} things`)
    for (const [name, { size, count, text }] of [...things].sort(([, a], [, b]) => b.size - a.size || b.count - a.count).slice(0, most)) console.log(`${(100 * size).toFixed(0).padStart(4)} of 100 ${name}, in ${count} small games. ${text}`)
  }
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

const HERE = ['by the rules Original', 'by Optimized with 30 steps', 'by Optimized with 60 steps', 'when 60 steps are held against 30, both by Optimized', 'when Optimized is held against Optimized in TypeScript, both with 30 steps']
const HEADS = ['Original', 'Optimized, 30 steps', 'Optimized, 60 steps', '60 steps against 30', 'Optimized against Optimized in TypeScript']
/** The table of the document: how many numbers the engine in Rust has as the original has them, in each of its ways to play, and then how many stay the same when nothing but the steps is another, and when nothing but the engine is. Null is what is not measured yet. */
export function writeTable(path: string, isGenerals: boolean, comparisons: readonly (Comparison | null)[]): void {
  const [columns, heads] = [HERE, HEADS].map(words => comparisons.flatMap((one, i) => (one ? [words[i]!] : []))) as [string[], string[]], others = comparisons.filter(one => one !== null)
  const game = isGenerals ? 'Generals' : 'Zero Hour', begin = `<!-- judge/seconds.ts --table writes from here: ${game} -->`, end = `<!-- to here: ${game} -->`
  const count = (one: Comparison): number => one.same + one.differences.length, abouts = [...new Set(others.flatMap(({ about }) => [...about.keys()]))], [first] = others
  // What counts is a whole thing, and not each of its numbers: one with a single wrong number is wrong.
  const wrongs = (one: Comparison): number => new Set(one.differences.map(({ title }) => title)).size
  const worst = (one: Comparison, name: string): string => {
    const far = one.differences.filter(({ about, unit, worth }) => about === name && unit === 's' && Number.isFinite(worth)).map(({ here, there }) => Math.abs(there - here))
    return far.length ? `${Math.max(...far).toFixed(2)} s` : ''
  }
  const share = (one: Comparison, name: string): string => {
    const { same = 0, all = 0 } = one.about.get(name) ?? {}, far = worst(one, name)
    return `${part(same, all)}${far ? ` (${far})` : ''}`
  }
  const lines = [
    `**In ${game} ${others.map((one, i) => `${part(one.same, count(one))} numbers are the same ${columns[i]}`).join('; ')}.** That is ${others.map(one => `${one.same.toLocaleString('en')} of ${count(one).toLocaleString('en')}`).join('; ')}. A small game in which one number differs: ${others.map(one => wrongs(one).toLocaleString('en')).join('; ')}.`, '',
    `| What | Numbers | ${heads.join(' | ')} |`, `|---|---:|${others.map(() => '---|').join('')}`,
    ...abouts.map(name => `| ${ABOUT[name] ?? name} | ${(first!.about.get(name)?.all ?? 0).toLocaleString('en')} | ${others.map(one => share(one, name)).join(' | ')} |`), '',
    `In brackets the time that is farthest off in each kind.${others.some(({ sooner }) => sooner) ? ` With 60 steps in a second ${others.reduce((sum, { sooner }) => sum + sooner, 0).toLocaleString('en')} things come up to three steps sooner after an order, since it is taken up in half the time: they count as the same.` : ''}`,
  ]
  const text = readFileSync(path, 'utf8'), [before, rest] = text.split(begin) as [string, string | undefined]
  if (rest === undefined) throw new Error(`${path} has no place for the table: ${begin}`)
  writeFileSync(path, `${before}${begin}\n\n${lines.join('\n')}\n\n${end}${rest.split(end)[1]}`)
}
