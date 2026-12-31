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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/BezierSegment.h. Take this line away when the file is translated.

import { Coord3D, type Real, blank, untranslated } from './all.ts'

export class BezierSegment {
  static s_bezBasisMatrix: unknown = null
  m_controlPoints: (Coord3D)[] = Array.from({ length: 4 }, () => blank(() => new Coord3D()))
  /** The C++ has others: (Real, Real, Real, Real, Real, Real, Real, Real, Real, Real, Real, Real) and (Real *) and (const Coord3D &, const Coord3D &, const Coord3D &, const Coord3D &) and (Coord3D *) */
  constructor() {  }
  evaluateBezSegmentAtT(tValue: number, outResult: Coord3D | null): void { return untranslated('BezierSegment::evaluateBezSegmentAtT') }
  getSegmentPoints(numSegments: number, outResult: (Coord3D)[] | null): void { return untranslated('BezierSegment::getSegmentPoints') }
  getApproximateLength(withinTolerance?: number): number { return untranslated('BezierSegment::getApproximateLength') }
  splitSegmentAtT(tValue: number, outSeg1: BezierSegment, outSeg2: BezierSegment): void { return untranslated('BezierSegment::splitSegmentAtT') }
}
