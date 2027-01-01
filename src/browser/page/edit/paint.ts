// What the editor draws over the map, in the same picture, so that it stays on its place when the camera moves: rings around what is chosen, way points with their ways, areas, and names.

import { type DisplayString, G, GameMakeColor, RectClass, type W3DDisplay } from '../../../engine/all.ts'
import { type Area, isRoadEnd, isWayPoint, type Spot, type Thing } from '../../../editor/map.ts'
import type { Stage } from './stage.ts'

const CHOSEN = GameMakeColor(255, 211, 77, 255), WAY = GameMakeColor(110, 190, 255, 255), AREA = GameMakeColor(255, 150, 60, 255), WATER = GameMakeColor(80, 220, 230, 255), ROAD = GameMakeColor(230, 230, 230, 160), UNKNOWN = GameMakeColor(255, 70, 60, 255)
const SHADOW = GameMakeColor(0, 0, 0, 220)
const STEEP = GameMakeColor(255, 50, 30, 150), rect = new RectClass()
/** Corners of a ring, and how high above the ground all of it lies */
const RING = 28, ABOVE = 2
/** More names than this at once nobody reads. */
const MOST_NAMES = 150

export class Paint {
  private declare readonly stage: Stage
  private attachedTo: unknown = null
  private readonly words = new Map<string, DisplayString>()
  private used = new Set<string>()

  constructor(stage: Stage) { this.stage = stage }

  /** From now on it is drawn behind the world and before the windows. */
  attach(): void {
    const ui = G.TheInGameUI!
    if (this.attachedTo === ui) return
    this.attachedTo = ui
    const draw = ui.postDraw.bind(ui)
    ui.postDraw = () => {
      draw()
      if (this.stage.doc && !this.stage.isPlaying) this.all()
    }
  }

  private line(a: Spot | null, b: Spot | null, color: number, wide = 2): void { if (a && b) G.TheDisplay!.drawLine(a[0], a[1], b[0], b[1], wide, color) }
  private square(at: Spot | null, half: number, color: number): void { if (at) G.TheDisplay!.drawFillRect(Math.round(at[0] - half), Math.round(at[1] - half), 2 * half, 2 * half, color) }
  private isIn(at: Spot | null): at is Spot { return at !== null && at[0] > -200 && at[1] > -200 && at[0] < G.TheDisplay!.getWidth() + 200 && at[1] < G.TheDisplay!.getHeight() + 200 }
  /** A line over the ground, which goes up and down with it */
  private over(x: number, y: number, toX: number, toY: number, color: number, wide = 2): void {
    const pieces = Math.max(1, Math.min(24, Math.ceil(Math.hypot(toX - x, toY - y) / 40)))
    let last = this.stage.seen(x, y, ABOVE)
    for (let i = 1; i <= pieces; i++) {
      const next = this.stage.seen(x + (toX - x) * i / pieces, y + (toY - y) * i / pieces, ABOVE)
      if (this.isIn(last) || this.isIn(next)) this.line(last, next, color, wide)
      last = next
    }
  }
  private ring(x: number, y: number, radius: number, color: number): void {
    if (!this.isIn(this.stage.seen(x, y))) return
    for (let i = 0; i < RING; i++) {
      const [a, b] = [i, i + 1].map(n => n / RING * 2 * Math.PI) as [number, number]
      this.line(this.stage.seen(x + Math.cos(a) * radius, y + Math.sin(a) * radius, ABOVE), this.stage.seen(x + Math.cos(b) * radius, y + Math.sin(b) * radius, ABOVE), color)
    }
  }
  private write(text: string, at: Spot | null, color: number): void {
    if (!this.isIn(at) || text === '' || this.used.size >= MOST_NAMES) return
    let words = this.words.get(text)
    if (!words) {
      words = G.TheDisplayStringManager!.newDisplayString()!
      words.setFont(G.TheFontLibrary!.getFont('Arial', G.TheGlobalLanguageData!.adjustFontSize(9), true)!)
      words.setText(text)
      this.words.set(text, words)
    }
    this.used.add(text)
    words.draw(Math.round(at[0] + 9), Math.round(at[1] - 7), color, SHADOW)
  }

