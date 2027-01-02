// What may stand in the blanks of a sentence: for each kind of Parameter::ParameterType its words, where its value lies, and where one takes it from. The choices are those of the original's editor (EditParameter.cpp).

import type { Point3 } from '../formats/map.ts'
import { BuildableStatusNames, KindOfMaskType_s_bitNameList, ObjectStatusMaskType_s_bitNameList, Parameter_ParameterType, ShakeIntensities, TheObjectFlagsNames } from '../engine/enums.ts'
import type { Blank, MapData, Sentence } from './map.ts'
import { CONDITIONS, DEEDS, type Row } from './sentences.ts'

export type KindOfBlank = Exclude<keyof typeof Parameter_ParameterType, 'NUM_ITEMS'>
/** What has its name from whoever makes the map. `way point` and `area` share theirs. */
export type Named = 'script' | 'group' | 'side' | 'thing' | 'area' | 'way point' | 'way' | 'bridge' | 'counter' | 'flag' | 'list' | 'targets' | 'view' | 'text'
/** What has its name from the game's files, or from rules beside the map */
export type OfGame = 'object' | 'sound' | 'speech' | 'music' | 'film' | 'power' | 'science' | 'upgrade' | 'button' | 'font' | 'sign'
export interface Choice { readonly value: number | string; readonly says: string }

interface About {
  /** What it is, for an empty blank: 'which area?' */
  readonly title: string
  readonly holds: 'int' | 'real' | 'text' | 'at'
  /** So many times larger it is shown, as 50 % for 0.5 */
  readonly times?: number
  readonly unit?: string
  readonly named?: Named
  readonly ofGame?: OfGame
  /** What one may click on in place of writing it */
  readonly click?: 'thing' | 'area' | 'way point' | 'place'
  /** Besides what has a name on the map, or the only ones where it holds a number */
  readonly choices?: readonly Choice[]
  readonly usual?: number | string
}

const list = (names: readonly (string | null)[], first = 0): Choice[] => names.flatMap((name, n) => name === null ? [] : [{ value: n + first, says: name.replace(/_/g, ' ').toLowerCase() }])
const words = (names: readonly (string | null)[]): Choice[] => names.flatMap(name => name === null ? [] : [{ value: name, says: name }])
const PEOPLE: readonly Choice[] = [{ value: '<Local Player>', says: 'the player' }, { value: '<This Player>', says: 'whose script this is' }, { value: "<This Player's Enemy>", says: 'the enemy of whose script this is' }]
const TEAM: About = { title: 'group', holds: 'text', named: 'group', click: 'thing', choices: [{ value: '<This Team>', says: 'the group that it is about' }] }
const SCRIPT: About = { title: 'script', holds: 'text', named: 'script' }
const ABILITY: About = { title: 'ability', holds: 'text', ofGame: 'button' }

