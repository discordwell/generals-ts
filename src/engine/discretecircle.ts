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

// Translated to TypeScript and changed: DiscreteCircle.h, DiscreteCircle.cpp.

/**
 * One horizontal line of the circle we are going to generate, the points drawn should be from
 * (xStart, yPos)-(xEnd, yPos), inclusive.
 */
export class HorzLine {
  yPos: number = 0
  xStart: number = 0
  xEnd: number = 0
}

export type ScanlineDrawFunc<T> = (xStart: number, xEnd: number, yPos: number, otherParms: T) => void

/**
 * DiscreteCircle generates a circle centered at xCenter, yCenter, including radius. It generates
 * horizontal segments for the top half of the circle only, so they need to be duplicated for the
 * bottom half.
 */
export class DiscreteCircle {
  m_edges: HorzLine[] = []
  /** Used to know when to draw the bottom scanline */
  m_yPos: number
  /** Used to draw the bottom half of the circle. */
  m_yPosDoubled: number

  constructor(xCenter: number, yCenter: number, radius: number) {
    this.m_yPos = yCenter
    this.m_yPosDoubled = yCenter << 1

    this.generateEdgePairs(xCenter, yCenter, radius)
    this.removeDuplicates()
  }

  getEdges(): HorzLine[] {
    return this.m_edges
  }
  getEdgeCount(): number {
    return this.m_edges.length
  }

  drawCircle<T>(functionToDrawWith: ScanlineDrawFunc<T>, parmToPass: T): void {
    for (const it of this.m_edges) {
      functionToDrawWith(it.xStart, it.xEnd, it.yPos, parmToPass)
      if (it.yPos !== this.m_yPos) functionToDrawWith(it.xStart, it.xEnd, this.m_yPosDoubled - it.yPos, parmToPass)
    }
  }

  generateEdgePairs(xCenter: number, yCenter: number, radius: number): void {
    // Uses Bresenham to generate points.
    let x = 0
    let y = radius
    let d = (1 - radius) << 1

    while (y >= 0) {
      const hl = new HorzLine()
      hl.xStart = xCenter - x
      hl.xEnd = xCenter + x
      hl.yPos = yCenter + y
      this.m_edges.push(hl)

      if (d + y > 0) {
        --y
        d -= (y << 1) - 1
      }

      if (x > d) {
        ++x
        d += (x << 1) + 1
      }
    }
  }

  removeDuplicates(): void {
    const edges = this.m_edges
    for (let it = 0; it + 1 < edges.length; /* empty */) {
      if (edges[it]!.yPos === edges[it + 1]!.yPos) edges.splice(it, 1)
      else ++it
    }
  }
}
