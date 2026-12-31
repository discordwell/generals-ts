/**
 * Gives the reference Electronic Arts' own sound manager, with a Miles Sound System that plays nothing and writes down each call (miles.cpp). GeneralsX has rewritten the manager,
 * so it could not be compared with the port's.
 *
 *   node tools/original/sound.ts <GeneralsMD/Code of Electronic Arts> <clone of GeneralsX with the four patches applied>
 *
 * The changed clone is built as always (build.sh). Run it with -headless -replay <recording> and GENERALS_SOUND=<file to write> GENERALS_SOUND_CAMERA=<camera file>, and hold the file
 * against that of judge/sound.ts with judge/compare-sound.ts. Without GENERALS_SOUND it is the same program as before, but for the sounds that it does not play.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [original, reference] = process.argv.slice(2)
if (!original || !reference) throw new Error('usage: node tools/original/sound.ts <GeneralsMD/Code> <clone of GeneralsX>')

const read = (folder: string, path: string): string => readFileSync(join(folder, path), 'latin1').replaceAll('\r', '')
const write = (path: string, text: string): void => writeFileSync(join(reference, path), text, 'latin1')

/** Replaces what has to be there. */
function put(text: string, what: string | RegExp, by: string): string {
  const changed = typeof what === 'string' ? text.replace(what, () => by) : text.replace(what, by)
  if (changed === text) throw new Error(`not found: ${what}`)
  return changed
}

/** Where a function begins and ends. */
function place(text: string, head: string): [number, number] {
  const start = text.indexOf(head)
  if (start < 0) throw new Error(`not found: ${head}`)
  return [start, text.indexOf('\n}\n', start) + 3]
}
const cut = (text: string, head: string): string => text.slice(...place(text, head))
function exchange(text: string, head: string, by: string): string {
  const [start, end] = place(text, head)
  return text.slice(0, start) + by + text.slice(end)
}

/** Names that GeneralsX has changed. */
const modern = (text: string): string => text
  .replace(/\bNULL\b/g, 'nullptr')
  .replaceAll('getUninterruptable', 'getUninterruptible')
  .replaceAll('BitTest', 'BitIsSet')
  .replace(/(\w+)->deleteInstance\(\)/g, 'deleteInstance($1)')
  .replace(/distance\.sub\(\s*pos\s*\)/g, 'distance.sub(*pos)')

// GameAudio.cpp: where the microphone stands, which sounds are made, and when the volume counts as changed
const AUDIO = 'Core/GameEngine/Source/Common/Audio/GameAudio.cpp'
const theirs = modern(read(original, 'GameEngine/Source/Common/Audio/GameAudio.cpp'))
let audio = read(reference, AUDIO)
let update = put(cut(theirs, 'void AudioManager::update'), 'TheTacticalView->getPosition( &groundPos )', 'groundPos = TheTacticalView->getPosition()')
update = put(update, 'TheTacticalView->get3DCameraPosition()', 'JudgeCameraPosition').replace(/\.(set|sub|add)\(\s*&(\w+)\s*\)/g, '.$1($2)').replaceAll('MIN(', 'std::min(')
audio = exchange(audio, 'void AudioManager::update', update)
let add = put(cut(theirs, 'AudioHandle AudioManager::addAudioEvent'), 'AudioEventRTS *audioEvent = MSGNEW("AudioEventRTS") AudioEventRTS(*eventToAdd);', 'DynamicAudioEventRTS *audioEvent = newInstance(DynamicAudioEventRTS)(*eventToAdd);')
add = put(add, '((AudioEventRTS*)eventToAdd)->setPlayingAudioIndex', 'eventToAdd->setPlayingAudioIndex')
add = put(add, /releaseAudioEventRTS\(\s*audioEvent\s*\)/g, 'audioEvent->Release_Ref()')
// The original reads the handle of an event that is gone.
add = put(add, /m_sound->addAudioEvent\(\s*audioEvent\s*\);/, 'if (!m_sound->addAudioEvent(audioEvent)) { audioEvent->Release_Ref(); return AHSV_NoSound; }')
add = put(add, /if\(\s*audioEvent\s*\)\s*\{\s*return audioEvent->getPlayingHandle\(\);\s*\}/, 'AudioHandle handle = audioEvent->getPlayingHandle(); audioEvent->Release_Ref(); return handle;')
add = put(add, '{', '{\n\tJudgeSayEvent(eventToAdd);')
audio = exchange(audio, 'AudioHandle AudioManager::addAudioEvent', add)
audio = exchange(audio, 'void AudioManager::setVolume', cut(theirs, 'void AudioManager::setVolume'))
audio = exchange(audio, 'void AudioManager::set3DVolumeAdjustment', put(cut(theirs, 'void AudioManager::set3DVolumeAdjustment'), 'has3DSensitiveStreamsPlaying()', 'JudgeHas3DSensitiveStreams()'))
audio = put(audio, 'static const char', 'extern Coord3D JudgeCameraPosition;\nextern Bool JudgeHas3DSensitiveStreams();\nextern void JudgeSayEvent(const AudioEventRTS *event);\nstatic const char')
write(AUDIO, audio)

