// What a mission still lacks: that it can be won and lost, that somebody is there, and that whatever its sentences speak of exists. Nothing here keeps anybody from playing it.

import { aboutSentence, BLANKS, kindOf, THEN, valueOf, WHEN } from './blanks.ts'
import { nextWayPoint } from './deeds.ts'
import { type Change, inOrder } from './doc.ts'
import { isWayPoint, type Lists, type MapData, type Script, type Sentence, type Side } from './map.ts'
import { textOf, type Use, usesOf } from './names.ts'
import { type Ground, PATTERNS, type PatternName } from './patterns.ts'
import { enemyOf, groupsOf, membersOf, MOST_SIDES, nameOf, playerOf } from './people.ts'

export interface Lack {
  readonly says: string
  /** What it is about, to show it */
  readonly at?: { readonly in: keyof Lists; readonly id: number }
  /** What one can press to mend it */
  readonly cure?: { readonly says: string; readonly pattern?: PatternName; make?(ground: Ground): readonly Change[] }
}

const sentencesOf = ({ when, then, otherwise }: Script): Sentence[] => [...when.flat(), ...then, ...otherwise]
const does = (script: Script, ...names: string[]): boolean => [...script.then, ...script.otherwise].some(({ name }) => names.includes(name))
const NAMES: Partial<Record<Use['named'], string>> = { area: 'area', 'way point': 'way point', way: 'way', thing: 'unit or building', group: 'group', script: 'script', counter: 'counter or clock', targets: 'list of targets', side: 'side' }
const ENDINGS = [['won', 'VICTORY', 'QUICKVICTORY'], ['lost', 'DEFEAT', 'LOCALDEFEAT']] as const
/** Of whom a script says from the first moment on that all he has is destroyed, and waits for nothing else. Null: of nobody */
function goneAtOnce(map: MapData, { when, isActive, isSubroutine, folder }: Script): string | null {
  const in_ = map.folders.get(folder)
  if (!isActive || isSubroutine || in_?.isActive === false || in_?.isSubroutine === true) return null
  const has = (side: Side): boolean => side.builds.some(({ isThere }) => isThere) || groupsOf(map, side).some(({ props }) => membersOf(map, textOf(props.teamName)).length > 0)
  const isGone = (name: unknown): Side | undefined => inOrder(map.sides).find(side => (name === '<Local Player>' ? side === playerOf(map) : nameOf(side) === name) && !has(side))
  for (const all of when) {
    const gone = all.filter(({ name }) => name !== 'CONDITION_TRUE').map(({ name, blanks: [who] }) => name === 'PLAYER_ALL_DESTROYED' && who ? isGone(valueOf(who)) : undefined)
    if (gone[0] && gone.every(side => side !== undefined)) return gone[0] === playerOf(map) ? 'you' : textOf(gone[0].props.playerDisplayName) || nameOf(gone[0])
  }
  return null
}
/** Where the camera stands when a mission begins (TheKey_InitialCameraPosition) */
const CAMERA = 'InitialCameraPosition'
/** As far from there one still sees something in the picture of the game, in its units */
const IN_SIGHT = 300

