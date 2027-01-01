// Of units that were not made in a step of the logic nobody knew the barrels, so nobody hid their flashes: whoever was killed while he shot lay there with the fire at his muzzle.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { G, Matrix3D, ModelConditionInfo, NameKeyGenerator, W3DDisplay, W3DModelDraw } from '../src/engine/all.ts'

if (!G.TheNameKeyGenerator) (G.TheNameKeyGenerator = new NameKeyGenerator()).init()

test('whoever changes his state has no fire at his muzzle, also when no step of the logic has looked at it', () => {
  const part = (name: string) => ({ isHidden: false, Get_Name: () => `SOLDIER.${name}`, Set_Hidden(is: boolean) { this.isHidden = is } })
  const parts = [part('BODY'), part('MUZZLEFX01'), part('MUZZLEFX02'), part('FLAG')], place = new Matrix3D(true)
  const model = {
    Class_ID: () => -1, Get_Transform: () => place, Set_Transform() {}, Get_Bone_Transform_int: () => place,
    // The root is 0, and each part has the bone behind it.
    Get_Bone_Index: (name: string) => 1 + parts.findIndex(part => part.Get_Name() === `SOLDIER.${name.toUpperCase()}`), Get_Sub_Object_On_Bone: (_: number, bone: number) => parts[bone - 1] ?? null,
  }
  const state = (): ModelConditionInfo => Object.assign(new ModelConditionInfo(), { m_modelName: 'soldier', m_weaponMuzzleFlashName: ['muzzlefx', '', ''], m_publicBones: ['muzzlefx'] })
  const draw = Object.assign(Object.create(W3DModelDraw.prototype) as W3DModelDraw, {
    m_renderObject: model, m_curState: Object.assign(state(), { m_validStuff: ModelConditionInfo.TURRETS_VALID }), m_nextState: null, m_subObjectVec: [], m_weaponRecoilInfoVec: [[], [], []], getW3DModelDrawModuleData: () => ({ m_extraPublicBones: [] }),
    getDrawable: () => ({ testDrawableStatus: () => true, getScale: () => 1 }), getCurrentAnimFraction: () => -1, stopClientParticleSystems() {}, hideAllHeadlights() {}, adjustAnimation() {},
  })
  const before = W3DDisplay.m_assetManager
  W3DDisplay.m_assetManager = { Create_Render_Obj_char_float_int_char_char: () => model } as unknown as typeof before
  try {
    draw.setModelState(state())
  } finally {
    W3DDisplay.m_assetManager = before
  }
  assert.deepEqual(parts.map(({ isHidden }) => isHidden), [false, true, true, false])
})