// GameSounds.cpp: it counts the samples itself
const SOUNDS = 'Core/GameEngine/Source/Common/Audio/GameSounds.cpp'
let sounds = put(read(reference, SOUNDS), 'SoundManager::SoundManager', 'UnsignedInt JudgeNum2D = 0, JudgeNum3D = 0, JudgePlaying2D = 0, JudgePlaying3D = 0;\nSoundManager::SoundManager')
sounds = put(sounds, 'TheAudio->getNumAvailable3DSamples() > 0', 'JudgePlaying3D < JudgeNum3D')
sounds = put(sounds, 'TheAudio->getNumAvailable2DSamples() > 0', 'JudgePlaying2D < JudgeNum2D')
sounds = exchange(sounds, 'void SoundManager::reset', 'void SoundManager::reset()\n{\n\tJudgePlaying2D = 0;\n\tJudgePlaying3D = 0;\n}\n')
sounds = put(sounds, /(Bool SoundManager::addAudioEvent\(DynamicAudioEventRTS \*eventToAdd\)\n\{)/, `$1
	if (JudgeNum2D == 0 && JudgeNum3D == 0) { JudgeNum2D = TheAudio->getNum2DSamples(); JudgeNum3D = TheAudio->getNum3DSamples(); }`)
sounds = put(sounds, 'rts::getObservedOrLocalPlayer()', 'ThePlayerList->getLocalPlayer()')
write(SOUNDS, sounds)

// MilesAudioManager.h and .cpp, as one file that stands beside GeneralsX's drivers
let header = put(modern(read(original, 'GameEngineDevice/Include/MilesAudioDevice/MilesAudioManager.h')), '#include "MSS/MSS.h"', '#include <mss.h>')
header = put(header, 'AudioEventRTS *m_audioEventRTS;', 'RefCountPtr<DynamicAudioEventRTS> m_audioEventRTS;')
header = put(header, /virtual void (next|prev)MusicTrack\( void \);/g, 'virtual AsciiString $1MusicTrack( void );')
header = put(header, 'virtual UnsignedInt getNumStreams( void ) const;', `virtual UnsignedInt getNumStreams( void ) const;
		virtual UnsignedInt getNumAvailable2DSamples() const { return 0; }
		virtual UnsignedInt getNumAvailable3DSamples() const { return 0; }`)
header = put(header, 'void playAudioEvent( AudioEventRTS *event );', 'void playAudioEvent( DynamicAudioEventRTS *event );')
header = put(header, 'HANDLE m_mutex;', '')
header = put(header, /typedef std::hash_map<.*> OpenFilesHash;/, 'typedef InOrder<AsciiString, OpenAudioFile> OpenFilesHash;')

let manager = modern(read(original, 'GameEngineDevice/Source/MilesAudioDevice/MilesAudioManager.cpp'))
manager = put(manager, '#include <dsound.h>', '')
manager = put(manager, '#include "MilesAudioDevice/MilesAudioManager.h"', '')
manager = put(manager, '#include "Common/ScopedMutex.h"', '')
manager = put(manager, 'Lib/Basetype.h', 'Lib/BaseType.h')
manager = put(manager, '"Common/File.h"', '"Common/file.h"')
manager = manager.replaceAll('playing->m_audioEventRTS && ', '').replaceAll('playing->m_audioEventRTS == lowestPriorityEvent', 'playing->m_audioEventRTS.Peek() == lowestPriorityEvent')
manager = put(manager, 'void MilesAudioManager::playAudioEvent( AudioEventRTS *event )', 'void MilesAudioManager::playAudioEvent( DynamicAudioEventRTS *event )')
manager = put(manager, /audio->m_audioEventRTS = event;/g, 'audio->m_audioEventRTS.Assign_Add_Ref(event);')
manager = put(manager, 'aud->m_audioEventRTS = NEW AudioEventRTS("BinkHandle");', 'aud->m_audioEventRTS.Assign_No_Add_Ref(newInstance(DynamicAudioEventRTS)("BinkHandle"));')
manager = put(manager, 'releaseAudioEventRTS(release->m_audioEventRTS);', 'release->m_audioEventRTS.Clear();')
manager = put(manager, /m_sound->notifyOf(2D|3D)Sample(Start|Completion)\(\)/g, 'notifyOf$1Sample$2()')
manager = put(manager, /(getInfoForAudioEvent|getFirst2DSample|getEffectiveVolume|getCurrentPositionFromEvent|canPlayNow|playSample3D|playSample|playStream)\(\s*(aud|playing|looping|req)->(m_audioEventRTS|m_pendingEvent)/g, '$1($2->$3.Peek()')
manager = put(manager, /(req|\(\*ait\))->m_usePendingEvent/g, '($1->m_pendingEvent != nullptr)')
manager = put(manager, /allocateAudioRequest\(\s*\w+\s*\)/g, 'allocateAudioRequest()')
manager = put(manager, 'playAudioEvent(req->m_pendingEvent)', 'playAudioEvent(req->m_pendingEvent.Peek())')
manager = put(manager, /AudioEventRTS \*itEvent = \(\*it\)->m_audioEventRTS;/g, 'AudioEventRTS *itEvent = (*it)->m_audioEventRTS.Peek();')
// The port takes this repair of the reference over: the original compares the handle with an address.
manager = put(manager, 'req->m_handleToInteractOn == audioEvent', 'req->m_pendingEvent != nullptr && req->m_pendingEvent->getPlayingHandle() == audioEvent')
for (const name of ['next', 'prev']) {
  const track = cut(manager, `void MilesAudioManager::${name}MusicTrack`)
  manager = exchange(manager, `void MilesAudioManager::${name}MusicTrack`, `${put(track, 'void MilesAudioManager', 'AsciiString MilesAudioManager').slice(0, -2)}\treturn trackName;\n}\n`)
}
// GeneralsX has a video player also without a screen, and it takes one of the samples.
manager = put(manager, /(void \*MilesAudioManager::getHandleForBink\( void \)\s*\{)/, '$1\n\treturn nullptr;')
manager = put(manager, /success = AIL_open_3D_provider\( (m_provider3D\[providerNdx\]\.id) \) == 0;/g, 'success = providerNdx < m_providerCount && AIL_open_3D_provider( $1 ) == 0;')
manager = put(manager, /\tLPDIRECTSOUND lpDirectSoundInfo;[^]*?(?=\tBool success = FALSE;)/, `	AILLPDIRECTSOUND lpDirectSoundInfo;
	AIL_get_DirectSound_info( nullptr, &lpDirectSoundInfo, nullptr );
	m_selectedSpeakerType = AIL_3D_2_SPEAKER;
	Bool useDolby = FALSE;
`)
// A file handle has 64 bits.
manager = manager.replace(/((?:static )?)(U32|S32|void) AILCALLBACK (streamingFile\w+)\((?:U32|char const \*)(.*)\)/g, (all: string) => all.replace('U32 *file_handle', 'void **file_handle').replace(/\(U32 (file\w+)/, '(void *$1'))
manager = put(manager, '(*file_handle) = (U32) TheFileSystem', '(*file_handle) = TheFileSystem')
manager = put(manager, '((*file_handle) != 0)', '((*file_handle) != nullptr)')
manager = put(manager, 'ScopedMutex mut(m_mutex);', '').replaceAll('ScopedMutex mut(m_mutex);', '')
manager = put(manager, 'm_mutex = CreateMutex(nullptr, FALSE, m_mutexName);', '')
manager = put(manager, 'CloseHandle(m_mutex);', '')
manager = put(manager, /\(UnsignedInt\)\s*\(?(audio->m_stream|sampleCompleted|sample3DCompleted|streamCompleted)\)?/g, '(UnsignedInt)(uintptr_t)($1)')
manager = put(manager, /\((HSAMPLE|H3DSAMPLE|HSTREAM)\) audioCompleted/g, '($1)(uintptr_t) audioCompleted')
manager = put(manager, '\t// Protect the entire openFile function', '\tsayOpenFile(eventToOpenFrom);')
manager = put(manager, '\tchar* buffer = file->readEntireAndClose();', '\tchar* buffer = file->readEntireAndClose();\n\tsetImageSize(fileSize);')
manager = put(manager, '\tlong retVal;', '\tS32 retVal;')

const [before, after] = readFileSync(new URL('miles.cpp', import.meta.url), 'utf8').split('// ---- MilesAudioManager ----\n')
// These switches stand for debug builds.
const release = (header + manager).replaceAll('#if defined(_DEBUG) || defined(_INTERNAL)', '#if 0').replaceAll('#ifdef _INTERNAL', '#if 0')
write('Core/GeneralsX/Drivers/Audio/Source/JudgeMiles.cpp', before + release + after)

// The original's random numbers for sounds draw also when there is only one number to choose from.
const RANDOM = 'Core/GameEngine/Source/Common/RandomValue.cpp'
const random = read(reference, RANDOM)
write(RANDOM, exchange(random, 'Int GetGameAudioRandomValue(', put(cut(random, 'Int GetGameAudioRandomValue('), 'if (lo >= hi)', 'if (hi - lo + 1 == 0)')))

// The sound of money has no volume in GeneralsX, since nobody hears it in the original either. It draws a random number all the same.
const MONEY = 'GeneralsMD/Code/GameEngine/Source/Common/RTS/Money.cpp'
write(MONEY, exchange(read(reference, MONEY), 'void Money::triggerAudioEvent', `void Money::triggerAudioEvent(const AudioEventRTS& audioEvent)
{
	AudioEventRTS event = audioEvent;
	event.setPlayerIndex(m_playerIndex);
	TheAudio->addAudioEvent(&event);
}
`))

// The sound of a promotion: GeneralsX has none for what the player does not see, for the dead and for a unit that is made with a rank.
const OBJECT = 'GeneralsMD/Code/GameEngine/Source/GameLogic/Object/Object.cpp'
const promotion = modern(cut(read(original, 'GameEngine/Source/GameLogic/Object/Object.cpp'), 'void Object::onVeterancyLevelChanged'))
write(OBJECT, exchange(read(reference, OBJECT), 'void Object::onVeterancyLevelChanged', put(promotion, 'pos.add(&m_healthBoxOffset)', 'pos.add(m_healthBoxOffset)')))
for (const [path, call] of [['Create/VeterancyGainCreate.cpp', 'md->m_startingLevel'], ['ObjectCreationList.cpp', 'setVeterancyLevel(v']] as const) {
  const file = `GeneralsMD/Code/GameEngine/Source/GameLogic/Object/${path}`
  write(file, put(read(reference, file), new RegExp(`(${call.replace('(', '\\(')}), (?:false|FALSE)`), '$1'))
}

const DRIVERS = 'Core/GeneralsX/Drivers/Audio/Source/AudioDriverFactory.cpp'
let drivers = put(read(reference, DRIVERS), 'namespace GeneralsX', 'AudioManager *createJudgeAudioManager();\nnamespace GeneralsX')
drivers = put(drivers, '::AudioManager *createAudioManager(Bool dummy, const char *preferredDriver)\n{', `::AudioManager *createAudioManager(Bool dummy, const char *preferredDriver)
{
	if (getenv("GENERALS_SOUND")) return createJudgeAudioManager();`)
write(DRIVERS, drivers)

const CMAKE = 'Core/GeneralsX/Drivers/Audio/CMakeLists.txt'
let cmake = put(read(reference, CMAKE), 'Source/AudioDriverFactory.cpp\n', 'Source/AudioDriverFactory.cpp\n    ${CMAKE_CURRENT_SOURCE_DIR}/Source/JudgeMiles.cpp\n')
cmake = put(cmake, 'Null/Include\n)', 'Null/Include\n    ${CMAKE_SOURCE_DIR}/Dependencies/Miles/mss\n)')
write(CMAKE, cmake)

const REPLAY = 'Core/GameEngine/Source/Common/ReplaySimulation.cpp'
let replay = put(read(reference, REPLAY), /\n(\w+ ReplaySimulation::)/, '\nvoid JudgeSoundFrame();\n$1')
replay = put(replay, '\t\t\t\tTheGameClient->updateHeadless();\n', '\t\t\t\tif (getenv("GENERALS_SOUND")) JudgeSoundFrame();\n\t\t\t\tTheGameClient->updateHeadless();\n')
write(REPLAY, replay)
