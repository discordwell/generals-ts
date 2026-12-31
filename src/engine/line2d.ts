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

// Skeleton written by tools/skeletons.ts from a header. Take this line away when the file is translated.

import { Coord2D, Coord3D, ICoord2D, IRegion2D, type Ref, untranslated } from './all.ts'

export function ClipLine2D(p1: ICoord2D | null, p2: ICoord2D | null, c1: ICoord2D | null, c2: ICoord2D | null, clipRegion: IRegion2D | null): boolean { return untranslated('ClipLine2D') }

export function IntersectLine2D(a: Coord2D | null, b: Coord2D | null, c: Coord2D | null, d: Coord2D | null, intersection?: Coord2D | null): boolean { return untranslated('IntersectLine2D') }

export function PointInsideRect2D(bl: Coord2D | null, tl: Coord2D | null, br: Coord2D | null, tr: Coord2D | null, inputPoint: Coord2D | null): boolean { return untranslated('PointInsideRect2D') }

export function Coord3DInsideRect2D(inputPoint: Coord3D | null, tl: Coord2D | null, br: Coord2D | null): boolean { return untranslated('Coord3DInsideRect2D') }

export function ScaleRect2D(tl: Coord2D | null, br: Coord2D | null, scaleFactor: number): void { return untranslated('ScaleRect2D') }

export function PointInsideRect3D(bl: Coord3D | null, tl: Coord3D | null, br: Coord3D | null, tr: Coord3D | null, inputPoint: Coord3D | null): boolean { return untranslated('PointInsideRect3D') }

export function PointInsideArea2D(ptToTest: Coord2D | null, area: Coord2D | null, numPointsInArea: number): boolean { return untranslated('PointInsideArea2D') }

export function PointInsideArea2D_Coord3D_Coord3D_Int(ptToTest: Coord3D | null, area: readonly Coord3D[] | null, numPointsInArea: number): boolean { return untranslated('PointInsideArea2D_Coord3D_Coord3D_Int') }

export function ShortestDistancePointToSegment2D(a: Coord2D | null, b: Coord2D | null, pt: Coord2D | null, outDistance: Ref<number> | null, outPosition: Coord2D | null, outU: Ref<number> | null): void { return untranslated('ShortestDistancePointToSegment2D') }
