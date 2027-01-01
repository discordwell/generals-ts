// The files of a pack in the place of the game's: pictures on buttons and portraits, voices, models (src/browser/cratemodels.ts takes those from here). It happens when a game begins, with the lines ^ of its list, and is taken back behind it.
// Whatever a pack has not, or whatever is of no use, leaves the game's own where it was.

import { AudioControl, AudioEventInfo, AudioType, type CommandButton, type DiskEntry, type DiskFolder, DynamicAudioEventRTS, G, ICoord2D, Image, Looks, mountFolder, ThingTemplateAudioType, type ThingTemplate } from '../engine/all.ts'
import { ofPack, type OwnAddress } from '../browser/cratemodels.ts'
import { isLook, type Look } from './assets.ts'

/** A file of a pack as the engine reads files of its kind: a picture as TGA, with its size, a sound as WAV. What was broken is not here. */
export interface AtHand {
  /** PackMark.sum */
  sum: string
  pictures: ReadonlyMap<string, { width: number; height: number; tga: Uint8Array<ArrayBuffer> }>
  sounds: ReadonlyMap<string, Uint8Array<ArrayBuffer>>
  /** As they are, OGG or MP3: in the menu, and in battle one after the other */
  theme: Uint8Array<ArrayBuffer> | null
  music: readonly Uint8Array<ArrayBuffer>[]
  /** Its words in this player's language, by those of its author */
  words: ReadonlyMap<string, string>
  /** Where the page has each, and how it is moved */
  models: ReadonlyMap<string, OwnAddress>
}

/** The folders of the engine in which it looks for them. No file of the game lies in one of this name. */
const TEXTURES = 'Art\\Textures\\PACK', TRACKS = 'Data\\Audio\\Tracks\\PACK', SOUNDS = 'Data\\Audio\\Sounds\\PACK'
function folderOf(files: ReadonlyMap<string, Uint8Array<ArrayBuffer>>): DiskFolder & { piece(path: string, offset: number, size: number): Blob } {
  return {
    list: (): DiskEntry[] => [...files].map(([name, { length }]) => ({ name, isDirectory: false, size: length, time: 0 })),
    read(path, offset, buffer) {
      const part = files.get(path)!.subarray(offset, offset + buffer.length)
      buffer.set(part)
      return part.length
    },
    piece: (path, offset, size) => new Blob([files.get(path)!.subarray(offset, offset + size)]),
  }
}

let worn: AtHand | null = null
/** What the engine calls the files of the pack: a number for each. Of two packs none has a name of the other's, since it keeps what it has read by its name. */
const nameFor = (at: AtHand, all: Iterable<string>, file: string): string => `${at.sum.slice(0, 12)}-${[...all].indexOf(file)}`

/** The files of the game's music, before any pack was here */
const tracks = new Map<AudioEventInfo, string>()
/** From now on the game's pieces are these, by turns. Their names stay, since scripts ask whether one has come to its end. Without any it is the game's own music again. */
function playInstead(files: readonly string[]): void {
  let count = 0
  for (const info of G.TheAudio!.getAllAudioEvents().values()) if (info?.m_soundType === AudioType.AT_Music) {
    const own = tracks.get(info) ?? info.m_filename
    tracks.set(info, own)
    info.m_filename = files.length > 0 ? files[count++ % files.length]! : own
  }
}

/** From now on whoever begins a game with this pack sees and hears it. Null: none is here. */
export function wear(pack: AtHand | null): void {
  worn = pack
  Looks.title = null
  Looks.words = pack && { sum: pack.sum, texts: pack.words }
  const before = pack ? `PACK\\${pack.sum.slice(0, 12)}-` : '', theme = pack?.theme ? [`${before}theme`] : [], music = pack?.music.map((_, i) => `${before}${i}`) ?? []
  mountFolder(TRACKS, folderOf(new Map(pack ? [...(pack.theme ? [[theme[0]!.slice(5), pack.theme] as const] : []), ...pack.music.map((bytes, i) => [music[i]!.slice(5), bytes] as const)] : [])))
  playInstead(theme)
  Looks.begin = pack && (({ sum }) => {
    if (sum !== pack.sum || music.length === 0) return null
    playInstead(music)
    return () => playInstead(theme)
  })
  Looks.put = pack && (({ name, what, file }, mark) => (mark?.sum !== pack.sum || !isLook(what) ? null : put(pack, name, what, file)))
  mountFolder(TEXTURES, folderOf(new Map(pack ? [...pack.pictures].map(([file, { tga }]) => [`${nameFor(pack, pack.pictures.keys(), file)}.tga`, tga]) : [])))
  mountFolder(SOUNDS, folderOf(new Map(pack ? [...pack.sounds].map(([file, wav]) => [`${nameFor(pack, pack.sounds.keys(), file)}.wav`, wav]) : [])))
}
/** The title picture of its brand, which stands behind what the loading screen says */
export function showTitle(pack: AtHand, file: string): void {
  const image = imageOf(pack, file), picture = pack.pictures.get(file)
  Looks.title = image && picture ? { sum: pack.sum, image, width: picture.width, height: picture.height } : null
}
export const wornNow = (): AtHand | null => worn

