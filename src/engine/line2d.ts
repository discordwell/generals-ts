/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

// Translated to TypeScript and changed: Line2D.cpp and Line2D.h.
//
// The C++ has some of these functions twice, or copies a Coord3D into a Coord2D first. A point that is only read is anything with x and y here, so nothing is copied.

import { Coord2D, type Coord3D, type ICoord2D, type IRegion2D, type Ref, ref, sqr } from './all.ts'

const fround = Math.fround

type Point = { readonly x: number; readonly y: number }

const CLIP_LEFT = 0x01
const CLIP_RIGHT = 0x02
const CLIP_BOTTOM = 0x04
const CLIP_TOP = 0x08

const reallyFarPoint: Point = { x: 1000000, y: 1000000 }

/** a * b / c with whole numbers */
const mulDiv = (a: number, b: number, c: number): number => (Math.imul(a, b) / c) | 0

/**
 * Clip a line to the region provided. The source line runs from p1 to p2, and is clipped using the clipRegion. The resulting line goes from c1 to c2.
 * Gives true when the line is visible.
 */
export function ClipLine2D(p1: ICoord2D | null, p2: ICoord2D | null, c1: ICoord2D | null, c2: ICoord2D | null, clipRegion: IRegion2D | null): boolean {
  // Use clip window that includes bottom right pixel
  const clipLeft = clipRegion!.lo.x
  const clipRight = clipRegion!.hi.x
  const clipTop = clipRegion!.lo.y
  const clipBottom = clipRegion!.hi.y

  let x1 = p1!.x
  let y1 = p1!.y
  let x2 = p2!.x
  let y2 = p2!.y
  let diff: number

  // Test first point
  let clipCode1 = 0

  if (x1 < clipLeft) clipCode1 = CLIP_LEFT
  else if (x1 > clipRight) clipCode1 = CLIP_RIGHT

  if (y1 < clipTop) clipCode1 |= CLIP_TOP
  else if (y1 > clipBottom) clipCode1 |= CLIP_BOTTOM

  // Test second point
  let clipCode2 = 0

  if (x2 < clipLeft) clipCode2 = CLIP_LEFT
  else if (x2 > clipRight) clipCode2 = CLIP_RIGHT

  if (y2 < clipTop) clipCode2 |= CLIP_TOP
  else if (y2 > clipBottom) clipCode2 |= CLIP_BOTTOM

  // Both points inside window?
  if ((clipCode1 | clipCode2) === 0) {
    c1!.set(p1!)
    c2!.set(p2!)
    return true
  }

  // Both points outside window?
  if (clipCode1 & clipCode2) return false

  // First point outside window?
  if (clipCode1) {
    if (clipCode1 & CLIP_TOP) {
      if ((diff = (y2 - y1) | 0) === 0) return false
      x1 = (x1 + mulDiv(x2 - x1, clipTop - y1, diff)) | 0
      y1 = clipTop
    } else if (clipCode1 & CLIP_BOTTOM) {
      if ((diff = (y2 - y1) | 0) === 0) return false
      x1 = (x1 + mulDiv(x2 - x1, clipBottom - y1, diff)) | 0
      y1 = clipBottom
    }

    if (x1 > clipRight) {
      if ((diff = (x2 - x1) | 0) === 0) return false
      y1 = (y1 + mulDiv(y2 - y1, clipRight - x1, diff)) | 0
      x1 = clipRight
    } else if (x1 < clipLeft) {
      if ((diff = (x2 - x1) | 0) === 0) return false
      y1 = (y1 + mulDiv(y2 - y1, clipLeft - x1, diff)) | 0
      x1 = clipLeft
    }
  }

  // Second point outside window?
  if (clipCode2) {
    if (clipCode2 & CLIP_TOP) {
      if ((diff = (y2 - y1) | 0) === 0) return false
      x2 = (x2 + mulDiv(x2 - x1, clipTop - y2, diff)) | 0
      y2 = clipTop
    } else if (clipCode2 & CLIP_BOTTOM) {
      if ((diff = (y2 - y1) | 0) === 0) return false
      x2 = (x2 + mulDiv(x2 - x1, clipBottom - y2, diff)) | 0
      y2 = clipBottom
    }

    if (x2 > clipRight) {
      if ((diff = (x2 - x1) | 0) === 0) return false
      y2 = (y2 + mulDiv(y2 - y1, clipRight - x2, diff)) | 0
      x2 = clipRight
    } else if (x2 < clipLeft) {
      if ((diff = (x2 - x1) | 0) === 0) return false
      y2 = (y2 + mulDiv(y2 - y1, clipLeft - x2, diff)) | 0
      x2 = clipLeft
    }
  }

  c1!.x = x1
  c1!.y = y1
  c2!.x = x2
  c2!.y = y2

  // Line is visible
  return x1 >= clipLeft && x1 <= clipRight && y1 >= clipTop && y1 <= clipBottom && x2 >= clipLeft && x2 <= clipRight && y2 >= clipTop && y2 <= clipBottom
}

