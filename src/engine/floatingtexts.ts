// The numbers that rise from whoever earns or loses something: updateFloatingText and drawFloatingText of InGameUI.cpp, for thousands of them at once. The original has a text with its own letters and its own drawing for each, in a list
// that it goes through to take one out. Here all that say the same share their letters, and where there are many of them those that stand near each other are one drawing.

import { CellShroudStatus, Coord3D, D3D8, type DisplayString, G, GameMakeColor, ICoord2D, Matrix3D, REAL_TO_INT, ref, RenderObjClass } from './all.ts'

const { fround } = Math

/** Up to so many each is drawn by itself, in the order of the original. */
const FEW = 30
/** So large in the world is a square whose numbers are one drawing: they all go along with its middle while the camera moves between two frames. */
const SQUARE = 128

class Line {
  readonly letters: DisplayString
  readonly at: Coord3D
  /** For D3D8.Moves */
  number = 0
  color: number
  timeOut: number
  /** How often it has risen */
  count = 0
  constructor(letters: DisplayString, at: Coord3D, color: number, timeOut: number) {
    this.letters = letters
    this.at = new Coord3D(at.x, at.y, at.z)
    this.color = color
    this.timeOut = timeOut
  }
}
/** What is drawn at once: the same letters in one square. Of each its place on the screen, its colour and that of its shadow */
interface Batch { letters: DisplayString; square: Square; places: number[] }
interface Square { number: number; at: Coord3D; batches: Map<DisplayString, Batch> }

const standing = new Matrix3D(true), screen = new ICoord2D(), cellX = ref(0), cellY = ref(0), width = ref(0)
function tellPlace(number: number, { x, y, z }: Coord3D): void {
  standing.Row[3] = x
  standing.Row[7] = y
  standing.Row[11] = z
  D3D8.Moves!(number, standing.Row, -1)
}

export class FloatingTexts {
  /** The newest one is the last. */
  private lines: Line[] = []
  private readonly letters = new Map<string, DisplayString>()
  private readonly squares = new Map<number, Square>()
  private lastFrame: number | null = null

  get count(): number { return this.lines.length }

  add(text: string, at: Coord3D, color: number, timeOut: number): void {
    let letters = this.letters.get(text)
    if (!letters) {
      letters = G.TheDisplayStringManager!.newDisplayString()!
      letters.setText(text)
      this.letters.set(text, letters)
    }
    this.lines.push(new Line(letters, at, color, timeOut))
  }

  /** modify the position of our floating text. `vanishRate`: by how much more they fade in each frame behind their time */
  update(vanishRate: number): void {
    const now = G.TheGameLogic!.getFrame(), last = (this.lastFrame ??= now)
    // only update the position if we're incrementing frames
    if (last === now) return
    this.lastFrame = now
    let left = 0
    for (const line of this.lines) {
      line.count++
      if (now > line.timeOut >>> 0) {
        const alpha = Math.max((line.color >>> 24) - REAL_TO_INT(fround(fround((now - line.timeOut) >>> 0) * vanishRate)), 0)
        // if we have 0 alpha delete it
        if (alpha === 0) continue
        line.color = (line.color & 0xffffff) | (alpha << 24)
      }
      this.lines[left++] = line
    }
    this.lines.length = left
    if (left === 0) this.clear()
  }

  draw(speed: number): void {
    const { lines } = this, view = G.TheTacticalView!, partition = G.ThePartitionManager!, player = G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex()
    const areMany = lines.length > FEW, batches: Batch[] = []
    for (let i = lines.length - 1; i >= 0; i--) {
      const line = lines[i]!, { at, color, letters } = line
      if (!view.worldToScreen(at, screen)) continue
      partition.worldToCell(at.x, at.y, cellX, cellY)
      if (partition.getShroudStatusForPlayer(player, cellX.value, cellY.value) !== CellShroudStatus.CELLSHROUD_CLEAR) continue
      letters.getSize(width, null)
      const x = screen.x - Math.trunc(width.value / 2), y = REAL_TO_INT(fround(screen.y - fround(line.count * speed)))
      // make drop color black, but use the alpha setting of the fill color specified (for fading)
      const shadow = GameMakeColor(0, 0, 0, color >>> 24)
      if (areMany) this.batchOf(letters, at, batches).places.push(x, y, color, shadow)
      else {
        if (D3D8.Moves) tellPlace((line.number ||= ++RenderObjClass.Last_Number), at)
        letters.draw(x, y, color, shadow)
      }
    }
    for (const { letters, square, places } of batches) {
      if (D3D8.Moves) tellPlace((square.number ||= ++RenderObjClass.Last_Number), square.at)
      letters.drawAll(places)
      square.batches.clear()
    }
    D3D8.Moves?.(0, null)
  }
  private batchOf(letters: DisplayString, at: Coord3D, batches: Batch[]): Batch {
    const x = Math.floor(at.x / SQUARE), y = Math.floor(at.y / SQUARE), key = y * 65536 + x
    let square = this.squares.get(key)
    if (!square) this.squares.set(key, (square = { number: 0, at: new Coord3D((x + 0.5) * SQUARE, (y + 0.5) * SQUARE, at.z), batches: new Map() }))
    let batch = square.batches.get(letters)
    if (!batch) {
      square.batches.set(letters, (batch = { letters, square, places: [] }))
      batches.push(batch)
    }
    return batch
  }

  /** ittereate through and clear out the list of floating text */
  clear(): void {
    for (const letters of this.letters.values()) G.TheDisplayStringManager!.freeDisplayString(letters)
    this.letters.clear()
    this.squares.clear()
    this.lines.length = 0
  }
}
