import assert from 'node:assert/strict'
import { test } from 'node:test'
import { lookOf, MARK, type Shown, RowWriter } from '../src/browser/cratelook.ts'
import type { CrateModels, Known } from '../src/browser/cratemodels.ts'
import { Animatable3DObjClass_SINGLE_ANIM, type Drawable, DrawableInfo, G, KindOfType, looksOf, Matrix3D, ModelConditionFlags, ModelConditionFlagType, type Object as Thing, type RenderObjClass, TimeOfDay } from '../src/engine/all.ts'

const HEAD = 8, UNIT = 20, TURN_ABOUT_Z = 2

/** A tank whose first bone is its turret, turned by this */
function tank(angle: number): RenderObjClass {
  const CapTransform = new Matrix3D(true)
  CapTransform.Rotate_Z(angle)
  const tree = { Pivot: [{ IsCaptured: false }, { IsCaptured: true, CapTransform }], Held_Bones: [1] }
  const info = new DrawableInfo()
  return { Get_Transform: () => new Matrix3D(true), Get_HTree: () => tree, Get_Hidden_Parts: () => 0, Get_ObjectColor: () => 0, Get_User_Data: () => info } as unknown as RenderObjClass
}

test('two tanks of one kind have a turret each', () => {
  const models = { pivots: (tree: { Pivot: unknown[] }) => tree.Pivot, animation: () => 0, house: () => 0 } as unknown as CrateModels
  const [first, second] = [tank(0.5), tank(-1)]
  const known = { look: 0, tree: (first as unknown as { Get_HTree(): unknown }).Get_HTree(), isControlled: true, treads: [-1, -1], parts: 1, others: [] } as unknown as Known
  const shown: Shown = { set: 0, marks: 0, opacity: 1, tint: [0, 0, 0], glow: 0, reach: 0, sun: 0 }
  const writer = new RowWriter(models)
  writer.begin()
  writer.add(first, known, 1, shown)
  writer.add(second, known, 2, shown)
  const block = writer.end(1), numbers = new Float32Array(block.buffer), from = HEAD + 2 * UNIT
  assert.equal(block[3], 2)
  assert.deepEqual([block[from], block[from + 2]], [1 | (TURN_ABOUT_Z << 16), 1 | (TURN_ABOUT_Z << 16)])
  assert.deepEqual([numbers[from + 1]!.toFixed(4), numbers[from + 3]!.toFixed(4)], ['0.5000', '-1.0000'])
})

test('that it is night, and that somebody is armed whose picture in the game shows it, are said in the bits in which the crate reads them', () => {
  const UPGRADED = ModelConditionFlagType.MODELCONDITION_WEAPONSET_PLAYER_UPGRADE, models = { animation: () => 0, house: () => 0 } as unknown as CrateModels, known = { look: 0, tree: {}, isMan: true, treads: [-1, -1], parts: 1, others: [] } as unknown as Known
  const flagsOf = (isArmed: boolean): ModelConditionFlags => { const flags = new ModelConditionFlags(); flags.set(UPGRADED, isArmed); return flags }
  const rowOf = (hour: TimeOfDay, isArmed: boolean, showsIt = true, movement = 'MAN_SKL.MAN_STA'): Uint32Array => {
    G.TheWritableGlobalData = { m_timeOfDay: hour } as never
    const writer = new RowWriter(models), man = { ...tank(0), CurMotionMode: 0, ModeAnim: { Motion: null } } as unknown as RenderObjClass
    const module = { getRenderObject: () => man, m_shots: 0, getW3DModelDrawModuleData: () => ({ m_conditionStates: [false, showsIt].map(is => ({ m_conditionsYesVec: [flagsOf(is)], m_animations: [{ m_name: movement }] })) }) }
    writer.begin()
    writer.add(man, known, 1, { set: 0, marks: 0, opacity: 1, tint: [0, 0, 0], glow: 0, reach: 0, sun: 0 }, { getModelConditionFlags: () => flagsOf(isArmed), getDrawModules: () => [module], m_hits: 0, getID: () => 1, getObject: () => null } as unknown as Drawable)
    return writer.end(1).slice(HEAD)
  }, saysOf = (...how: Parameters<typeof rowOf>): number => rowOf(...how)[16]!
  const { TIME_OF_DAY_AFTERNOON: day, TIME_OF_DAY_NIGHT: night } = TimeOfDay, ARMED = 1 << 29, NIGHT = 1 << 30
  assert.deepEqual([saysOf(day, false), saysOf(day, true), saysOf(night, false), saysOf(night, true)], [0, ARMED, NIGHT, ARMED | NIGHT])
  // A woman of the mob has the upgrade too, and throws bottles as before.
  assert.equal(saysOf(day, true, false), 0)
  // Who is there for a parade has nothing rare, also while he stands: `Unit::is_plain`.
  assert.deepEqual(['MAN_SKL.MAN_STA', 'MAN_SKL.MAN_MAR'].map(movement => rowOf(day, false, true, movement)[18]! >>> 22), [0, 1])
})