/** Do the segments ab and cd intersect, and where? http://www.faqs.org/faqs/graphics/algorithms-faq/ Subject 1.03 */
export function IntersectLine2D(a: Point | null, b: Point | null, c: Point | null, d: Point | null, intersection: Coord2D | null = null): boolean {
  // sanity. Lines that do not have endpoints do not intersect.
  if (!a || !b || !c || !d) return false

  const denom = fround(fround(fround(b.x - a.x) * fround(d.y - c.y)) - fround(fround(b.y - a.y) * fround(d.x - c.x)))
  if (denom === 0) return false // the lines are parallel.

  const r = fround(fround(fround(fround(a.y - c.y) * fround(d.x - c.x)) - fround(fround(a.x - c.x) * fround(d.y - c.y))) / denom)
  const s = fround(fround(fround(fround(a.y - c.y) * fround(b.x - a.x)) - fround(fround(a.x - c.x) * fround(b.y - a.y))) / denom)

  if (0 <= r && r <= 1 && 0 <= s && s <= 1) {
    // The lines intersect.
    if (intersection) {
      intersection.x = fround(a.x + fround(r * fround(b.x - a.x)))
      intersection.y = fround(a.y + fround(r * fround(b.y - a.y)))
    }

    return true
  }

  return false
}

const uVal = ref(0)
/** determines whether a point lies within a rectangle. Doesn't determine whether the shape is actually a rectangle or not. */
export function PointInsideRect2D(bl: Point | null, tl: Point | null, br: Point | null, tr: Point | null, inputPoint: Point | null): boolean {
  if (!(bl && br && tl && tr && inputPoint)) return false

  // we're actually only interested in if the U value is (0,1)
  ShortestDistancePointToSegment2D(bl, tl, inputPoint, null, null, uVal)
  if (uVal.value <= 0 || uVal.value >= 1) return false

  ShortestDistancePointToSegment2D(bl, br, inputPoint, null, null, uVal)

  return uVal.value > 0 && uVal.value < 1
}

/** convenience. Just prunes out the Z coordinate for a call to PointInsideRect2D, which gets br for tl and tl for br. */
export function PointInsideRect3D(bl: Coord3D | null, tl: Coord3D | null, br: Coord3D | null, tr: Coord3D | null, inputPoint: Coord3D | null): boolean {
  return PointInsideRect2D(bl, br, tl, tr, inputPoint)
}

/** This function uses even-odd winding to determine whether a point is inside an area. If the area is not closed, it will be closed for this check. */
export function PointInsideArea2D(ptToTest: Point | null, area: readonly Point[] | null, numPointsInArea: number): boolean {
  let numIntersections = 0
  for (let i = 0; i < numPointsInArea; ++i) {
    if (IntersectLine2D(ptToTest, reallyFarPoint, area![i]!, area![(i + 1) % numPointsInArea]!)) ++numIntersections
  }
  return numIntersections % 2 === 1
}

export function PointInsideArea2D_Coord3D_Coord3D_Int(ptToTest: Coord3D | null, area: readonly Coord3D[] | null, numPointsInArea: number): boolean {
  return PointInsideArea2D(ptToTest, area, numPointsInArea)
}

/** Checks if a point is inside a perfect rectangle (top left and bottom right) */
export function Coord3DInsideRect2D(inputPoint: Coord3D | null, tl: Coord2D | null, br: Coord2D | null): boolean {
  if (inputPoint!.x >= tl!.x && inputPoint!.x <= br!.x) {
    if (inputPoint!.y >= tl!.y && inputPoint!.y <= br!.y) return true
  }
  return false
}

/** Scales a rect by a factor either growing or shrinking it. */
export function ScaleRect2D(tl: Coord2D | null, br: Coord2D | null, scaleFactor: number): void {
  scaleFactor = fround(scaleFactor - 1) // We are starting with tl,br, so scaling it by 1 means adding 0 to it.

  const deltaWidth = fround(fround(fround(br!.x - tl!.x) * scaleFactor) * 0.5)
  const deltaHeight = fround(fround(fround(br!.y - tl!.y) * scaleFactor) * 0.5)

  tl!.x = fround(tl!.x - deltaWidth)
  tl!.y = fround(tl!.y - deltaHeight)

  br!.x = fround(br!.x + deltaWidth)
  br!.y = fround(br!.y + deltaHeight)
}

const segment = new Coord2D()
/**
 * The point on the segment ab next to pt, and its place on it: U is 0 at a and 1 at b. The line goes on beyond both.
 * A fault of the C++: outDistance is the distance of that point from the origin and not from pt.
 * http://astronomy.swin.edu.au/~pbourke/geometry/pointline/
 */
export function ShortestDistancePointToSegment2D(a: Point | null, b: Point | null, pt: Point | null, outDistance: Ref<number> | null, outPosition: Coord2D | null, outU: Ref<number> | null): void {
  if (!a || !b || !pt) return

  if (a.x === b.x && a.y === b.y) {
    // special case, its simply pt to pt.
    segment.x = fround(pt.x - a.x)
    segment.y = fround(pt.y - a.y)
    if (outDistance) outDistance.value = segment.length()

    if (outPosition) {
      outPosition.x = a.x
      outPosition.y = a.y
    }

    if (outU) outU.value = 0.5
    return
  }

  segment.x = fround(b.x - a.x)
  segment.y = fround(b.y - a.y)

  // General case
  const u = fround(fround(fround(fround(pt.x - a.x) * fround(b.x - a.x)) + fround(fround(pt.y - a.y) * fround(b.y - a.y))) / sqr(segment.length()))

  segment.x = fround(a.x + fround(u * fround(b.x - a.x)))
  segment.y = fround(a.y + fround(u * fround(b.y - a.y)))

  if (outPosition) outPosition.set(segment)

  if (outDistance) outDistance.value = segment.length()

  if (outU) outU.value = u
}
