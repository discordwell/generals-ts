// The worker in which the whole engine runs, logic and drawing, one frame after the other as in the original.

import './many.ts'
import * as Engine from '../../engine/all.ts'
import {
  Clock, Comfort, D3D8, Elsewhere, D3DLOCKED_RECT, D3DERR_DEVICELOST, D3DERR_DEVICENOTRESET, FARTHEST, G, GENERALS_REGISTRY_PATH, GlobalDataFile, LANPreferences, LANRoomFile, LanGameOptionsMenuUpdate, MAX_SLOTS, MapUtilFile, OptionsMenuFile, PostMessage, ROWS, RTS, SaveFileType, SkirmishGameOptionsMenuUpdate, SkirmishPreferences, Version, WA_ACTIVE,
  WA_INACTIVE, WM_ACTIVATE, WM_ACTIVATEAPP, WM_KILLFOCUS, WM_SETFOCUS, Win32GameEngine, WinMainFile, XferDisk, ZERO_HOUR_REGISTRY_PATH, chooseMap, enterRoom, mountFolder, playGenerals, readAhead,
  GadgetGameMessage, GadgetStaticTextGetText, GadgetStaticTextSetText, type GameWindow, NAMEKEY, readChanges, SkirmishGameOptionsMenuFile, setStringInRegistry, setUnsignedIntInRegistry,
  StartPressed, lookAtPlayer, type Spare, timeOfFrame, signOf, PlayedBy
} from '../../engine/all.ts'
import { startBink } from '../bink.ts'
import { graphicsOf, installDirect3D } from '../d3d8.ts'
import { installRecorder } from '../d3d8record.ts'
import { installRows, removeRows } from '../rows.ts'
import { type Card, type PictureTime, type ToEngine, type ToPainter, WAITING } from '../d3d8tape.ts'
import { startDesktop } from '../desktop.ts'
import { type FilesFolder, filesFolder, type Notes, program, readBefore, readSoFar, Unreadable } from '../disk.ts'
import { startGameLOD } from '../gamelod.ts'
import { collect, collectNow, Garbage } from '../garbage.ts'
import { startGDI } from '../gdi.ts'
import { startInput } from '../input.ts'
import { linkTo } from '../link.ts'
import { hasLittleMemory } from '../littlememory.ts'
import { startMiles } from '../miles.ts'
import { JOURNAL, RunningFile } from '../storage.ts'
import { letWait, letWaitForProgram, playsNow } from '../waits.ts'
import { KeptFiles } from '../stored.ts'
import type { Rest } from '../rest.ts'
import { isUnseen, shownOf, Sparing, TELLS } from '../sparing.ts'
import { Client } from '../../net/client.ts'
import { abreast } from '../../net/abreast.ts'
import { Errands } from '../../net/errands.ts'
import { addressesOf, Ways } from '../../net/either.ts'
import { reached } from '../../net/reach.ts'
import { Looker } from '../../net/looker.ts'
import { couldRun, runnerOf } from '../../net/runs.ts'
import { webSocket } from '../../net/websocket.ts'
import type { StoredFiles } from '../../engine/storedfiles.ts'
import { Partings } from '../../rust/line.ts'
import { processors } from '../../rust/helper.ts'
import { type Built, RustLogic } from '../../rust/logic.ts'
import { GuestMatch } from '../../guest/match.ts'
import type { Asked } from '../../rust/match/asked.ts'
import { Match } from '../../rust/match/match.ts'
import { drawsHere, readsBack } from './candraw.ts'
import { applyComfort, applyLayout } from './comfort.ts'
import { keepFaultLog } from './faultlog.ts'
import { IdleCard } from '../../../tools/idlecard.ts'
import { Replay } from './faultplay.ts'
import { type GameFile, inShort } from './folders.ts'
import { nameOfMod, opened } from './mods.ts'
import { HostSeat } from './hostseat.ts'
import { aside } from './lineaside.ts'
import { packMap, unpackMap } from './ownmap.ts'
import { mountPageMaps } from './pagemaps.ts'
import { pageModels } from './pagemodels.ts'
import { PackSeat } from './packseat.ts'
import type { SaidBefore } from './packwork.ts'
import { type BeginStory, StorySeat } from './story.ts'
import { fetchRecording, sendRecording } from './recording.ts'
import { type Result, toFile } from '../../net/record.ts'
import { FRAMES_PER_SECOND, PASS, SLOTS, type Waiting } from '../../net/protocol.ts'
import { CrewSeat } from './crewseat.ts'
import { LargeSeat } from './largeseat.ts'
import { ManySeats } from './manyseats.ts'
import type { BesideNow } from './out.ts'
import type { People } from './people.ts'
import type { InRoom, Rooms } from './room.ts'
import type { RulesNow } from './rules.ts'
import type { SetNow, SetSaid } from './sets.ts'
import { compile, type Compiled } from '../../packs/compile.ts'
import { differences } from '../../packs/differences.ts'
import { formOf, type Wish } from '../../packs/form.ts'
import { playableSides, sheetOf } from '../../packs/sheet.ts'
import { canStayAwake, neverIdle } from './neveridle.ts'
import { watchPutAway } from './putaway.ts'
import { ORIGINAL, type Settings } from './settings.ts'
import { DRAWS_ITSELF, isWebKit, lackingForRust, leavesOf } from './which.ts'
import { changeSize } from './size.ts'
import { chooseSkirmish, startSkirmish, type Skirmish } from './skirmish.ts'
import { Still } from './still.ts'
import type { Pairing, Ran } from './dice.ts'
import { pairedSkirmish, type Trial, trialSkirmish, watchTrial } from './trial.ts'
import { Stage } from './edit/stage.ts'
import type { ToStage } from './edit/words.ts'
import { picturesOf } from './unitpictures.ts'

export interface Start {
  /** The first game and not Zero Hour. */
  isGenerals?: boolean
  zeroHour: GameFile[]
  generals: GameFile[]
  /** Also with those that have other rules. */
  withMods?: boolean
  /** He wants them, and not all in his room have the same. */
  isPlainRoom?: boolean
  width: number
  height: number
  /** Of the command line, such as -noshellmap. */
  words: string[]
  /** What tests ask for. */
  skirmish?: Skirmish
  /** A battle that shows what this computer bears, in place of the menu. */
  trial?: Trial
  /** One of two matches of the blind trial in place of the menu: blind.ts */
  paired?: Pairing
  /** The editor of maps in place of the menu: edit/stage.ts */
  edit?: boolean
  /** A match of many armies, as the address says: src/rust/match. */
  armies?: Asked | null
  /** The page has the engine that plays the recordings of the program of 2005, and this one hands them over. */
  hasSold?: boolean
  /** The name of such a recording, for that engine. It begins with it, and goes when it is over. */
  recording?: string
  /** As fast as it goes, and not with the clock. */
  fast?: boolean
  /** Stands still before its first frame, as with a window that is put away, and its clock too. judge/pictures.ts goes on by itself. */
  held?: boolean
  /** The files of earlier games on this page that the browser does not keep. */
  unkept?: { path: string; source: Blob }[]
  /** What is not said is as in the original. */
  settings?: Partial<Settings>
  /** Of a test: the graphics card is asked for nothing, and what is left is what our own code costs. */
  isCardIdle?: boolean
  /** Of a test: what is made on the graphics card and given back is counted (tools/cardcount.ts). */
  isCardCounted?: boolean
  /** For an idle one: its name, and how many milliseconds it takes for a picture. By these the page chooses what it gets. */
  cardName?: string
  cardTakes?: number
  /** The way to the worker that draws (picture.ts), if this one does not. */
  painter?: MessagePort
  /** Pictures a second, as in the settings. */
  pictures?: number
  /** Null on a page without a relay. */
  rooms?: Rooms | null
  /** A match that another machine plays and this page only shows: where that is, and his ticket, 32 hexadecimal digits. */
  match?: { addresses: string[]; ticket: string } | undefined
  /** The pack of this page (docs/packs.md), and where it has come from */
  pack?: { address: string; file: Blob; before: SaidBefore } | null
  /** What the last start has read, and each of the last maps (hosted.ts). */
  before?: string[]
  mapsRead?: Record<string, Notes>
}

/** A file that the browser does not keep, so the page does. Without content it need not any longer. */
export interface NotKept {
  name: string
  content: Blob | null
  hasStorage: boolean
  reason: string
}

