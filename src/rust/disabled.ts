// What Object::setDisabledUntil and clearDisabled have for eye and ear: whoever is disabled is dark, and that he stops or goes on again is heard.

import { AudioEventRTS, DisabledType, G, KindOfType, type Object as Thing, TintStatus } from '../engine/all.ts'
import type { Words } from './words.ts'

const { DISABLED_UNDERPOWERED, DISABLED_EMP, DISABLED_SUBDUED, DISABLED_HACKED, DISABLED_UNMANNED, DISABLED_HELD, DISABLED_SCRIPT_DISABLED } = DisabledType
const HEARD: readonly DisabledType[] = [DISABLED_UNDERPOWERED, DISABLED_EMP, DISABLED_SUBDUED, DISABLED_HACKED]
const NOT_DARK: readonly DisabledType[] = [DISABLED_HELD, DISABLED_SCRIPT_DISABLED, DISABLED_UNMANNED]

/** `isNew`: nobody has seen it before, so nothing happens to it now. */
export function readDisabled(words: Words, thing: Thing, isNew: boolean): void {
  const stands = (): boolean => HEARD.some(type => thing.isDisabledByType(type)), stood = stands(), wasManned = !thing.isDisabledByType(DISABLED_UNMANNED)
  words.bits(thing.m_disabledMask)
  thing.m_isDisabled = thing.m_disabledMask.any()
  let isDark = false
  for (let type = 0; type < DisabledType.DISABLED_COUNT; type++) isDark ||= thing.isDisabledByType(type as DisabledType) && !NOT_DARK.includes(type as DisabledType)
  if (isDark) thing.getDrawable()?.setTintStatus(TintStatus.TINT_STATUS_DISABLED)
  else thing.getDrawable()?.clearTintStatus(TintStatus.TINT_STATUS_DISABLED)
  if (isNew) return
  const sounds = G.TheAudio!.getMiscAudio()!
  if (wasManned && thing.isDisabledByType(DISABLED_UNMANNED) && !thing.isKindOf(KindOfType.KINDOF_DRONE)) playAt(sounds.m_splatterVehiclePilotsBrain, thing)
  if (stands() === stood) return
  if (thing.isKindOf(KindOfType.KINDOF_STRUCTURE)) playAt(stood ? sounds.m_buildingReenabled : sounds.m_buildingDisabled, thing)
  else if (thing.isKindOf(KindOfType.KINDOF_VEHICLE)) playAt(stood ? sounds.m_vehicleReenabled : sounds.m_vehicleDisabled, thing)
}

function playAt(sound: AudioEventRTS, thing: Thing): void {
  const own = sound.clone()
  own.setPosition(thing.getPosition()!)
  G.TheAudio!.addAudioEvent(own)
}
