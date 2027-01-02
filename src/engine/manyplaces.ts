// Not in the C++, whose maps have eight places at most and a button for each of them. The small picture of a map that carries more has a point for every place, and none of its supplies, which would cover all of it. The numbers have no room there: in
// the list of maps the page lays a larger picture with them beside the names (src/browser/page/places.ts), and here the list makes way for it.

import { G, type GameWindow, type GameWindows, ICoord2D, type MapMetaData, refTo, ROWS, TheSupplyAndTechImageLocations } from './all.ts'

/** Whether it has more places than the windows of the original have buttons for */
export const isForMany = (map: MapMetaData | null): boolean => map !== null && map.m_isMultiplayer && map.m_numStarts > ROWS

/** Where the page has its picture, in points of the whole one */
interface Corners { left: number; top: number; right: number; bottom: number }
/** The list of maps that is open and has made way, which part of its width it has kept, and which map is chosen in it. The window of the browser may have another size at any time, and the list with it. */
let list: { window: GameWindow; part: number; map: string } | null = null
/** Of a list's width goes to the picture at most, and so much lies between them, in parts of its height */
const MOST = 0.5, GAP = 0.04

const sizeOf = (window: GameWindow): ICoord2D => {
  const size = new ICoord2D()
  window.winGetSize(refTo(size, 'x'), refTo(size, 'y'))
  return size
}

/** Another map is chosen in this list, or null: then the list has its usual width again. `buttons`: the eight of the small picture, which only show something there. */
export function chosenInList(window: GameWindow, map: string | null, buttons: GameWindows): void {
  const { x, y: height } = sizeOf(window), width = Math.round(x / (list?.window === window ? list.part : 1)), isMany = map !== null && isForMany(G.TheMapCache!.findMap(map))
  const now = isMany ? width - Math.round(Math.min(height * (1 + GAP), width * MOST)) : width
  if (x !== now) window.winSetSize(now, height)
  list = isMany ? { window, part: now / width, map: map! } : null
  if (isMany) for (const button of buttons) button?.winHide(true)
}

/** For the page: which map it is, and where there is room for its picture. Null when no list is open, or a map of the usual size is chosen. */
export function placesInList(open: GameWindow | null): { map: string; box: Corners } | null {
  if (!open || list?.window !== open) return null
  const corner = new ICoord2D(), { x: kept, y: height } = sizeOf(open), width = kept / list.part, side = Math.min(height, width - kept - height * GAP)
  open.winGetScreenPosition(refTo(corner, 'x'), refTo(corner, 'y'))
  const right = corner.x + width, top = corner.y + (height - side) / 2
  return { map: list.map, box: { left: right - side, top, right, bottom: top + side } }
}

/** So wide is a point, in parts of the small picture's height */
const POINT = 1 / 36
/** Draws them over the small picture, which begins at this corner. */
export function drawPlaces(x: number, y: number, height: number): void {
  const size = Math.max(2, Math.round(height * POINT)), from = size >> 1
  for (const it of TheSupplyAndTechImageLocations.m_startPosList) {
    G.TheDisplay!.drawFillRect(x + it.x - from - 1, y + it.y - from - 1, size + 2, size + 2, 0xff000000 | 0)
    G.TheDisplay!.drawFillRect(x + it.x - from, y + it.y - from, size, size, 0xffffffff | 0)
  }
}