/** An error that has ended the game. */
export interface Failure {
  message: string
  stack: string
  /** The player's file that could not be read, if it was that. */
  file: string | null
  /** Of a game against others: its number in the room, and how far it had come. */
  at: { game: number; frame: number } | null
}

export interface Times {
  /** The whole start of the engine, and since the start of the page. */
  ready: number
  /** Milliseconds of the last rounds of the engine, and of the logic and the picture in them. */
  frames: number[]
  logic: number[]
  pictures: number[]
}

/** Whether tools/page.ts serves this page to somebody who works on it. */
declare const DEVELOPMENT: boolean
/** The engine in Rust. Null when the page was built without it. */
declare const RUST: Built | null
/** The name of the script of waitsworker.ts. */
declare const WAITS: string

const link = linkTo(self as unknown as Worker)
const times: Times = { ready: 0, frames: [], logic: [], pictures: [] }

/** The engine in Rust, if the page has said that it has the frames (engine.ts). */
const asked = new URLSearchParams(self.location.search)
const hasEyes = asked.has('eyes')
if (hasEyes) Object.assign(self, { Engine, times, Replay, chooseSkirmish, startSkirmish })
/** Without a number as many as are worth it: `threadsForMany` in logic.ts. */
const threads = Number(asked.get('threads')) || null
const rust = RUST && asked.has('rust') ? RustLogic.compile(RUST, threads) : null
/** The engine in TypeScript plays in its place, and nobody has to know. Unless it was asked for in the address: then it is a fault. */
function withoutRust(error: unknown): void {
  if (hasEyes && asked.get('rust') === 'asked') throw error
  console.error('The engine in TypeScript plays, since the one in Rust cannot.', error)
}

/** Behind it the engine is started, runs, or has stopped with an error. */
let engine: Win32GameEngine | null = null
/** A match that another machine plays, and this page only shows. */
let guest: GuestMatch | null = null
/** A match of many armies, for whoever watches it or is one of them. */
let many: Match | null = null
let canvas: OffscreenCanvas
const garbage = new Garbage()
const isInMenu = (): boolean => !G.TheGameLogic?.isInGame() || G.TheGameLogic.isInShellGame()
const kept = new KeptFiles()
/** The card of the worker that draws, if this one does not. */
let cardThere: Card | null = null
const faults = keepFaultLog(link, times.frames, () => cardThere?.name ?? graphicsOf(canvas))
// He hears of it, and nobody else.
Partings.onParting = () => link.send('parted', null)
let journal: RunningFile | null = null

kept.onLost = (name, content, reason) =>
  link.send('not kept', { name, content: content && new Blob([content as Uint8Array<ArrayBuffer>]), hasStorage: kept.storage !== null, reason: String(reason) } satisfies NotKept)

/** The page takes the worker away when it hears that the game has ended, and with it what is not in the storage yet. */
async function settled(): Promise<void> {
  await kept.breakOff()
  if (journal && kept.storage) await journal.discard(kept.storage).catch(console.warn)
}

/** At the end of each picture, also of those that the engine draws while it loads. */
function present(): void {
  // The round of the engine in which a map is loaded takes long, and what stands beside the menu goes before it.
  if (engine && G.TheGameLogic!.isLoadingMap()) tellPage()
  const picture = canvas.transferToImageBitmap()
  link.send('picture', picture, [picture])
}

/** The resolution that the player has once chosen in the options of the game. It counts more than the size of the window. */
function chosenResolution(kept: StoredFiles, isGenerals: boolean): { width: number; height: number } | null {
  const name = kept.keys().find(path => path.endsWith('\\Options.ini') && path.includes('Zero Hour') !== isGenerals)
  const found = name === undefined ? null : /^Resolution = ([0-9]+) ([0-9]+)/m.exec(new TextDecoder().decode(kept.get(name)))
  return found && { width: Number(found[1]), height: Number(found[2]) }
}

/** Waits for the first letter of the worker that draws. Null when it cannot, or has not even begun. */
async function meetPainter(port: MessagePort): Promise<Card | null> {
  const card = new Promise<Card | null>(resolve => {
    linkTo(port).on('card', resolve)
    link.on('no painter', () => resolve(null))
  })
  port.start()
  cardThere = await card
  isDivided = cardThere !== null
  return cardThere
}
/** Whether the worker that draws has pictures enough that nobody has seen yet. */
let isPainterBehind = (): boolean => false
/** Whether the picture shows anything new, where another worker draws it. */
let rest: Rest | null = null
/** So many milliseconds a round waits for the next one while nobody sees the page, and while nothing changes, in a pause or a menu, and nobody touches anything. In a room others may say something. */
const RESTS = 100
const mayRest = (): boolean => !(G.TheNetwork ?? G.TheLAN ?? guest ?? many) && !isUnlimited()
const rests = (): boolean => rest?.isStill === true && mayRest()
/** Somebody has touched mouse or keys, or the page is another one than before. He sees what comes of it in the next round, and that one comes now. */
function touched(wasAway = false): void {
  const wasCalm = wasAway || rests() || rest?.isCalm === true
  rest?.touch(performance.now())
  if (wasCalm && isDivided) ownRound()
}
/** So many milliseconds may still be read ahead until a picture of the game was shown. What is read goes to the worker that draws, and while that one takes it in nobody sees a picture. */
let mayRead = Infinity
let shown = 0
/** Nobody shall see the picture that the engine draws now. */
let isRehearsal = false
/** What the picture shows that is done now. */
function timeOfPicture(): PictureTime {
  const pacer = G.TheFramePacer, isInRoom = G.TheNetwork?.isInGame() ?? false
  return { frame: pacer?.m_ran ?? 0, at: pacer?.m_ranAt ?? 0, step: 1000 / (engine && !isInRoom ? engine.getFramesPerSecondLimit() : 30), beyond: isInRoom ? FARTHEST : 0, heard: round, isAtOnce: !engine || G.TheDisplay!.isMoviePlaying() || G.TheGameLogic!.isLoadingMap(), isRehearsal, isCameraTold: engine !== null && pacer!.movesCamera() }
}

