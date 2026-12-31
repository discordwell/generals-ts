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

// Translated to TypeScript and changed: predlod.cpp and predlod.h, without Optimize_LODs, which nobody calls in the game.

import { untranslated } from './all.ts'
import type { RenderObjClass } from './rendobj.ts'

const fround = Math.fround

/** Collects the visible objects and what it costs to draw them. */
export class PredictiveLODOptimizerClass {
  private static ObjectArray: RenderObjClass[] = []
  private static TotalCost = 0

  static Clear(): void {
    PredictiveLODOptimizerClass.ObjectArray = []
    PredictiveLODOptimizerClass.TotalCost = 0
  }
  static Add_Object(robj: RenderObjClass): void {
    PredictiveLODOptimizerClass.ObjectArray.push(robj)
    PredictiveLODOptimizerClass.Add_Cost(robj.Get_Cost())
  }
  static Add_Cost(cost: number): void {
    PredictiveLODOptimizerClass.TotalCost = fround(PredictiveLODOptimizerClass.TotalCost + cost)
  }
  static Get_Total_Cost(): number { return PredictiveLODOptimizerClass.TotalCost }
  static Free(): void {
    PredictiveLODOptimizerClass.Clear()
  }

  // Not translated yet.
  static ArraySize: number = 0
  static NumObjects: number = 0
  static VisibleObjArray1: unknown = null
  static VisibleObjArray2: unknown = null
  static VisibleObjArraySize: number = 0
  static Optimize_LODs(max_cost: number): void { return untranslated('PredictiveLODOptimizerClass::Optimize_LODs') }
  static AllocVisibleObjArrays(num_objects: number): void { return untranslated('PredictiveLODOptimizerClass::AllocVisibleObjArrays') }
}
