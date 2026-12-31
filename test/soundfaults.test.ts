// Faults of the original that are only heard, which the page has repaired (Comfort.m_repairSounds, docs/holes.md). Without the switch they stay, which the comparison with the original needs.

import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import {
  AIInternalMoveToState, AudioAffect, AudioControl, type AudioEventRTS, AudioHandleSpecialValues, AudioRequest, AudioType, CellShroudStatus, Comfort, type Drawable, FlammabilityStatusType, FlammableUpdate, G, GameMessage_Type, MilesAudioManager, PickAndPlayInfo, PlayingAudio, PlayingAudioType, RequestType, SoundType, pickAndPlayUnitVoiceResponse, startSoundsAfterLoad,
} from '../src/engine/all.ts'

afterEach(() => void (Comfort.m_repairSounds = false))

/** A thing that says 0, false and nothing to every question but these. */
const quiet = <T>(part: object = {}): T => new Proxy(part, { get: (target, name) => Reflect.get(target, name) ?? (() => null) }) as T
/** What happens as in the original and repaired. */
function both<T>(play: () => T): [original: T, repaired: T] {
  Comfort.m_repairSounds = false
  const original = play()
  Comfort.m_repairSounds = true
  return [original, play()]
}

/** A sound that plays */
function playing(type: PlayingAudioType, info: object, more: object = {}): PlayingAudio {
  let volume = 1
  const event = { getAudioEventInfo: () => ({ m_type: 0, m_control: 0, ...info }), getVolume: () => volume, setVolume: (value: number) => void (volume = value), getVolumeShift: () => 1, getEventName: () => 'sound', ...more }
  return Object.assign(new PlayingAudio(), { m_type: type, m_sample: 1, m_3DSample: 2, m_stream: 3, m_audioEventRTS: quiet<AudioEventRTS>(event) })
}
/** The manager with its library, whose calls come into the list */
function managerWith(told: [name: string, ...unknown[]][], fields: object): MilesAudioManager {
  const manager: MilesAudioManager = Object.create(MilesAudioManager.prototype)
  const mss = new Proxy({}, { get: (_, name: string) => (...args: unknown[]) => void told.push([name, ...args]) })
  return Object.assign(manager, { mss, m_playingSounds: [], m_playing3DSounds: [], m_playingStreams: [], m_soundVolume: 1, m_sound3DVolume: 1, m_speechVolume: 1, m_musicVolume: 1, ...fields })
}

test('speech that is taken away before its end lets others speak', () => {
  assert.deepEqual(both(() => {
    const manager = managerWith([], { m_disallowSpeech: true })
    manager.releaseMilesHandles(playing(PlayingAudioType.PAT_Stream, { m_soundType: AudioType.AT_Streaming }, { getUninterruptable: () => true }))
    return manager.getDisallowSpeech()
  }), [true, false])
})

test('a sound whose volume the game changes stays as low as the player wants it', () => {
  assert.deepEqual(both(() => {
    const told: [string, ...unknown[]][] = []
    managerWith(told, { m_soundVolume: 0, m_playingSounds: [playing(PlayingAudioType.PAT_Sample, { m_soundType: AudioType.AT_SoundEffect })] }).adjustVolumeOfPlayingAudio('sound', 0.5)
    return told.find(([name]) => name === 'AIL_set_sample_volume_pan')![2]
  }), [0.5, 0])
})

test('the sounds of the world follow the camera also while somebody speaks', () => {
  assert.deepEqual(both(() => {
    const manager = managerWith([], { m_scriptSound3DVolume: 1, m_systemSound3DVolume: 1, m_volumeHasChanged: false, m_playingStreams: [playing(PlayingAudioType.PAT_Stream, { m_soundType: AudioType.AT_Streaming })] })
    manager.set3DVolumeAdjustment(0.8)
    return manager.m_volumeHasChanged
  }), [false, true])
})

test('a loop that flies into the fog is silent there, and heard when it comes out', () => {
  let status: CellShroudStatus = CellShroudStatus.CELLSHROUD_CLEAR
  G.ThePartitionManager = quiet({ getShroudStatusForPlayer_Int_Coord3D: () => status })
  G.ThePlayerList = quiet({ getLocalPlayer: () => quiet({}) })
  assert.deepEqual(both(() => {
    const told: [string, ...unknown[]][] = []
    const loop = playing(PlayingAudioType.PAT_3DSample, { m_soundType: AudioType.AT_SoundEffect, m_type: SoundType.ST_SHROUDED, m_control: AudioControl.AC_LOOP })
    const manager = managerWith(told, { m_playing3DSounds: [loop], m_audioSettings: { m_minVolume: 0 }, getCurrentPositionFromEvent: () => ({ x: 0, y: 0, z: 0 }), getEffectiveVolume: () => 1 })
    for (status of [CellShroudStatus.CELLSHROUD_CLEAR, CellShroudStatus.CELLSHROUD_FOGGED, CellShroudStatus.CELLSHROUD_CLEAR]) manager.processPlayingList()
    return told.filter(([name]) => name === 'AIL_set_3D_sample_volume').map(call => call[2])
  }), [[], [0, 1]])
})