async function start({ isGenerals = false, withMods = false, isPlainRoom = false, width, height, words, skirmish, trial, paired, edit = false, armies = null, hasSold = false, recording, fast, held, isCardIdle, painter, unkept = [], rooms = null, match, before = [], mapsRead = {}, ...given }: Start): Promise<void> {
  const began = performance.now()
  const [{ files: zeroHour, language, mods }, { files: generals, language: ofGenerals, mods: ofFirst }] = await Promise.all([opened(given.zeroHour, withMods), opened(given.generals, withMods)])
  await kept.open()
  for (const { path, source } of unkept) kept.bring(path, new Uint8Array(await source.arrayBuffer()))
  if (trial || paired) Object.assign(kept, { storage: null, onLost: () => {} } satisfies Partial<KeptFiles>) // It leaves nothing behind, and the recording of the player's last game stays.
  XferDisk.files = kept
  journal = kept.storage && await RunningFile.open(kept.storage, kept.tab, JOURNAL).catch(() => null)
  faults.journal(journal)
  OptionsMenuFile.windowSize = { width, height }
  ;({ width, height } = chosenResolution(kept, isGenerals) ?? { width, height })
  startDesktop(link)
  startBink(link)
  if (!DEVELOPMENT) startGameLOD() // A browser of a test draws with the processor, and should show everything.
  Clock.timeGetTime = held ? () => 100000 : () => performance.now() >>> 0
  Clock.QueryPerformanceCounter = () => performance.now()
  Clock.now = () => (held ? new Date(1000) : new Date())
  GlobalDataFile.SHGetSpecialFolderPath = () => 'C:\\Documents'
  if (zeroHour.concat(generals).some(({ source }) => typeof source === 'string')) letWaitForProgram(new URL(WAITS, self.location.href))
  const folder = (game: 'zeroHour' | 'generals', files: GameFile[]): FilesFolder => {
    const own = filesFolder(files, mapsRead[game], notes => link.send('read map', { game, notes }))
    return {
      ...own,
      begin(what) {
        if ((game === 'generals') === isGenerals) {
          collect()
          garbage.made()
        }
        own.begin!(what)
      },
      end() {
        own.end!()
        garbage.made()
      },
    }
  }
  if (isGenerals) {
    playGenerals()
    mountFolder('', folder('generals', generals))
    setStringInRegistry('HKEY_LOCAL_MACHINE', GENERALS_REGISTRY_PATH, 'Language', ofGenerals ?? 'english')
    setUnsignedIntInRegistry('HKEY_LOCAL_MACHINE', GENERALS_REGISTRY_PATH, 'Version', (1 << 16) | 8)
  } else {
    mountFolder('', folder('zeroHour', zeroHour))
    mountFolder('C:\\Generals\\', folder('generals', generals))
    await mountPageMaps()
    setStringInRegistry('HKEY_LOCAL_MACHINE', GENERALS_REGISTRY_PATH, 'InstallPath', 'C:\\Generals\\')
    setStringInRegistry('HKEY_LOCAL_MACHINE', ZERO_HOUR_REGISTRY_PATH, 'Language', language ?? 'english')
    setUnsignedIntInRegistry('HKEY_LOCAL_MACHINE', ZERO_HOUR_REGISTRY_PATH, 'Version', (1 << 16) | 4)
  }
  await Promise.all([startGDI(isGenerals ? generals : zeroHour), readBefore([...zeroHour, ...generals], before)])

  canvas = new OffscreenCanvas(width, height)
  WinMainFile.clientWidth = width
  WinMainFile.clientHeight = height
  if (!isCardIdle && !(await drawsHere())) throw new Error('There is no WebGL 2 in a worker.')
  const card = painter && await meetPainter(painter)
  if (card) {
    const way = linkTo(painter!), ours = await pageModels()
    let drawn = 0
    const recorder = installRecorder({ canvas, desktop: { Width: width, Height: height }, present() {
      if (!engine || !G.TheGameLogic!.isLoadingMap()) return
      tellPage()
      link.send('alive') // The page gets no picture from here, and would take the game for dead.
    } }, card, timeOfPicture, tape => {
      if (tape.time) drawn++
      way.send('tape', tape, [tape.words, ...tape.pieces])
    }, look => way.send('look', look))
    if (card.hasCrate) installRows(recorder, ours)
    rest = recorder.rest
    rest.isShow = isInMenu
    way.on<ToEngine['returned']>('returned', used => recorder.back(used))
    way.on<ToEngine['shown']>('shown', ({ pictures, every }) => {
      shown = pictures
      if (engine && !G.TheGameLogic!.isLoadingMap()) mayRead = STEP / 2
      if (G.TheFramePacer) G.TheFramePacer.m_shownFPS = 1000 / every
    })
    isPainterBehind = () => drawn - shown > WAITING
    let rehearsed = 0, isFirstGame = true
    way.on<ToEngine['rehearsed']>('rehearsed', part => {
      rehearsed = part
      if (part === 1) mayRead = Infinity // Until the others have loaded the map too
    })
    D3D8.Rehearse = draw => {
      const before = drawn
      rehearsed = mayRead = 0
      isRehearsal = true
      try {
        draw()
      } finally {
        isRehearsal = false
      }
      return () => {
        // Now this worker only waits for the card and for the engine in Rust, and half of what the first map has made nobody needs any more: 80 MB less at the highest moment, and the game begins a quarter of a second later. Later games stay
        // below that without it.
        if (isFirstGame && hasLittleMemory) {
          isFirstGame = false
          collectNow()
        }
        // Without a card there is no picture, and behind a hidden page browsers let a worker go on once in a second: the others in a room do not wait for that.
        return drawn === before || quiet * STEP > LONG_UNSEEN ? 1 : rehearsed
      }
    }
    tellErrand = () => way.send('errand', errands.is satisfies ToPainter['errand'])
    tellSpared = () => {
      G.TheFramePacer!.m_isSparing = sparing.now.isFew
      way.send('spared', sparing.now satisfies ToPainter['spared'])
      if (hasEyes) Object.assign(self, { spared: `${sparing.level} of ${sparing.most}` })
    }
    const readers: Parameters<NonNullable<typeof D3D8.ReadScreen>>[0][] = []
    D3D8.ReadScreen = hear => {
      readers.push(hear)
      way.send('read screen')
    }
    way.on<ToEngine['screen']>('screen', ({ width, height, pixels }) => run(() => {
      const picture = new D3DLOCKED_RECT()
      picture.u8 = pixels
      picture.Pitch = 4 * width
      readers.shift()!(picture, width, height)
    }))
    way.on<ToEngine['broken']>('broken', error => run(() => {
      console.error(`${DRAWS_ITSELF}: ${error}`)
      removeRows()
      recorder.cooperative = D3DERR_DEVICENOTRESET
      card.hasCrate = false
    }))
    way.on<ToEngine['lost']>('lost', isLost => {
      recorder.cooperative = isLost ? D3DERR_DEVICELOST : D3DERR_DEVICENOTRESET
      if (!isLost && card.hasCrate) installRows(recorder, ours)
      lost(isLost)
    })
    if (DEVELOPMENT) Object.assign(self, { recorder })
  } else if (isCardIdle) {
    const card = new IdleCard()
    Object.assign(canvas, { getContext: () => card.gl })
    Object.assign(self, { card })
    installDirect3D({ canvas, present: () => card.present(), desktop: { Width: width, Height: height } })
  } else installDirect3D({ canvas, present, lost, desktop: { Width: width, Height: height } })

  startMiles(link)
  let told = 0
  MapUtilFile.onNewMap = (read, all) => {
    if (performance.now() - told < 250) return
    told = performance.now()
    link.send('new maps', { read, all })
  }

  if (rooms) openLines(rooms)
  const names = [...new Set([...mods, ...ofFirst].map(nameOfMod))]
  LANRoomFile.note = isPlainRoom ? `Without your mod, since not everybody here has it: ${inShort(names)}.` : ''
  // 2027-01-01: asked for: in a room a mod stands only when all have the same.
  LANRoomFile.hasMod = withMods && names.length > 0
  if (LANRoomFile.hasMod) {
    LANRoomFile.onOtherFiles = code => {
      LANRoomFile.onOtherFiles = null
      void settled().then(() => link.send('without mods', code))
    }
  }
  LANRoomFile.hasRoomForMany = RUST !== null && lackingForRust() === ''
  LANRoomFile.onFull = () => link.send('full server')
  LANRoomFile.onOtherSize = (code, isForMany) => void settled().then(() => link.send('other size', { code, isForMany }))
  LANRoomFile.onOtherRoom = (code, isForMany) => {
    // The recording of the match that he leaves ends here.
    if (G.TheRecorder?.getMode() === Engine.RecorderModeType.RECORDERMODETYPE_RECORD) G.TheRecorder.stopRecording()
    engine = null
    void settled().then(() => link.send('other room', { code, isForMany }))
  }
  LANRoomFile.onName = (slot, name) => many?.rename(slot, name)
  // A match of many has a list beside the picture here too.
  LANRoomFile.onBegin = game => {
    many?.end()
    many = listBeside(game, ROWS + 1)
  }
  // Without the map behind the menu, which somebody who comes to a room does not see.
  if (rooms?.code) {
    manySeats.hasBattle = !words.includes('-noshellmap')
    words = [...words, '-quickstart']
  }

  // WinMain
  G.TheVersion = new Version()
  G.TheVersion.setVersion(1, isGenerals ? 8 : 4, 0, 0, '', '', '', '')
  applyLayout(settings)
  Comfort.m_sharpTextures = settings.textures === 'sharp'
  applyComfort(settings, isFull)
  Comfort.m_fineRadar = settings.graphics === 'upscaled'
  const starting = new Win32GameEngine()
  G.TheGameEngine = starting
  if (match) {
    guest = GuestMatch.at(match.addresses, match.ticket, runDue, null, aside)
    starting.m_logicElsewhere = guest.logic
    besideMatch(guest)
    // Without the map behind the menu, which he does not see.
    words = [...words, '-quickstart', '-noshellmap']
    if (DEVELOPMENT) {
      Object.assign(self, { guest })
      measure(guest.logic, 'UPDATE', times.logic)
    }
  } else if (RUST && rust) {
    const logic = await RustLogic.load(RUST, isGenerals ? [generals, []] : [zeroHour, generals], threads, names => link.send('missing', names), rust).catch(withoutRust)
    if (logic) {
      starting.m_logicElsewhere = logic
      logic.onUnable = withoutRust
      if (asked.get('rust') !== 'asked') Object.assign(PlayedBy, leavesOf(isGenerals), { leavesRooms: isWebKit() })
      LANRoomFile.strengths = () => (starting.m_logicElsewhere === logic ? logic.strengths() : [])
      if (hasEyes) Object.assign(self, { rust: logic })
      if (hasEyes || trial) measure(logic, 'UPDATE', times.logic)
      isCrowded = processors < logic.threads + 4 // The rules, this worker, the one that draws, and two halves for the page and what the browser does for it
      let ranTo = 0
      logic.onTook = (ruled, told, late) => {
        keep(times.logic, ruled + told)
        many?.took(ruled + told)
        const frame = G.TheGameLogic!.getFrame()
        if (frame < ranTo) (sparing.begin(), tellSpared())
        ranTo = frame
        if (sparing.saw(late, ruled + told, 1000 / engine!.getFramesPerSecondLimit(), performance.now())) tellSpared()
      }
      if (!isCrowded) sparing = new Sparing(TELLS)
      logic.hasMoreToSpare = () => !sparing.isSpent
      logic.onNews = () => { if (isDivided) ownRound() }
      if (paired) logic.most = paired.steps
      rules = logic
    }
  }
  hosts.share = isGenerals ? [generals, []] : [zeroHour, generals]
  const argv = ['generals', '-xres', String(width), '-yres', String(height), ...(skirmish || trial || paired || armies || edit || recording ? ['-noshellmap', '-quickstart'] : []), ...words]
  starting.init_int_char(argv.length, argv)
  faults.watch()
  if (given.pack) await packs.open(new Uint8Array(await given.pack.file.arrayBuffer()), given.pack.address, given.pack.before)
  focus(true)
  if (trial) skirmish = trialSkirmish()
  if (paired) {
    skirmish = pairedSkirmish(paired)
    G.TheMouse!.setPosition(width / 2, height / 2) // Until it is heard of it would lie in the corner, and push the camera off for as long as that takes: another way each time.
  }
  if (hasSold && !recording) Elsewhere.play = name => {
    engine = null
    void settled().then(() => link.send('as sold', name))
  }
  if (skirmish || armies || recording) {
    // As GameEngine::init does for a map on the command line. The film of the maker would hold up the new game, while the logic takes it for begun.
    G.TheWritableGlobalData!.m_playIntro = false
    G.TheWritableGlobalData!.m_afterIntro = true
    starting.update() // The menu comes first, and goes when the game begins.
    if (skirmish) startSkirmish(skirmish)
    else if (recording) playBack(recording)
    else if (starting.m_logicElsewhere) many = Match.begin(armies!, link, starting.m_logicElsewhere as RustLogic)
    else throw new Error('Only the engine in Rust has room for so many, and it is not here.')
  }
  if (rooms?.code) enterRoom(rooms.code)
  if (edit) {
    const played = starting.m_logicElsewhere
    G.TheWritableGlobalData!.m_playIntro = false
    G.TheWritableGlobalData!.m_afterIntro = true
    starting.update() // The menu comes first. The page lies over it until a map is open.
    stage = new Stage(link, kept, { use: isPlayed => void (starting.m_logicElsewhere = isPlayed ? played : null) })
    link.on<ToStage>('edit', words => run(() => stage!.hear(words)))
  }
  WinMainFile.IsIconic = held ?? false
  if ((DEVELOPMENT || trial) && !starting.m_logicElsewhere) measure(G.TheGameLogic!, 'UPDATE', times.logic)
  if (DEVELOPMENT) measure(G.TheDisplay!, 'DRAW', times.pictures)
  engine = starting
  if (paired) {
    watchOver('quit', Infinity)
    afterRound = countSteps()
  }
  if (trial) watchTrial(link, trial, times.logic, run, () => (starting.m_logicElsewhere as RustLogic | null)?.again())
  times.ready = performance.now() - began
  garbage.made()
  link.send('ready', { milliseconds: times.ready, read: readSoFar() })
  isFast = fast ?? false
  applySettings()
  if (isDivided) ownRound()
}