export const BLANKS: Readonly<Record<KindOfBlank, About>> = {
  INT: { title: 'number', holds: 'int', usual: 1 },
  REAL: { title: 'number', holds: 'real', usual: 1 },
  ANGLE: { title: 'angle', holds: 'real', times: 180 / Math.PI, unit: '°', usual: 0 },
  PERCENT: { title: 'share', holds: 'real', times: 100, unit: ' %', usual: 0 },
  BOOLEAN: { title: 'yes or no', holds: 'int', choices: [{ value: 1, says: 'yes' }, { value: 0, says: 'no' }], usual: 1 },
  COMPARISON: { title: 'how', holds: 'int', choices: list(['less than', 'at most', 'exactly', 'at least', 'more than', 'not']), usual: 3 },
  RELATION: { title: 'how they stand', holds: 'int', choices: list(['enemy', 'neutral', 'friend']), usual: 0 },
  AI_MOOD: { title: 'mood', holds: 'int', choices: [{ value: -2, says: 'sleep' }, { value: -1, says: 'only hit back' }, { value: 0, says: 'as usual' }, { value: 1, says: 'look out' }, { value: 2, says: 'attack who comes near' }], usual: 0 },
  RADAR_EVENT_TYPE: { title: 'kind of sign', holds: 'int', choices: [{ value: 4, says: 'something to know' }, { value: 3, says: 'under attack' }, { value: 1, says: 'a building' }, { value: 2, says: 'an upgrade' }, { value: 6, says: 'somebody sneaks in' }], usual: 4 },
  LEFT_OR_RIGHT: { title: 'side', holds: 'int', choices: [{ value: 3, says: 'all sides' }, { value: 1, says: 'left' }, { value: 2, says: 'right' }], usual: 3 },
  BOUNDARY: { title: 'border', holds: 'int', usual: 0 },
  BUILDABLE: { title: 'whether one can build it', holds: 'int', choices: list(BuildableStatusNames), usual: 0 },
  SURFACES_ALLOWED: { title: 'where they are', holds: 'int', choices: list(['on the ground', 'in the air', 'on the ground or in the air'], 1), usual: 3 },
  SHAKE_INTENSITY: { title: 'how strong', holds: 'int', choices: list(ShakeIntensities), usual: 1 },
  COLOR: { title: 'colour', holds: 'int', usual: 0xffffff },
  KIND_OF_PARAM: { title: 'kind', holds: 'text', choices: words(KindOfMaskType_s_bitNameList), usual: 'INFANTRY' },
  COORD3D: { title: 'place', holds: 'at', click: 'place' },
  SCRIPT, SCRIPT_SUBROUTINE: { ...SCRIPT, title: 'script to run' },
  TEAM,
  TEAM_STATE: { title: 'state', holds: 'text' },
  SIDE: { title: 'who', holds: 'text', named: 'side', choices: PEOPLE, usual: '<Local Player>' },
  UNIT: { title: 'unit or building', holds: 'text', named: 'thing', click: 'thing', choices: [{ value: '<This Object>', says: 'the one that it is about' }] },
  TRIGGER_AREA: { title: 'area', holds: 'text', named: 'area', click: 'area' },
  WAYPOINT: { title: 'way point', holds: 'text', named: 'way point', click: 'way point' },
  WAYPOINT_PATH: { title: 'way', holds: 'text', named: 'way', click: 'way point' },
  SKIRMISH_WAYPOINT_PATH: { title: 'way into the base', holds: 'text', choices: words(['Center', 'Flank', 'Backdoor', 'Special']), usual: 'Center' },
  BRIDGE: { title: 'bridge', holds: 'text', named: 'bridge', click: 'thing' },
  COUNTER: { title: 'counter or clock', holds: 'text', named: 'counter' },
  FLAG: { title: 'mark', holds: 'text', named: 'flag' },
  ATTACK_PRIORITY_SET: { title: 'list of targets', holds: 'text', named: 'targets' },
  OBJECT_TYPE_LIST: { title: 'list of things', holds: 'text', named: 'list' },
  REVEALNAME: { title: 'name of the view', holds: 'text', named: 'view' },
  TEXT_STRING: { title: 'text', holds: 'text' },
  LOCALIZED_TEXT: { title: 'text', holds: 'text', named: 'text' },
  OBJECT_TYPE: { title: 'kind of thing', holds: 'text', ofGame: 'object', named: 'list' },
  SOUND: { title: 'sound', holds: 'text', ofGame: 'sound' },
  DIALOG: { title: 'speech', holds: 'text', ofGame: 'speech' },
  MUSIC: { title: 'music', holds: 'text', ofGame: 'music' },
  MOVIE: { title: 'film', holds: 'text', ofGame: 'film' },
  SPECIAL_POWER: { title: 'power', holds: 'text', ofGame: 'power' },
  SCIENCE: { title: 'science', holds: 'text', ofGame: 'science' },
  SCIENCE_AVAILABILITY: { title: 'whether one can have it', holds: 'text', choices: words(['Available', 'Disabled', 'Hidden']), usual: 'Available' },
  UPGRADE: { title: 'upgrade', holds: 'text', ofGame: 'upgrade' },
  COMMAND_BUTTON: { title: 'button', holds: 'text', ofGame: 'button' },
  COMMANDBUTTON_ABILITY: ABILITY, COMMANDBUTTON_ALL_ABILITIES: ABILITY,
  FONT_NAME: { title: 'letters', holds: 'text', ofGame: 'font' },
  EMOTICON: { title: 'sign over the head', holds: 'text', ofGame: 'sign' },
  OBJECT_STATUS: { title: 'state', holds: 'text', choices: words(ObjectStatusMaskType_s_bitNameList) },
  OBJECT_PANEL_FLAG: { title: 'property', holds: 'text', choices: words(TheObjectFlagsNames), usual: 'Enabled' },
  FACTION_NAME: { title: 'army', holds: 'text' },
}

