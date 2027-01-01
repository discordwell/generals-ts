// A list of changes that came from somebody else: whether a set could say each of its lines, with numbers between the same ends. So whoever has made it by hand can do no more with it than whoever writes a set.

import { applyChanges, type Change, type Changes, G, type Kind, KINDS, readChanges, withRulesOfFiles } from '../engine/all.ts'
import { mayLook } from './assets.ts'
import { SPELLS } from './births.ts'
import { blockOfClass } from './cells.ts'
import { ARMOR, BLOCKS, BODY, type Field, type Place, POWER, SCIENCE, THING, UPGRADE, WAY, WEAPON } from './fields.ts'

/** A name of the files, and what a label can be called */
const NAME = /^[\w.\-]{1,120}$/, LABEL = /^[\w.:\-]{1,120}$/
const FIELDS: Partial<Record<Kind, readonly Field[]>> = { Object: THING, Weapon: WEAPON, Locomotor: WAY, Upgrade: UPGRADE, Science: SCIENCE, SpecialPower: POWER }
/** Of a magazine the time between two shots is a line of its own, and it can be one by chance between two. */
const PAUSE = WEAPON.find(({ name }) => name === 'pause')!

/** What the files have as a number in the units of a field */
function numberOf({ form }: Place, text: string): number {
  const n = /^-?\d+(\.\d+)?(e-?\d+)?%?$/.test(text) && text.endsWith('%') === (form === 'share') ? parseFloat(text) : NaN
  return form === 'time' ? n / 1000 : form === 'share' ? n / 100 : n
}
/** What goes along with a field in proportion may come to more than the field itself may be. */
const ALONG = 100
function isWithin({ least, most, places, row }: Field, ini: string, value: string): boolean {
  const at = places.findIndex(place => place.ini === ini), numbers = value.split(' ')
  if (at < 0 || numbers.length !== (row ?? 1)) return false
  return numbers.every(text => {
    const n = numberOf(places[at]!, text)
    // Numbers of the files are rounded.
    const near = (Math.abs(least) + 1e-4) / 100
    return at === 0 ? (n !== 0 || least <= 0) && n >= least - near && n <= most * 1.01 : n >= Math.min(0, least) && n <= most * ALONG
  })
}
const fits = (fields: readonly Field[] | undefined, ini: string, value: string): boolean => fields?.some(field => isWithin(field, ini, value)) ?? false

/** Lines of new things and their buttons, which say who somebody is and no number */
const WORDS: Partial<Record<Kind, Record<string, RegExp>>> = {
  Object: { DisplayName: LABEL, CommandSet: NAME, ButtonImage: NAME, SelectPortrait: NAME, WeaponSet: /^Conditions = None(,Weapon = (PRIMARY|SECONDARY|TERTIARY) [\w.\-]+)*$/, Prerequisites: /^((Object = [\w.\- ]+|Science = [\w.\-]+)(,|$))*$/ },
  Weapon: { ProjectileObject: NAME },
  CommandButton: { Object: NAME, SpecialPower: NAME, ButtonImage: NAME, TextLabel: LABEL, DescriptLabel: LABEL },
  CommandSet: Object.fromEntries(Array.from({ length: 12 }, (_, i) => [String(i + 1), NAME])),
  SpecialPower: { RequiredScience: NAME, PublicTimer: /^No$/, SharedSyncedTimer: /^No$/, ShortcutPower: /^No$/ },
  Science: { PrerequisiteSciences: /^[\w.\- ]+$/ },
}
const SIZE: Field = { name: 'size', says: '', unit: '', least: 0.2, most: 5, places: [{ ini: 'Scale', form: 'number' }] }

/** `classOf`: of which class the module of a thing is that has this tag */
function mayBeLine({ kind, name, module, field, value }: Extract<Change, { does: '=' }>, classOf: (thing: string, tag: string) => string): boolean {
  if (kind === 'Object' && module !== '') {
    const its = classOf(name, module), block = blockOfClass(its)
    if (SPELLS.includes(its)) return field === 'SpecialPowerTemplate' ? NAME.test(value) : field === 'StartsPaused' && value === 'No'
    return /Body$/.test(its) ? fits(BODY, field, value) : block !== undefined && (fits(block.fields, field, value) || (block.begins?.some(([ini, text]) => ini === field && text === value) ?? false))
  }
  if (module !== '') return false // Nobody else has any.
  const words = WORDS[kind] ?? {}
  if (Object.hasOwn(words, field)) return words[field]!.test(value)
  if (kind === 'Object' && field === 'Scale') return isWithin(SIZE, field, value)
  if (kind === 'Armor') return field === 'Armor' && /^[A-Z_0-9]+ /.test(value) && isWithin(ARMOR, 'Armor', value.slice(value.indexOf(' ') + 1))
  if (kind === 'Weapon' && field === 'DelayBetweenShots') {
    const [, least, most] = /^Min:(\d+) Max:(\d+)$/.exec(value) ?? [, value, value]
    return Number(least) <= Number(most) && [least!, most!].every(text => isWithin(PAUSE, field, text))
  }
  return fits(FIELDS[kind], field, value)
}

/** null when it can be played, and otherwise a word for what it is not. Whoever has the game's rules there can do it: the last look is to do it and to take it back. */
export const whyNot = (list: string): string | null => withRulesOfFiles(() => whyNotNow(list))
function whyNotNow(list: string): string | null {
  const changes: Changes | null = readChanges(list)
  if (!changes) return 'no set that this program knows'
  // What the list itself makes is not there yet: a new thing has the modules of the one that it is like, and its own.
  const own = new Map<string, string>(), like = new Map<string, string>()
  for (const change of changes.all) {
    if (change.does === '#') own.set(`${change.thing} ${change.tag}`, change.class)
    else if (change.does === '+' && change.kind === 'Object') like.set(change.name, change.like)
  }
  const classOf = (thing: string, tag: string): string => own.get(`${thing} ${tag}`) ??
    G.TheThingFactory!.findTemplate(like.get(thing) ?? thing, false)?.getFinalOverride().getBehaviorModuleInfo().m_info.find(({ m_moduleTag }) => m_moduleTag === tag)?.first ?? ''
  const isFine = (change: Change): boolean => {
    switch (change.does) {
      case '=': return NAME.test(change.name) && mayBeLine(change, classOf)
      case '+': return KINDS.includes(change.kind) && NAME.test(change.name) && NAME.test(change.like)
      case '#': return NAME.test(change.thing) && NAME.test(change.tag) && (change.from === undefined ? BLOCKS.some(block => block.of === change.class && !block.isFixed) : SPELLS.includes(change.class) && NAME.test(change.from) && NAME.test(change.old!))
      case '>': return [change.thing, change.old, change.new].every(name => NAME.test(name))
      case "'": return LABEL.test(change.label) && change.text.length <= 1000
      case '-': return NAME.test(change.name)
      case '<': return change.most >= 1 && change.things.length <= 1000 && change.things.every(name => NAME.test(name))
      case '^': return NAME.test(change.name) && changes.pack != null && mayLook(change)
    }
  }
  const wrong = changes.all.find(change => !isFine(change))
  if (wrong) return `no set says this: ${Object.values(wrong).join(' ').slice(0, 200)}`
  try {
    applyChanges(list)
    return null
  } catch (error) {
    return (error as Error).message
  } finally {
    applyChanges('')
  }
}
