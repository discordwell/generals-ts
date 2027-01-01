// What is heard, read and marked on the radar when something in a base is done in Rust (`Seen::Done` in rust/object/src/shown.rs): what the original says where it does the thing itself.
import {
  AudioEventRTS, EvaMessage, G, GameMakeColor, hearsOfBeacon, hideBeacons, type DozerAIInterface, KindOfType, type Object as Thing, type ObjectID, ObjectStatusTypes, type Player, RadarEventType, Relationship, type SupplyTruckAIUpdateModuleData, TerrainDecalType, type UpgradeTemplate, type WorkerAIUpdateModuleData, format,
} from '../engine/all.ts'
import { rise } from './small.ts'

/** `Done` there */
const Done = { WorkBegins: 0, WorkEnds: 1, Built: 2, Stands: 3, Repaired: 4, Made: 5, Researched: 6, Paid: 7, NoMoreSupplies: 8, Bounty: 9, Promoted: 10, BeaconPlaced: 11, BeaconFailed: 12, TooManyBeacons: 13, Veteran: 14, Suited: 15, Dropped: 16 } as const

const say = (label: string, ...words: (string | number)[]): void => G.TheInGameUI!.message(format(G.TheGameText!.fetch(label), ...words))
const play = (sound: AudioEventRTS | null, from: Thing): void => {
  if (!sound) return
  const own = sound.clone()
  own.setObjectID(from.getID())
  G.TheAudio!.addAudioEvent(own)
}
/** What ActiveBody and Object do in onVeterancyLevelChanged for eyes and ears */
function seeVeteran(who: Thing, level: number): void {
  const template = who.getTemplate()!
  play([null, template.getSoundPromotedVeteran(), template.getSoundPromotedElite(), template.getSoundPromotedHero()][level]!, who)
  const isFound = who.testStatus(ObjectStatusTypes.OBJECT_STATUS_DETECTED) || who.testStatus(ObjectStatusTypes.OBJECT_STATUS_DISGUISED)
  const isHidden = !who.isLocallyControlled() && who.testStatus(ObjectStatusTypes.OBJECT_STATUS_STEALTHED) && !isFound
  if (isHidden || who.isKindOf(KindOfType.KINDOF_IGNORED_IN_GUI) || !G.TheGameLogic!.getDrawIconUI()) return
  const { m_levelGainAnimationName, m_levelGainAnimationDisplayTimeInSeconds, m_levelGainAnimationZRisePerSecond } = G.TheWritableGlobalData!
  const pos = who.getPosition()!.clone()
  pos.add(who.m_healthBoxOffset)
  rise(m_levelGainAnimationName, pos, m_levelGainAnimationDisplayTimeInSeconds, m_levelGainAnimationZRisePerSecond)
  play(G.TheAudio!.getMiscAudio()!.m_unitPromoted, who)
}
const addCash = (amount: number, from: Thing, height: number, color: number): void => {
  const pos = from.getPosition()!.clone()
  pos.z = Math.fround(pos.z + height)
  G.TheInGameUI!.addFloatingText(format(G.TheGameText!.fetch('GUI:AddCash'), amount), pos, color)
}
const dozerOf = (it: Thing | null): DozerAIInterface | null => it?.getAIUpdateInterface()?.getDozerAIInterface() ?? null