const KINDS = Object.entries(Parameter_ParameterType).slice(0, -1).map(([name]) => name as KindOfBlank)
export const kindOf = (blank: Blank): KindOfBlank | undefined => KINDS[blank.kind]
/** The value as it counts for its kind, and undefined for a kind that nobody knows */
export function valueOf(blank: Blank): number | string | Point3 | undefined {
  if ('at' in blank) return blank.at
  const kind = kindOf(blank)
  // The first game has the number of a kind there, and no name.
  if (kind === 'KIND_OF_PARAM' && blank.text === '') return BLANKS.KIND_OF_PARAM.choices![blank.int]?.value
  const holds = kind && BLANKS[kind].holds
  return holds === 'int' ? blank.int : holds === 'real' ? blank.real : holds === 'text' ? blank.text : undefined
}
const NOWHERE: Point3 = { x: 0, y: 0, z: 0 }
/** Without a value the usual one */
export function blankOf(kind: KindOfBlank, value: number | string | Point3 | undefined = BLANKS[kind].usual): Blank {
  const number = Parameter_ParameterType[kind], { holds, choices } = BLANKS[kind]
  if (holds === 'at') return { kind: 16, at: typeof value === 'object' ? value : NOWHERE }
  const all = { kind: number, int: 0, real: 0, text: '' }
  if (holds === 'int') return { ...all, int: Math.round(Number(value)) || 0 }
  if (holds === 'real') return { ...all, real: Number(value) || 0 }
  const text = typeof value === 'string' ? value : ''
  // As Parameter::WriteParameter has it: the number beside the name
  return { ...all, text, int: kind === 'KIND_OF_PARAM' ? Math.max(0, choices!.findIndex(choice => choice.value === text)) : 0 }
}

// ----------------------------------------------------------- sentences

/** A piece of the words of a sentence, or a blank between them */
export type Piece = string | { readonly blank: number; readonly kind: KindOfBlank }
/** A condition or a deed as the original knows it. `menu` is where its editor has it: the last one is its short name. */
export interface Kind { readonly number: number; readonly name: string; readonly menu: readonly string[]; readonly pieces: readonly Piece[]; readonly kinds: readonly KindOfBlank[] }

/** In place of the original's words: 'True.', 'False.', and 'Spawn an instance of .. at ..', though who comes begins at the way point of his group and goes to this one (ScriptActions::doCreateReinforcements). */
const PLAINER: ReadonlyMap<string, string> = new Map([['CONDITION_TRUE', 'At once.'], ['CONDITION_FALSE', 'Never.'], ['CREATE_REINFORCEMENT_TEAM', '{TEAM} arrives, and goes to {WAYPOINT}.']])
function kindsOf(rows: readonly Row[]): ReadonlyMap<string, Kind> {
  return new Map(rows.map(([number, name, menu, sentence]) => {
    const kinds: KindOfBlank[] = []
    const pieces = (PLAINER.get(name) ?? sentence).split(/(\{\w+\})/).filter(piece => piece !== '').map((piece): Piece => {
      if (!/^\{\w+\}$/.test(piece)) return piece
      kinds.push(piece.slice(1, -1) as KindOfBlank)
      return { blank: kinds.length - 1, kind: kinds.at(-1)! }
    })
    return [name, { number, name, menu: menu.split('/'), pieces, kinds }]
  }))
}
export const WHEN = kindsOf(CONDITIONS)
export const THEN = kindsOf(DEEDS)
const numbered = new Map([WHEN, THEN].map(all => [all, new Map([...all.values()].map(kind => [kind.number, kind]))]))
/** Maps of the first game have only the number. `undefined`: nobody knows it, and the game does nothing with it. */
export const aboutSentence = (all: ReadonlyMap<string, Kind>, { name, number }: Sentence): Kind | undefined => name === '' ? numbered.get(all)!.get(number) : all.get(name)

