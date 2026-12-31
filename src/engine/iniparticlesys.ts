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

// Translated to TypeScript and changed: INIParticleSys.cpp.

import { G, type INI, theTypeTable } from './all.ts'

/** INI::parseParticleSystemDefinition */
export function parseParticleSystemDefinition(ini: INI): void {
  // read the name
  const name = ini.getNextToken()

  // find existing item if present
  let sysTemplate = G.TheParticleSystemManager!.findTemplate(name)
  if (sysTemplate === null) {
    // no item is present, create a new one
    sysTemplate = G.TheParticleSystemManager!.newTemplate(name)
  }

  // parse the ini definition
  ini.initFromINI(sysTemplate, sysTemplate!.getFieldParse())
}
theTypeTable.ParticleSystem = parseParticleSystemDefinition
