import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { Crate, G, type PrototypeClass, type RenderObjClass, type Rows, W3DAssetManager } from '../src/engine/all.ts'

const before = G.TheWritableGlobalData
afterEach(() => {
  Crate.rows = null
  G.TheWritableGlobalData = before
})

// For 64 players the page had each model 64 times, half a gigabyte of them, though the crate that draws knows one of each.
test('where the crate draws one model does for the colors of all players', () => {
  G.TheWritableGlobalData = { m_headless: false } as unknown as typeof G.TheWritableGlobalData
  const manager = new W3DAssetManager(), made: string[] = [], names: string[] = []
  const model = (): RenderObjClass => {
    let its = 0
    return { Get_Name: () => 'TANK', Class_ID: () => -1, Clone: model, Set_ObjectColor: (color: number) => void (its = color), Get_ObjectColor: () => its } as unknown as RenderObjClass
  }
  manager.Add_Prototype({ Get_Name: () => 'TANK', Create: () => (made.push('TANK'), model()), Release_Ref() {}, DeleteSelf() {} } as unknown as PrototypeClass)
  const { Add_Prototype } = manager
  manager.Add_Prototype = proto => void (names.push(proto.Get_Name()), Add_Prototype.call(manager, proto))
  const make = (color: number): RenderObjClass => manager.Create_Render_Obj_char_float_int_char_char('TANK', 1, color | 0xff000000)!
  Crate.rows = { putsColorIn: () => true } as unknown as Rows
  assert.deepEqual([0xff0000, 0x00ff00].map(color => make(color).Get_ObjectColor() & 0xffffff), [0xff0000, 0x00ff00])
  assert.deepEqual([made.length, names.length], [2, 0])
  // What a scene's camera is tied to the engine draws for itself behind its filter: in the training one helicopter of four had no color.
  manager.m_isForEngine = true
  assert.equal(make(0x00ffff).Get_ObjectColor() & 0xffffff, 0x00ffff)
  assert.equal(names.splice(0).length, 1)
  manager.m_isForEngine = false
  // What the crate does not draw the engine draws itself, and has to have in each color.
  Crate.rows = { putsColorIn: () => false } as unknown as Rows
  assert.equal(make(0x0000ff).Get_ObjectColor() & 0xffffff, 0x0000ff)
  assert.equal(names.length, 1)
})