/** One of the pack's pictures, for whatever draws images */
export function imageOf(pack: AtHand, file: string): Image | null {
  const picture = pack.pictures.get(file)
  if (!picture) return null
  const image = new Image(), name = `PACK\\${nameFor(pack, pack.pictures.keys(), file)}.tga`
  image.setName(name)
  image.setFilename(name)
  image.setTextureWidth(picture.width)
  image.setTextureHeight(picture.height)
  image.setImageSize(new ICoord2D(picture.width, picture.height))
  return image
}

function put(pack: AtHand, name: string, what: Look, file: string): (() => void) | null {
  const thing = G.TheThingFactory!.findTemplate(name, false)?.friend_getFinalOverride()
  if (!thing) return null
  if (what === 'model') {
    const model = pack.models.get(file), before = ofPack.get(name)
    if (!model) return null
    ofPack.set(name, model)
    return () => void (before === undefined ? ofPack.delete(name) : ofPack.set(name, before))
  }
  if (what === 'picture' || what === 'portrait') {
    const image = imageOf(pack, file)
    return image && (what === 'picture' ? showOnButtons(thing, image) : showWhenChosen(thing, image))
  }
  return pack.sounds.has(file) ? speak(pack, thing, what, file) : null
}

function showWhenChosen(thing: ThingTemplate, image: Image): () => void {
  const before = thing.m_selectedPortraitImage
  thing.m_selectedPortraitImage = image
  return () => void (thing.m_selectedPortraitImage = before)
}
function showOnButtons(thing: ThingTemplate, image: Image): () => void {
  const before = thing.m_buttonImage, buttons: [CommandButton, Image | null][] = []
  for (let button = G.TheControlBar!.m_commandButtons; button; button = button.friend_getNext()) if (button.getThingTemplate()?.getName() === thing.getName()) buttons.push([button, button.m_buttonImage])
  thing.m_buttonImage = image
  for (const [button] of buttons) button.m_buttonImage = image
  // Who has one of his own for below gets it behind this.
  const back = showWhenChosen(thing, image)
  return () => {
    back()
    thing.m_buttonImage = before
    for (const [button, its] of buttons) button.m_buttonImage = its
  }
}

const T = ThingTemplateAudioType
/** Which of the game's voices it takes the place of. An order that has no word of its own here, as to go into a house, is answered like one to go somewhere. */
const VOICES: Record<Exclude<Look, 'model' | 'picture' | 'portrait' | 'die'>, readonly number[]> = {
  made: [T.TTAUDIO_voiceCreated, T.TTAUDIO_soundCreated],
  select: [T.TTAUDIO_voiceSelect, T.TTAUDIO_voiceGroupSelect, T.TTAUDIO_voiceSelectElite],
  move: [T.TTAUDIO_voiceMove, T.TTAUDIO_voiceEnter, T.TTAUDIO_voiceGarrison, T.TTAUDIO_voiceGuard, T.TTAUDIO_voiceTaskComplete],
  attack: [T.TTAUDIO_voiceAttack, T.TTAUDIO_voiceAttackSpecial, T.TTAUDIO_voiceAttackAir],
}
function speak(pack: AtHand, thing: ThingTemplate, what: Exclude<Look, 'model' | 'picture' | 'portrait'>, file: string): () => void {
  const name = thing.getName(), event = `PACK ${pack.sum.slice(0, 12)} ${name} ${what}`, all = G.TheAudio!.getAllAudioEvents(), sound = `PACK\\${nameFor(pack, pack.sounds.keys(), file)}`
  const known = all.get(event)
  if (known) {
    // One of several, by chance
    known.m_sounds.push(sound)
    return () => void known.m_sounds.splice(known.m_sounds.indexOf(sound), 1)
  }
  const places = what === 'die' ? [] : VOICES[what], audio = thing.m_audioarray.m_audio
  const pattern = all.get(places.map(place => audio[place]?.m_event.getEventName() ?? '').find(old => all.has(old)) ?? 'DefaultSoundEffect')
  const info = new AudioEventInfo()
  if (pattern) info.set(pattern)
  Object.assign(info, { m_audioName: event, m_sounds: [sound], m_soundsMorning: [], m_soundsNight: [], m_soundsEvening: [], m_attackSounds: [], m_decaySounds: [], m_soundType: AudioType.AT_SoundEffect, m_control: (info.m_control | AudioControl.AC_RANDOM) & ~AudioControl.AC_LOOP })
  all.set(event, info)
  const mine = new DynamicAudioEventRTS()
  mine.m_event.setEventName(event)
  G.TheAudio!.getInfoForAudioEvent(mine.m_event)
  const back: (() => void)[] = [() => void all.delete(event)]
  if (what === 'die') {
    Looks.dies.set(name, event)
    back.push(() => void Looks.dies.delete(name))
  }
  const instead = Looks.sounds.get(name) ?? new Map<string, string>()
  Looks.sounds.set(name, instead)
  for (const place of places) {
    const before = audio[place] ?? null, old = before?.m_event.getEventName() ?? ''
    // Of made one is enough.
    if (what === 'made' && place === T.TTAUDIO_soundCreated && old === '') continue
    audio[place] = mine
    if (old !== '') instead.set(old, event)
    back.push(() => {
      audio[place] = before
      instead.delete(old)
    })
  }
  return () => back.reverse().forEach(undo => undo())
}
