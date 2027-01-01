/** Lays cells side by side into scenes, and takes what happened apart again. */
import type { Cell } from './cells.ts'
import { Log } from './reading.ts'
import { type Line, readLine, type Scene, type Word } from './scene.ts'

export const WIDTHS = [2000, 3000, 6000]
/** Behind the two bases. */
const LEFT = 700, EDGE = 60
/** Numbers of a cell's own things begin here for the next one. */
const EACH = 100
const NEW = 1_000_000

export interface Packed { scene: Omit<Scene, 'seed'>; cells: { cell: Cell; x: number; y: number }[]; /** What is said of the whole scene. */ head: Line[]; /** So much later than the cells say it all happens. */ late: number }

export function pack(cells: readonly Cell[], sides: readonly [string, string]): Packed[] {
  const groups = new Map<string, Cell[]>()
  for (const cell of cells) {
    // Each kind of measurement by itself, so that one alone gives the same as all together.
    const key = [cell.about, cell.end.toFixed(1), cell.faction ?? '', ...cell.shared ?? []].join()
    ;(groups.get(key) ?? groups.set(key, []).get(key)!).push(cell)
  }
  const packed: Packed[] = []
  for (const group of groups.values()) {
    const waiting = group.toSorted((a, b) => b.reach - a.reach)
    while (waiting.length) {
      const [first] = waiting, area = waiting.reduce((sum, cell) => sum + (2 * cell.reach) ** 2, 0)
      // The smallest map on which the largest cell finds room, and, if they may lie side by side, all of them.
      const width = WIDTHS.find(width => LEFT + 2 * first!.reach + EDGE <= width && (first!.alone || area < 0.6 * (width - LEFT) * (width - 2 * EDGE))) ?? WIDTHS.at(-1)!
      const inside: Packed['cells'] = []
      // Row by row, each as high as the largest in it.
      let x = LEFT, y = EDGE, high = 0
      while (waiting.length && !(first!.alone && inside.length)) {
        const size = Math.min(2 * waiting[0]!.reach, width - LEFT - EDGE)
        if (x + size > width - EDGE) [x, y, high] = [LEFT, y + high, 0]
        if (y + size > width - EDGE && inside.length) break
        high = Math.max(high, size)
        inside.push({ cell: waiting.shift()!, x: x + size / 2, y: y + size / 2 })
        x += size
      }
      const { end, shared = [], faction } = inside[0]!.cell, sciences = new Set(inside.flatMap(({ cell }) => cell.sciences ?? []))
      const head: Line[] = [...[...shared, ...[...sciences].map(name => `science 1 ${name}`)].map(text => readLine(`0 ${text}`)), [0, 'energy', 1, 100000], [0, 'energy', 2, 100000]]
      packed.push({ scene: { name: `${packed.length + 1}`, width, factions: [faction ?? sides[0], sides[1]], end, lines: linesOf(head, inside) }, cells: inside, head, late: 0 })
    }
  }
  return packed
}

const linesOf = (head: readonly Line[], cells: Packed['cells']): Line[] => [...head, ...cells.flatMap(({ cell, x, y }, i) => cell.lines({ n: number => EACH * (i + 1) + number, x: dx => x + dx, y: dy => y + dy }))].sort((a, b) => a[0] - b[0])
/** The same small games in their `n`th repetition. All but the first stand a little elsewhere, each as a whole, and all that happens in them from the outside happens a little later: where the cells of the path finder lie under a wall,
 *  and where a plane that waits for its order just looks, is chance in a battle too. */
export function moved(packed: Packed, n: number): Packed {
  if (n === 0) return packed
  const late = n / 10, cells = packed.cells.map(({ cell, x, y }) => ({ cell, x: x + (3.7 * n) % 10, y: y + (6.1 * n) % 10 }))
  const lines = linesOf(packed.head, cells).map(([time, ...rest]): Line => [time === 0 ? 0 : time + late, ...rest])
  return { ...packed, cells, late, scene: { ...packed.scene, end: packed.scene.end + late, lines } }
}

/** Verbs whose first word is no thing. */
const NOBODY = new Set(['money', 'energy', 'chance'])
/** The second word is a thing too, or the last one is. */
const OTHER: Record<string, number> = { in: 3, born: 8, taken: 3 }

export function unpack({ scene, cells, late }: Packed, all: readonly Line[]): Log[] {
  const events = late === 0 ? all : all.map(([time, ...rest]): Line => [Math.max(0, time - late), ...rest])
  const logs: Line[][] = cells.map(() => []), owner = new Map<number, number>()
  const cellOf = (thing: number): number => (thing >= NEW ? owner.get(thing) ?? -1 : Math.floor(thing / EACH) - 1), own = (thing: Word): Word => ((thing as number) >= NEW ? thing : (thing as number) % EACH)
  for (const event of events) {
    const [, verb, who] = event
    if (NOBODY.has(verb) || (verb === 'has' && (who as number) < EACH)) {
      for (const log of logs) log.push(event)
      continue
    }
    if (verb === 'born') {
      const [, , , , , x, y, , maker] = event as unknown as [number, string, number, string, number, number, number, number, number]
      let cell = maker ? cellOf(maker) : -1
      if (cell < 0) {
        const far = cells.map(place => Math.hypot(place.x - x, place.y - y))
        cell = far.indexOf(Math.min(...far))
      }
      owner.set(who as number, cell)
    }
    const cell = cellOf(who as number)
    if (cell < 0 || !logs[cell]) continue
    const mine: Line = [...event]
    mine[2] = own(who!)
    const other = OTHER[verb]
    if (other !== undefined) mine[other] = own(event[other]!)
    if (verb === 'taken') owner.set(event[3] as number, cell)
    // Places as the cell knows them: from its middle.
    const at = verb === 'place' ? 3 : verb === 'shot' || verb === 'born' ? 5 : 0
    if (at) [mine[at], mine[at + 1]] = [(event[at] as number) - cells[cell]!.x, (event[at + 1] as number) - cells[cell]!.y]
    logs[cell]!.push(mine)
  }
  return logs.map(log => new Log(log, scene.end - late))
}