function playBack(recording: string): void {
  if (!G.TheRecorder!.playbackFile(recording)) throw new Error('the recording cannot be opened')
  watchOver('as usual', 1)
}
/** What this engine is here for is over when the player has come back from it to the menu, with so many windows there at most. */
function watchOver(says: string, windows: number): void {
  let hasBegun = false
  isOver = () => {
    const logic = G.TheGameLogic!, isPlaying = logic.isInGame() || logic.isLoadingMap()
    hasBegun ||= isPlaying
    return hasBegun && !isPlaying && G.TheShell!.isShellActive() && G.TheShell!.getScreenCount() <= windows ? says : ''
  }
}
/** Of the engine that is here for one recording or one match: what the page hears when it has nothing more to do, and '' until then. */
let isOver: (() => string) | null = null

/** Of a match of the blind trial: the page hears each second how many frames it has had, and with how many steps. */
function countSteps(): () => void {
  const ran: Ran = { 30: 0, 60: 0 }
  let last = 0
  return () => {
    const logic = G.TheGameLogic!, now = logic.isInGame() && !logic.isInShellGame() ? logic.getFrame() : 0
    ran[rules?.isPlaying && rules.steps === 60 ? 60 : 30] += Math.max(0, now - last)
    if (Math.floor(now / 30) > Math.floor(last / 30)) link.send('ran', ran)
    last = now
  }
}
let afterRound = (): void => {}

/** Of a match of so many at least, which the engine in Rust has. */
function listBeside(game: Engine.GameInfo, least: number): Match | null {
  const slots = Array.from({ length: MAX_SLOTS }, (_, i) => game.getConstSlot(i)!), count = slots.findLastIndex(slot => slot.isOccupied()) + 1, { m_logicElsewhere } = engine!
  return count >= least && m_logicElsewhere instanceof RustLogic ? Match.beside(count, new Map(slots.flatMap((slot, i) => (slot.isHuman() ? [[i, slot.getName()] as const] : []))), link, m_logicElsewhere) : null
}
/** Whoever has lost a small match and watches on has the same: who is left, where most fight, and a camera that goes there by itself. */
link.on('watch fights', () => void (many ??= G.TheLAN?.looksOn() ? listBeside(G.TheLAN.GetMyGame(), 3) : null))

