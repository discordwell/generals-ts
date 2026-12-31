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

// Translated to TypeScript and changed: BeaconClientUpdate.h and BeaconClientUpdate.cpp.

import {
  ClientUpdateModule, type Drawable, type FieldParse, G, INI, type Module, ModuleData, type MultiIniFieldParse, type NameKeyType, type ParticleSystem, ParticleSystemID, RadarEventType,
  SECONDS_PER_LOGICFRAME_REAL, StaticNameKey, type Thing, type Xfer, XferType, format, ref, refTo,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('BeaconClientUpdate')

const dataFieldParse: readonly FieldParse<BeaconClientUpdateModuleData>[] = [
  ['RadarPulseFrequency', INI.parseDurationUnsignedInt, null, 'm_framesBetweenRadarPulses'],
  ['RadarPulseDuration', INI.parseDurationUnsignedInt, null, 'm_radarPulseDuration'],
  [null, null, null, 0],
]

export class BeaconClientUpdateModuleData extends ModuleData {
  m_framesBetweenRadarPulses: number = 30
  m_radarPulseDuration: number = 15

  override destroy(): void {
    super.destroy()
  }

  static override buildFieldParse(p: MultiIniFieldParse): void {
    ModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

function createParticleSystem(draw: Drawable | null): ParticleSystem | null {
  let system: ParticleSystem | null = null
  if (draw) {
    const obj = draw.getObject()
    if (obj) {
      let templateName = format('BeaconSmoke%6.6X', 0xffffff & obj.getIndicatorColor())
      const particleTemplate = G.TheParticleSystemManager!.findTemplate(templateName)

      if (particleTemplate) {
        system = G.TheParticleSystemManager!.createParticleSystem(particleTemplate)
        if (system) system.attachToDrawable(draw)
      } else {
        // This is a failsafe... if someone has monkeyed with the particle system names, or the MP house colors
        // this will whip up a new particle system to match the house color provided
        templateName = 'BeaconSmokeFFFFFF'
        const failsafeTemplate = G.TheParticleSystemManager!.findTemplate(templateName)
        if (failsafeTemplate) {
          system = G.TheParticleSystemManager!.createParticleSystem(failsafeTemplate)
          if (system) {
            system.attachToDrawable(draw)
            system.tintAllColors(obj.getIndicatorColor())
          }
        }
      }
    }
  }
  return system
}

/** The beacon client update module */
export class BeaconClientUpdate extends ClientUpdateModule {
  m_particleSystemID: ParticleSystemID = ParticleSystemID.INVALID_PARTICLE_SYSTEM_ID
  m_lastRadarPulse: number

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    this.m_lastRadarPulse = G.TheGameLogic!.getFrame()
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null {
    return new BeaconClientUpdate(thing, moduleData)
  }
  override getModuleNameKey(): NameKeyType {
    return nk.key()
  }
  getBeaconClientUpdateModuleData(): BeaconClientUpdateModuleData {
    return this.getModuleData() as BeaconClientUpdateModuleData
  }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new BeaconClientUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, BeaconClientUpdateModuleData.buildFieldParse)
    return data
  }

  hideBeacon(): void {
    const draw = this.getDrawable()
    if (draw) {
      draw.setDrawableHidden(true)
      draw.setShadowsEnabled(false)
    }

    if (draw && this.m_particleSystemID === ParticleSystemID.INVALID_PARTICLE_SYSTEM_ID) {
      const system = createParticleSystem(draw)
      if (system) this.m_particleSystemID = system.getSystemID()
    }

    // clean up particle system
    if (this.m_particleSystemID !== ParticleSystemID.INVALID_PARTICLE_SYSTEM_ID) {
      const system = G.TheParticleSystemManager!.findParticleSystem(this.m_particleSystemID)

      if (system) system.stop()
    }
  }

  /** The client update callback. */
  override clientUpdate(): void {
    const draw = this.getDrawable()
    if (!draw) return

    if (this.m_particleSystemID === ParticleSystemID.INVALID_PARTICLE_SYSTEM_ID) {
      const system = createParticleSystem(draw)
      if (system) this.m_particleSystemID = system.getSystemID()
    }

    if (!draw.isDrawableEffectivelyHidden()) {
      const moduleData = this.getModuleData() as BeaconClientUpdateModuleData
      if (G.TheGameLogic!.getFrame() > (this.m_lastRadarPulse + moduleData.m_framesBetweenRadarPulses) >>> 0) {
        G.TheRadar!.createEvent(draw.getPosition(), RadarEventType.RADAR_EVENT_BEACON_PULSE, fround(fround(moduleData.m_radarPulseDuration) * SECONDS_PER_LOGICFRAME_REAL))
        this.m_lastRadarPulse = G.TheGameLogic!.getFrame()
      }
    }
  }

  override crc(xfer: Xfer | null): void {
    // extend base class
    super.crc(xfer)
  }

  /**
   * Version Info:
   * 1: Initial version
   */
  override xfer(xfer: Xfer | null): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    // extend base class
    super.xfer(xfer)

    // particle system ID
    xfer!.xferUser_Ref(refTo(this, 'm_particleSystemID'), XferType.Enum)

    // last radar pulse
    xfer!.xferUnsignedInt(refTo(this, 'm_lastRadarPulse'))
  }

  override loadPostProcess(): void {
    // extend base class
    super.loadPostProcess()
  }
}
