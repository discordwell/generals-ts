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

// Translated to TypeScript and changed: StealthDetectorUpdate.cpp and StealthDetectorUpdate.h.

import {
  AudioEventRTS, Coord3D, type DisabledMaskType, DisabledType, DistanceCalculationType, EvaMessage, type FieldParse, G, GameLogicRandomValue, INI, KindOfMaskType, KindOfType, MAKE_DISABLED_MASK, type Module, type ModuleData,
  type MultiIniFieldParse, type NameKeyType, type Object, ObjectShroudStatus, ObjectStatusTypes, PartitionFilter, PartitionFilterAcceptByKindOf, PartitionFilterRelationship,
  PartitionFilterRelationship_RelationshipAllowTypes, PartitionFilterSameMapStatus, type ParticleSystemTemplate, RadarEventType, Relationship, StaticNameKey, type Thing, UPDATE_SLEEP, UpdateModule, UpdateModuleData,
  UpdateSleepTime, type Xfer, ref, refTo, toInt, RTS,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('StealthDetectorUpdate')

const { UPDATE_SLEEP_NONE, UPDATE_SLEEP_FOREVER } = UpdateSleepTime
const { ALLOW_ENEMIES, ALLOW_NEUTRAL } = PartitionFilterRelationship_RelationshipAllowTypes

const HELD = MAKE_DISABLED_MASK(DisabledType.DISABLED_HELD)

// Of update, which only GameLogic calls.
const gridPosition = new Coord3D()
const bonePosition = new Coord3D()
const bonePositions = [bonePosition]

/** The two sounds that update keeps from its first use on. */
export const StealthDetectorUpdateFile = {
  discoveredSound: null as AudioEventRTS | null,
  neutralizedSound: null as AudioEventRTS | null,
}

const dataFieldParse: readonly FieldParse<StealthDetectorUpdateModuleData>[] = [
  ['DetectionRate', INI.parseDurationUnsignedInt, null, 'm_updateRate'],
  ['DetectionRange', INI.parseReal, null, 'm_detectionRange'],
  ['InitiallyDisabled', INI.parseBool, null, 'm_initiallyDisabled'],
  ['PingSound', INI.parseAudioEventRTS, null, 'm_pingSound'],
  ['LoudPingSound', INI.parseAudioEventRTS, null, 'm_loudPingSound'],
  ['IRBeaconParticleSysName', INI.parseParticleSystemTemplate, null, 'm_IRBeaconParticleSysTmpl'],
  ['IRParticleSysName', INI.parseParticleSystemTemplate, null, 'm_IRParticleSysTmpl'],
  ['IRBrightParticleSysName', INI.parseParticleSystemTemplate, null, 'm_IRBrightParticleSysTmpl'],
  ['IRGridParticleSysName', INI.parseParticleSystemTemplate, null, 'm_IRGridParticleSysTmpl'],
  ['IRParticleSysBone', INI.parseAsciiString, null, 'm_IRParticleSysBone'],
  ['ExtraRequiredKindOf', KindOfMaskType.parseFromINI, null, 'm_extraDetectKindof'],
  ['ExtraForbiddenKindOf', KindOfMaskType.parseFromINI, null, 'm_extraDetectKindofNot'],
  ['CanDetectWhileGarrisoned', INI.parseBool, null, 'm_canDetectWhileGarrisoned'],
  ['CanDetectWhileContained', INI.parseBool, null, 'm_canDetectWhileTransported'],
  [null, null, null, 0],
]

export class StealthDetectorUpdateModuleData extends UpdateModuleData {
  m_updateRate = 1
  m_detectionRange = 0
  m_initiallyDisabled = false
  m_pingSound = new AudioEventRTS()
  m_loudPingSound = new AudioEventRTS()
  m_IRBeaconParticleSysTmpl: ParticleSystemTemplate | null = null
  m_IRParticleSysTmpl: ParticleSystemTemplate | null = null
  m_IRBrightParticleSysTmpl: ParticleSystemTemplate | null = null
  m_IRGridParticleSysTmpl: ParticleSystemTemplate | null = null
  m_IRParticleSysBone = ''
  /** units must match any kindof bits set here, in order to be detected */
  m_extraDetectKindof = new KindOfMaskType()
  /** units must NOT match any kindof bits set here, in order to be detected */
  m_extraDetectKindofNot = new KindOfMaskType()
  m_canDetectWhileGarrisoned = false
  m_canDetectWhileTransported = false

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

class PartitionFilterStealthedOrStealthGarrisoned extends PartitionFilter {
  override allow(objOther: Object | null): boolean {
    if (!objOther) return false

    if (objOther.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_STEALTHED)) return true

    const contain = objOther.getContain()
    if (contain && contain.isGarrisonable() && contain.getStealthUnitsContained()) return true

    return false
  }
}

/** Reveals the stealthed units around its object. */
export class StealthDetectorUpdate extends UpdateModule {
  m_enabled = false

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    const data = this.getStealthDetectorUpdateModuleData()
    this.m_enabled = !data.m_initiallyDisabled
    // start these guys with random phasings so that we don't
    // have all of 'em check on the same frame.
    this.setWakeFrame(this.getObject(), this.m_enabled ? UPDATE_SLEEP(GameLogicRandomValue(1, data.m_updateRate)) : UPDATE_SLEEP_FOREVER)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null {
    return new StealthDetectorUpdate(thing, moduleData)
  }
  override getModuleNameKey(): NameKeyType {
    return nk.key()
  }
  getStealthDetectorUpdateModuleData(): StealthDetectorUpdateModuleData {
    return this.getModuleData() as StealthDetectorUpdateModuleData
  }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new StealthDetectorUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, StealthDetectorUpdateModuleData.buildFieldParse)
    return data
  }

  isSDEnabled(): boolean { return this.m_enabled }

  setSDEnabled(enabled: boolean): void {
    this.m_enabled = enabled
    this.setWakeFrame(this.getObject(), this.m_enabled ? UPDATE_SLEEP_NONE : UPDATE_SLEEP_FOREVER)
  }

  override getDisabledTypesToProcess(): DisabledMaskType { return HELD }

  override update(): UpdateSleepTime {
    const data = this.getStealthDetectorUpdateModuleData()
    const self = this.getObject()!

    if (self.isEffectivelyDead()) return UPDATE_SLEEP_FOREVER

    // We have to wait until we are fully constructed, but we will detect the moment we finish
    if (self.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) return UPDATE_SLEEP_NONE

    // We turn off forever the moment we are sold.
    if (self.testStatus(ObjectStatusTypes.OBJECT_STATUS_SOLD)) return UPDATE_SLEEP_FOREVER

    // Are we contained by anything?
    const containedBy = self.getContainedBy()
    if (containedBy) {
      const contain = containedBy.getContain()
      if (contain) {
        // Are we eligible to detect stealth while in a container?
        if (contain.isGarrisonable()) {
          if (!data.m_canDetectWhileGarrisoned) return UPDATE_SLEEP(data.m_updateRate)
        } else if (!data.m_canDetectWhileTransported) {
          return UPDATE_SLEEP(data.m_updateRate)
        }
      }
    }

    // only consider items that are currently stealthed.
    const filterStealthOrStealthGarrisoned = new PartitionFilterStealthedOrStealthGarrisoned()
    const filterTeam = new PartitionFilterRelationship(self, ALLOW_ENEMIES | ALLOW_NEUTRAL)
    const filterKindof = new PartitionFilterAcceptByKindOf(data.m_extraDetectKindof, data.m_extraDetectKindofNot)
    const filterMapStatus = new PartitionFilterSameMapStatus(this.getObject())
    const filters = [filterStealthOrStealthGarrisoned, filterTeam, filterKindof, filterMapStatus]

    let visionRange = self.getVisionRange()
    if (data.m_detectionRange > 0) visionRange = data.m_detectionRange
    let foundSomeone = false

    const iter = G.ThePartitionManager!.iterateObjectsInRange(self, visionRange, DistanceCalculationType.FROM_CENTER_2D, filters)!
    for (let them = iter.first(); them; them = iter.next()) {
      if (them.isEffectivelyDead()) continue

      const stealth = them.getStealth()
      if (stealth) {
        // we have found someone
        foundSomeone = true

        // if this object was not previously detected it is now being revealed and we
        // want to do some UI feedback
        if (them.testStatus(ObjectStatusTypes.OBJECT_STATUS_DETECTED) === false) {
          // for the player revealing the stealth unit do some UI feedback
          if (G.ThePlayerList!.getLocalPlayer() === self.getControllingPlayer() && self.getRelationship(them) !== Relationship.ALLIES) {
            const doFeedback = G.TheRadar!.tryEvent(RadarEventType.RADAR_EVENT_STEALTH_DISCOVERED, them.getPosition())

            // do audio and UI message if we need to do feedback
            if (doFeedback) {
              const discoveredSound = (StealthDetectorUpdateFile.discoveredSound ??= G.TheAudio!.getMiscAudio()!.m_stealthDiscoveredSound.clone())
              discoveredSound.setPlayerIndex(self.getControllingPlayer()!.getPlayerIndex())
              G.TheAudio!.addAudioEvent(discoveredSound)
              G.TheInGameUI!.message(G.TheGameText!.fetch('MESSAGE:StealthDiscovered'))

              // If revealing this unit is suppose to cause an Eva event, do it
              const message = stealth.getEnemyDetectionEvaEvent()
              if (message !== EvaMessage.EVA_Invalid && G.TheEva !== null) G.TheEva.setShouldPlay(message)
            }
          }

          // for the unit being revealed, do some UI feedback
          if (G.ThePlayerList!.getLocalPlayer() === them.getControllingPlayer() && self.getRelationship(them) !== Relationship.ALLIES) {
            let doFeedback = true

            // do a radar event, for mines we only make events if there weren't other
            // mine events within close proximity and time to other mines
            if (them.isKindOf(KindOfType.KINDOF_MINE) || them.isKindOf(KindOfType.KINDOF_BOOBY_TRAP) || them.isKindOf(KindOfType.KINDOF_DEMOTRAP)) {
              doFeedback = G.TheRadar!.tryEvent(RadarEventType.RADAR_EVENT_STEALTH_NEUTRALIZED, them.getPosition())
            } else {
              G.TheRadar!.createEvent(them.getPosition(), RadarEventType.RADAR_EVENT_STEALTH_NEUTRALIZED)
            }

            // do audio and UI message if we need to do feedback
            if (doFeedback) {
              const neutralizedSound = (StealthDetectorUpdateFile.neutralizedSound ??= G.TheAudio!.getMiscAudio()!.m_stealthNeutralizedSound.clone())
              neutralizedSound.setPlayerIndex(them.getControllingPlayer()!.getPlayerIndex())
              G.TheAudio!.addAudioEvent(neutralizedSound)
              G.TheInGameUI!.message(G.TheGameText!.fetch('MESSAGE:StealthNeutralized'))

              // If revealing this unit is suppose to cause an Eva event, do it
              const message = stealth.getOwnDetectionEvaEvent()
              if (message !== EvaMessage.EVA_Invalid && G.TheEva !== null) G.TheEva.setShouldPlay(message)
            }
          }
        }

        // updateRate PLUS 1 is necessary to ensure it stays detected 'till we are called again...
        stealth.markAsDetected((data.m_updateRate + 1) >>> 0)

        const theirDraw = them.getDrawable()
        if (theirDraw && !them.isKindOf(KindOfType.KINDOF_MINE)) theirDraw.setSecondMaterialPassOpacity(1)

        if (data.m_IRGridParticleSysTmpl) {
          const gridTemplate = data.m_IRGridParticleSysTmpl
          const sys = G.TheParticleSystemManager!.createParticleSystem(gridTemplate) // GRID
          if (sys) {
            gridPosition.set(them.getPosition()!)
            gridPosition.z = fround(self.getPosition()!.z + 17)
            gridPosition.x = fround(gridPosition.x - (toInt(gridPosition.x) % 12))
            gridPosition.y = fround(gridPosition.y - (toInt(gridPosition.y) % 12))

            sys.setPosition(gridPosition)
          }
        }
      } else {
        // perhaps they are garrisoning something stealthy, eh?
        const contain = them.getContain()
        if (contain && contain.isGarrisonable() && contain.getStealthUnitsContained()) {
          for (const rider of contain.getContainedItemsList()!) {
            const stealth = rider!.getStealth()
            if (stealth) {
              // we have found someone
              foundSomeone = true
              if (self.getControllingPlayer() !== rider!.getControllingPlayer() && self.getRelationship(rider) !== Relationship.ALLIES) {
                stealth.markAsDetected((data.m_updateRate + 2) >>> 0)
              }
            }
          }
        }
      }
    }

    const localPlayer = G.ThePlayerList!.getLocalPlayer()!

    // Make sure the detector is visible to the local player before we add effects or sounds.
    if ((!RTS.GENERALS || data.m_IRGridParticleSysTmpl) && self.getShroudedStatus(localPlayer.getPlayerIndex()) <= ObjectShroudStatus.OBJECTSHROUD_PARTIAL_CLEAR) {
      if (RTS.GENERALS || self.testStatus(ObjectStatusTypes.OBJECT_STATUS_STEALTHED) === false || self.getControllingPlayer() === localPlayer) {
        const myDraw = self.getDrawable()
        bonePosition.set_Real_Real_Real(fround(-1.66), 5.5, 15)
        if (myDraw) myDraw.getPristineBonePositions(data.m_IRParticleSysBone, 0, bonePositions, null, 1)

        let pingTemplate: ParticleSystemTemplate | null
        if (foundSomeone) pingTemplate = data.m_IRBrightParticleSysTmpl
        else pingTemplate = data.m_IRParticleSysTmpl

        if (pingTemplate) {
          const sys = G.TheParticleSystemManager!.createParticleSystem(pingTemplate)
          if (sys) {
            if (myDraw) sys.attachToDrawable(myDraw)
            else sys.attachToObject(self)

            sys.setPosition(bonePosition)
          }
        }

        const beaconTemplate = data.m_IRBeaconParticleSysTmpl
        if (beaconTemplate) {
          const sys = G.TheParticleSystemManager!.createParticleSystem(beaconTemplate) // BEACON
          if (sys) {
            if (myDraw) sys.attachToDrawable(myDraw)
            else sys.attachToObject(self)

            sys.setPosition(bonePosition)
          }
        }

        const IRPingSound = new AudioEventRTS()
        if (foundSomeone) IRPingSound.set(data.m_loudPingSound)
        else IRPingSound.set(data.m_pingSound)

        IRPingSound.setObjectID(self.getID())
        G.TheAudio!.addAudioEvent(IRPingSound)
      }
    }

    iter.destroy()
    return UPDATE_SLEEP(data.m_updateRate)
  }

  override crc(xfer: Xfer): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer.xferBool(refTo(this, 'm_enabled'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
