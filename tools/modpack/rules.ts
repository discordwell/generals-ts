// The rules of a pack out of what the engine has read of the game alone and with a mod. What a pack can say becomes a word of docs/balance.md, and all else is counted under the name that it has in the files: whoever made the mod knows that name.

import { ARMOR, BLOCKS, BODY, type Field, POWER, SCIENCE, SLOTS, THING, UPGRADE, WAY, WEAPON } from '../../src/packs/fields.ts'
import { simple } from '../../src/packs/names.ts'
import { tidy } from '../../src/packs/words.ts'
import { beyond, type Block, type Line, linesOf, nearest, valueIn } from './ini.ts'
import type { Cell, Known, Reading, Thing } from './read.ts'

/** A thing of the pack. Each word is a line, so that one that a pack refuses can go by itself. */
export interface Entry {
  /** As it stands in the pack, and as others call it there */
  key: string
  /** In the files of the mod */
  name: string
  /** A new one, and the thing of the game of which it is a copy */
  like: string | null
  title: string
  words: [word: string, value: string][]
}
/** What a pack cannot say: under its name in the files, and whose it is */
export class Missing {
  readonly all = new Map<string, Set<string>>()
  add(what: string, who: string): void { this.all.set(what, (this.all.get(what) ?? new Set()).add(who)) }
  /** As somebody reads it: what belongs to one module, or to a weapon, is one line with its fields behind it, and those first that most things have. */
  told(): { what: string; who: string[] }[] {
    const groups = new Map<string, { who: Set<string>; fields: Map<string, number> }>()
    for (const [what, who] of this.all) {
      const [, head = what, field] = /^([A-Z]\w*)\.(\w+)$/.exec(what) ?? [], group = groups.get(head) ?? { who: new Set(), fields: new Map() }
      groups.set(head, group)
      for (const one of who) group.who.add(one)
      if (field !== undefined) group.fields.set(field, who.size)
    }
    return [...groups].map(([head, { who, fields }]) => {
      const names = [...fields].sort(([, a], [, b]) => b - a).map(([field, count]) => (count === who.size ? field : `${field} ${count}`))
      return { what: names.length === 0 ? head : `${head} (${names.slice(0, 12).join(', ')}${names.length > 12 ? `, and ${names.length - 12} more` : ''})`, who: [...who] }
    }).sort((a, b) => b.who.length - a.who.length)
  }
}
export interface Converted { entries: Entry[]; ban: string[]; missing: Missing }

const lower = (text: string): string => text.toLowerCase()
const iniOf = (fields: readonly Field[]): string[] => fields.flatMap(({ places }) => places.map(({ ini }) => lower(ini)))
/** Lines of a thing for which there are words, or which mean nothing outside of the files */
const SAID = new Set([
  ...iniOf(THING), ...['DisplayName', 'ButtonImage', 'SelectPortrait', 'Side', 'EditorSorting', 'Scale', 'CommandSet', 'Prerequisites.Object', 'Prerequisites.Science', 'WeaponSet.Weapon', 'ArmorSet.Armor', 'Locomotor'].map(lower),
  ...BLOCKS.flatMap(({ of, fields }) => iniOf(fields).map(ini => `${lower(of)}.${ini}`)),
])
const OF_BODY = new Set(iniOf(BODY)), OF_WEAPON = new Set(iniOf(WEAPON)), OF_WAY = new Set(iniOf(WAY))
/** The sounds and looks of a thing go by files (files.ts). */
const IS_LOOK = /^(voice\w*|sound\w*|unitspecificsounds\..*|draw|.*draw\..*|conditionstate\..*|shadow\w*)$/
const isSaid = ({ path }: Line): boolean => SAID.has(lower(path)) || IS_LOOK.test(lower(path)) || OF_BODY.has(lower(path).replace(/^.*\./, ''))

