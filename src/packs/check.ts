// A list of changes that came from somebody else: whether a set could say each of its lines, with numbers between the same ends. So whoever has made it by hand can do no more with it than whoever writes a set, and nothing that
// src/packs/differences.ts does not say to those who are asked to play with it: a button that is gone, a soldier under another's name.

import { applyChanges, type Change, type Changes, type EventLine, G, isEventWord, type Kind, MOST_MODULES, readChanges, withRulesOfFiles } from '../engine/all.ts'
import { mayLook } from './assets.ts'
import { SPELLS } from './births.ts'
import { blockOfClass, scienceInfo } from './cells.ts'
import { noEvents } from './deeds.ts'
import { ARMOR, BLOCKS, BODY, type Field, type Place, POWER, SCIENCE, THING, UPGRADE, WAY, WEAPON } from './fields.ts'
import { isLikeTheirs, tidy } from './words.ts'

/** A name of the files, and a label of a set's own: no other one is its to say. */
const NAME = /^[\w.\-]{1,120}$/, OWN_LABEL = /^PACK:[\w.:\-]{1,120}$/
/** Of a magazine the time between two shots is a line of its own, and it can be one by chance between two. */
const PAUSE = WEAPON.find(({ name }) => name === 'pause')!

/** What the files have as a number in the units of a field */
function numberOf({ form }: Place, text: string): number {
  // Of a number without a fraction the engine reads the digits in front.
  const n = (form === 'whole' || form === 'time' ? /^-?\d+$/ : /^-?\d+(\.\d+)?(e-?\d+)?%?$/).test(text) && text.endsWith('%') === (form === 'share') ? parseFloat(text) : NaN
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
const fits = (fields: readonly Field[], ini: string, value: string): boolean => fields.some(field => isWithin(field, ini, value))

/** Lines that say who somebody is and no number, of what the list itself has made: a pattern, or of which kind the one has to be that it names, which the list has made too. */
const WORDS: Partial<Record<Kind, Record<string, RegExp | Kind>>> = {
  Object: { DisplayName: OWN_LABEL, CommandSet: 'CommandSet', ButtonImage: NAME, SelectPortrait: NAME, WeaponSet: /^Conditions = None(,Weapon = (PRIMARY|SECONDARY|TERTIARY) [\w.\-]+){0,3}$/ },
  Weapon: { ProjectileObject: 'Object' },
  CommandButton: { Object: 'Object', SpecialPower: 'SpecialPower', ButtonImage: NAME, TextLabel: OWN_LABEL, DescriptLabel: OWN_LABEL },
  SpecialPower: { RequiredScience: NAME, PublicTimer: /^No$/, SharedSyncedTimer: /^No$/, ShortcutPower: /^No$/ },
}
const PREREQUISITES = /^((Object = [\w.\- ]{1,20000}|Science = [\w.\-]{1,120})(,(?!$)|$)){0,20}$/
const SIZE: Field = { name: 'size', says: '', unit: '', least: 0.2, most: 5, places: [{ ini: 'Scale', form: 'number' }] }

type Line = Extract<Change, { does: '=' }>
const isTidy = (text: string): boolean => tidy(text) === text
class Check {
  /** What the list itself makes, by kind and name, and as whose copy */
  private readonly made = new Map<string, string>()
  /** The modules that it gives: of which class, by the thing and the tag */
  private readonly given = new Map<string, string>()
  private readonly counts = new Map<string, number>()
  private readonly hasPack: boolean
  /** The first line that no event says */
  private readonly unsaid: EventLine | null
  constructor({ all, pack }: Changes) {
    this.hasPack = pack != null
    this.unsaid = noEvents(all.filter((change): change is EventLine => isEventWord(change.does)))
    for (const change of all) {
      if (change.does === '+') this.made.set(`${change.kind} ${change.name}`, change.like)
      else if (change.does === '#') {
        this.given.set(`${change.thing} ${change.tag}`, change.class)
        this.counts.set(change.thing, (this.counts.get(change.thing) ?? 0) + 1)
      }
    }
  }
  private isMade(kind: Kind, name: string): boolean { return this.made.has(`${kind} ${name}`) }
  /** A new thing has the modules of the one that it is like, and its own. */
  private moduleOf(thing: string, tag: string): { class: string; data: object } | undefined {
    const its = G.TheThingFactory!.findTemplate(this.made.get(`Object ${thing}`) ?? thing, false)?.getFinalOverride().getBehaviorModuleInfo().m_info.find(({ m_moduleTag }) => m_moduleTag === tag)
    return its && { class: its.first, data: its.second }
  }

  isFine(change: Change): boolean {
    switch (change.does) {
      case '=': return NAME.test(change.name) && this.mayBeLine(change)
      // A copy of a copy with all that it was given meanwhile: a short list could fill the memory.
      case '+': return NAME.test(change.name) && NAME.test(change.like) && !this.isMade(change.kind, change.like)
      case '#': return NAME.test(change.thing) && NAME.test(change.tag) && this.counts.get(change.thing)! <= MOST_MODULES && (change.from === undefined ? BLOCKS.some(block => block.of === change.class && !block.isFixed)
        : this.isMade('Object', change.thing) && SPELLS.includes(change.class) && NAME.test(change.from) && NAME.test(change.old!))
      // In the place of what somebody had comes a copy of that, with other numbers.
      case '>': return NAME.test(change.thing) && this.made.get(`${change.kind} ${change.new}`) === change.old
      case "'": return OWN_LABEL.test(change.label) && change.text.length <= 1000 && isTidy(change.text)
      case '-': return NAME.test(change.name)
      case '<': return change.most >= 1 && change.things.length <= 1000 && change.things.every(name => NAME.test(name))
      case '^': return NAME.test(change.name) && this.hasPack && mayLook(change)
      case 'event': case 'army': return change !== this.unsaid && isTidy(change.words[0]!)
      default: return change !== this.unsaid
    }
  }
  private mayBeLine({ kind, name, module, field, value }: Line): boolean {
    if (kind === 'Object' && module !== '') return this.mayBeOfModule(name, module, field, value)
    if (module !== '') return false // Nobody else has any.
    const isMade = this.isMade(kind, name), words = WORDS[kind] ?? {}
    if (Object.hasOwn(words, field)) {
      const word = words[field]!
      return isMade && (typeof word === 'string' ? this.isMade(word, value) : word.test(value))
    }
    switch (kind) {
      case 'Object': return field === 'Prerequisites' ? PREREQUISITES.test(value) : field === 'Scale' ? isMade && isWithin(SIZE, field, value) : fits(THING, field, value)
      case 'CommandSet': return this.mayBePlace(name, field, value)
      case 'Science': return field === 'PrerequisiteSciences' ? isOtherRank(name, value) : fits(SCIENCE, field, value)
      // Several share one of these, so a set makes its own.
      case 'Armor': return isMade && field === 'Armor' && /^[A-Z_0-9]+ /.test(value) && isWithin(ARMOR, 'Armor', value.slice(value.indexOf(' ') + 1))
      case 'Locomotor': return isMade && fits(WAY, field, value)
      case 'Weapon': {
        if (field !== 'DelayBetweenShots') return isMade && fits(WEAPON, field, value)
        const [, least, most] = /^Min:(\d+) Max:(\d+)$/.exec(value) ?? [, value, value]
        return isMade && Number(least) <= Number(most) && [least!, most!].every(text => isWithin(PAUSE, field, text))
      }
      case 'Upgrade': return fits(UPGRADE, field, value)
      case 'SpecialPower': return fits(POWER, field, value)
      default: return false
    }
  }
  private mayBeOfModule(thing: string, tag: string, field: string, value: string): boolean {
    const given = this.given.get(`${thing} ${tag}`), its = given === undefined ? this.moduleOf(thing, tag) : undefined, name = given ?? its?.class ?? '', block = blockOfClass(name)
    if (SPELLS.includes(name)) return given !== undefined && (field === 'SpecialPowerTemplate' ? this.isMade('SpecialPower', value) : field === 'StartsPaused' && value === 'No')
    if (/Body$/.test(name)) return fits(BODY, field, value)
    if (!block) return false
    // With these a thing begins to do something. Of one that does it already they would change what nobody hears of.
    const begins = given !== undefined || (block.isOn !== undefined && (its!.data as Record<string, unknown>)[block.isOn] !== true)
    return fits(block.fields, field, value) || (begins && (block.begins?.some(([ini, text]) => ini === field && text === value) ?? false))
  }
  /** Where nothing was: a button of the list's own, and on a bar of its own also one of the game that builds something */
  private mayBePlace(bar: string, place: string, button: string): boolean {
    const own = this.made.get(`CommandSet ${bar}`), builds = own !== undefined && G.TheControlBar!.findCommandButton(button)?.getFinalOverride().getThingTemplate() != null
    if (!/^([1-9]|1[0-2])$/.test(place) || !(this.isMade('CommandButton', button) || builds)) return false
    const its = G.TheControlBar!.findCommandSet(own ?? bar)?.getFinalOverride()
    return its != null && its.m_command[Number(place) - 1] === null
  }
}
/** The same sciences as before, and a rank in the place of theirs */
function isOtherRank(name: string, value: string): boolean {
  const info = scienceInfo(name), isRank = (science: string): boolean => /^SCIENCE_Rank[1-8]$/.test(science), now = value.split(' ')
  const before = info?.m_prereqSciences.map(science => G.TheScienceStore!.getInternalNameForScience(science)) ?? []
  return info !== null && now.filter(isRank).length === 1 && now.filter(it => !isRank(it)).join(' ') === before.filter(it => !isRank(it)).join(' ')
}

/** null when it can be played, and otherwise a word for what it is not. Whoever has the game's rules there can do it: the last look is to do it and to take it back. */
export const whyNot = (list: string): string | null => withRulesOfFiles(() => whyNotNow(list))
function whyNotNow(list: string): string | null {
  const changes: Changes | null = readChanges(list)
  if (!changes) return 'no set that this program knows'
  const names = [changes.name, changes.version, changes.pack?.version ?? '']
  if (!names.every(isTidy) || isLikeTheirs(changes.name)) return `nobody can play under this name: ${tidy(changes.name)}`
  const check = new Check(changes)
  const wrong = changes.all.find(change => !check.isFine(change))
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