/** With more than eight a match has a list beside the picture, and everybody a number. */
function besideMatch(guest: GuestMatch): void {
  guest.onBegin = (slots, names) => {
    many?.end()
    many = slots > ROWS ? Match.beside(slots, names, link, guest.logic, player => guest.rowOf(player)) : null
  }
  guest.onRename = (slot, name) => many?.rename(slot, name)
}
/** The line of a room runs from here to the relay. */
function openLines(rooms: Rooms): void {
  const { address, token, hasList, loads, fell } = rooms
  errands = new Errands(loads)
  hasMachines = rooms.hasMachines
  asksPass = rooms.asksPass
  hasSecond = rooms.second !== ''
  LANRoomFile.main = rooms.main
  LANRoomFile.pack = packs.ofRoom
  LANRoomFile.packMap = map => packs.packMap(map) ?? packMap(kept, map)
  LANRoomFile.unpackMap = (map, bytes) => unpackMap(kept, map, bytes)
  if (rooms.keepsRecordings) {
    LANRoomFile.recorded = (path, winners) => {
      const { room, setup } = G.TheLAN?.m_lobby ?? {}
      if (room && setup) sendRecording(rooms, `${room.code}/${setup.game}`, kept.soFar(path), winners).catch(console.warn)
    }
    LANRoomFile.recordedByOthers = path => {
      const { room, setup } = G.TheLAN?.m_lobby ?? {}
      if (room && setup) fetchRecording(rooms, `${room.code}/${setup.game}`).then(recording => recording && kept.set(path, recording)).catch(console.warn)
    }
  }
  // A room in the list may be with another process of the relay, whose sign is in front of its code and of its line.
  const lineOf = (code: string): string => (code === '' ? address : address.replace(/\/\w\w\/line$/, `/${code.slice(0, 2)}/line`))
  program.comesBack = () => G.TheLAN !== null
  program.onWait = is => link.send('waits', is)
  if (rooms.canHost) hosts.offer = code => ({ address: lineOf(code).replace(/\/line$/, ''), token, loads })
  const waysTo = (code: string): string[] => addressesOf(lineOf(code), rooms.second, rooms.detour)
  LANRoomFile.enter = (code, name) => new Client({ connect: (ways = new Ways(waysTo(code).map(reached(abreast)))).connect, code, token, name, loads, onFrames: runDue, hasStates: Engine.PlayedBy.engine !== '', fell })
  LANRoomFile.showMatch = ({ match, ticket }, room) => {
    const running = engine!, usual = guest ? guest.before : running.m_logicElsewhere
    guest?.end()
    const own = guest = GuestMatch.at(waysTo(G.TheLAN!.m_lobby.room!.code).map(way => way.replace(/line$/, `play/${match}`)), ticket, runDue, room, aside)
    own.before = usual
    besideMatch(own)
    own.isUnderWay = room.isUnderWay
    own.onStart = () => {
      if (running.m_logicElsewhere === own.logic) return
      if (usual instanceof RustLogic) usual.letsGo()
      running.m_logicElsewhere = own.logic
    }
    if (!room.isUnderWay) own.onStart()
    own.onEnd = () => {
      if (guest !== own) return
      guest = null
      many?.end()
      many = null
      running.m_logicElsewhere = usual
    }
    if (hasEyes) Object.assign(self, { guest: own })
  }
  LANRoomFile.endMatch = () => guest?.end()
  LANRoomFile.look = hasList ? () => new Looker(webSocket(address.replace(/line$/, 'rooms'))) : null
}
/** Of the editor of maps */
let stage: Stage | null = null
const manySeats = new ManySeats(link)
const largeSeat = new LargeSeat(link, work => run(work))
const packs = new PackSeat(link)
/** The campaign of a pack */
const story = new StorySeat(link, kept, name => {
  const rules = engine?.m_logicElsewhere
  return rules instanceof RustLogic && rules.isPlaying ? rules.flag(name) : G.TheScriptEngine!.m_flags.some(flag => flag.name === name && flag.value)
})
const crewSeat = new CrewSeat(link, story)
link.on('with friends', () => run(() => crewSeat.invite()))
packs.onPut = here => story.take(here)
link.on<BeginStory>('begin story', words => run(() => story.begin(words)))
link.on('leave story', () => run(() => story.leave()))
const hosts = new HostSeat()
let hasMachines = false
let asksPass = false
let hasSecond = false
let ways: Ways | null = null
/** So many frames behind the others is worth a bar. */
const BEHIND = 90
let isBehind = false
let hasToldDifference = false
let wasDecided = false
/** What the page has heard of it last. */
let told = ''
function tellRoom(): void {
  const { room, file, progress } = G.TheLAN?.m_lobby ?? {}, delay = guest?.line?.delay ?? G.TheLAN?.m_lobby.delay
  const isPlaying = G.TheLAN?.GetMyGame().isGameInProgress() ?? false
  isBehind = isPlaying && !G.TheLAN!.hasLeft() && progress!.closed - progress!.ran > (isBehind ? BEHIND / 3 : BEHIND)
  const isBeside = room?.main != null
  const now: InRoom = {
    code: room?.main?.code ?? room?.code ?? '', isBeside, isAtSecond: hasSecond && ways?.at === 1, isPlaying, delay: Math.round((delay ?? 0) / 5) * 5,
    watch: room ? room.watch : 0, wait: room?.wait ?? null, players: room?.seats.filter(({ place, kind }) => place < SLOTS && kind === 'player').length ?? 0, isHost: room != null && room.me === room.host, hasPlace: room != null && room.me < SLOTS, notReady: room && !isPlaying ? G.TheLAN!.getNotReady() : [], canEnd: isPlaying && room != null && room.phase !== 'room' && G.TheLAN!.mayRule(),
    isListed: room && !isBeside && LANRoomFile.look ? G.TheLAN!.isListed() : null, isHosted: room && !isBeside && (hasMachines && (!asksPass || room.values.get(PASS) === '1') || couldRun(room) !== null || G.TheLAN!.isHosted()) ? G.TheLAN!.isHosted() : null,
    runs: room ? runnerOf(room) : null, could: room ? couldRun(room) : null,
    isMany: G.TheLAN?.isMany() ?? false, isCrew: G.TheLAN?.isCrew() ?? false, canHaveMany: room != null && !isBeside && !G.TheLAN!.isCrew() && room.me === room.host && room.phase === 'room' && !isPlaying && !RTS.GENERALS && !G.TheLAN!.isMany() && (LANRoomFile.hasRoomForMany || G.TheLAN!.isHosted()),
    isOut: guest?.isOut ?? false, waits: guest?.waits(performance.now()) ?? null, gone: isPlaying && guest ? guest.gone(performance.now()) : isPlaying && room ? G.TheLAN!.getGone() : [], asking: G.TheLAN?.m_lobby.claims ?? [], battle: room?.battle ? { time: timeOfFrame(room.battle.seconds * FRAMES_PER_SECOND), missing: room.battle.people.filter(({ place }) => room.seats[place]?.kind !== 'player').map(({ name }) => name) } : null, isSlow: isPlaying && room !== null && room !== undefined && G.TheLAN!.isSlow(), without: isPlaying ? G.TheLAN!.getWithout() || (isBehind ? 'You are catching up.' : '') : '',
    back: room?.back == null || !G.TheLAN!.mayRule() ? null : timeOfFrame(room.back), isDown: isPlaying && G.TheLAN!.isDown(), canLookOn: isPlaying && G.TheLAN!.canLookOn(), isLate: isPlaying ? Math.max(G.TheLAN!.getLate(), G.TheLAN!.getLeastLate()) : 0, leastLate: isPlaying ? G.TheLAN!.getLeastLate() : 0,
    behind: isBehind ? { have: progress!.ran, all: progress!.closed } : file && !file.bytes ? { have: file.have, all: file.size } : null,
  }
  hosts.look(room && !isBeside ? room.code : '')
  tellBeside(isPlaying)
  tellStream()
  tellResults()
  const isDecided = isPlaying && (G.TheVictoryConditions!.isLocalAlliedVictory() || G.TheVictoryConditions!.isLocalAlliedDefeat())
  if (isDecided && !wasDecided) G.TheRecorder!.recordedSoFar()
  wasDecided = isDecided
  if (!hasToldDifference && G.TheNetwork?.sawCRCMismatch()) link.send('differs')
  hasToldDifference = G.TheNetwork?.sawCRCMismatch() ?? false
  tellPeople()
  manySeats.tell(crewSeat.tell())
  const text = JSON.stringify(now)
  if (text === told) return
  told = text
  link.send('room', now)
}

/** Those that the page has, each another object after a change */
let toldResults: readonly Result[] = []
function tellResults(): void {
  const { results = toldResults } = G.TheLAN?.m_lobby ?? {}
  if (results === toldResults) return
  for (const result of results) if (!toldResults.includes(result)) link.send('result', { match: toFile(result), isTakenBack: result.isTakenBack })
  toldResults = results
}

let toldStream: unknown = null
/** The answer to the letter 'stream' */
function tellStream(): void {
  const { streamWindow: stream = null } = G.TheLAN?.m_lobby ?? {}
  if (stream !== toldStream && stream) link.send('stream', stream)
  toldStream = stream
}

let toldBeside = 'null'
/** Of matches beside this one, for whoever is out of it, and of the first room for whoever is in one of them. */
function tellBeside(isPlaying: boolean): void {
  const lan = G.TheLAN, room = lan?.getRoom() // Null until the menu is there, though the relay has answered.
  const now: BesideNow | null = room ? { out: isPlaying ? lan!.getOut() : null, beside: lan!.getBeside(), offers: lan!.getOffers(), latecomers: PlayedBy.engine !== '' || lan!.isHosted() ? lan!.letsLatecomersPlay() : null, isHost: room.me === room.host, isPlaying, starts: isPlaying || room.main || lan!.isMany() ? null : lan!.startTime() } : null, text = JSON.stringify(now)
  if (text !== toldBeside) link.send('beside', now)
  toldBeside = text
}
link.on('go beside', () => G.TheLAN?.RequestAside())
link.on('go back', () => G.TheLAN?.RequestReturn())
link.on<number | null>('take army', slot => G.TheLAN?.RequestArmy(slot))
link.on<boolean>('latecomers', are => G.TheLAN?.RequestLatecomers(are))
link.on<boolean>('besides', are => G.TheLAN?.RequestBesides(are))
link.on<Spare>('spare', level => G.TheLAN?.RequestSpare(level))

