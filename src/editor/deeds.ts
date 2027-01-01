// What one does to a map in the editor, as changes that doc.ts does and takes back. Nothing here needs the engine or the page.

import { type Change, inOrder } from './doc.ts'
import { type Area, FLAG, isRoadEnd, isWayPoint, type Link, type MapData, type Spot, type Thing } from './map.ts'

/** Gives a number that nobody has (MapDoc.newId) */
type NewId = () => number
export interface Picked { things: readonly number[]; areas: readonly number[] }

/** The other end of a road or a bridge: it lies right before or behind it. */
export function otherEnd(map: MapData, end: Thing): Thing | null {
  if (!isRoadEnd(end)) return null
  const all = inOrder(map.things), at = all.indexOf(end)
  return all[end.flags & (FLAG.roadFrom | FLAG.bridgeFrom) ? at + 1 : at - 1] ?? null
}
/** With all that goes with it: both ends of a road */
function whole(map: MapData, ids: readonly number[]): Thing[] {
  const all = new Set<Thing>()
  for (const id of ids) {
    const thing = map.things.get(id)
    if (!thing) continue
    all.add(thing)
    const other = otherEnd(map, thing)
    if (other) all.add(other)
  }
  return [...all].sort((a, b) => a.id - b.id)
}
const number = (thing: Thing): number => Number(thing.props.waypointID)

/** Takes them away, and the ways that lead to a way point that goes. */
export function remove(map: MapData, { things, areas }: Picked): Change[] {
  const gone = whole(map, things), points = new Set(gone.filter(isWayPoint).map(number))
  return [
    ...[...map.links.values()].filter(({ from, to }) => points.has(from) || points.has(to)).map((was): Change => ({ in: 'links', was, is: null })),
    ...gone.map((was): Change => ({ in: 'things', was, is: null })),
    ...areas.flatMap((id): Change[] => (map.areas.has(id) ? [{ in: 'areas', was: map.areas.get(id)!, is: null }] : [])),
  ]
}

/** A name that nobody has yet: 'Hill 2' behind 'Hill', 'Hill 3' behind 'Hill 2' */
export function freeName(taken: ReadonlySet<string>, wish: string): string {
  if (!taken.has(wish)) return wish
  const [, stem = wish, count = '1'] = /^(.*?)\s*(\d+)$/.exec(wish) ?? [, wish]
  for (let n = Number(count) + 1; ; n++) if (!taken.has(`${stem} ${n}`)) return `${stem} ${n}`
}
const textOf = (thing: Thing, key: string): string => (typeof thing.props[key] === 'string' ? thing.props[key] : '')
/** The names of way points and areas: in the original these two share them. */
export const placeNames = (map: MapData): Set<string> => new Set([...[...map.things.values()].filter(isWayPoint).map(thing => textOf(thing, 'waypointName')), ...[...map.areas.values()].map(({ name }) => name)])
export const thingNames = (map: MapData): Set<string> => new Set([...map.things.values()].map(thing => textOf(thing, 'objectName')).filter(name => name !== ''))
export const nextWayPoint = (map: MapData): number => Math.max(0, ...[...map.things.values()].filter(isWayPoint).map(number)) + 1
export const nextArea = (map: MapData): number => Math.max(0, ...[...map.areas.values()].map(({ number }) => number)) + 1

/** What was copied, to be put down somewhere else, also on another map. `at` is its middle. */
export interface Clip { things: readonly Thing[]; areas: readonly Area[]; links: readonly Link[]; at: Spot }
export function copy(map: MapData, { things, areas }: Picked): Clip | null {
  const all = whole(map, things), some = areas.flatMap(id => map.areas.get(id) ?? []), points = new Set(all.filter(isWayPoint).map(number))
  const spots: Spot[] = [...all.map(({ x, y }): Spot => [x, y]), ...some.flatMap(({ points }) => points.map(({ x, y }): Spot => [x, y]))]
  if (spots.length === 0) return null
  const middle = (at: 0 | 1): number => { const list = spots.map(spot => spot[at]); return (Math.min(...list) + Math.max(...list)) / 2 }
  return { things: all, areas: some, links: [...map.links.values()].filter(({ from, to }) => points.has(from) && points.has(to)), at: [middle(0), middle(1)] }
}
/** Puts it there. Names stay free: who had one gets the next. */
export function paste(map: MapData, newId: NewId, { things, areas, links, at }: Clip, [x, y]: Spot): { changes: Change[]; picked: { things: number[]; areas: number[] } } {
  const places = placeNames(map), names = thingNames(map), points = new Map<number, number>(), [dx, dy] = [x - at[0], y - at[1]]
  let point = nextWayPoint(map), area = nextArea(map)
  const take = (taken: Set<string>, wish: string): string => {
    const name = freeName(taken, wish)
    taken.add(name)
    return name
  }
  const made = things.map((thing): Thing => {
    const props = { ...thing.props }
    if (isWayPoint(thing)) {
      points.set(number(thing), point)
      Object.assign(props, { waypointID: point++, waypointName: take(places, textOf(thing, 'waypointName')) })
    }
    if (textOf(thing, 'objectName') !== '') props.objectName = take(names, textOf(thing, 'objectName'))
    return { ...thing, id: newId(), x: thing.x + dx, y: thing.y + dy, props }
  })
  const grown = areas.map((one): Area => ({ ...one, id: newId(), number: area++, name: take(places, one.name), points: one.points.map(({ x, y, z }) => ({ x: Math.round(x + dx), y: Math.round(y + dy), z })) }))
  const ways = links.map(({ from, to }): Link => ({ id: newId(), from: points.get(from)!, to: points.get(to)! }))
  return {
    changes: [...made.map((is): Change => ({ in: 'things', was: null, is })), ...grown.map((is): Change => ({ in: 'areas', was: null, is })), ...ways.map((is): Change => ({ in: 'links', was: null, is }))],
    picked: { things: made.map(({ id }) => id), areas: grown.map(({ id }) => id) },
  }
}
