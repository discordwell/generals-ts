// Bridges that a map lays like roads, for the crate: with "Graphics: Upscaled" ours stand in the place of the game's (docs/own-models.md). The engine makes one mesh of each, out of two ends and as many spans as fit between them
// (w3dbridgebuffer.ts), and ours is put together in the same way.

import { G, type W3DBridge } from '../engine/all.ts'
import { MARK, type RowWriter } from './cratelook.ts'
import type { CrateModels } from './cratemodels.ts'

/** So far below the lowest ground under it ends its shadow. */
const DEEPER = 5
/** So many places along it are asked how low the ground is, and three across. */
const LOOKS = 24
/** So many pictures long it has to lie where it lies, and then ours is put together for it: each place is a model of its own, and in the editor the end of a bridge goes along with the mouse. */
export const RESTS = 10

/** One of them as the crate has it. `look` is null when there is none of ours, or not yet: it still has to rest for so many pictures. */
interface Laid { changes: number; where: string; rests: number; look: number | null; place: [number, number, number]; reach: number }

export class CrateBridges {
  private readonly models: CrateModels
  private readonly known = new WeakMap<W3DBridge, Laid>()
  /** Those of this picture that are ours, if their files are there */
  private shown: W3DBridge[] = []

  constructor(models: CrateModels) { this.models = models }

  /** These are drawn in this picture. True if there are some for which we have a file. */
  show(bridges: readonly W3DBridge[]): boolean {
    for (const bridge of bridges) {
      const known = this.of(bridge)
      if (known.rests > 0 && --known.rests === 0) Object.assign(known, this.meet(bridge))
    }
    this.shown = bridges.filter(bridge => this.lookOf(bridge) !== null)
    return this.shown.length > 0
  }
  /** The number of its model in the crate, or null */
  lookOf(bridge: W3DBridge): number | null { return this.of(bridge).look }

  /** The rows of those that were shown, in the order of their numbers, and no others until the next picture */
  take(): { number: number; write: (writer: RowWriter) => void }[] {
    const marks = MARK.CASTS | MARK.LIT | MARK.STANDS | (G.TheTerrainRenderObject?.getShroud() ? MARK.SHROUDED : 0), { shown } = this
    this.shown = []
    return shown.map(bridge => {
      const { look, place, reach } = this.of(bridge), number = bridge.getNumber()
      return { number, write: (writer: RowWriter) => writer.lay(look!, number, place, marks, reach) }
    }).sort((a, b) => a.number - b.number)
  }

  private of(bridge: W3DBridge): Laid {
    const known = this.known.get(bridge), { m_changes: changes, m_start: from, m_end: to } = bridge
    if (known?.changes === changes) return known
    // The editor lays all of them anew when one has moved.
    const where = [bridge.m_modelName, bridge.m_textureName, from.X, from.Y, from.Z, to.X, to.Y, to.Z].join(), now = known?.where === where ? Object.assign(known, { changes }) : { changes, where, rests: RESTS, look: null, place: [0, 0, 0] as Laid['place'], reach: 0 }
    this.known.set(bridge, now)
    return now
  }
  private meet(bridge: W3DBridge): Pick<Laid, 'look' | 'place' | 'reach'> {
    const { m_start: from, m_end: to } = bridge, pieces = bridge.getPieces()
    const place: Laid['place'] = [(from.X + to.X) / 2, (from.Y + to.Y) / 2, (from.Z + to.Z) / 2]
    if (!pieces) return { look: null, place, reach: 0 }
    const { x, y, z, list } = pieces, axes = ['X', 'Y', 'Z'] as const, short = (value: number): number => Math.round(value * 1e5) / 1e5
    // Around all of it: where its corners lie along X, Y and Z of its model
    const least = [Infinity, Infinity, Infinity], most = [-Infinity, -Infinity, -Infinity]
    for (const { mesh, mtx: { Row }, offset } of list) {
      const at = mesh.Peek_Model().Get_Vertex_Array()
      for (let v = 0; v < at.length; v += 3) {
        for (let i = 0; i < 3; i++) {
          const value = Row[4 * i]! * at[v]! + Row[4 * i + 1]! * at[v + 1]! + Row[4 * i + 2]! * at[v + 2]! + Row[4 * i + 3]! + (i === 0 ? offset : 0)
          least[i] = Math.min(least[i]!, value)
          most[i] = Math.max(most[i]!, value)
        }
      }
    }
    const spot = (at: readonly number[]): number[] => axes.map((axis, i) => from[axis] - place[i]! + x[axis] * at[0]! + y[axis] * at[1]! + z[axis] * at[2]!)
    const corners = new Float32Array(Array.from({ length: 8 }, (_, corner) => spot([0, 1, 2].map(i => (corner >> i & 1 ? most : least)[i]!))).flat())
    const { m_modelName: model, m_textureName: picture } = bridge
    const look = this.models.bridge([`${model} ${picture}`, model], corners, list.map(({ name, offset }) => ({
      name: `bridge_${name}`, way: axes.flatMap((axis, i) => [x[axis], y[axis], z[axis], from[axis] - place[i]! + x[axis] * offset]).map(short),
    })))
    return { look, place, reach: look === null ? 0 : place[2] - this.lowestBelow(spot, place, least, most) + DEEPER }
  }
  private lowestBelow(spot: (at: readonly number[]) => number[], place: readonly number[], least: readonly number[], most: readonly number[]): number {
    const ground = G.TheTerrainRenderObject
    let lowest = Infinity
    for (let i = 0; i <= LOOKS; i++) {
      for (const side of [0, 0.5, 1]) {
        const [x, y] = spot([least[0]! + (i / LOOKS) * (most[0]! - least[0]!), least[1]! + side * (most[1]! - least[1]!), 0])
        lowest = Math.min(lowest, ground?.getHeightMapHeight(place[0]! + x!, place[1]! + y!, null) ?? 0)
      }
    }
    return lowest
  }
}