let toldPeople: [room: unknown, muted: unknown, looksOn: boolean] = [null, null, false]
/** With 64 they are some thousand bytes, so they go over only when the relay has said something new. */
function tellPeople(): void {
  const { room = null, muted = null } = G.TheLAN?.m_lobby ?? {}, looksOn = G.TheLAN?.looksOn() ?? false
  if (room === toldPeople[0] && muted === toldPeople[1] && looksOn === toldPeople[2]) return
  toldPeople = [room, muted, looksOn]
  link.send('people', room && muted && {
    me: room.seats.find(({ place }) => place === room.me)?.id ?? 0, mayRule: G.TheLAN!.mayRule(), isLocked: room.isLocked, hearsNobody: muted.isAll, looksOn, besides: room.main ? null : room.beside ?? 'none',
    all: room.seats.filter(({ kind }) => kind === 'player').map(({ id, place, name, isHere, isBeside, delay, isOut }) => ({
      id, place, name, isGone: !isHere, delay: Math.round(delay / 10) * 10, isMuted: muted.ids.includes(id), isHost: place === room.host, isBeside, hasArmy: room.phase !== 'room' && place < SLOTS && !isOut,
    })),
  } satisfies People)
}

link.on<{ id: number; is: boolean }>('mute', ({ id, is }) => G.TheLAN?.RequestMute(id, is))
link.on<number>('hide name', id => G.TheLAN?.RequestHideName(id))
link.on<{ id: number; isForGood: boolean }>('remove', ({ id, isForGood }) => G.TheLAN?.RequestRemoval(id, isForGood))
link.on<boolean>('lock', isLocked => G.TheLAN?.RequestLock(isLocked))
link.on<number>('stream', late => G.TheLAN?.RequestStream(late))
link.on('renew', () => G.TheLAN?.RequestRenewal())
link.on('back', () => G.TheLAN?.RequestGoBack())
link.on('end', () => G.TheLAN?.RequestEnd())
link.on('start without', () => StartPressed(true))
link.on<{ id: number; is: boolean }>('answer', ({ id, is }) => G.TheLAN?.RequestAnswer(id, is))
link.on('save battle', () => G.TheLAN?.RequestSave())
link.on<Uint8Array>('open battle', bytes => G.TheLAN?.RequestBattle(bytes))
link.on('no battle', () => G.TheLAN?.RequestNoBattle())
LANRoomFile.onBattle = (bytes, seconds) => link.send('battle', { bytes, seconds })
link.on<number>('make host', id => G.TheLAN?.RequestHost(id))
link.on<number>('look on', seconds => G.TheLAN?.RequestLookOn(seconds))
link.on<number>('look at', place => run(() => lookAtPlayer(place)))
link.on<number>('without', slot => guest?.line ? guest.line.goOnWithout(slot) : G.TheLAN?.RequestGoOnWithout(slot))
link.on<number | null>('watch', seconds => G.TheLAN?.RequestWatchDelay(seconds))
link.on<Waiting | null>('wait', wait => G.TheLAN?.RequestWaiting(wait))
link.on<boolean>('online', isListed => G.TheLAN?.RequestListing(isListed))
link.on<boolean>('anti-maphack', is => G.TheLAN?.RequestAntiMaphack(is))

/** What the player has chosen beside the game's options. It can change while the game runs. */
let settings = ORIGINAL
/** Whether another worker draws, and the pictures between too. */
let isDivided = false
/** Whether the page fills the screen. */
let isFull = false
function applySettings(): void {
  applyComfort(settings, isFull)
  Comfort.m_fineRadar = settings.graphics === 'upscaled'
  G.TheFramePacer!.m_between = settings.pictures > 30 && !isFast && !isDivided
  G.TheFramePacer!.m_isElsewhere = isDivided && !isFast
  if (settings.endFilms) G.TheWritableGlobalData!.m_allowExitOutOfMovies = true // Else only the films behind it.
}
link.on<{ settings: Settings; isFull: boolean }>('settings', now => {
  ;({ settings, isFull } = now)
  if (engine) {
    applySettings()
    wanted ??= { width: G.TheDisplay!.getWidth(), height: G.TheDisplay!.getHeight() }
  }
  focus(hasFocus)
})

function tellPage(): void {
  showRules()
  tellRoom()
  tellAwake()
}

/** While a game runs the screen does not go dark, also when nobody touches the mouse. */
let isAwake = false
function tellAwake(): void {
  const now = G.TheGameLogic!.isInGame() && !G.TheGameLogic!.isInShellGame() && !G.TheGameLogic!.isGamePaused()
  if (now !== isAwake) link.send('awake', (isAwake = now))
}

/** The menu that is open and chooses the rules of its game: the page has the box for them. */
let rulesNow: RulesNow | null = null
/** What the balance set of that game makes different, looked at once for each set. */
let looked: { list: string; set: SetNow | null } = { list: '', set: null }
function setOf(list: string): SetNow | null {
  if (list !== looked.list) {
    const { name, version, text } = readChanges(list) ?? { name: '', version: '', text: '' }
    looked = { list, set: list === '' ? null : { name, version, sign: signOf(list).slice(0, 8), what: differences(list), text } }
  }
  return looked.set
}
function showRules(): void {
  const menu = G.TheShell!.isShellActive() ? G.TheShell!.top()?.m_update : null
  const game = menu === SkirmishGameOptionsMenuUpdate ? G.TheSkirmishGameInfo : menu === LanGameOptionsMenuUpdate && !G.TheLAN?.isCrew() ? G.TheLAN?.GetMyGame() : null // A mission has its own.
  // Among many somebody takes another army all the time, and each time all of the map would be read anew.
  if (game) chooseMap(game.getMap(), G.TheLAN?.isMany() ? null : game)
  packs.look(game ?? null)
  largeSeat.tell(menu === SkirmishGameOptionsMenuUpdate && !RTS.GENERALS ? G.TheSkirmishGameInfo : null)
  story.look()
  const now = game ? { rules: game.getRules(), proRules: game.getProRules(), reach: game.getReach(), set: setOf(game.getBalance()), isMine: game.amIHost(), isFixed: G.TheLAN?.areRulesFixed() ?? null, isGenerals: RTS.GENERALS } : null
  if (JSON.stringify(now) === JSON.stringify(rulesNow)) return
  rulesNow = now
  titleMenu(menu === LanGameOptionsMenuUpdate ? 'LanGameOptionsMenu' : 'SkirmishGameOptionsMenu', game ? readChanges(game.getBalance()) : null)
  link.send('rules', rulesNow)
}
/** The menu whose name is that of a pack now, and what the game calls it */
let titled: { title: GameWindow; usual: string } | null = null
function titleMenu(menu: string, changes: ReturnType<typeof readChanges>): void {
  const title = G.TheWindowManager!.winGetWindowFromId(null, NAMEKEY(`${menu}.wnd:StaticTextTitle`))
  if (!title) return
  const usual = titled?.title === title ? titled.usual : GadgetStaticTextGetText(title)
  titled = { title, usual }
  GadgetStaticTextSetText(title, changes?.pack ? changes.name : usual)
}
link.on<Pick<RulesNow, 'rules' | 'proRules' | 'reach'>>('rules', ({ rules, proRules, reach }) => {
  if (!rulesNow?.isMine) return
  if (!G.TheLAN) {
    G.TheSkirmishGameInfo!.setRules(rules)
    G.TheSkirmishGameInfo!.setProRules(proRules)
    G.TheSkirmishGameInfo!.setReach(reach)
    new SkirmishPreferences().write()
    return
  }
  G.TheLAN.RequestGameSetting('rules', rules)
  G.TheLAN.RequestGameSetting('pro', proRules)
  G.TheLAN.RequestGameSetting('reach', reach)
  const pref = new LANPreferences()
  pref.setRules(rules)
  pref.setProRules(proRules)
  pref.setReach(reach)
  pref.write()
})
/** The text that was read last. The form beside it asks for the same one. */
let written: { text: string; compiled: Compiled } | null = null
const compiledOf = (text: string): Compiled => (written?.text === text ? written : written = { text, compiled: compile(text) }).compiled
/** A balance set that somebody has written here, to be looked at or to be taken. */
link.on<{ text: string; isTaken: boolean; isTest: boolean }>('set', ({ text, isTaken, isTest }) => {
  // It is looked at by doing it and taking it back, and with it would go what the game has that began while somebody was writing.
  if (!rulesNow) return
  const { list, pro, name, version, mistakes, notes } = compiledOf(text), isFine = mistakes.length === 0
  link.send('set', { mistakes, notes, isTaken, set: isFine && list !== '' ? { name, version, sign: signOf(list).slice(0, 8), what: differences(list), text } : null, pro } satisfies SetSaid)
  if (!isTaken || !isFine || !rulesNow?.isMine) return
  if (G.TheLAN) {
    G.TheLAN.RequestGameSetting('pro', pro)
    G.TheLAN.RequestBalance(list)
  } else {
    G.TheSkirmishGameInfo!.setProRules(pro)
    G.TheSkirmishGameInfo!.setBalance(list)
    // As if its button had been pressed
    const { buttonStart } = SkirmishGameOptionsMenuFile
    if (isTest && buttonStart) G.TheWindowManager!.winSendSystemMsg(buttonStart.winGetOwner(), GadgetGameMessage.GBM_SELECTED, buttonStart, 0)
  }
})
/** Back to none */
link.on('no set', () => (G.TheLAN ? G.TheLAN.RequestBalance('') : G.TheSkirmishGameInfo?.setBalance('')))
/** The file to begin with for a side, and which sides there are */
link.on<string | null>('sheet', side => link.send('sheet', side === null ? { sides: playableSides() } : { side, text: sheetOf(side) }))
/** The same text as a form shows it */
link.on<{ id: number; text: string; wish: Wish }>('form', ({ id, text, wish }) => {
  if (rulesNow) link.send('form', { id, form: formOf(text, compiledOf(text), wish) })
})
link.on<string[]>('unit pictures', names => void picturesOf(names).then(all => link.send('unit pictures', all, [...all.values()])))
link.on('fix rules', () => G.TheLAN?.FixRules())

