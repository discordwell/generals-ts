// The numbers that rise from whoever earns: thousands of them look as the original's, which draws each by itself, and are a few drawings.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CellShroudStatus, type Coord3D, FloatingTexts, G, GameMakeColor } from '../src/engine/all.ts'

type Drawn = [text: string, x: number, y: number, color: number, shadow: number]
const VANISH = 0.5, SPEED = 1.5, TIME = 10, GREEN = GameMakeColor(0, 255, 0, 255)

/** What of the original's list of lines is drawn: InGameUI::addFloatingText, updateFloatingText and drawFloatingText */
class Original {
  private list: { text: string; at: Coord3D; alpha: number; timeOut: number; count: number }[] = []
  add(text: string, at: Coord3D, frame: number): void { this.list.unshift({ text, at, alpha: 255, timeOut: frame + TIME, count: 0 }) }
  update(frame: number): void {
    for (const line of this.list) {
      line.count++
      if (frame > line.timeOut) line.alpha = Math.max(line.alpha - Math.trunc((frame - line.timeOut) * VANISH), 0)
    }
    this.list = this.list.filter(({ alpha }) => alpha > 0)
  }
  drawn(): Drawn[] {
    return this.list.filter(({ at }) => at.x < 1500).map(({ text, at, alpha, count }) => [text, at.x - 5, Math.trunc(at.y - count * SPEED), GameMakeColor(0, 255, 0, alpha), GameMakeColor(0, 0, 0, alpha)])
  }
}

test('thousands of numbers that rise are some hundred drawings, and each is where the original has it', () => {
  let frame = 0, drawings = 0, made = 0
  const drawn: Drawn[] = []
  const letters = (): object => {
    made++
    let text = ''
    return {
      setText: (to: string) => { text = to }, getSize: (width: { value: number }) => { width.value = 10 },
      draw: (x: number, y: number, color: number, shadow: number) => { drawings++; drawn.push([text, x, y, color, shadow]) },
      drawAll: (places: number[]) => { drawings++; for (let i = 0; i < places.length; i += 4) drawn.push([text, ...(places.slice(i, i + 4) as [number, number, number, number])]) },
    }
  }
  Object.assign(G, {
    TheGameLogic: { getFrame: () => frame }, TheDisplayStringManager: { newDisplayString: letters, freeDisplayString: () => { made-- } }, ThePlayerList: { getLocalPlayer: () => ({ getPlayerIndex: () => 1 }) },
    // What lies beyond 1,500 is not in the picture.
    TheTacticalView: { worldToScreen: (at: Coord3D, to: { x: number; y: number }) => { Object.assign(to, { x: at.x, y: at.y }); return at.x < 1500 } },
    ThePartitionManager: { worldToCell() {}, getShroudStatusForPlayer: () => CellShroudStatus.CELLSHROUD_CLEAR },
  })
  const texts = new FloatingTexts(), original = new Original()
  let most = 0
  for (; frame < 200; frame++) {
    // At first a few, which are drawn in the order of the original, and then a hundred in each frame
    for (let i = 0; i < (frame < 40 ? Number(frame % 3 === 0) : frame < 120 ? 100 : 0); i++) {
      const at = { x: (i * 379 + frame * 53) % 2000, y: (i * 211 + frame * 17) % 1000, z: 0 } as Coord3D, text = i % 50 === 0 ? '$1000' : '$5'
      texts.add(text, at, GREEN, frame + TIME)
      original.add(text, at, frame)
    }
    texts.update(VANISH)
    if (frame > 0) original.update(frame)
    drawn.length = drawings = 0
    texts.draw(SPEED)
    const wanted = original.drawn()
    if (frame < 40) assert.deepEqual(drawn, wanted, `frame ${frame}`)
    assert.deepEqual(drawn.map(String).sort(), wanted.map(String).sort(), `frame ${frame}`)
    if (drawn.length > most) most = drawn.length
    assert.ok(drawings <= 250, `${drawings} drawings for ${drawn.length}`)
  }
  assert.ok(most > 1500 && texts.count === 0 && made === 0, `${most} at once, ${made} texts are left`)
})
