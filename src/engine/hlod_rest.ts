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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/hlod.h. Take this line away when the file is translated.

import { HLodClass, HLodDefClass, type Ref, RenderObjClass, untranslated } from './all.ts'

export class HLodClass_ModelNodeClass {
  Model: RenderObjClass | null = null
  BoneIndex: number = 0
  equals(that: HLodClass_ModelNodeClass): boolean { return untranslated('HLodClass::ModelNodeClass::operator==') }
  notEquals(that: HLodClass_ModelNodeClass): boolean { return untranslated('HLodClass::ModelNodeClass::operator!=') }
}

export class HLodClass_ModelArrayClass {
  MaxScreenSize: number = 0
  NonPixelCost: number = 0
  PixelCostPerArea: number = 0
  BenefitFactor: number = 0
  constructor() {  }
}

export class HLodDefClass_SubObjectArrayClass {
  MaxScreenSize: number = 0
  ModelCount: number = 0
  ModelName: string | null = null
  BoneIndex: number | null = null
  constructor() {  }
  destroy(): void { return untranslated('HLodDefClass::SubObjectArrayClass::~SubObjectArrayClass') }
  Reset(): void { return untranslated('HLodDefClass::SubObjectArrayClass::Reset') }
  set(that: HLodDefClass_SubObjectArrayClass): void { return untranslated('HLodDefClass::SubObjectArrayClass::operator=') }
  Load_W3D(cload: Ref<unknown>): boolean { return untranslated('HLodDefClass::SubObjectArrayClass::Load_W3D') }
  Save_W3D(csave: Ref<unknown>): boolean { return untranslated('HLodDefClass::SubObjectArrayClass::Save_W3D') }
}
