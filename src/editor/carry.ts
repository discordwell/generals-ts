// What goes along from one mission of a campaign into the next: units with their rank, money, and counters. The next map gets them as things that stand on it and as sentences of the original's in its first step, so no rule knows of it.

import { say, THEN } from './blanks.ts'
import { inOrder, MapDoc } from './doc.ts'
import type { MapData, Props, Script, Spot, Thing } from './map.ts'
import { NEW } from './patterns.ts'
import { groupOf, membersOf, nameOf, placesAround, playerOf, USUAL } from './people.ts'

/** `name` is that of a hero whom sentences speak of, or ''. `health` is a share of 100, and `rank` 0 to 3. */
export interface Along { readonly kind: string; readonly name: string; readonly health: number; readonly rank: number }
export interface Carried {
  readonly money: number
  readonly counters: Readonly<Record<string, number>>
  /** The group that they were in, or '' */
  readonly group: string
  readonly units: readonly Along[]
}
export const NOTHING: Carried = { money: 0, counters: {}, group: '', units: [] }
/** So many come along at most. */
export const MOST_ALONG = 200
/** A way point of this name is where they arrive. Without one it is where the player is looking, or beside what is his. */
export const ARRIVE = 'Arrive'

/** The map as it is played by whoever comes with this. The one that was given stays as it is. */
export function carryInto(map: MapData, { money, counters, group, units }: Carried): MapData {
  const player = playerOf(map), made: MapData = { ...map, things: new Map(map.things), scripts: new Map(map.scripts) }
  if (!player) return made
  const doc = new MapDoc(made), things = inOrder(map.things), team = group !== '' && groupOf(map, group) ? group : `team${nameOf(player)}`
  const point = (name: string): Thing | undefined => things.find(({ props }) => props.waypointName === name), at = point(ARRIVE) ?? point('InitialCameraPosition') ?? membersOf(map, `team${nameOf(player)}`)[0]
  const names = new Set(things.map(({ props }) => props.objectName)), taken = things.map(({ x, y }): Spot => [x, y]), some = at ? units.slice(0, MOST_ALONG) : []
  const places = placesAround(at ? [at.x, at.y] : [0, 0], some.length, taken)
  places.forEach(([x, y], n) => {
    const { kind, name, health, rank } = some[n]!, id = doc.newId()
    const props: Props = { ...USUAL, originalOwner: team, objectInitialHealth: Math.max(1, Math.min(100, Math.round(health))), objectVeterancy: rank, ...name !== '' && !names.has(name) ? { objectName: name } : {} }
    made.things.set(id, { id, name: kind, x, y, z: 0, angle: 0, flags: 0, props })
  })
  const then = [...Object.entries(counters).map(([name, value]) => say(THEN, 'SET_COUNTER', name, value)), ...money > 0 ? [say(THEN, 'PLAYER_GIVE_MONEY', nameOf(player), money)] : []]
  if (then.length > 0) {
    const id = doc.newId(), script: Script = { ...NEW, name: 'What came along', then, id, side: player.id, folder: 0, at: -1 }
    made.scripts.set(id, script)
  }
  return made
}