  private area(area: Area, isChosen: boolean): void {
    const color = isChosen ? CHOSEN : area.isWater ? WATER : AREA, { points } = area
    points.forEach(({ x, y }, i) => {
      const to = points[(i + 1) % points.length]!
      if (!area.isRiver || i % (points.length / 2) !== points.length / 2 - 1) this.over(x, y, to.x, to.y, color, isChosen ? 3 : 2)
      if (isChosen) this.square(this.stage.seen(x, y, ABOVE), 4, color)
    })
    if (this.stage.shows.names && points[0]) this.write(area.name, this.stage.seen(points[0].x, points[0].y, ABOVE), color)
  }
  private mark(thing: Thing): void {
    const stage = this.stage, at = stage.seen(thing.x, thing.y, ABOVE)
    if (isWayPoint(thing) || isRoadEnd(thing)) return this.square(at, 6, CHOSEN)
    this.ring(thing.x, thing.y, stage.roomOf(thing), CHOSEN)
  }

  private all(): void {
    const stage = this.stage, { map } = stage.doc!, { things, areas } = stage.chosen
    this.used = new Set()
    if (stage.shows.areas) for (const area of map.areas.values()) this.area(stage.nowOfArea(area), areas.includes(area.id))
    for (const thing of map.things.values()) {
      const now = stage.nowOf(thing)
      if (isWayPoint(now)) {
        if (!stage.shows.ways) continue
        const at = stage.seen(now.x, now.y, ABOVE)
        if (!this.isIn(at)) continue
        this.square(at, 4, WAY)
        if (stage.shows.names) this.write(String(now.props.waypointName ?? ''), at, WAY)
      } else if (isRoadEnd(now)) {
        if (stage.tool.is === 'choose' && stage.shows.ways) this.square(this.near(now), 2, ROAD)
      } else if (!stage.kindOf(now)) {
        const at = stage.seen(now.x, now.y, ABOVE)
        this.square(at, 5, UNKNOWN)
        this.write(`${now.name}?`, at, UNKNOWN)
      } else if (stage.shows.names && typeof now.props.objectName === 'string') this.write(now.props.objectName, stage.seen(now.x, now.y, ABOVE), CHOSEN)
    }
    if (stage.shows.ways) {
      const points = new Map([...map.things.values()].filter(isWayPoint).map(thing => [thing.props.waypointID, stage.nowOf(thing)]))
      for (const { from, to } of map.links.values()) {
        const a = points.get(from), b = points.get(to)
        if (!a || !b) continue
        this.over(a.x, a.y, b.x, b.y, WAY)
        // Which way it goes
        const far = Math.hypot(b.x - a.x, b.y - a.y), [x, y] = [a.x + (b.x - a.x) * 0.55, a.y + (b.y - a.y) * 0.55], turn = Math.atan2(b.y - a.y, b.x - a.x), long = Math.min(18, far / 4)
        for (const side of [2.6, -2.6]) this.line(stage.seen(x, y, ABOVE), stage.seen(x + Math.cos(turn + side) * long, y + Math.sin(turn + side) * long, ABOVE), WAY)
      }
    }
    for (const id of things) {
      const thing = map.things.get(id)
      if (thing) this.mark(stage.nowOf(thing))
    }
    const handle = stage.hold?.is === 'move' ? null : stage.handle()
    if (handle) {
      const { x, y, angle } = stage.nowOf(handle.of), far = Math.hypot(handle.at[0] - handle.of.x, handle.at[1] - handle.of.y), at: Spot = [x + Math.cos(angle) * far, y + Math.sin(angle) * far]
      this.over(x, y, ...at, CHOSEN)
      this.square(stage.seen(...at, ABOVE), 5, CHOSEN)
    }
    if (stage.shows.steep || stage.tool.is === 'brush' && stage.tool.does !== 'paint') this.steep()
    if (stage.tool.is === 'brush') {
      const { radius, does } = stage.tool
      if (does === 'ramp' && stage.hold?.is === 'brush') {
        const [x, y] = stage.hold.from, [toX, toY] = stage.at, far = Math.hypot(toX - x, toY - y) || 1, [dx, dy] = [(toY - y) / far * radius * 10, (x - toX) / far * radius * 10]
        for (const side of [1, -1]) this.over(x + side * dx, y + side * dy, toX + side * dx, toY + side * dy, CHOSEN)
      } else this.ring(...stage.at, radius * 10, CHOSEN)
    }
    if (stage.tool.is === 'wood') this.ring(...stage.at, stage.tool.radius * 10, CHOSEN)
    if (stage.hold?.is === 'wood') for (const change of stage.hold.grown) if (change.in === 'things' && change.is) this.square(this.near(change.is), 3, CHOSEN)
    if (stage.tool.is === 'village') {
      const { size } = stage.tool, [x, y] = stage.hold?.is === 'village' ? stage.hold.middle : stage.at, angle = stage.hold?.is === 'village' ? stage.hold.angle : 0, [long, deep] = [size * 110 + 40, Math.max(0, size - 2) * 110 + 100]
      const ends = ([[1, 1], [-1, 1], [-1, -1], [1, -1]] as const).map(([a, b]): Spot => [x + Math.cos(angle) * a * long - Math.sin(angle) * b * deep, y + Math.sin(angle) * a * long + Math.cos(angle) * b * deep])
      ends.forEach((end, i) => this.over(...end, ...ends[(i + 1) % 4]!, CHOSEN))
    }
    // What is half done
    const from = stage.wayFrom === null ? null : stage.pointOf(stage.wayFrom)
    if (from) this.over(from.x, from.y, ...stage.at, CHOSEN)
    const corners = stage.corners.length > 0 ? [...stage.corners, stage.at] : [], isOpen = stage.tool.is === 'line'
    corners.forEach(([x, y], i) => {
      const [toX, toY] = corners[(i + 1) % corners.length]!
      if (!isOpen || i < corners.length - 1) this.over(x, y, toX, toY, CHOSEN)
      this.square(stage.seen(x, y, ABOVE), i === 0 ? 6 : 4, CHOSEN)
    })
    if (stage.hold?.is === 'box') {
      const { from, to } = stage.hold
      G.TheDisplay!.drawOpenRect(Math.min(from[0], to[0]), Math.min(from[1], to[1]), Math.abs(to[0] - from[0]), Math.abs(to[1] - from[1]), 1, CHOSEN)
    }
    for (const [text, words] of this.words) if (!this.used.has(text)) {
      G.TheDisplayStringManager!.freeDisplayString(words)
      this.words.delete(text)
    }
  }
  /** Cells where nobody gets on the ground, as red squares around what the camera looks at */
  private steep(): void {
    const { m_2DRender } = G.TheDisplay as W3DDisplay, map = G.TheTerrainRenderObject!.getMap()!, border = map.getBorderSizeInline(), at = this.stage.looksAt, reach = Math.min(110, Math.round(60 * G.TheTacticalView!.getZoom() + 25))
    const [column, row] = [Math.round(at.x / 10) + border, Math.round(at.y / 10) + border]
    m_2DRender!.Reset()
    m_2DRender!.Enable_Texturing(false)
    for (let j = Math.max(0, row - reach); j <= Math.min(map.getYExtent() - 2, row + reach); j++) for (let i = Math.max(0, column - reach); i <= Math.min(map.getXExtent() - 2, column + reach); i++) {
      if (!map.getCliffState(i, j)) continue
      const spot = this.stage.seen((i - border + 0.5) * 10, (j - border + 0.5) * 10, ABOVE)
      if (this.isIn(spot)) m_2DRender!.Add_Quad_RectClass_unsignedlong(rect.Set(spot[0] - 3, spot[1] - 3, spot[0] + 3, spot[1] + 3), STEEP)
    }
    m_2DRender!.Render()
  }
  private near(thing: Thing): Spot | null {
    const at = this.stage.seen(thing.x, thing.y, ABOVE)
    return this.isIn(at) ? at : null
  }
}