const quoted = (name: string): string => (/^[A-Za-z_]\w*$/.test(name) ? name : JSON.stringify(name))
const shown = (n: number, unit: string): string => (unit === '%' ? JSON.stringify(`${Number((n * 100).toPrecision(5))}%`) : String(Number(n.toPrecision(7))))
const fieldOf = new Map([...THING, ...BODY, ...WAY, ...UPGRADE, ...SCIENCE, ...POWER].map(field => [field.name, field]))
function unitOf(path: string): string {
  const [group, name] = path.split('.')
  if (name === undefined) return fieldOf.get(path)?.unit ?? ''
  if (group === 'armor') return ARMOR.unit
  return ((SLOTS as readonly string[]).includes(group!) ? WEAPON : BLOCKS.find(block => block.name === group!.replace(/\d+$/, ''))?.fields ?? []).find(field => field.name === name)?.unit ?? ''
}
const near = (a: readonly number[], b: readonly number[]): boolean => a.length === b.length && a.every((n, i) => Math.abs(n - b[i]!) <= 1e-4 * Math.max(1, Math.abs(n)))

/** The words that make the numbers of `from` those of `to` */
export function wordsBetween(from: readonly Cell[], to: readonly Cell[], tell: (what: string) => void): [word: string, value: string][] {
  const words: [string, string][] = [], known = new Map(from.filter(cell => !cell.isLater).reverse().map(cell => [cell.path, cell]))
  const seen = new Set<string>()
  for (const { path, now, isLater, least, most } of to) {
    // Some things have two bodies, or a second module of a kind: a word means the first.
    if (isLater || seen.has(path)) continue
    seen.add(path)
    const before = known.get(path), [group, name] = path.split('.')
    if (before && near(before.now, now)) continue
    if (!before && name !== undefined && !BLOCKS.some(block => block.name === group && !block.isFixed)) {
      const hasGroup = [...known.keys()].some(path => path.startsWith(`${group}.`))
      tell((SLOTS as readonly string[]).includes(group!) ? (hasGroup ? 'a magazine for a weapon that has none' : `a ${group} weapon`) : group === 'armor' ? 'an armor' : `${group}, which the one that it is like has not`)
      continue
    }
    if (now.some(n => n < least - 1e-9 || n > most + 1e-9)) {
      tell(`${path} beyond the ends that a pack has for it, ${least} to ${most}`)
      continue
    }
    const unit = unitOf(path), all = now.map(n => shown(n, unit))
    words.push([path, all.length > 1 ? `[${all.join(', ')}]` : all[0]!])
  }
  const has = new Set(to.filter(cell => !cell.isLater).map(({ path }) => path.split('.')[0]!))
  for (const group of new Set([...known.keys()].filter(path => path.includes('.')).map(path => path.split('.')[0]!))) if (!has.has(group)) tell(`to take away ${(SLOTS as readonly string[]).includes(group) ? `its ${group} weapon` : group}`)
  return words
}

/** All blocks of a kind by their names. What stands twice counts as it stands last, and a part behind it is added. */
function blocksOf({ blocks }: Reading, kind: string): Map<string, Block> {
  const all = new Map<string, Block>()
  for (const block of blocks) if (lower(block.kind) === lower(kind)) all.set(lower(block.name), block)
  return all
}
function objectsOf(reading: Reading): Map<string, Line[]> {
  const all = new Map([...blocksOf(reading, 'Object')].map(([name, block]) => [name, linesOf(block)]))
  // One that only looks otherwise has the lines of the other.
  for (const [name, { lines }] of blocksOf(reading, 'ObjectReskin')) {
    const [own, other] = name.split(' ')
    all.set(own!, [...linesOf({ kind: 'Object', name: own!, lines }), ...all.get(other ?? '') ?? []])
  }
  return all
}
/** What its weapons are, without the numbers for which there are words: each line behind its slot */
function weaponsOf(lines: readonly Line[], weapons: ReadonlyMap<string, Block>): Line[] {
  const seen = new Set<string>()
  return lines.filter(({ path }) => lower(path) === 'weaponset.weapon').flatMap(({ value }) => {
    const [slot = '', name = ''] = value.split(' ')
    if (seen.has(slot) || lower(name) === 'none') return []
    seen.add(slot)
    return linesOf(weapons.get(lower(name)) ?? { kind: 'Weapon', name, lines: [] }).filter(({ path }) => !OF_WEAPON.has(lower(path))).map(({ path, value }) => ({ path: `${lower(slot)} ${path}`, value }))
  })
}