test('whom the game lets stand and cheer cheers, who marches in it marches, who gives himself up does so, and nobody else does', () => {
  const SPECIAL_CHEERING = 1 << 17, GIVES_UP = 1 << 13, MARCHES = 2 ** 31, models = { animation: () => 0, house: () => 0 } as unknown as CrateModels
  G.TheWritableGlobalData = { m_timeOfDay: 0 } as never
  const known = { look: 0, tree: {}, isMan: true, treads: [-1, -1], parts: 1, others: [] } as unknown as Known, writer = new RowWriter(models)
  writer.begin()
  const all: [name: string | null, says: number][] = [['MAN_SKL.MAN_CHA', SPECIAL_CHEERING], ['MAN_SKL.MAN_CHB', SPECIAL_CHEERING], ['MAN_SKL.MAN_MAR', MARCHES], ['MAN_SKL.MAN_SUR', GIVES_UP], ['MAN_SKL.MAN_SST', GIVES_UP], ['MAN_SKL.MAN_STA', 0], ['MAN_CHA.MAN_WKA', 0], ['MAN_MAR.MAN_RNA', 0], [null, 0]]
  for (const [at, [name]] of all.entries()) {
    const Motion = name && { Get_Name: () => name, Get_Num_Frames: () => 30, Get_Frame_Rate: () => 30 }
    const man = { ...tank(0), CurMotionMode: Animatable3DObjClass_SINGLE_ANIM, ModeAnim: { Motion, frameRateMultiplier: 1 }, Compute_Current_Frame: () => 0 } as unknown as RenderObjClass
    writer.add(man, known, at + 1, { set: 0, marks: 0, opacity: 1, tint: [0, 0, 0], glow: 0, reach: 0, sun: 0 }, { getModelConditionFlags: () => new ModelConditionFlags(), getDrawModules: () => [], m_hits: 0, getID: () => at, getObject: () => null } as unknown as Drawable)
  }
  const block = writer.end(1)
  assert.deepEqual(all.map((_, at) => block[HEAD + at * UNIT + 16]), all.map(([, says]) => says))
})

// Each page gives its drawables numbers of its own, and the heads of our men went by these: one man was another one on each computer.
test('the look of a thing goes by its own number, whatever number its picture has on this page, and stays when it is gone', () => {
  const known = { look: 0, tree: null, treads: [-1, -1], parts: 1, others: [], asks: [] } as unknown as Known, writer = new RowWriter({ animation: () => 0, house: () => 0 } as unknown as CrateModels)
  const shown: Shown = { set: 0, marks: 0, opacity: 1, tint: [0, 0, 0], glow: 0, reach: 0, sun: 0 }, thing = { getID: () => 1000, isKindOf: () => false, getExperienceTracker: () => ({}), getVeterancyLevel: () => 2 } as unknown as Thing
  const robj = tank(0), draw = (number: number, of: Thing | null): Drawable => ({ getID: () => number, getObject: () => of }) as unknown as Drawable
  writer.begin()
  for (const [at, of] of [thing, null].entries()) writer.add(robj, known, at + 1, shown, draw(7 + at, of))
  writer.add(tank(0), known, 3, shown, draw(900, thing))
  const block = writer.end(1)
  assert.deepEqual([0, 1, 2].map(at => block[HEAD + at * UNIT + 18]), [looksOf(thing), looksOf(thing), looksOf(thing)])
})

// On a map that calls its weather snowy snow lies on all that stands: yellow, red and green trees of a film were all white. They are ordinary models in the first game.
test('on trees and bushes, and on a trap that one has to find, lies no more snow or sand than their makers have painted, and on a tank it may lie', () => {
  G.TheWritableGlobalData = { m_enableBehindBuildingMarkers: false } as never
  const staysClean = (kind: KindOfType): boolean => {
    const draw = { isKindOf: (one: KindOfType) => one === kind, getTintColor: () => null, getSelectionColor: () => null, getEffectiveOpacity: () => 1, getSecondMaterialPassOpacity: () => 0, getReceivesDynamicLights: () => true, getObject: () => null }
    return (lookOf({ Own_Shadow: null } as unknown as RenderObjClass, draw as unknown as Drawable, false).marks & MARK.CLEAN) !== 0
  }
  assert.deepEqual([KindOfType.KINDOF_SHRUBBERY, KindOfType.KINDOF_BOOBY_TRAP, KindOfType.KINDOF_VEHICLE].map(staysClean), [true, true, false])
})
