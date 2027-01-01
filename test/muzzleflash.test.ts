// Nobody knew the barrels of units that were not made in a step of the logic, so nobody hid their flashes: whoever was killed while he shot lay there with the fire at his muzzle.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ModelConditionInfo, W3DModelDraw } from '../src/engine/all.ts'

test('whoever changes his state has no fire at his muzzle, also when nobody knows his barrels', () => {
  const part = (name: string) => ({ isHidden: false, Get_Name: () => `SOLDIER.${name}`, Set_Hidden(is: boolean) { this.isHidden = is } })
  const parts = [part('BODY'), part('MUZZLEFX01'), part('MUZZLEFX02'), part('FLAG')], model = { Get_Num_Sub_Objects: () => parts.length, Get_Sub_Object: (i: number) => parts[i] }
  const state = (): ModelConditionInfo => Object.assign(new ModelConditionInfo(), { m_modelName: 'soldier', m_validStuff: ModelConditionInfo.TURRETS_VALID, m_weaponMuzzleFlashName: ['muzzlefx', '', ''] })
  const draw = Object.assign(Object.create(W3DModelDraw.prototype) as W3DModelDraw, {
    m_renderObject: model, m_curState: state(), m_nextState: null, m_subObjectVec: [], m_weaponRecoilInfoVec: [[], [], []], getW3DModelDrawModuleData: () => ({ m_extraPublicBones: [] }), getDrawable: () => ({ testDrawableStatus: () => true, getScale: () => 1 }),
    getCurrentAnimFraction: () => -1, stopClientParticleSystems() {}, hideAllHeadlights() {}, adjustAnimation() {},
  })
  const dying = state()
  draw.setModelState(dying)
  assert.equal(dying.m_validStuff & ModelConditionInfo.BARRELS_VALID, 0)
  assert.deepEqual(parts.map(({ isHidden }) => isHidden), [false, true, true, false])
})
