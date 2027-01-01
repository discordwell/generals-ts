// What one who leads an army with others sees of them (crew.ts): whom they have chosen, their groups on the number keys, and where their mouse points, each in his color. Not in the original. Nothing of it reaches the logic.

import { Clock, Coord3D, type DisplayString, type Drawable, G, GameMakeColor, ICoord2D, IRegion2D, computeHealthRegion, partScale, sizeOfPart } from './all.ts'

/** So many of whom somebody has chosen are marked: who chooses all of a large army sees that they are all. */
const MARKED = 150
/** Milliseconds from one word about the own mouse to the next, */
const SAYS = 125
/** and after which a mouse that says nothing any more is not shown. */
const FORGOTTEN = 15_000

/** Another one's mouse: where it was, where it is now and since when. */
interface Pointer { from: Coord3D; to: Coord3D; at: number; label: DisplayString | null; name: string }
const pointers = new Map<number, Pointer>()
let saidAt = 0
let said = ''

export function forgetPointers(): void {
  for (const { label } of pointers.values()) if (label) G.TheDisplayStringManager!.freeDisplayString(label)
  pointers.clear()
  said = ''
}

/** In whole units of the map, two bytes for each way. */
function sayPointer(): void {
  const now = Clock.timeGetTime()
  if (now - saidAt < SAYS || !G.TheLAN || G.TheCrew!.m_seat < 0 || !G.TheInGameUI!.getInputEnabled()) return
  const mouse = G.TheMouse!.getMouseStatus()!.pos, place = new Coord3D()
  if (G.TheWindowManager!.getWindowUnderCursor(mouse.x, mouse.y)) return
  G.TheTacticalView!.screenToTerrain(mouse, place)
  const [x, y] = [place.x, place.y].map(it => Math.max(0, Math.min(0xffff, Math.round(it)))) as [number, number], text = `${x},${y}`
  if (text === said || (x === 0 && y === 0)) return
  said = text
  saidAt = now
  G.TheLAN.m_lobby.tell({ kind: 'points', bytes: Uint8Array.of(x & 0xff, x >> 8, y & 0xff, y >> 8) })
}

const onGround = (x: number, y: number): Coord3D => new Coord3D(x, y, G.TheTerrainLogic!.getGroundHeight(x, y))
function hearPointers(now: number): void {
  for (const [seat, { bytes, isNew }] of G.TheLAN?.m_lobby.pointers ?? []) {
    if (!isNew || bytes.length < 4) continue
    G.TheLAN!.m_lobby.pointers.set(seat, { bytes, isNew: false })
    const to = onGround(bytes[0]! | bytes[1]! << 8, bytes[2]! | bytes[3]! << 8), old = pointers.get(seat)
    if (old) Object.assign(old, { from: placeOf(old, now), to, at: now })
    else pointers.set(seat, { from: to, to, at: now, label: null, name: '' })
  }
}
/** On the way from one word to the next */
function placeOf({ from, to, at }: Pointer, now: number): Coord3D {
  const part = Math.min(1, (now - at) / SAYS)
  return onGround(from.x + (to.x - from.x) * part, from.y + (to.y - from.y) * part)
}

const region = new IRegion2D(), spot = new ICoord2D()
/** Two strokes in each corner, and not the whole box: the unit is seen, and so is the bar of its health. */
function mark(draw: Drawable, color: number, nth: number): void {
  if (!computeHealthRegion(draw, region)) return
  // Who is chosen by two has the marks of both, one around the other.
  const size = Math.max(20, region.width() * 1.2), half = Math.round(size / 2) + nth * 4, x = Math.round((region.lo.x + region.hi.x) / 2), y = region.lo.y + half, arm = Math.max(5, Math.round(size / 4)), width = Math.max(2, sizeOfPart(2))
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    const cornerX = x + dx * half, cornerY = y + dy * half
    G.TheDisplay!.drawLine(cornerX, cornerY, cornerX - dx * arm, cornerY, width, color)
    G.TheDisplay!.drawLine(cornerX, cornerY, cornerX, cornerY - dy * arm, width, color)
  }
}
function numeral(draw: Drawable, group: number, color: number, nth: number): void {
  if (!computeHealthRegion(draw, region)) return
  G.TheDisplayStringManager!.getGroupNumeralString(group)?.draw_Int_Int_Color_Color_Int_Int(region.hi.x + 2 + nth * sizeOfPart(8), region.lo.y, color, GameMakeColor(0, 0, 0, 255), 1, 1)
}

/** With each picture, over the units and below the windows. */
export function drawCrew(): void {
  const crew = G.TheCrew
  if (!crew || !G.TheGameLogic!.isInGame()) return
  sayPointer()
  const now = Clock.timeGetTime(), lan = G.TheLAN
  hearPointers(now)
  let nth = 0
  for (const seat of G.TheNetwork?.seatsHere() ?? []) {
    if (seat === crew.m_seat) continue
    const rgb = crew.armyColor(seat) ?? lan?.colorIn(seat) ?? 0xffffff, color = GameMakeColor(rgb >> 16, (rgb >> 8) & 0xff, rgb & 0xff, 255), seen = (id: number): Drawable | null => {
      const draw = G.TheGameLogic!.findObjectByID(id)?.getDrawable() ?? null
      return draw && !draw.isAsleep() && !draw.isDrawableEffectivelyHidden() ? draw : null
    }
    for (const id of crew.chosenBy(seat).slice(0, MARKED)) {
      const draw = seen(id)
      if (draw) mark(draw, color, nth)
    }
    for (const [group, squad] of crew.squadsOf(seat).entries()) for (const id of squad?.m_objectIDs.slice(0, MARKED) ?? []) {
      const draw = seen(id)
      if (draw) numeral(draw, group, color, nth)
    }
    drawPointer(seat, color, now)
    nth++
  }
}

/** An arrow with his name beside it */
function drawPointer(seat: number, color: number, now: number): void {
  const pointer = pointers.get(seat)
  if (!pointer || now - pointer.at > FORGOTTEN || !G.TheTacticalView!.worldToScreen(placeOf(pointer, now), spot)) return
  const { x, y } = spot, size = Math.round(14 * partScale()), dark = GameMakeColor(0, 0, 0, 200)
  // Filled by strokes, from its tip to its foot, and dark around it, so that it is seen on snow too.
  for (const [by, ink] of [[1, dark], [0, color]] as const) for (let i = -by; i <= size + by; i++) G.TheDisplay!.drawLine(x - by, y + i, x + Math.round(i * 0.7) + by, y + i, 1, ink)
  const name = G.TheLAN?.GetMyGame().getConstSlot(seat)?.getName() ?? ''
  if (!pointer.label) {
    pointer.label = G.TheDisplayStringManager!.newDisplayString()!
    pointer.label.setFont(G.TheInGameUI!.getMessageFont())
  }
  if (pointer.name !== name) pointer.label.setText(pointer.name = name)
  pointer.label.draw(x + size, y + Math.round(size / 2), color, GameMakeColor(0, 0, 0, 255))
}
