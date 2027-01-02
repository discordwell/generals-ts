// Behind a saved game that was loaded all lamps, stalls and benches of the map were gone: no saved game has them, and the original sets up nothing but the trees again. What has been built over stays away.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Coord3D, G, GeometryInfo, GeometryType, KindOfType, type Object as Thing, ObjectID, PartitionManager, SphereClass, type ThingTemplate, Vector3, W3DPropBuffer, WW3DAssetManager, showPropsAfterLoad } from '../src/engine/all.ts'

const { KINDOF_PROP, KINDOF_CLEARED_BY_BUILD, KINDOF_STRUCTURE } = KindOfType
const kindOf = (name: string, ...kinds: KindOfType[]): ThingTemplate => ({ isKindOf: (kind: KindOfType) => kinds.includes(kind), getFenceWidth: () => 0, getName: () => name }) as unknown as ThingTemplate
const LAMP = kindOf('lamp', KINDOF_PROP), STALL = kindOf('stall', KINDOF_CLEARED_BY_BUILD), HOUSE = kindOf('house', KINDOF_STRUCTURE)
const at = (x: number): Coord3D => new Coord3D(x, 0, 0)
/** `builder`: who has built it, 0 for what stands since the beginning. */
const thing = (kind: ThingTemplate, x: number, builder = ObjectID.INVALID_ID as ObjectID): Thing =>
  ({ isKindOf: kind.isKindOf, getTemplate: () => kind, getPosition: () => at(x), getOrientation: () => 0, getBuilderID: () => builder, getGeometryInfo: () => new GeometryInfo(GeometryType.GEOMETRY_CYLINDER, false, 20, 20, 20) }) as unknown as Thing

/** The props that are there when a map with these has gone on from a saved game with these things */
function left(things: Thing[]): string[] {
  const ball = new SphereClass()
  ball.Init(new Vector3(0, 0, 0), 2)
  const model = { Get_Bounding_Sphere: () => ball, Clone: () => model, Set_Transform() {}, Set_ObjectScale() {} }
  WW3DAssetManager.Get_Instance = () => ({ Create_Render_Obj: () => model }) as unknown as WW3DAssetManager
  const buffer = new W3DPropBuffer()
  const visual = {
    addProp: (kind: ThingTemplate, pos: Coord3D, angle: number) => buffer.addProp(1, pos, angle, 1, kind.getName()),
    removeTreesAndPropsForConstruction: (pos: Coord3D, geom: GeometryInfo, angle: number) => buffer.removePropsForConstruction(pos, geom, angle),
  }
  for (const [i, it] of things.entries()) it.getNextObject = () => things[i + 1] ?? null
  Object.assign(G, { TheTerrainVisual: visual, ThePartitionManager: Object.create(PartitionManager.prototype), TheGameLogic: { getFirstObject: () => things[0] ?? null } })
  showPropsAfterLoad([{ kind: LAMP, pos: at(100), angle: 0 }, { kind: STALL, pos: at(200), angle: 0 }, { kind: LAMP, pos: at(310), angle: 0 }])
  return buffer.m_props.filter(it => it.m_robj !== null).map(it => `${buffer.m_propTypes[it.propType]!.m_robjName} ${it.location.x}`)
}

test('a loaded game has the lamps and stalls of its map, but for those that somebody has built over', () => {
  assert.deepEqual(left([]), ['lamp 100', 'stall 200', 'lamp 310'])
  assert.deepEqual(left([thing(HOUSE, 210, 7 as ObjectID)]), ['lamp 100', 'lamp 310'])
  // Nobody has built the map's own house: it has stood beside its lamp from the beginning, whoever has taken it since.
  assert.deepEqual(left([thing(HOUSE, 300)]), ['lamp 100', 'stall 200', 'lamp 310'])
})

test('where the saved game has the stalls as things they are not there twice', () => {
  assert.deepEqual(left([thing(STALL, 200)]), ['lamp 100', 'lamp 310'])
})