/** What a button does, and with what: `UNIT_BUILD tank`. Two that do the same are the same, whatever they are called. */
interface Button { does: string; what: string }
const MAKES = /^(unit_build|dozer_construct)$/
/** Each bar has them, and a pack gives them by itself. */
const USUAL = /^(sell|stop|set_rally_point|guard|attack_move|none)$/
function barsOf(reading: Reading): (thing: readonly Line[]) => Button[] {
  const buttons = new Map([...blocksOf(reading, 'CommandButton')].map(([name, block]) => [name, linesOf(block)])), sets = blocksOf(reading, 'CommandSet')
  return thing => linesOf(sets.get(lower(valueIn(thing, 'CommandSet'))) ?? { kind: '', name: '', lines: [] }).filter(({ path }) => /^\d+$/.test(path)).map(({ value }) => {
    const its = buttons.get(lower(value)) ?? [], what = ['Object', 'Upgrade', 'SpecialPower', 'Science'].map(word => valueIn(its, word)).find(value => value !== '') ?? ''
    return { does: lower(valueIn(its, 'Command')), what: lower(what) }
  })
}
const MOST_ON_A_BAR = 12
/** `army`: of what is new only what belongs to this side */
export function convert(before: Reading, after: Reading, army?: string): Converted {
  const missing = new Missing(), entries: Entry[] = []
  /** What stands on maps or comes of something else. If there is no room for all it is this that stays out. */
  const unmet: Entry[] = []
  const old = new Map(before.things.map(thing => [thing.name, thing])), now = new Map(after.things.map(thing => [thing.name, thing]))
  const oldLines = objectsOf(before), newLines = objectsOf(after), oldWeapons = blocksOf(before, 'Weapon'), newWeapons = blocksOf(after, 'Weapon')
  const linesIn = (all: ReadonlyMap<string, Line[]>, name: string): Line[] => all.get(lower(name)) ?? []
  const oldBar = barsOf(before), newBar = barsOf(after), changedBars: [name: string, who: string][] = []
  const sciences = new Set(before.others.filter(({ kind }) => kind === 'Science').map(({ name }) => name))
  const titleOf = ({ title, name }: Known): string => tidy(title).slice(0, 60) || name

  // ---- what the game has too
  for (const thing of after.things) {
    const was = old.get(thing.name)
    // What nobody builds any more is banned, whatever it is now.
    if (!was || was.builders.length > 0 && thing.builders.length === 0) continue
    const who = titleOf(thing), lines = beyond(linesIn(newLines, thing.name), linesIn(oldLines, thing.name)), isMet = thing.builders.length > 0
    const words = wordsBetween(was.cells, thing.cells, what => missing.add(what, who))
    if (JSON.stringify(was.needs) !== JSON.stringify(thing.needs)) {
      const names = thing.needs.map(one => one.find(name => old.has(name) || sciences.has(name)))
      if (names.every(name => name !== undefined)) words.push(['needs', JSON.stringify(names)])
      else missing.add('to need something that the game has not', who)
    }
    for (const line of lines) if (!isSaid(line)) missing.add(nameOf(line), who)
    if (isMet) changedBars.push([thing.name, who])
    for (const { path } of beyond(weaponsOf(linesIn(newLines, thing.name), newWeapons), weaponsOf(linesIn(oldLines, thing.name), oldWeapons))) missing.add(`Weapon.${path.replace(/^\w+ /, '')}`, who)
    if (words.length > 0) (isMet ? entries : unmet).push({ key: thing.name, name: thing.name, like: null, title: who, words })
  }
  for (const other of after.others) {
    const was = before.others.find(({ kind, name }) => kind === other.kind && name === other.name)
    if (!was) {
      missing.add(`a new ${{ Upgrade: 'upgrade', Science: "general's point", SpecialPower: 'power', Object: 'thing' }[other.kind]}`, titleOf(other))
      continue
    }
    const words = wordsBetween(was.cells, other.cells, what => missing.add(what, titleOf(other)))
    if (words.length > 0) entries.push({ key: other.name, name: other.name, like: null, title: titleOf(other), words })
  }

  // ---- what is new, as far as somebody has a button for it
  const isNew = ({ name }: Thing): boolean => !old.has(name), fresh = after.things.filter(thing => isNew(thing) && thing.builders.length > 0 && (army === undefined || thing.side === army))
  const sidesOf = new Map(fresh.map(thing => [thing.name, new Set(thing.builders.flatMap(name => (old.has(name) ? [old.get(name)!.side] : [])))]))
  const built = before.things.filter(({ builders }) => builders.length > 0), isBuilt = new Set(built.map(({ name }) => name))
  /** What is there and cannot be given to who has it not: a magazine, room for others, a way to fetch supplies */
  const fixedIn = (cells: readonly Cell[]): string[] => [...new Set(cells.filter(({ isLater }) => !isLater).flatMap(({ path }) => (BLOCKS.some(({ name, isFixed }) => isFixed && path.startsWith(`${name}.`)) ? [path.split('.')[0]!] : [])))]
  const slotsIn = (cells: readonly Cell[]): string => SLOTS.filter(slot => cells.some(({ path, isLater }) => !isLater && path.startsWith(`${slot}.`))).map(slot => `${slot}${cells.some(({ path, isLater }) => !isLater && path === `${slot}.shots`) ? '*' : ''}`).join()
  const isLikely = (thing: string, other: string): number => {
    const mine = now.get(thing)!, its = old.get(other)!, sides = sidesOf.get(thing)!, has = fixedIn(its.cells)
    if (mine.isBuilding !== its.isBuilding || mine.isMan !== its.isMan || mine.builds.length > 0 && its.builds.length === 0 || sides.size > 0 && !sides.has(its.side)) return 0
    // Many call theirs as the one that they began with: IL_AmericaTankCrusader.
    return (lower(thing).includes(lower(other)) ? 3 : 1) * 0.3 ** fixedIn(mine.cells).filter(block => !has.includes(block)).length
  }
  const freshLines = new Map(fresh.map(({ name }) => [name, linesIn(newLines, name)])), builtLines = new Map(built.map(({ name }) => [name, linesIn(oldLines, name)]))
  // An army of its own is like one of the game as a whole, or its builder would come out of one building and its factory belong to another side.
  const first = nearest(freshLines, builtLines, isLikely), votes = new Map<string, Map<string, number>>()
  for (const [name, like] of first) {
    const { side } = now.get(name)!, its = votes.get(side) ?? new Map<string, number>()
    votes.set(side, its.set(old.get(like)!.side, (its.get(old.get(like)!.side) ?? 0) + 1))
  }
  const home = new Map([...votes].map(([side, its]) => [side, [...its].sort((a, b) => b[1] - a[1])[0]![0]]))
  const likes = nearest(freshLines, builtLines, (thing, other) => isLikely(thing, other) * (sidesOf.get(thing)!.size > 0 || old.get(other)!.side === home.get(now.get(thing)!.side) ? 1 : 0.01))
  const shooters = new Map(before.things.filter(({ name }) => isBuilt.has(name)).map(({ name }) => [name, weaponsOf(linesIn(oldLines, name), oldWeapons)] as const).filter(([, lines]) => lines.length > 0))
  const armed = nearest(
    new Map(fresh.map(({ name }) => [name, weaponsOf(linesIn(newLines, name), newWeapons)] as const).filter(([, lines]) => lines.length > 0)), shooters,
    (thing, other) => (slotsIn(now.get(thing)!.cells) === slotsIn(old.get(other)!.cells) ? 1 : 0),
  )

  // Two of one name are told apart by their armies.
  const titles = new Map<string, number>(), keys = new Map<string, string>(), sideTitle = new Map(after.sides.map(([title, side]) => [side, title]))
  for (const thing of fresh) titles.set(simple(titleOf(thing)), (titles.get(simple(titleOf(thing))) ?? 0) + 1)
  for (const thing of fresh) {
    const title = titleOf(thing), isOne = titles.get(simple(title)) === 1, long = isOne ? title : `${title} (${sideTitle.get(thing.side) ?? thing.side})`.slice(0, 60)
    keys.set(thing.name, [...keys.values()].includes(long) ? thing.name.slice(0, 60) : long)
  }
  const callIt = (name: string): string | null => keys.get(name) ?? (old.has(name) ? name : null)
  const made = new Map<string, Entry>()
  for (const thing of fresh) {
    const like = likes.get(thing.name), key = keys.get(thing.name)!
    if (like === undefined) {
      missing.add('a new thing that is like none that the game builds', titleOf(thing))
      continue
    }
    const base = old.get(like)!, words: [string, string][] = [['like', JSON.stringify(like)]], tell = (what: string): void => missing.add(what, key)
    const from = thing.builders.find(name => old.has(name) && old.get(name)!.side === base.side)
    if (from !== undefined) words.push(['at', JSON.stringify(from)])
    if (thing.about !== '' && !/^MISSING/.test(thing.about)) words.push(['about', JSON.stringify(tidy(thing.about).slice(0, 500))])
    const needs = thing.needs.map(one => one.map(callIt).find(name => name !== null) ?? one.find(name => sciences.has(name)))
    if (needs.every(name => name !== undefined)) words.push(['needs', JSON.stringify(needs)])
    else tell('to need something that the game has not')

    const shooter = armed.get(thing.name), ownWeapons = weaponsOf(linesIn(newLines, thing.name), newWeapons), isArmed = ownWeapons.length > 0
    const left = (other: string): number => beyond(ownWeapons, shooters.get(other) ?? []).length
    const other = isArmed && shooter !== undefined && (slotsIn(base.cells) !== slotsIn(thing.cells) || left(shooter) < left(like)) ? shooter : like
    if (!isArmed && slotsIn(base.cells) !== '') words.push(['shoots', '"nothing"'])
    else if (other !== like) words.push(['shoots', JSON.stringify(other)])
    const isOfWeapon = ({ path }: Cell): boolean => (SLOTS as readonly string[]).includes(path.split('.')[0]!)
    words.push(...wordsBetween([...base.cells.filter(cell => !isOfWeapon(cell)), ...(isArmed ? old.get(other)!.cells.filter(isOfWeapon) : [])], thing.cells, tell))
    const size = Number(valueIn(linesIn(newLines, thing.name), 'Scale') || 1)
    if (size !== Number(valueIn(linesIn(oldLines, like), 'Scale') || 1)) size >= 0.2 && size <= 5 ? words.push(['size', String(size)]) : tell('a size beyond .2 to 5')

    for (const line of beyond(linesIn(newLines, thing.name), linesIn(oldLines, like))) if (!isSaid(line)) tell(nameOf(line))
    for (const { path } of beyond(ownWeapons, shooters.get(other) ?? [])) tell(`Weapon.${path.replace(/^\w+ /, '')}`)
    const entry: Entry = { key, name: thing.name, like, title: titleOf(thing), words }
    made.set(thing.name, entry)
  }

  // Who of an army is built by others of it has his place on their bars. Whoever builds the whole of it comes out of the building of the game that his own is like.
  for (const [name, entry] of made) {
    const thing = now.get(name)!, bar = thing.builds.map(one => (made.has(one) || isBuilt.has(one) ? callIt(one) : null)).filter(one => one !== null)
    const theirs = old.get(entry.like!)!.builds, isOwnBar = thing.builds.length > 0 && (bar.length !== theirs.length || bar.some(one => !theirs.includes(one)))
    for (const { does, what } of buttonsBeyond(newBar(linesIn(newLines, name)), isOwnBar ? [] : oldBar(linesIn(oldLines, entry.like!)))) if (!MAKES.test(does)) missing.add(`a button ${does.toUpperCase()}${isOwnBar ? ' on a bar of its own' : ''}`, `${entry.key}${what === '' ? '' : ` ${what}`}`)
    if (isOwnBar) {
      if (bar.length > MOST_ON_A_BAR) missing.add(`more than ${MOST_ON_A_BAR} buttons for what it builds`, entry.key)
      entry.words.push(['builds', JSON.stringify(bar.slice(0, MOST_ON_A_BAR))])
    }
    const isRoot = !thing.isBuilding && thing.builds.some(one => now.get(one)?.isBuilding) && !entry.words.some(([word]) => word === 'at'), above = isRoot ? thing.builders.map(one => made.get(one)?.like ?? likes.get(one)).find(one => one != null) : undefined
    const at = above !== undefined && old.get(above)!.side === old.get(entry.like!)!.side ? above : isRoot ? old.get(entry.like!)!.builders[0] : undefined
    if (at !== undefined) entry.words.splice(1, 0, ['at', JSON.stringify(at)])
  }
  entries.unshift(...inOrder(made, now))
  entries.push(...unmet)

  const isBuiltBy = (what: string, builder: string): boolean => [...made.values()].some(({ name, words }) => lower(name) === what && words.some(([word, value]) => word === 'at' && value === JSON.stringify(builder)))
  for (const [name, who] of changedBars) for (const { does, what } of buttonsBeyond(newBar(linesIn(newLines, name)), oldBar(linesIn(oldLines, name)))) if (!isBuiltBy(what, name)) missing.add(`a button ${does.toUpperCase()}`, `${who} ${what}`)

  // ---- what nobody builds any more, and all that a pack has no words for
  const ban = built.filter(({ name, title }) => title !== '' && !(now.get(name)?.builders.length)).map(({ name }) => name)
  const more = { new: new Map<string, string[]>(), other: new Map<string, string[]>() }
  for (const kind of new Set(after.blocks.map(({ kind }) => kind))) {
    if (HAS_WORDS.has(kind)) continue
    const was = blocksOf(before, kind)
    for (const [name, block] of blocksOf(after, kind)) {
      const other = was.get(name)
      if (other && beyond(linesOf(block), linesOf(other)).length === 0 && beyond(linesOf(other), linesOf(block)).length === 0) continue
      const group = other ? more.other : more.new
      group.set(kind, [...group.get(kind) ?? [], block.name])
    }
  }
  for (const [what, group] of [['new', more.new], ['changed', more.other]] as const) for (const [kind, names] of group) for (const name of names) missing.add(`${kind}, ${what}`, name)
  for (const thing of after.things) if (isNew(thing) && thing.builders.length === 0) missing.add(thing.isProjectile ? 'a shell or missile of its own' : 'a new thing for which nobody has a button: wrecks, crates, what others leave behind', thing.name)
  return { entries, ban, missing }
}
const buttonsBeyond = (mine: readonly Button[], other: readonly Button[]): Button[] => mine.filter(({ does, what }) => !USUAL.test(does) && !other.some(one => one.does === does && one.what === what))
/** What of these a pack has is said thing by thing. */
const HAS_WORDS = new Set(['CommandSet', 'MapCache', 'Object', 'ObjectReskin', 'Weapon', 'Armor', 'Locomotor', 'Upgrade', 'Science', 'SpecialPower', 'CommandButton', 'MappedImage', 'AudioEvent', 'DialogEvent', 'MusicTrack'])
/** Of a module its class, and of anything else the line */
const nameOf = ({ path, value }: Line): string => (/^(body|behavior|clientupdate|clientbehavior)$/i.test(path) ? value : path)

