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

// Translated to TypeScript and changed: W3DModuleFactory.h and W3DModuleFactory.cpp.

import {
  ModuleFactory, ModuleType, W3DDependencyModelDraw, W3DLaserDraw, W3DModelDraw, W3DOverlordAircraftDraw, W3DOverlordTankDraw, W3DOverlordTruckDraw, W3DPoliceCarDraw, W3DProjectileStreamDraw,
  W3DPropDraw, W3DScienceModelDraw, W3DSupplyDraw, W3DTankDraw, W3DTankTruckDraw, W3DTreeDraw, W3DTruckDraw,
} from './all.ts'

/** A module that nobody has translated yet. Its name gets its number all the same, since later names go by it. Then an INI that asks for the module finds none. */
const notTranslated = (name: string): unknown => ModuleFactory.makeDecoratedNameKey(name, ModuleType.MODULETYPE_DRAW)

/** The module factory with the modules that draw. */
export class W3DModuleFactory extends ModuleFactory {
  override init(): void {
    // extending functionality
    super.init()

    // add the specific module templates we need for the draw methods
    notTranslated('W3DDefaultDraw')
    notTranslated('W3DDebrisDraw')
    this.addModule({ W3DModelDraw })
    this.addModule({ W3DLaserDraw })
    this.addModule({ W3DOverlordTankDraw })
    this.addModule({ W3DOverlordTruckDraw })
    this.addModule({ W3DOverlordAircraftDraw })
    this.addModule({ W3DProjectileStreamDraw })
    this.addModule({ W3DPoliceCarDraw })
    notTranslated('W3DRopeDraw')
    this.addModule({ W3DScienceModelDraw })
    this.addModule({ W3DSupplyDraw })
    this.addModule({ W3DDependencyModelDraw })
    this.addModule({ W3DTankDraw })
    this.addModule({ W3DTruckDraw })
    notTranslated('W3DTracerDraw')
    this.addModule({ W3DTankTruckDraw })
    this.addModule({ W3DTreeDraw })
    this.addModule({ W3DPropDraw })
  }
}