/** So many times are kept, of the last ten seconds and more. */
const KEPT = 600
const keep = (list: number[], time: number): void => {
  if (list.push(time) > KEPT) list.shift()
}
function measure<K extends string>(object: Record<K, () => void>, name: K, list: number[]): void {
  const run = object[name].bind(object)
  object[name] = () => {
    const begun = performance.now()
    run()
    keep(list, performance.now() - begun)
  }
}

/** Without a graphics card the game stands still: nobody would see what happens. */
let hasCard = true
function lost(isLost: boolean): void {
  hasCard = !isLost
  link.send('card', hasCard)
}
/** The browser may never give the card back to this page. */
link.on<string>('save now', name => void G.TheGameState!.saveGame('', name, SaveFileType.SAVE_FILE_TYPE_NORMAL))
/** Always the same file. In a room the others play on, and the page comes back to them by itself. */
const putAway = watchPutAway(() => run(() => {
  const logic = G.TheGameLogic!
  if (stage || !logic.isInGame() || logic.isInShellGame() || logic.isLoadingMap() || logic.isInReplayGame() || Engine.isAmongOthers() || G.TheScriptEngine!.isGameEnding()) return
  G.TheGameState!.saveGame('hidden.sav', new Date().toLocaleString(), SaveFileType.SAVE_FILE_TYPE_NORMAL)
}))
link.on('put away', putAway.stop)

let isFast = false
/** When the round began: the engine has heard the player then. */
let round = 0
let due = 0
let last = 0

/** Whether GameEngine::execute runs one frame after the other without a wait. */
function isUnlimited(): boolean {
  const TheGlobalData = G.TheWritableGlobalData!
  return isFast || !TheGlobalData.m_useFpsLimit || G.TheTacticalView!.getTimeMultiplier() > 1 ||
    // always allow this cheatkey if we're in a replaygame.
    (TheGlobalData.m_TiVOFastMode && G.TheGameLogic!.isInReplayGame())
}

/** Milliseconds of the last round */
let lastTook = 0
/** So long from one round to the next while the rules have a clock of their own. Where there are too few processors this thread leaves half of its time to the rules and to who draws. */
const untilNext = (): number => (sparing.level === 0 ? 0 : Math.max(sparing.now.rounds, isCrowded ? Math.min(2 * lastTook, LONGEST_ROUNDS) : 0))
const LONGEST_ROUNDS = 250

/** Whether it is time for the next frame. GameEngine::execute waits for that, a worker may not. */
function isDue(now: number, screenStep: number): boolean {
  if (isUnlimited()) {
    due = now
    return true
  }
  if (isDivided && !G.TheFramePacer!.isCoupled()) {
    due = now
    if (rules?.isFree) return now - last >= (rules.hasNews ? untilNext() - 1 : Math.max(UNSEEN, untilNext()))
    return G.TheNetwork?.isInGame() ? G.TheFramePacer!.isRoundDue(now - last) : now - last > G.TheFramePacer!.getWait(engine!.getFramesPerSecondLimit()) - 0.5
  }
  if (!G.TheFramePacer!.isCoupled()) {
    // Every picture of the screen, or every second, third, so that all stand equally long. So there may be a tenth less than the player has chosen, or up to twice as many.
    const every = Math.max(1, Math.floor(1000 / screenStep / (settings.pictures * 0.9)))
    due = now
    return now - last > (every - 0.5) * screenStep
  }
  // With a picture for each frame, the line of a game over a network says when.
  if (G.TheNetwork?.isInGame()) return G.TheFramePacer!.m_ranSince > 0 || G.TheNetwork.framesDue() > 0 || now - last > 100
  const step = 1000 / engine!.getFramesPerSecondLimit()
  // Two ticks of a screen are not exactly as far from each other as two frames. A frame that comes this much too early is not late in the mean.
  if (now < due - Math.min(4, step / 4)) return false
  due = now > due + 4 * step ? now + step : due + step
  return true
}

/** Says whether there was one to run. */
function frame(now: number, screenStep: number): boolean {
  const running = engine
  if (!running || !hasCard || running.isIconic()) return false
  if (!isDue(now, screenStep)) return false
  G.TheFramePacer!.update((now - last) / 1000, running.getFramesPerSecondLimit())
  G.TheFramePacer!.m_drawsNothing = isPainterBehind()
  last = now
  const begun = performance.now()
  round = begun
  if (wanted && changeSize(wanted.width, wanted.height, settings)) wanted = null
  guest?.update(begun)
  many?.step()
  running.serviceWindowsOS() // Else what the player has done waits for the round behind this one.
  running.update()
  stage?.passed()
  lastTook = performance.now() - begun
  keep(times.frames, lastTook)
  faults.round()
  if (errands.hear(begun, G.TheNetwork?.hasGame() ? G.TheNetwork.getLate() : null)) tellErrand()
  tellPage()
  afterRound()
  if (running.getQuitting()) {
    engine = null
    void settled().then(() => link.send('quit'))
    return true
  }
  const over = isOver?.()
  if (over) {
    engine = null
    void settled().then(() => link.send(over))
  }
  return true
}

/** Between two rounds. */
function run(work: (running: Win32GameEngine) => void): void {
  try {
    if (engine) work(engine)
  } catch (error) {
    failed(error)
  }
}

let waits: ReturnType<typeof setTimeout> | undefined
/** A frame of a game over a network runs when it comes, or when its time is there. More of them at once are for the next picture, so that somebody who has far to go sees how far he is. */
function runDue(): void {
  clearTimeout(waits)
  run(running => {
    if (rules?.isFree) return rules.say() // They know when each of them is due.
    if (!G.TheNetwork?.isInGame() || G.TheNetwork.framesDue() > 2) return
    running.runDue()
    const wait = G.TheNetwork?.getWait() ?? Infinity
    if (wait < UNSEEN) waits = setTimeout(runDue, Math.max(1, wait))
  })
  if (isDivided && G.TheFramePacer!.m_ranSince > 0) ownRound()
}

/** What gives way while the processors have not enough time for all. */
let sparing = new Sparing()
/** Whether there are fewer processors than threads that work. */
let isCrowded = false
let tellSpared = (): void => {}
/** What is fetched beside a match over a line, and how the worker that draws hears of it */
let errands = new Errands(0), tellErrand = (): void => {}
/** The engine in Rust, whose rules may have a thread and a clock of their own. */
let rules: RustLogic | null = null
const again = new MessageChannel()
again.port1.onmessage = () => ownRound()
let nextRound: ReturnType<typeof setTimeout> | undefined
let atOnce = 0
const still = new Still()
/** When another worker draws the engine has a clock of its own: a round begins when it is due, and not with a picture of the screen. */
function ownRound(): void {
  clearTimeout(nextRound)
  run(running => {
    const now = performance.now()
    const isStill = isUnseen(running.isIconic(), quiet * STEP) || !hasCard, pacer = G.TheFramePacer!
    if (isStill) { // Alone the game stands still meanwhile. In a room it goes on: `updateUnseen` below.
      if (!G.TheNetwork?.isInGame()) rules?.rest()
      pacer.forgive()
    }
    if (!isStill && !frame(now, STEP)) {
      many?.step()
      running.moveCamera()
    }
    let isReading = mayRead <= 0
    for (let from = performance.now(); engine && mayRead > 0 && from < now + STEP / 2 && (isReading = readAhead());) {
      mayRead += from - (from = performance.now())
    }
    garbage.look(isReading, isInMenu())
    const stands = still.behind(G.TheGameLogic?.getFrame() ?? -1)
    const turn = rest?.isCalm ? Infinity : now + STEP // Between two frames the camera goes on, if somebody may move it.
    const next = isUnlimited() ? (stands ? now + STEP / 2 : 0) : pacer.isCoupled() ? due : rules?.isFree ? Math.min(turn, last + (rules.hasNews ? untilNext() : Math.max(UNSEEN, untilNext()))) : Math.min(turn, G.TheNetwork?.isInGame() ? last + UNSEEN : last + pacer.getWait(running.getFramesPerSecondLimit()))
    const isResting = rests()
    if (isResting) pacer.forgive()
    const wait = !engine || isStill || isResting ? RESTS : next - performance.now()
    // Rounds that follow each other at once let no timer in: now and then they wait for those.
    if (wait > 1 || ++atOnce % 4 === 0) nextRound = setTimeout(ownRound, Math.max(0, wait))
    else again.port2.postMessage(null)
  })
}