/** What `who`, `by` and `number` are says each of `Done`. `upgrades`: as Rust numbers them. Whoever was there for less than a frame has no twin, and nobody hears of him. */
export function seeDone(what: number, whoID: ObjectID, byID: ObjectID, number: number, upgrades: readonly (UpgradeTemplate | null)[]): void {
  const who = G.TheGameLogic!.findObjectByID(whoID), by = G.TheGameLogic!.findObjectByID(byID), local = G.ThePlayerList!.getLocalPlayer()!
  switch (what) {
    case Done.WorkBegins:
      if (who) dozerOf(by)?.startBuildingSound(who.getTemplate()!.getPerUnitSound('UnderConstruction'), whoID)
      break
    case Done.WorkEnds:
      dozerOf(by)?.finishBuildingSound()
      break
    case Done.Built:
      if (!who || !by?.isLocallyControlled()) break
      say('DOZER:ConstructionComplete', who.getTemplate()!.getDisplayName() || format(G.TheGameText!.fetch('INI:MissingDisplayName'), who.getTemplate()!.getName()))
      play(by.getTemplate()!.getVoiceTaskComplete(), by)
      // make radar neat-o attention grabber event at build location
      G.TheRadar!.createEvent(who.getPosition(), RadarEventType.RADAR_EVENT_CONSTRUCTION)
      break
    case Done.Stands:
      G.TheControlBar!.markUIDirty()
      if (who) who.getControllingPlayer()!.tellOfSuperweapon(who)
      break
    case Done.Repaired:
      say('DOZER:RepairComplete')
      break
    case Done.Made:
      if (!who) break
      play(who.getTemplate()!.getVoiceCreated(), who)
      // Call the voice created for the 1st object -- because it's possible to create multiple objects like redguards!
      if (number === 1) play(who.getTemplate()!.getPerUnitSound('VoiceCreate'), who)
      break
    case Done.Researched: {
      const upgrade = upgrades[number]
      if (who?.isLocallyControlled() && upgrade && upgrade.getDisplayNameLabel() !== '') seeUpgrade(who, upgrade)
      G.TheControlBar!.markUIDirty()
      break
    }
    case Done.Paid: {
      const isHidden = by !== null && by.isKindOf(KindOfType.KINDOF_STRUCTURE) && by.getDrawable()?.isDrawableEffectivelyHidden() === true
      if (who && by && !isHidden) addCash(number, who, 0, by.getControllingPlayer()!.getPlayerColor() | GameMakeColor(0, 0, 0, 230))
      break
    }
    case Done.NoMoreSupplies:
      if (who) play((who.getAIUpdateInterface()!.getModuleData() as SupplyTruckAIUpdateModuleData | WorkerAIUpdateModuleData).m_suppliesDepletedVoice, who)
      break
    case Done.Bounty:
      // add a little z to make it show up above the unit.
      if (who) addCash(number, who, 10, GameMakeColor(255, 255, 0, 255))
      break
    case Done.Veteran:
      if (who) seeVeteran(who, number)
      break
    case Done.Suited:
      who?.getDrawable()?.setTerrainDecal(TerrainDecalType.TERRAIN_DECAL_CHEMSUIT)
      break
    case Done.Dropped: {
      const draw = who?.getDrawable(), size = 2.5 * (who?.getGeometryInfo().getMajorRadius() ?? 0)
      draw?.setTerrainDecal(TerrainDecalType.TERRAIN_DECAL_CRATE)
      draw?.setTerrainDecalSize(size, size)
      draw?.setTerrainDecalFadeTarget(1, 0.03)
      break
    }
    case Done.Promoted:
      if (G.ThePlayerList!.getNthPlayer(number) === local) G.TheEva!.setShouldPlay(EvaMessage.EVA_GeneralLevelUp)
      break
    case Done.BeaconPlaced:
      if (who) seeBeacon(who, G.ThePlayerList!.getNthPlayer(number)!, local)
      break
    case Done.BeaconFailed:
    case Done.TooManyBeacons:
      if (G.ThePlayerList!.getNthPlayer(number) !== local) break
      say(what === Done.TooManyBeacons ? 'GUI:TooManyBeacons' : 'GUI:BeaconPlacementFailed')
      G.TheAudio!.addAudioEvent(new AudioEventRTS('BeaconPlacementFailed'))
      break
  }
}

function seeUpgrade(who: Thing, upgrade: UpgradeTemplate): void {
  say('UPGRADE:UpgradeComplete', G.TheGameText!.fetch(upgrade.getDisplayNameLabel()))
  // upgrades are a more rare event, play a nifty radar event thingie
  G.TheRadar!.createEvent(who.getPosition(), RadarEventType.RADAR_EVENT_UPGRADE)
  // Play the sound for the upgrade, because we just built it!
  const sound = upgrade.getResearchCompleteSound()!
  if (G.TheAudio!.isValidAudioEvent(sound)) play(sound, who)
  else G.TheEva!.setShouldPlay(EvaMessage.EVA_UpgradeComplete)
  play(upgrade.getUnitSpecificSound(), who)
}

function seeBeacon(beacon: Thing, player: Player, local: Player): void {
  if (player.getRelationship(local.getDefaultTeam()) !== Relationship.ALLIES && !local.isPlayerObserver()) {
    hideBeacons(beacon.getDrawable()!)
    return
  }
  if (!hearsOfBeacon(player)) return G.TheControlBar!.markUIDirty()
  say('GUI:BeaconPlaced', player.getPlayerDisplayName())
  const sound = new AudioEventRTS('BeaconPlaced')
  sound.setPlayerIndex(player.getPlayerIndex())
  sound.setPosition(beacon.getPosition()!)
  G.TheAudio!.addAudioEvent(sound)
  // beacons are a rare event; play a nifty radar event thingie
  G.TheRadar!.createEvent(beacon.getPosition(), RadarEventType.RADAR_EVENT_INFORMATION)
  if (local.getRelationship(player.getDefaultTeam()) === Relationship.ALLIES) G.TheEva!.setShouldPlay(EvaMessage.EVA_BeaconDetected)
  G.TheControlBar!.markUIDirty()
}
