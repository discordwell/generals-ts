// In a large battle what stands in the scene for a unit follows it only when somebody asks where it is (Drawable.lag). Whoever changed hands on the move ended the game: his model was made anew in the other colour, which asks, while it had no state.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { type Drawable, RenderObjClass, W3DModelDraw } from '../src/engine/all.ts'

class Model extends RenderObjClass {
  override Clone(): RenderObjClass { return this }
  override Render(): void {}
}

test('a unit that lags behind and changes hands follows before its model is made anew', () => {
  const state = { m_flags: 0 }
  const statesWhenFollowing: unknown[] = []
  const leader = {
    m_isLagging: true,
    catchUp() {
      this.m_isLagging = false
      statesWhenFollowing.push(draw.m_curState)
    },
  }
  const model = new Model()
  model.Leader = leader as unknown as Drawable
  const draw = Object.assign(Object.create(W3DModelDraw.prototype) as W3DModelDraw, {
    getW3DModelDrawModuleData: () => ({ m_okToChangeModelColor: true }), getRenderObject: () => model, m_renderObject: model, m_curState: state, m_hexColor: 0,
    setModelState: () => void model.Get_Transform(),
  })
  draw.replaceIndicatorColor(0x123456)
  assert.deepEqual(statesWhenFollowing, [state])
})