test('a loop that is stopped in the pause between two rounds does not begin again', () => {
  assert.deepEqual(both(() => {
    const begun: string[] = []
    const manager = managerWith([], { m_audioRequests: [], playAudioEvent: () => void begun.push('next round') })
    let delay = 100
    const request = Object.assign(new AudioRequest(), { m_usePendingEvent: true, m_pendingEvent: quiet<AudioEventRTS>({ getPlayingHandle: () => 7, getDelay: () => delay, decrementDelay: (by: number) => void (delay -= by), getAudioEventInfo: () => ({ m_type: 1 }) }) })
    manager.m_audioRequests.push(request, Object.assign(new AudioRequest(), { m_request: RequestType.AR_Stop, m_handleToInteractOn: 7 }))
    for (let frame = 0; frame < 6; frame++) manager.processRequestList()
    return begun
  }), [['next round'], []])
})

test('a wood that burns is heard after loading', () => {
  const heard: string[] = []
  const burning: FlammableUpdate = Object.create(FlammableUpdate.prototype)
  Object.assign(burning, { m_status: FlammabilityStatusType.FS_AFLAME, startBurningSound: () => void heard.push('fire') })
  G.TheGameLogic = quiet({ getFirstObject: () => quiet({ getBehaviorModules: () => [burning], getTemplate: () => quiet({}) }) })
  startSoundsAfterLoad()
  assert.deepEqual(heard, ['fire'])
})

test('who drives on after loading has one sound of it and not a second that never ends', () => {
  const template = quiet({ getSoundMoveStart: () => quiet({ getEventName: () => '' }), getSoundMoveStartDamaged: () => quiet({ getEventName: () => '' }) })
  const started = (handle: number): number => {
    let count = 0
    const state: AIInternalMoveToState = Object.create(AIInternalMoveToState.prototype)
    Object.assign(state, { m_ambientPlayingHandle: handle, startMoveSound: () => void count++ })
    G.TheGameLogic = quiet({ getFirstObject: () => quiet({ getBehaviorModules: () => [], getTemplate: () => template, getAI: () => quiet({ getStateMachine: () => ({ m_currentState: state }) }) }) })
    startSoundsAfterLoad()
    return count
  }
  assert.deepEqual([started(AudioHandleSpecialValues.AHSV_Error), started(7)], [1, 0])
})

test('who is ordered to attack an aircraft or the ground answers, also without words of its own for that', () => {
  const sound = (name: string): AudioEventRTS => quiet({ getEventName: () => name, clone: () => sound(name) })
  const unit = quiet<Drawable>({ getObject: () => quiet({ getTemplate: () => quiet({ getVoiceAttack: () => sound('attack'), getVoiceAttackAir: () => sound(''), getPerUnitSound: () => sound('') }), getCurrentWeapon: () => null }) })
  const answer = (type: GameMessage_Type, isAir: boolean): string[] => {
    const said: string[] = []
    G.TheAudio = quiet({ isValidAudioEvent: (event: AudioEventRTS | null) => !!event?.getEventName(), addAudioEvent: (event: AudioEventRTS) => void said.push(event.getEventName()) })
    pickAndPlayUnitVoiceResponse([unit], type, Object.assign(new PickAndPlayInfo(), { m_air: isAir }))
    return said.filter(name => name !== '')
  }
  assert.deepEqual(both(() => answer(GameMessage_Type.MSG_DO_ATTACK_OBJECT, true)), [[], ['attack']])
  assert.deepEqual(both(() => answer(GameMessage_Type.MSG_DO_FORCE_ATTACK_GROUND, false)), [[], ['attack']])
})

test('a film has the volume of speech also when that changes while it plays', () => {
  const heard: number[] = []
  G.TheVideoPlayer = quiet({ setVolume: (volume: number) => void heard.push(volume) })
  both(() => managerWith([], { m_scriptSpeechVolume: 1, m_systemSpeechVolume: 1 }).setVolume(0.5, (AudioAffect.AudioAffect_Speech | AudioAffect.AudioAffect_SystemSetting) as AudioAffect))
  assert.deepEqual(heard, [0.5])
})
