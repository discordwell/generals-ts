// Where the events of a pack put their places, areas and ways on a map: src/engine/events.ts. rust/ground/tests/places.rs reads the same lines and has to come to the same numbers, which stand in places.txt beside it: WRITE=1 makes that anew.

import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { addEventPlaces, Coord3D, type EventLine, Events, G, PolygonTrigger, type Region3D, TerrainLogic, Waypoint, type WaypointID } from '../src/engine/all.ts'

const FILE = join(import.meta.dirname, '../rust/ground/tests/places.txt')
/** As large as the map, and the way points that it has itself */
const WIDE = 2000, HIGH = 1500, OWN = [['Player_1_Start', 300, 250], ['Player_2_Start', 1650, 1210], ['Gate', 40, 700]] as const
const LINES: EventLine[] = [
  { does: 'place', words: ['Pack.p1', 'map:50:50', '4', '0,0', '-10,9', '2,-20', '15,19', '-28,-5'] },
  // Of those at the edge only some stand on the map, and one of them is there for two.
  { does: 'place', words: ['Pack.p2.<start>', 'edge:Player_<start>_Start', '6', '0,0', '40,0', '-40,0', '0,40', '0,-40', '17,-23'] },
  { does: 'place', words: ['Pack.p3.<start>', 'front:220:Player_<start>_Start', '2', '0,0', '-33,61'] },
  // Around one place each player has his own.
  { does: 'place', words: ['Pack.p5.<start>', 'map:25:25', '2', '0,0', '10,0', '20,0', '30,0', '40,0'] },
  { does: 'area', words: ['Pack.a1', 'way:Gate', '100'] }, { does: 'area', words: ['Pack.a2.<start>', 'way:Player_<start>_Start', '251'] },
  { does: 'way', words: ['Pack.w1', 'way:Gate', 'at:700:650', 'way:Nowhere', 'area:Pack.a1', 'map:94:6'] }, { does: 'place', words: ['Pack.p4', 'way:Nowhere', '1', '0,0'] },
]

/** What an engine has made of them, as it stands there */
function told(): string {
  const lines: string[] = [], ways: Waypoint[] = []
  for (let way = G.TheTerrainLogic!.getFirstWaypoint(); way; way = way.getNext()) ways.push(way)
  for (const way of ways) lines.push(`${way.getID()} ${way.getName()}: ${way.getLocation().x} ${way.getLocation().y} "${way.getPathLabel1()}" ${Array.from({ length: way.getNumLinks() }, (_, i) => way.getLink(i)!.getName()).join(' ')}`.trimEnd())
  for (let area = PolygonTrigger.getFirstPolygonTrigger(); area; area = area.getNext()) lines.push(`${area.getID()} ${area.getTriggerName()}: ${area.m_points!.slice(0, 4).map(({ x, y }) => `${x},${y}`).join(' ')}`)
  return `${lines.join('\n')}\n`
}

test('places, areas and ways come to the same numbers in both engines', () => {
  const ground = Object.assign(Object.create(TerrainLogic.prototype) as TerrainLogic, {
    m_waypointListHead: null, getGroundHeight: () => 0, isCliffCell: () => false, isUnderwater: () => false,
    getExtent({ lo, hi }: Region3D) {
      Object.assign(lo, { x: 0, y: 0, z: 0 })
      Object.assign(hi, { x: WIDE, y: HIGH, z: 0 })
    },
  })
  G.TheTerrainLogic = ground
  PolygonTrigger.deleteTriggers()
  for (const [i, [name, x, y]] of OWN.entries()) {
    const at = new Coord3D()
    at.x = x
    at.y = y
    const way = new Waypoint(i + 1 as WaypointID, name, at, '', '', '', false)
    way.setNext(ground.getFirstWaypoint())
    ground.friend_setFirstWaypoint(way)
  }
  const before = Events.lines
  Events.lines = LINES
  try {
    addEventPlaces()
  } finally {
    Events.lines = before
  }
  const all = `${LINES.map(({ does, words }) => [does, ...words].join('*')).join('\n')}\n\n${told()}`
  if (process.env.WRITE) writeFileSync(FILE, all)
  assert.equal(readFileSync(FILE, 'utf8'), all)
  assert.match(all, /\n\d+ Pack\.p2\.1 6: \d/)
  assert.doesNotMatch(all.slice(all.indexOf('\n\n')), /p4/, 'a place that this map does not have is left out')
})