/** A game over a network and its room do not stand still while no pictures are wanted, since the page is hidden or covered. A worker's own clock goes on then. */
const UNSEEN = 100
/** So long a card that is busy may keep a page from asking for its next picture. */
const LONG_UNSEEN = 3000
const STEP = 1000 / 60
let lastUnseen = 0
/** So many times this thread was free and no picture was wanted. Milliseconds would say the same of a machine that is only busy. */
let quiet = 0
/** As long as somebody sees the page nobody has to look sixty times a second whether he does. */
const SELDOM = 3
let looks = 0, looking: ReturnType<typeof setInterval> | undefined
/** From now on once in so many steps. */
function lookEach(steps: number): void {
  if (steps === looks) return
  looks = steps
  clearInterval(looking)
  looking = setInterval(lookWhoSees, steps * STEP)
}
function lookWhoSees(): void {
  const now = performance.now(), isSeen = (quiet += looks) * STEP < UNSEEN && !WinMainFile.IsIconic, inRoom = G.TheNetwork ?? G.TheLAN ?? guest
  lookEach(isSeen || !inRoom ? SELDOM : 1)
  if (isSeen || !engine || !inRoom || (!G.TheNetwork?.isInGame() && now - lastUnseen < UNSEEN)) return
  lastUnseen = now
  run(running => {
    guest?.update(now)
    running.serviceWindowsOS()
    running.updateUnseen()
    faults.round()
  })
}
lookEach(SELDOM)

if (canStayAwake) letWait(new URL(WAITS, self.location.href))
neverIdle(() => engine !== null && G.TheGameLogic?.isInGame() === true && quiet * STEP < 20 * UNSEEN, playsNow) // A slow machine shows few pictures, and that is seen too.

/** Milliseconds of a tick that may be filled with frames when more are due than the screen shows: it comes sixty times a second, and mostly not more often. */
const FILLED = 12
const isHurried = (): boolean => isUnlimited() || (G.TheFramePacer!.isCoupled() && engine!.getFramesPerSecondLimit() > 60)

let hasFocus = false
/** WM_ACTIVATE gives the sound and takes it away. */
let isHeard = false
/** Windows tells of each change once. */
function focus(isActive: boolean, isHidden = WinMainFile.IsIconic): void {
  const mayBeHeard = isActive || (settings.soundBehind && !isHidden)
  const isChanged = isActive !== hasFocus
  const time = Clock.timeGetTime()
  hasFocus = isActive
  if (isChanged) PostMessage(WM_ACTIVATEAPP, isActive ? 1 : 0, 0, time)
  if (mayBeHeard !== isHeard) PostMessage(WM_ACTIVATE, mayBeHeard ? WA_ACTIVE : WA_INACTIVE, 0, time)
  isHeard = mayBeHeard
  if (isChanged) PostMessage(isActive ? WM_SETFOCUS : WM_KILLFOCUS, 0, 0, time)
}

/** An error ends the engine: what is left of the game is of no use. */
function failed(error: unknown): void {
  engine = null
  console.error(error)
  faults.failed()
  const game = G.TheNetwork?.hasGame() ? G.TheLAN?.m_lobby.setup?.game : undefined
  const at = game === undefined ? null : { game, frame: G.TheNetwork!.getLastFrame() }
  const [message, stack] = error instanceof Error ? [error.message, error.stack ?? ''] : [String(error), '']
  void settled().then(() => link.send('failed', { message, stack, file: error instanceof Unreadable ? error.file : null, at } satisfies Failure))
}

if (!readsBack()) link.send('unable', 'texts')
else if (asked.get('eyes') !== 'blind') void drawsHere().then(is => is || link.send('unable', 'pictures'))

startInput(link, () => run(running => running.hearPlayer()), touched)
if (hasEyes) {
  // For tools/play.ts and tools/evening: a question arrives between two frames of the engine.
  link.on<{ id: number; code: string }>('ask', ({ id, code }) => {
    void new Promise(resolve => resolve(new Function(`return (${code})`)())).then(value => link.send('answer', { id, value })).catch((error: unknown) => link.send('answer', { id, error: String(error) }))
  })
}
/** Before a game: what the player adds to the storage. */
link.on<{ path: string; source: Blob }[]>('keep', async files => {
  try {
    await kept.open()
    if (kept.storage === null) throw new Error('The browser keeps no files for this page.')
    const lost: unknown[] = []
    kept.onLost = (_name, _content, reason) => void lost.push(reason)
    for (const { path, source } of files) kept.set(path, new Uint8Array(await source.arrayBuffer()))
    await kept.settled()
    if (lost.length > 0) throw lost[0]
    link.send('kept', null)
  } catch (error) {
    console.warn(error)
    link.send('kept', (error as Error).name)
  }
})
link.on<Start>('start', data => void start(data).catch(failed))
/** The next picture of the screen, by the clock of the page. */
export interface Tick {
  time: number
  /** Milliseconds from one to the next. */
  step: number
}
/** So much farther is the clock of this worker. The ticks come sooner or later, and the one that came soonest says it best. */
let ahead = Infinity
/** Before each picture of the screen. The next comes when this one is answered, so that none are waiting when a frame takes long. */
link.on<Tick>('tick', ({ time, step }) => {
  const wasUnseen = isUnseen(false, quiet * STEP)
  if (!isDivided && wasUnseen) G.TheFramePacer?.forgive()
  quiet = 0
  if (wasUnseen) touched(true)
  sparing.shown = shownOf(step, settings.pictures)
  try {
    const begun = performance.now()
    ahead = Math.min(ahead, begun - time)
    if (!isDivided && frame(time + ahead, step)) while (engine && isHurried() && performance.now() < begun + FILLED && frame(performance.now(), step));
    const until = Math.max(begun + step / 2, performance.now() + 1) // A slow machine has nothing left over, and shall read all the same.
    let isReading = false
    while (engine && !isDivided && (isReading = readAhead()) && performance.now() < until);
    if (!isDivided) garbage.look(isReading, isInMenu())
  } catch (error) {
    failed(error)
  }
  link.send('ticked', engine && G.TheGameLogic!.isInGame() && !G.TheGameLogic!.isInShellGame() ? G.TheGameLogic!.getFrame() : null)
})
link.on<boolean>('focus', isActive => focus(isActive))
/** The size that the picture shall have, until it has it and all is laid out as the settings say. */
let wanted: { width: number; height: number } | null = null
link.on<{ width: number; height: number; lines: number }>('size', size => {
  OptionsMenuFile.windowSize = size
  if (chosenResolution(XferDisk.files, RTS.GENERALS) !== null) return
  Engine.Comfort.m_screenLines = size.lines
  wanted = size
  touched()
})
link.on<boolean>('hidden', isHidden => {
  putAway.hide(isHidden)
  hosts.hide(isHidden)
  if (isHidden && engine) {
    // No tick comes while nobody sees the page. In the C++ update() runs once more before the engine waits, and so the sound falls silent.
    focus(false, true)
    try {
      engine.serviceWindowsOS()
      G.TheAudio!.UPDATE()
    } catch (error) {
      failed(error)
    }
  }
  WinMainFile.IsIconic = isHidden
  if (!isHidden) {
    G.TheFramePacer?.forgive() // What a game alone has not played meanwhile it need not catch up.
    touched(true)
  }
  focus(hasFocus)
})