export function missing(map: MapData, uses: readonly Use[] = usesOf(map)): Lack[] {
  const lacks: Lack[] = [], scripts = inOrder(map.scripts), player = playerOf(map), enemy = enemyOf(map)
  if (!player) lacks.push({ says: 'Nobody plays here yet: no side belongs to a person.' })
  if (!enemy) lacks.push({ says: 'There is no enemy.' })
  if (map.sides.size > MOST_SIDES) lacks.push({ says: `There are ${map.sides.size} sides, and the game has room for ${MOST_SIDES}.` })
  const own = player ? groupsOf(map, player).flatMap(({ props }) => membersOf(map, textOf(props.teamName))) : [], comes = scripts.some(script => does(script, 'CREATE_REINFORCEMENT_TEAM', 'CREATE_UNNAMED_ON_TEAM_AT_WAYPOINT', 'CREATE_NAMED_ON_TEAM_AT_WAYPOINT', 'UNIT_SPAWN_NAMED_LOCATION_ORIENTATION', 'CREATE_OBJECT', 'TEAM_TRANSFER_TO_PLAYER'))
  if (player && own.length === 0 && !comes) lacks.push({ says: 'Nothing on the map is yours, and nobody comes.' })
  if (player && !scripts.some(script => does(script, 'VICTORY', 'QUICKVICTORY'))) lacks.push({ says: 'Nothing says when this mission is won.', cure: { says: PATTERNS.won.title, pattern: 'won' } })
  if (player && !scripts.some(script => does(script, 'DEFEAT', 'LOCALDEFEAT'))) lacks.push({ says: 'Nothing says when this mission is lost.', cure: { says: PATTERNS.lost.title, pattern: 'lost' } })
  for (const script of scripts) for (const [ending, ...names] of ENDINGS) {
    const gone = does(script, ...names) ? goneAtOnce(map, script) : null
    if (gone) lacks.push({ says: `"${script.name}": the mission is ${ending} as soon as it begins, because nothing on the map belongs to ${gone} then. Who comes later does not count.`, at: { in: 'scripts', id: script.id } })
  }
  const camera = [...map.things.values()].find(thing => isWayPoint(thing) && thing.props.waypointName === CAMERA), [first] = own
  if (camera && first && !scripts.some(({ then }) => then.some(({ name }) => name.includes('CAMERA'))) && own.every(({ x, y }) => Math.hypot(x - camera.x, y - camera.y) > IN_SIGHT)) {
    lacks.push({ says: 'At the beginning one sees nothing of one\'s own: it stands too far from InitialCameraPosition.', cure: { says: 'Begin at your first unit', make: () => [{ in: 'things', was: camera, is: { ...camera, x: first.x, y: first.y } }] satisfies Change[] } })
  }
  if (player && !camera) {
    lacks.push({ says: 'Nothing says where one looks at the beginning.', ...first && { cure: {
      says: 'At your first unit', make: ({ newId }: Ground) => [{ in: 'things', was: null, is: { id: newId(), name: '*Waypoints/Waypoint', x: first.x, y: first.y, z: 0, angle: 0, flags: 0, props: { waypointID: nextWayPoint(map), waypointName: CAMERA } } }] satisfies Change[],
    } } })
  }

  const made = new Map<string, Set<string>>()
  for (const { named, name, isMade } of uses) if (isMade) (made.get(named) ?? made.set(named, new Set()).get(named)!).add(name)
  const said = new Set<string>()
  for (const { named, name, isMade, in: list, id } of uses) {
    const title = NAMES[named]
    if (!title || isMade || list === 'sides' || made.get(named)?.has(name) || said.has(`${named} ${name}`)) continue
    said.add(`${named} ${name}`)
    lacks.push({ says: `There is no ${title} "${name}".`, at: { in: list, id } })
  }
  for (const script of scripts) {
    for (const sentence of sentencesOf(script)) {
      const about = aboutSentence(script.when.some(all => all.includes(sentence)) ? WHEN : THEN, sentence)
      if (!about) lacks.push({ says: `"${script.name}" has a sentence that nobody knows: ${sentence.name || sentence.number}.`, at: { in: 'scripts', id: script.id } })
      const open = sentence.blanks.find(blank => valueOf(blank) === '' && kindOf(blank) !== 'TEXT_STRING')
      if (open) lacks.push({ says: `"${script.name}": which ${BLANKS[kindOf(open)!].title}?`, at: { in: 'scripts', id: script.id } })
    }
    if (script.then.length + script.otherwise.length === 0) lacks.push({ says: `"${script.name}" does nothing yet.`, at: { in: 'scripts', id: script.id } })
  }
  return lacks
}

/** Scripts that can never run: switched off, or run only when called, and nobody does it. */
export function never(map: MapData, uses: readonly Use[] = usesOf(map)): Script[] {
  const called = new Set(uses.filter(({ named, isMade }) => named === 'script' && !isMade).map(({ name }) => name))
  return inOrder(map.scripts).filter(({ name, folder, isActive, isSubroutine }) => {
    const in_ = map.folders.get(folder)
    return (!isActive || isSubroutine || in_?.isActive === false || in_?.isSubroutine === true) && !called.has(name) && !(in_ && called.has(in_.name))
  })
}
