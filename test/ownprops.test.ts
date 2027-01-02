// With several players the lamps, benches, stalls and planters of a map are props, which the logic does not know. They went past the crate, so nobody saw the models of our own that we had for them.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { CrateModels, OwnAddress } from '../src/browser/cratemodels.ts'
import type { Recorder } from '../src/browser/d3d8record.ts'
import { TELL } from '../src/browser/d3d8tape.ts'
import { CrateProps } from '../src/browser/props.ts'
import { Coord3D, Crate, G, Matrix3D, ObjectShroudStatus, type RenderInfoClass, type RenderObjClass, ShaderClass, SphereClass, TPropType, W3DPropBuffer } from '../src/engine/all.ts'

const { OBJECTSHROUD_CLEAR, OBJECTSHROUD_SHROUDED } = ObjectShroudStatus
const WORDS = 20

/** Props of these models, at x 0, 10, 20 and so on. What the game has drawn itself, and the places x of those that the crate was told of, for each time. */
function map(names: readonly string[], ours: readonly string[]) {
  const drawn: number[] = [], told: number[][] = [], props = new W3DPropBuffer(), dark = new Set<number>(), met = new Set<string>()
  const model = (name: string): RenderObjClass => {
    const place = new Matrix3D(true)
    const robj = {
      Clone: () => model(name), Get_Name: () => name, Get_Transform: () => place, Set_Transform: (to: Matrix3D) => void place.Row.set(to.Row), Set_ObjectScale() {}, Render: () => void drawn.push(place.Row[3]!), Get_Num_Sub_Objects: () => 1,
      Get_ObjectColor: () => 0, Get_User_Data: () => null, Get_Bounding_Sphere: () => new SphereClass(),
    }
    return robj as unknown as RenderObjClass
  }
  names.forEach((name, i) => {
    if (!props.m_propTypes.some(type => type.m_robjName === name)) props.m_propTypes.push(new TPropType(model(name), name))
    props.addProp(i, Object.assign(new Coord3D(), { x: 10 * i }), 0, 1, name)
  })
  const known = { look: 7, tree: null, others: [], treads: [-1, -1], parts: 1, isControlled: false, isMan: false, asks: [] }
  const models = { know: (robj: RenderObjClass) => (met.add(robj.Get_Name()), known), animation: () => 0, house: () => 0 } as unknown as CrateModels
  const tape = {
    tellCrate: (what: number, _: number, count: Uint32Array, rows: Uint32Array) => {
      assert.equal(what, TELL.PROPS)
      const places = new Float32Array(rows.slice().buffer)
      told.push(Array.from({ length: count[0]! }, (_, i) => places[WORDS * i]!))
    },
  } as unknown as Recorder
  const rows = { models, standing: 0 }, crate = new CrateProps(tape, rows, new Map(ours.map(name => [name, { address: `${name}.glb`, men: null, treads: [] } satisfies OwnAddress])))
  const draw = (isMirror = false, isInSight = (_x: number): boolean => true): void => {
    drawn.length = 0
    for (const prop of props.m_props) prop.visible = isInSight(prop.location.x)
    const inverted = ShaderClass.Is_Backface_Culling_Inverted()
    ShaderClass.Invert_Backface_Culling(isMirror)
    try {
      props.drawProps({ light_environment: null } as unknown as RenderInfoClass)
    } finally {
      ShaderClass.Invert_Backface_Culling(inverted)
    }
  }
  return { props, drawn, told, dark, met, rows, crate, draw }
}

/** What drawProps asks of the game, without one. */
function inGame(dark: ReadonlySet<number>, run: () => void): void {
  const before = { ...G }, crate = Crate.props, black = { red: 0, green: 0, blue: 0 }
  const lights = Array.from({ length: 8 }, () => Array.from({ length: 4 }, () => ({ ambient: black, diffuse: black, lightPos: { x: 0, y: 0, z: -1 } })))
  Object.assign(G, {
    TheWritableGlobalData: { m_terrainObjectsLighting: lights, m_timeOfDay: 1 }, TheTerrainRenderObject: { getShroud: () => null }, ThePlayerList: { getLocalPlayer: () => ({ getPlayerIndex: () => 0 }) },
    ThePartitionManager: { getPropShroudStatusForPlayer: (_: number, { x }: Coord3D) => (dark.has(x) ? OBJECTSHROUD_SHROUDED : OBJECTSHROUD_CLEAR), geomCollidesWithGeom: (pos: Coord3D, _: unknown, __: number, { x }: Coord3D) => pos.x === x },
  })
  try {
    run()
  } finally {
    Object.assign(G, before)
    Crate.props = crate
  }
}

test('the crate has the props for which there is a model of our own, is told of them once, and the game draws the others', () => {
  const { dark, drawn, told, met, rows, crate, draw } = map(['bench', 'lamp', 'bench', 'tub'], ['bench'])
  inGame(dark, () => {
    Crate.props = null
    draw()
    assert.deepEqual(drawn, [0, 10, 20, 30])
    Crate.props = crate
    for (let picture = 0; picture < 3; picture++) draw()
    assert.deepEqual([drawn, told, rows.standing, [...met]], [[10, 30], [[0, 20]], 2, ['bench']])
    // Water mirrors what the game has.
    draw(true)
    assert.deepEqual([drawn, told.length], [[0, 10, 20, 30], 1])
  })
})

test('one that is built over goes in the same picture, and one in the dark is there when the shroud goes', () => {
  const { props, dark, told, rows, crate, draw } = map(['bench', 'bench', 'bench'], ['bench'])
  inGame(dark, () => {
    Crate.props = crate
    dark.add(10)
    draw()
    assert.deepEqual(told, [[0, 20]])
    // The camera comes to others: they are told already.
    draw(false, x => x === 20)
    draw(false, x => x === 0)
    assert.equal(told.length, 1)
    dark.clear()
    props.notifyShroudChanged()
    draw()
    assert.deepEqual(told.at(-1), [0, 10, 20])
    props.removePropsForConstruction(Object.assign(new Coord3D(), { x: 20 }), {} as never, 0)
    draw()
    assert.deepEqual([told.at(-1), rows.standing], [[0, 10], 2])
    // Another map
    props.clearAllProps()
    draw()
    draw()
    assert.deepEqual([told.at(-1), told.length, rows.standing], [[], 4, 0])
  })
})