/** What the game itself puts where an older map has fewer blanks (Condition::ParseConditionDataChunk, ScriptAction::ParseAction). Who is missing in front is the one whose script it is, and all else comes behind. */
const IN_FRONT = new Set(['SKIRMISH_SPECIAL_POWER_READY', 'SKIRMISH_FIRE_SPECIAL_POWER_AT_MOST_COST'])
const IS_YES = new Set(['SPEECH_PLAY', 'TEAM_FOLLOW_WAYPOINTS'])
/** The sentence with as many blanks as it has words for. One that is whole stays the same object. */
export function healed(all: ReadonlyMap<string, Kind>, sentence: Sentence): Sentence {
  const kind = aboutSentence(all, sentence), { blanks } = sentence
  if (!kind || blanks.length >= kind.kinds.length) return sentence
  if (IN_FRONT.has(kind.name)) return { ...sentence, blanks: [blankOf('SIDE', '<This Player>'), ...blanks] }
  return { ...sentence, blanks: [...blanks, ...kind.kinds.slice(blanks.length).map(one => blankOf(one, BLANKS[one].holds === 'text' ? '' : one === 'SURFACES_ALLOWED' ? 3 : one === 'BOOLEAN' && IS_YES.has(kind.name) ? 1 : 0))] }
}

/** A sentence with these values in its blanks, in their order. What is left out gets the usual value, or stays open. */
export function say(all: ReadonlyMap<string, Kind>, name: string, ...values: (number | string | Point3 | undefined)[]): Sentence {
  const kind = all.get(name)
  if (!kind) throw new Error(`There is no sentence ${name}.`)
  return { number: kind.number, name, blanks: kind.kinds.map((one, n) => blankOf(one, values[n])) }
}
/** The same sentence with another value in one of its blanks */
export const fill = (sentence: Sentence, blank: number, is: Blank): Sentence => ({ ...sentence, blanks: sentence.blanks.map((old, n) => n === blank ? is : old) })

/** What a blank says, for people. `textOf` knows the words behind the name of a text. */
export function sayBlank(blank: Blank, textOf: (name: string) => string | undefined = () => undefined): string {
  const kind = kindOf(blank), value = valueOf(blank)
  if (kind === undefined || value === undefined) return '?'
  if (typeof value === 'object') return `${Math.round(value.x)}, ${Math.round(value.y)}`
  const about = BLANKS[kind], choice = about.choices?.find(one => one.value === value)
  if (choice) return choice.says
  if (kind === 'COLOR') return `#${((value as number) & 0xffffff).toString(16).padStart(6, '0')}`
  if (typeof value === 'number') return `${+(value * (about.times ?? 1)).toFixed(2)}${about.unit ?? ''}`
  if (value === '') return `which ${about.title}?`
  return about.named === 'text' ? textOf(value) ?? value : value
}
/** The whole sentence in words */
export const sayAll = (all: ReadonlyMap<string, Kind>, sentence: Sentence, textOf?: (name: string) => string | undefined): string =>
  aboutSentence(all, sentence)?.pieces.map(piece => typeof piece === 'string' ? piece : sayBlank(healed(all, sentence).blanks[piece.blank]!, textOf)).join('') ?? `${sentence.name || sentence.number}: nobody knows this sentence`
