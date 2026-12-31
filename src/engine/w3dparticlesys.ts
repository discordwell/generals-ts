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

// Skeleton written by tools/skeletons.ts from GameEngineDevice/Include/W3DDevice/GameClient/W3DParticleSys.h. Take this line away when the file is translated.

import { G, ParticleSystemManager, PointGroupClass, RenderInfoClass, StreakLineClass, untranslated } from './all.ts'

export class W3DParticleSystemManager extends ParticleSystemManager {
  m_pointGroup: PointGroupClass | null = null
  m_streakLine: StreakLineClass | null = null
  m_posBuffer: unknown = null
  m_RGBABuffer: unknown = null
  m_sizeBuffer: unknown = null
  m_angleBuffer: unknown = null
  m_readyToRender: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof ParticleSystemManager>));  }
  override destroy(): void { return untranslated('W3DParticleSystemManager::~W3DParticleSystemManager') }
  override doParticles(rinfo: RenderInfoClass): void { return untranslated('W3DParticleSystemManager::doParticles') }
  override queueParticleRender(): void { return untranslated('W3DParticleSystemManager::queueParticleRender') }
  override getOnScreenParticleCount(): number { return untranslated('W3DParticleSystemManager::getOnScreenParticleCount') }
}

export function DoParticles(rinfo: RenderInfoClass): void { G.TheParticleSystemManager?.doParticles(rinfo) }
