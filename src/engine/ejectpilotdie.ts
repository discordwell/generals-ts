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

// Translated to TypeScript and changed: EjectPilotDie.cpp and EjectPilotDie.h.

import {
  type DamageInfo, DieModule, DieModuleData, type DieModuleInterface, type FieldParse, G, INI, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, type Object, ObjectCreationList, StaticNameKey, type Thing,
  type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('EjectPilotDie')

const dataFieldParse: readonly FieldParse<EjectPilotDieModuleData>[] = [
  ['AirCreationList', INI.parseObjectCreationList, null, 'm_oclInAir'],
  ['GroundCreationList', INI.parseObjectCreationList, null, 'm_oclOnGround'],
  ['InvulnerableTime', INI.parseDurationUnsignedInt, null, 'm_invulnerableTime'],
  [null, null, null, 0],
]

export class EjectPilotDieModuleData extends DieModuleData {
  m_oclInAir: ObjectCreationList | null = null
  m_oclOnGround: ObjectCreationList | null = null
  m_invulnerableTime = 0

  static override buildFieldParse(p: MultiIniFieldParse): void {
    DieModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** When this object dies, create another object in its place */
export class EjectPilotDie extends DieModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new EjectPilotDie(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getEjectPilotDieModuleData(): EjectPilotDieModuleData { return this.getModuleData() as EjectPilotDieModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new EjectPilotDieModuleData()
    if (ini) ini.initFromINIMultiProc(data, EjectPilotDieModuleData.buildFieldParse)
    return data
  }

  static ejectPilot(ocl: ObjectCreationList | null, dyingObject: Object | null, damageDealer: Object | null): void {
    if (!ocl || !dyingObject) return // it's OK for damageDealer to be null

    ObjectCreationList.create_ObjectCreationList_Object_Object_UnsignedInt(ocl, dyingObject, damageDealer)

    const voiceEject = dyingObject.getTemplate()!.getPerUnitSound('VoiceEject')!.clone()
    voiceEject.setPosition(dyingObject.getPosition())
    voiceEject.setPlayerIndex(dyingObject.getControllingPlayer()!.getPlayerIndex())
    G.TheAudio!.addAudioEvent(voiceEject)

    const soundEject = dyingObject.getTemplate()!.getPerUnitSound('SoundEject')!.clone()
    soundEject.setPosition(dyingObject.getPosition())
    G.TheAudio!.addAudioEvent(soundEject)
  }

  override onDie(damageInfo: DamageInfo | null): void {
    if (!this.isDieApplicable(damageInfo)) return
    const damageDealer = G.TheGameLogic!.findObjectByID(damageInfo!.in.m_sourceID)
    const d = this.getEjectPilotDieModuleData()
    const ocl = this.getObject()!.isSignificantlyAboveTerrain() ? d.m_oclInAir : d.m_oclOnGround
    EjectPilotDie.ejectPilot(ocl, this.getObject(), damageDealer)
  }

  override getEjectPilotDieInterface(): DieModuleInterface | null { return this }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
