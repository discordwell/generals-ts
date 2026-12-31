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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/BezFwdIterator.h. Take this line away when the file is translated.

import { BezierSegment, Coord3D, type Int, blank, untranslated } from './all.ts'

export class BezFwdIterator {
  mStep: number = 0
  mStepsDesired: number = 0
  mBezSeg: BezierSegment = blank(() => new BezierSegment())
  mCurrPoint: Coord3D = blank(() => new Coord3D())
  mDq: Coord3D = blank(() => new Coord3D())
  mDDq: Coord3D = blank(() => new Coord3D())
  mDDDq: Coord3D = blank(() => new Coord3D())
  /** The C++ has others: (Int, const BezierSegment *) */
  constructor() {  }
  start(): void { return untranslated('BezFwdIterator::start') }
  done(): boolean { return untranslated('BezFwdIterator::done') }
  getCurrent(): Coord3D { return untranslated('BezFwdIterator::getCurrent') }
  next(): void { return untranslated('BezFwdIterator::next') }
}
