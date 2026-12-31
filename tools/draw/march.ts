// A field of units that march round in a block, for whoever measures the drawing: what the logic would hand over, made up from what ten real units look like while they drive.

import { FrameWriter, type UnitLook, type UnitRow } from './intake.ts'

/** A model of a unit as it was in two frames that follow each other. A unit can have several. */
export interface Pattern {
  now: UnitRow
  before: UnitRow
  /** How many frames its animation has */
  frames: number
  look: UnitLook
}
export interface Field {
  /** The models of each kind */
  kinds: Pattern[][]
  columns: number
  rows: number
  border: number
  /** Of the corners of all cells, in steps of the world */
  heights: Float32Array
  houses: number
}

const CELL = 10
const TURN_Z = 2
const APART = 26
/** The way of the middle of the block: once round in so many frames */
const ROUND = 2400
const RADIUS = 300

export class March {
  private readonly writer = new FrameWriter()
  private readonly field: Field
  readonly middle: { x: number; y: number }

  constructor(field: Field) {
    this.field = field
    this.middle = { x: (field.columns / 2 - field.border) * CELL, y: (field.rows / 2 - field.border) * CELL }
  }

  height(x: number, y: number): number {
    const { columns, rows, border, heights } = this.field
    const [u, v] = [Math.max(0, Math.min(columns - 1.001, x / CELL + border)), Math.max(0, Math.min(rows - 1.001, y / CELL + border))]
    const [i, j] = [Math.floor(u), Math.floor(v)]
    const at = (a: number, b: number): number => heights[(j + b) * columns + i + a]!
    const [fu, fv] = [u - i, v - j]
    return (at(0, 0) * (1 - fu) + at(1, 0) * fu) * (1 - fv) + (at(0, 1) * (1 - fu) + at(1, 1) * fu) * fv
  }

  /** The block of a frame: format.rs. How long the units have marched is their number times one frame of the logic. */
  frame(number: number, units: number): Uint32Array {
    const { kinds, houses } = this.field
    const across = Math.ceil(Math.sqrt(units))
    const angle = (number / ROUND) * 2 * Math.PI
    const [cx, cy] = [this.middle.x + RADIUS * Math.cos(angle), this.middle.y + RADIUS * Math.sin(angle)]
    const heading = angle + Math.PI / 2
    const [sine, cosine] = [Math.sin(heading / 2), Math.cos(heading / 2)]
    this.writer.begin()
    let slot = 0
    for (let i = 0; i < units; i++) {
      const [column, row] = [i % across, Math.floor(i / across)]
      const kind = kinds[Math.floor(row / 2) % kinds.length]!
      const [x, y] = [cx + (column - across / 2) * APART, cy + (row - across / 2) * APART]
      const z = this.height(x, y)
      // As the slope has it, then turned to where they go
      const [tiltX, tiltY] = [(this.height(x, y + 5) - this.height(x, y - 5)) / 20, -(this.height(x + 5, y) - this.height(x - 5, y)) / 20]
      const turn: UnitRow['turn'] = [tiltX * cosine + tiltY * sine, tiltY * cosine - tiltX * sine, sine, cosine]
      const length = Math.hypot(...turn)
      for (const { now, before, frames, look } of kind) {
        const own = (number + 7 * i) % 100000
        const row: UnitRow = {
          ...now, place: [x, y, z], turn: turn.map(k => k / length) as UnitRow['turn'], frame: (now.frame + own) % Math.max(1, frames), treads: [(own * 0.06) % 1, (own * 0.06) % 1], house: 1 + (i % (houses - 1)),
          controls: now.controls.map((control, k) => {
            const isRolling = control.amount !== before.controls[k]?.amount
            const more = control.kind === TURN_Z && !isRolling ? 0.8 * Math.sin(own * 0.02) : control.kind === 1 && isRolling ? own * 0.15 : 0
            return { ...control, amount: control.amount + (more % (2 * Math.PI)) }
          }),
        }
        this.writer.unit(row, ++slot, slot, look)
      }
    }
    return this.writer.end(number)
  }
}
