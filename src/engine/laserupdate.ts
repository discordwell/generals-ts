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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/LaserUpdate.h. Take this line away when the file is translated.

import { ClientUpdateModule, Coord3D, DrawableID, G, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ParticleSystemID, Thing, Xfer, blank, refTo, untranslated } from './all.ts'

const fround = Math.fround

export class LaserUpdateModuleData {
  m_particleSystemName: string = ''
  m_targetParticleSystemName: string = ''
  m_punchThroughScalar: number = 0
  constructor() {  }
  static buildFieldParse(p: MultiIniFieldParse): void { return untranslated('LaserUpdateModuleData::buildFieldParse') }
}

/** How wide a laser is while it grows and decays. From LaserUpdate.h and LaserUpdate.cpp of GeneralsX: there LaserUpdate has one, and so has the particle uplink cannon, so that its damage does not depend on when the client draws. */
export class LaserRadiusUpdate {
  m_widening = false
  m_decaying = false
  m_widenStartFrame = 0
  m_widenFinishFrame = 0
  m_currentWidthScalar = 1
  m_decayStartFrame = 0
  m_decayFinishFrame = 0

  set(that: LaserRadiusUpdate): this {
    this.m_widening = that.m_widening
    this.m_decaying = that.m_decaying
    this.m_widenStartFrame = that.m_widenStartFrame
    this.m_widenFinishFrame = that.m_widenFinishFrame
    this.m_currentWidthScalar = that.m_currentWidthScalar
    this.m_decayStartFrame = that.m_decayStartFrame
    this.m_decayFinishFrame = that.m_decayFinishFrame
    return this
  }

  initRadius(sizeDeltaFrames: number): void {
    if (sizeDeltaFrames > 0) {
      this.m_widening = true
      this.m_widenStartFrame = G.TheGameLogic!.getFrame()
      this.m_widenFinishFrame = (this.m_widenStartFrame + sizeDeltaFrames) >>> 0
      this.m_currentWidthScalar = 0
    } else if (sizeDeltaFrames < 0) {
      this.m_decaying = true
      this.m_decayStartFrame = G.TheGameLogic!.getFrame()
      this.m_decayFinishFrame = (this.m_decayStartFrame - sizeDeltaFrames) >>> 0
      this.m_currentWidthScalar = 1
    }
  }

  updateRadius(): boolean {
    let updated = false
    if (this.m_decaying) {
      const now = G.TheGameLogic!.getFrame()
      this.m_currentWidthScalar = fround(1 - fround(fround((now - this.m_decayStartFrame) >>> 0) / fround((this.m_decayFinishFrame - this.m_decayStartFrame) >>> 0)))
      updated = true
      if (this.m_currentWidthScalar <= 0) this.m_currentWidthScalar = 0
    } else if (this.m_widening) {
      // We need to resize our laser width based on the growth ratio completed.
      const now = G.TheGameLogic!.getFrame()
      this.m_currentWidthScalar = fround(fround((now - this.m_widenStartFrame) >>> 0) / fround((this.m_widenFinishFrame - this.m_widenStartFrame) >>> 0))
      updated = true
      if (this.m_currentWidthScalar >= 1) {
        this.m_currentWidthScalar = 1
        this.m_widening = false
      }
    }
    return updated
  }

  setDecayFrames(decayFrames: number): void {
    if (decayFrames > 0) {
      this.m_decaying = true
      this.m_decayStartFrame = G.TheGameLogic!.getFrame()
      this.m_decayFinishFrame = (this.m_decayStartFrame + decayFrames) >>> 0
      this.m_currentWidthScalar = 1
    }
  }

  xfer(xfer: Xfer): void {
    xfer.xferBool(refTo(this, 'm_widening'))
    xfer.xferBool(refTo(this, 'm_decaying'))
    xfer.xferUnsignedInt(refTo(this, 'm_widenStartFrame'))
    xfer.xferUnsignedInt(refTo(this, 'm_widenFinishFrame'))
    xfer.xferReal(refTo(this, 'm_currentWidthScalar'))
    xfer.xferUnsignedInt(refTo(this, 'm_decayStartFrame'))
    xfer.xferUnsignedInt(refTo(this, 'm_decayFinishFrame'))
  }

  getWidthScale(): number { return this.m_currentWidthScalar }
}

export class LaserUpdate extends ClientUpdateModule {
  m_startPos: Coord3D = blank(() => new Coord3D())
  m_endPos: Coord3D = blank(() => new Coord3D())
  m_parentID: DrawableID = 0 as DrawableID
  m_targetID: DrawableID = 0 as DrawableID
  m_dirty: boolean = false
  m_particleSystemID: ParticleSystemID = 0 as ParticleSystemID
  m_targetParticleSystemID: ParticleSystemID = 0 as ParticleSystemID
  m_widening: boolean = false
  m_decaying: boolean = false
  m_widenStartFrame: number = 0
  m_widenFinishFrame: number = 0
  m_currentWidthScalar: number = 0
  m_decayStartFrame: number = 0
  m_decayFinishFrame: number = 0
  m_parentBoneName: string = ''
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof ClientUpdateModule>)); untranslated('LaserUpdate::LaserUpdate') }
  override destroy(): void { return untranslated('LaserUpdate::~LaserUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('LaserUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('LaserUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('LaserUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('LaserUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('LaserUpdate::loadPostProcess') }
  getLaserUpdateModuleData(): LaserUpdateModuleData | null { return untranslated('LaserUpdate::getLaserUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('LaserUpdate::friend_newModuleData') }
  initLaser(parent: Object | null, target: Object | null, startPos: Coord3D | null, endPos: Coord3D | null, parentBoneName: string, sizeDeltaFrames?: number): void { return untranslated('LaserUpdate::initLaser') }
  setDecayFrames(decayFrames: number): void { return untranslated('LaserUpdate::setDecayFrames') }
  getStartPos(): Coord3D | null { return untranslated('LaserUpdate::getStartPos') }
  getEndPos(): Coord3D | null { return untranslated('LaserUpdate::getEndPos') }
  /** This and getTemplateLaserRadius as in GeneralsX. */
  getLaserRadiusUpdate(): LaserRadiusUpdate { return untranslated('LaserUpdate::getLaserRadiusUpdate') }
  getTemplateLaserRadius(): number { return untranslated('LaserUpdate::getTemplateLaserRadius') }
  getCurrentLaserRadius(): number { return untranslated('LaserUpdate::getCurrentLaserRadius') }
  setDirty(dirty: boolean): void { return untranslated('LaserUpdate::setDirty') }
  isDirty(): boolean { return untranslated('LaserUpdate::isDirty') }
  getWidthScale(): number { return untranslated('LaserUpdate::getWidthScale') }
  override clientUpdate(): void { return untranslated('LaserUpdate::clientUpdate') }
  updateStartPos(): void { return untranslated('LaserUpdate::updateStartPos') }
  updateEndPos(): void { return untranslated('LaserUpdate::updateEndPos') }
}