/** Those first out of which the others come, army by army: what does not fit into a pack is the end of the list. */
function inOrder(made: ReadonlyMap<string, Entry>, now: ReadonlyMap<string, Thing>): Entry[] {
  const all = new Set<string>(), walk = (name: string): void => {
    if (all.has(name) || !made.has(name)) return
    all.add(name)
    now.get(name)!.builds.forEach(walk)
  }
  for (const [name, { words }] of made) if (words.some(([word]) => word === 'at')) walk(name)
  for (const name of made.keys()) walk(name)
  return [...all].map(name => made.get(name)!)
}

/** One thing as it stands in the pack: each word is a line, and what belongs to one weapon or block stands within brackets. */
export function textOf({ key, like, title, words }: Entry): string {
  const groups = new Map<string, string[]>(), lines: string[] = []
  for (const [word, value] of words) {
    const [group, name] = word.split('.')
    if (name === undefined) lines.push(`    ${word}: ${value},`)
    else groups.set(group!, [...groups.get(group!) ?? [], `      ${quoted(name)}: ${value},`])
  }
  for (const [group, its] of groups) lines.push(`    ${group}: {`, ...its, '    },')
  return [`  ${quoted(key)}: {${like === null && title !== key ? `  // ${title}` : ''}`, ...lines, '  },'].join('\n')
}
