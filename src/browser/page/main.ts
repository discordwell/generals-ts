// The page: the player chooses the folders, and a worker runs the game. This thread shows the worker's pictures and tells it what the player does.

import { attachBink } from '../bink-page.ts'
import type { Notes } from '../disk.ts'
import { attachDesktop, saveFile } from '../desktop-page.ts'
import { attachInput, type Input } from '../input-page.ts'
import { type Link, linkTo } from '../link.ts'
import { picturesOf } from '../larger.ts'
import { attachMiles, channelsOfMachine } from '../miles-page.ts'
import { CHANNELS, type Layout } from '../speakers.ts'
import { openStorage, takeOver } from '../storage.ts'
import { sayRate, watchClock, watchScreen } from './clock.ts'
import { largerPointers } from './largerpointers.ts'
import { pointerScale } from '../pointerscale.ts'
import { canTakeRust, engineWorker, graphicsOf, hasEyes, hasSold, isBlind, pictureWorker, rememberBorne, soldWorker, threadsForMany } from './engine.ts'
import { button, offerLost, type Say, watchFaults } from './fault.ts'
import { bindBlind } from './blind.ts'
import type { Ran } from './dice.ts'
import { Claim } from './claim.ts'
import { Door } from './entry.ts'
import { Finder } from './find.ts'
import { type Games, inShort, missingLine, ONLY_GENERALS, playable, replaceGames, ROOM_WANTS_ZERO_HOUR } from './folders.ts'
import { isHandheld, onHandheld } from './handheld.ts'
import { bindHelp } from './help.ts'
import { gamesOfHost, hasFoundNone, hasOwnFolder, keepOwnFolder, mapsRead, readLast, rememberMaps, rememberRead } from './hosted.ts'
import { ofBrowser, ofTab } from './kept.ts'
import { bindOwnFiles } from './owndialog.ts'
import { hold, unkeptFiles } from './ownfiles.ts'
import { watchOut } from './out.ts'
import { watchResults } from './results.ts'
import { takePass } from './pass.ts'
import { copyText } from './copytext.ts'
import { codeOfLink, goneTo, hideLink, holdLink, isLinkToGenerals, openRooms, type Rooms, takeLastRoom, takeSeat, wasForMany, wasInRoom, watchRoom } from './room.ts'
import { watchRules } from './rules.ts'
import { keepFull } from './full.ts'
import { foldAway } from './more.ts'
import { NAME, OURS } from '../../name.ts'
import { nameOfMod, opened } from './mods.ts'
import { bindCheck, isCheck } from './ready.ts'
import { damageLine, isPatched, KEPT_ELSEWHERE } from './whole.ts'
import { bindBox, bindSettings, chooseNext, ORIGINAL } from './settings.ts'
import { watchCrewRoom } from './crewroom.ts'
import { watchManyRoom } from './manyroom.ts'
import type { Canvas } from './picture.ts'
import { placesFrom, watchList } from './places.ts'
import type { Trial, Tried } from './trial.ts'
import type { Battle } from './verdicts.ts'
import { matchAsked } from '../../rust/match/asked.ts'
import { watchMatch } from '../../rust/match/list.ts'
import { offerMatch } from '../../rust/match/offer.ts'
import { dropped, OwnPack } from './ownpack.ts'
import { Editor } from './edit/edit.ts'
import { findPack, PackPage, type PackWish, showLogo } from './brand.ts'
import { keepPack } from './packs.ts'
import { showSaid } from './sets.ts'
import { packIn } from '../../packs/address.ts'
import { aboutMissions, chosenEngine, chooseEngine, isWebKit, type Which } from './which.ts'
import type { PackSaid } from './packseat.ts'
import type { Failure, NotKept, Start, Tick } from './worker.ts'
import { hearSound } from './packsound.ts'
import { carryFiles, isTen, playTen } from './ten.ts'
import { SENT, tried } from './edit/drafts.ts'
import { unpackFile } from '../../packs/pack.ts'
import { StoryPage } from './storypage.ts'

/** Whether tools/page.ts serves this page to somebody who works on it. */
declare const DEVELOPMENT: boolean
/** In index.html: ends the motion with which the logo appears. */
declare function standLogo(): void

const element = <T extends HTMLElement>(id: string): T => document.querySelector<T>(`#${id}`)!
const canvas = document.querySelector('canvas')!
/** `?blind`: two matches, and the player says which one felt better */
const isBlindTrial = new URLSearchParams(location.search).has('blind')

const isAtStart = (): boolean => !isCheck && !element('start').hidden && !element('start').inert
/** Of the room of the link. */
takeSeat() // Before the room is asked who can come in.
takePass()
const door = new Door(isAtStart, () => {
  prepareForRoom()
  show()
  write()
})
/** For somebody who was playing in the match there and comes from another computer */
const claim = new Claim(() => write(), () => {
  door.letIn()
  prepareForRoom()
  show()
  write()
  for (const id of ['play', 'first']) if (!element(id).hidden) element(id).focus()
})
/** The game of a pack (docs/packs.md), when the address of the page names one */
let pack: PackPage | null = packOfPage()
const opening = pack?.open(showPack)
function packOfPage(): PackPage | null {
  const words = new URLSearchParams(location.search), address = packIn(words), word = words.get('pack')
  return address !== '' ? new PackPage(address) : word === 'mine' || word === SENT ? ownPack(word === SENT) : null
}
function ownPack(isSent: boolean): OwnPack {
  const own = new OwnPack(() => finder.games, isSent)
  own.onShown = () => {
    packFile = null
    showPack()
  }
  // From the editor: what somebody tries out there
  if (new URLSearchParams(location.search).has('try')) void tried().then(pack => pack && own.take(() => unpackFile(pack.file), pack))
  return own
}
function showPack(): void {
  pack?.show(element('start'))
  show()
  write()
}
let said: [words: string, act: HTMLElement | ''] = ['', '']
/** The one line of the start page. */
const say: Say = (words, act) => {
  said = [words, act ?? '']
  write()
}
/** That nobody gets into the room comes before all else. */
function write(): void {
  const isSilent = said[0] === '' && said[1] === ''
  const note = element('note'), missing = door.isMissing ? [claim.element] : []
  if (claim.isOn && (door.isShut || isSilent)) {
    // What he is writing there stays.
    if (note.firstChild !== claim.element) note.replaceChildren(claim.element)
  } else if (isSilent && door.canGoBack) note.replaceChildren('You were in a room.', button('Go back?', goBack))
  else note.replaceChildren(...(!door.isShut && isSilent && pack?.words.length ? [...pack.words, ...missing] : door.isShut || isSilent ? [door.line, ...missing] : said))
}
function goBack(): void {
  takeLastRoom()
  door.canGoBack = false
  show()
  write()
  const join = element<HTMLButtonElement>(isLinkToGenerals() ? 'first' : 'play')
  if (!join.hidden) join.click() // Else he has to choose his folder first.
}

const own = bindOwnFiles()
const finder = new Finder(element<HTMLInputElement>('folder'), say, files => own.take(files))
const { games } = finder
/** What the program on this machine has found. */
let hosted: Games | null = null
let canDraw = !isBlindTrial || (canTakeRust && !isWebKit()) // There a match may end by itself: which.ts.
/** Why not */
const UNABLE = {
  // A Mac gets its drivers with the system.
  pictures: `This browser cannot draw the game here. Take Chrome${/^Mac/.test(navigator.platform) ? ', or macOS 14 or later' : ' or Edge, and the newest driver of your graphics card'}.`,
  texts: 'This browser hides from a page what it has drawn, and all texts of the game would be noise. Turn off privacy.resistFingerprinting in about:config, or take another browser.',
  steps: 'This browser cannot play this trial. Take the newest Chrome, Edge or Firefox.',
}
let unable: keyof typeof UNABLE = canDraw ? 'pictures' : 'steps'

/** Whether the player wants the mods in his folder that have other rules. Nobody without them can play with him. */
const WITH_MODS = 'mods'
const withMods = (): boolean => ofBrowser.get(WITH_MODS) !== null
/** Names of the mods with other rules in the folder. */
const modsOf = async ({ zeroHour, generals }: Games): Promise<string[]> => [...new Set((await Promise.all([zeroHour, generals].map(files => opened(files ?? [], false)))).flatMap(({ mods }) => mods.map(nameOfMod)))]
/** What there is to say about a copy of which no archive is missing. A folder on a slow disk may take its time, and nobody waits for that. */
async function sayOfCopy(): Promise<void> {
  const { zeroHour, generals } = games
  const isNow = (): boolean => games.zeroHour === zeroHour && games.generals === generals && !element('start').hidden && !finder.isLooking
  const damage = await damageLine(games)
  if (damage) return void (isNow() && say(damage))
  const mods = await modsOf(games)
  if (!isNow()) return
  // The room itself says so too, but to all who sit there, and only when he has loaded the game.
  if (isGuest() && !isLinkToGenerals() && zeroHour && !isPatched(zeroHour)) return say('', document.querySelector<HTMLTemplateElement>('#unpatched')!.content.firstElementChild!.cloneNode(true) as HTMLElement)
  if (mods.length === 0) return
  const tell = (): void => say(`${withMods() ? 'With' : 'Without'} your mod: ${inShort(mods)}.`, button(withMods() ? 'Leave it out' : 'Use it', () => {
    ofBrowser.set(WITH_MODS, withMods() ? null : 'true')
    tell()
  }))
  tell()
}

element('start').classList.toggle('handheld', isHandheld)
/** On a telephone, for the computer. */
const copyLink = button('Copy link', () => void copyText(location.href).then(() => (copyLink.textContent = 'Copied')))
/** By whatever he writes to himself with, where the browser has a window for it. */
const sendLink = 'share' in navigator ? button('Send link', () => void navigator.share({ title: document.title, url: location.href }).catch(() => {})) : copyLink // He may close that window again.

const OPEN_SENT = 'Open the file you were sent'
/** Who opens the link of a room, or of the check before it. */
const isGuest = (): boolean => codeOfLink() !== '' || isCheck
/** `?edit`: the editor of maps and missions */
const isEditor = new URLSearchParams(location.search).has('edit')

function show(): void {
  // Also when the player's own folder is gone, or the browser no longer gives it.
  if (hosted && finder.offers.length === 0) replaceGames(games, hosted)
  const all = finder.offers
  // Who opens the link of a room plays the game of that room.
  const isInvited = isGuest()
  const offers = (isBlindTrial ? all.filter(game => game === 'zeroHour') : isInvited ? all.filter(game => (game === 'generals') === isLinkToGenerals()) : all).filter(game => pack?.isFor(game) ?? true)
  element('play').hidden = !offers.includes('zeroHour')
  element('first').hidden = !offers.includes('generals') || (asking() !== null && offers.includes('zeroHour'))
  element('play').textContent = asking() ? OPEN_SENT : isCheck ? 'Check my computer' : isEditor ? 'Open the editor' : isInvited ? 'Join' : pack?.shelf ? 'Play' : 'Play Zero Hour'
  element('first').textContent = asking() ? OPEN_SENT : isEditor ? 'Editor for Generals' : isInvited ? 'Join' : pack?.shelf && pack.shelf.for !== 'both' ? 'Play' : 'Play Generals'
  const isReady = offers.length > 0
  const hadFocus = element('none').contains(document.activeElement)
  element('games').hidden = !isReady || isBlindTrial
  if (paired) paired.hidden = !isReady || !canDraw
  element('row').hidden = !isReady
  element('none').hidden = isReady
  area.classList.toggle('empty', !isReady)
  if (isReady && hadFocus) element(offers[0] === 'zeroHour' ? 'play' : 'first').focus() // Of whoever has no mouse.
  for (const button of area.querySelectorAll('button')) button.disabled = !canDraw
  for (const id of ['play', 'first']) element<HTMLButtonElement>(id).disabled ||= door.isShut
  if (!canDraw) say(UNABLE[unable])
  else if (isHandheld && !isReady) say(onHandheld(isInvited), sendLink)
  else if (isInvited && !isReady && all.length > 0) say(ROOM_WANTS_ZERO_HOUR) // Whoever can play anything has Generals.
  else if (!isInvited && (isReady || (isBlindTrial && all.length > 0)) && !offers.includes('zeroHour')) say(games.zeroHour ? missingLine(games) : ONLY_GENERALS)
}

const area = element('area')
const paired = isBlindTrial && !isCheck ? bindBlind(area, async (paired, letter) => {
  if (!(await enter(false))) return null
  let ran: Ran | null = null
  ;(prepared ??= prepare()).link.on<Ran>('ran', now => void (ran = now))
  return new Promise(resolve => play({ paired, ...(isBlind && { isCardIdle: true }) }, () => resolve(ran), `Leave ${letter}`))
}) : null
finder.onFound = show
finder.isInvited = () => isGuest() && !isLinkToGenerals()
finder.onWhole = () => void sayOfCopy()
finder.onBusy = isBusy => {
  area.ariaBusy = String(isBusy)
  document.querySelector('#logo')!.classList.toggle('searching', isBusy)
}
element('choose').addEventListener('click', () => void finder.choose())
bindHelp(finder)

addEventListener('dragover', event => {
  event.preventDefault()
  area.classList.add('over')
})
addEventListener('dragleave', () => area.classList.remove('over'))
addEventListener('drop', event => {
  event.preventDefault()
  area.classList.remove('over')
  if (element('start').hidden || !canDraw) return // A game runs, or none can.
  const items = [...(event.dataTransfer?.items ?? [])].filter(({ kind }) => kind === 'file'), own = dropped(items)
  void finder.drop(items, own?.then(own => own !== null))
  void own?.then(own => {
    if (!own) return
    if (!(pack instanceof OwnPack)) {
      pack = ownPack(own.isFile)
      const words = new URLSearchParams(location.search)
      words.set('pack', SENT)
      if (own.isFile && !isGuest() && !isEditor) history.replaceState(history.state, '', `?${words}${location.hash}`) // So it is there again when he comes back.
    }
    return (pack as OwnPack).take(own.source)
  })
})

const dialog = element<HTMLDialogElement>('settings')
// What is done in it is not for the game.
for (const kind of ['keydown', 'mousedown', 'mousemove', 'wheel', 'contextmenu'] as const) dialog.addEventListener(kind, event => event.stopPropagation())
function openSettings(): void {
  // A game that runs stays with its folder and its engine.
  element('change').hidden = element('start').hidden
  element('engine').hidden = element('start').hidden || !canTakeRust || isBlindTrial
  dialog.querySelector('[name=pictures]')!.parentElement!.hidden = isBlindTrial // Both matches have 60 pictures a second.
  const channels = channelsOfMachine()
  for (const option of dialog.querySelector<HTMLSelectElement>('[name=speakers]')!.options) option.hidden = option.disabled = CHANNELS[option.value as Layout] > channels
  dialog.showModal()
  sayRate(dialog, dialog.querySelector<HTMLOptionElement>('[name=pictures] option:last-child')!)
}
element('choices').addEventListener('click', openSettings)
element('change').querySelector('button')!.addEventListener('click', () => {
  dialog.close()
  keepOwnFolder()
  void finder.choose(false)
})
if (/^Mac/.test(navigator.platform)) for (const key of dialog.querySelectorAll('dd')) key.textContent = key.textContent!.replace('Ctrl', '⌘')
/** Of the game that runs. */
let applySettings = (): void => {}
const chosen = bindSettings(dialog.querySelector('form')!, () => applySettings())

const full = element<HTMLInputElement>('full')
bindBox(full)
full.parentElement!.hidden = !document.fullscreenEnabled // As on an iPhone.
const fillScreen = (): Promise<void> => element('stage').requestFullscreen({ navigationUI: 'hide' })

/** So many points a picture keeps: 1440 by 900. */
const LEAST_POINTS = 1440 * 900
/**
 * Along each side the picture has this part of the points of the screen. A card that is too slow for them, with all else left out, gets half as many, and as few as on a small screen in the end: the browser draws the picture as large as the
 * window, and the game lays out its letters and windows as large as before. Until the page is opened anew.
 */
let partOfPoints = 1
/** Whether there were any to spare. */
function takePoints(): boolean {
  const { width, height } = sizeOfPicture()
  if (width * height <= LEAST_POINTS * 1.1) return false
  partOfPoints *= Math.max(Math.SQRT1_2, Math.sqrt(LEAST_POINTS / (width * height)))
  return true
}

/** The original draws no smaller picture than 800 by 600. In one that is higher than 5:4 it would squeeze its windows, so a screen that stands on end has bars above and below. */
function sizeOfPicture(): { width: number; height: number; lines: number } {
  const { width, height: whole } = element('stage').getBoundingClientRect()
  const height = Math.min(whole, width * 0.8)
  const scale = Math.max(devicePixelRatio * partOfPoints, 800 / width, 600 / height)
  return { width: Math.round(width * scale), height: Math.round(height * scale), lines: Math.round(height * devicePixelRatio) }
}

/** The program of the game has megabytes. So it is read while the player still looks at this page. */
/** `isForMany`: for a room of more than eight (src/browser/page/many.ts). */
function prepare(armies?: string, isForMany = false, worker = engineWorker(armies, isForMany)): { worker: Worker; link: Link; error: Promise<ErrorEvent>; isForMany: boolean } {
  const link = linkTo(worker)
  link.on<keyof typeof UNABLE>('unable', why => {
    canDraw = false
    unable = why
    show()
  })
  return { worker, link, error: new Promise(resolve => worker.addEventListener('error', resolve, { once: true })), isForMany }
}
let prepared: ReturnType<typeof prepare> | null = null
/** For a room into which nobody gets nothing is read, nor on a telephone. */
function prepareForRoom(): void {
  if (isHandheld) return
  const isForMany = door.isForMany || wasForMany()
  if (!door.isShut && prepared?.isForMany === isForMany) return
  prepared?.worker.terminate()
  prepared = door.isShut ? null : prepare(undefined, isForMany)
}
if (!door.isAsking) prepareForRoom()

const engines = element('engine').querySelector('select')!
/** Only where Rust plays there is something to say about missions. */
const tellMissions = (): void => { element('missions').textContent = engines.value === 'rust' ? aboutMissions() : '' }
engines.value = chosenEngine()
tellMissions()
engines.addEventListener('change', () => {
  tellMissions()
  chooseEngine(engines.value as Which)
  prepared?.worker.terminate()
  prepared = null
  prepareForRoom()
})

/** From the start page to the game and back. */
function toStage(is: boolean, isGenerals = false): void {
  if (!pack?.shelf) document.title = !is ? NAME : isGenerals ? OURS.generals : OURS.zeroHour
  element('start').hidden = is
  element('stage').hidden = !is
  undress()
  undress = is && pack?.dress(element('stage')) || (() => {})
  if (!is) standLogo() // It would build itself up anew.
  element('progress').hidden = false
  element('progress').textContent = 'Loading'
  if (!is && document.fullscreenElement) void document.exitFullscreen()
}

/** The page waits for a file that somebody was sent. */
const asking = (): OwnPack | null => (pack instanceof OwnPack && pack.isAsking ? pack : null)
/** From the click to the stage, with all that a game needs. False when something is missing. */
async function enter(isGenerals: boolean): Promise<boolean> {
  say('')
  const sent = asking()
  if (sent) return sent.choose(), false
  if (!(await finder.isReady(isGenerals ? 'generals' : 'zeroHour'))) return false // Before the full screen, which the browser leaves for its question.
  toStage(true, isGenerals)
  // A browser that wants another click for it gets the first one in the game.
  if (full.checked) await fillScreen().catch(() => canvas.addEventListener('click', () => void fillScreen().catch(console.warn), { once: true }))
  if (!(await getPack())) {
    toStage(false)
    say(pack!.why || `${pack!.shelf?.name ?? pack!.address} did not come. Press the button once more.`)
    return false
  }
  return true
}
async function begin(isGenerals: boolean, fell: Rooms['fell'] = null): Promise<void> {
  if (await enter(isGenerals)) play({ isGenerals, ...(isEditor ? { edit: true } : { rooms: pack instanceof OwnPack && pack.staysHere ? null : await openRooms(fell) }), ...(isBlind && { isCardIdle: true }) })
}

/** The pack of this page, once it is here */
let packFile: Blob | null = null
let undress = (): void => {}
/** True when there is none to get, or it is here. */
async function getPack(): Promise<boolean> {
  await opening
  if (!pack || (packFile && !(pack instanceof OwnPack))) return true
  const bytes = await pack.get(words => void (element('progress').textContent = words))
  if (bytes) packFile = new Blob([bytes])
  else packFile = null
  return bytes !== null
}

/** When an error has ended his game in a room he goes back there by himself, but not for ever: so many times in so many minutes. */
const FALLS = 3
const FALLS_IN = 10 * 60_000
const AGAIN = 5000
const falls: number[] = []
/** What is said of it beside the error. */
function beginAgain(isGenerals: boolean, fell: Rooms['fell']): string {
  const now = Date.now()
  falls.push(now)
  if (falls.filter(at => now - at < FALLS_IN).length > FALLS) return ''
  setTimeout(() => element('start').hidden || void begin(isGenerals, fell), AGAIN)
  return ` Back in ${AGAIN / 1000} s.`
}

/** Plays the battle of trial.ts, and gives null when the game ends by itself before. */
const battle = (trial: Trial): Promise<Battle | null> => new Promise(resolve => play({ trial }, resolve))
const check = isCheck ? bindCheck(element('note'), {
  games, battle, leave: show,
  isUpscaled: () => chosen.graphics !== 'original',
  useOriginal() {
    const field = dialog.querySelector<HTMLSelectElement>('[name=graphics]')!
    field.value = 'original'
    field.dispatchEvent(new Event('change', { bubbles: true }))
  },
  modsInUse: async () => (withMods() ? modsOf(games) : []),
  leaveModsOut: () => ofBrowser.set(WITH_MODS, null),
}) : null

/** The code of the room in which not all have this player's mod. */
const PLAIN_ROOM = 'without mods'

/** `leave`: of the button that ends this game and stands in its corner, when it has one. */
function play(more: Partial<Start> = {}, tried: (battle: Battle | null) => void = () => {}, leave = ''): void {
  const { zeroHour, generals } = games
  if (navigator.vendor !== '') void navigator.storage?.persist?.() // Firefox would ask the player, with a box on top of the game: there owndialog.ts offers it.
  toStage(true, more.isGenerals)
  const progress = element('progress')

  const { worker, link, error } = prepared ??= prepare(undefined, wasForMany())
  attachDesktop(link)
  // Tools say themselves what they want otherwise than in the original.
  const settings = more.settings ? { ...ORIGINAL, ...(more.pictures && { pictures: more.pictures }), ...more.settings } : chosen
  const isPlainRoom = withMods() && codeOfLink() !== '' && ofTab.get(PLAIN_ROOM) === codeOfLink()
  const start: Start = { zeroHour: zeroHour ?? [], generals: generals!, ...sizeOfPicture(), words: [], withMods: withMods() && !isPlainRoom, isPlainRoom, unkept: unkeptFiles(), hasSold, before: readLast(more.isGenerals), mapsRead: mapsRead(), armies: matchAsked(), ...(pack && packFile && { pack: { address: packIn(new URLSearchParams(location.search)), file: packFile, before: pack.before! } }), ...more, settings }
  const miles = attachMiles(link, settings.speakers)
  attachBink(link, miles)
  if (DEVELOPMENT) Object.assign(window, { miles })
  let isMenuOpen = false
  const ended = new AbortController(), screenful = keepFull(fillScreen, canvas, ended.signal)
  watchMatch(link, element('stage'), ended.signal)
  const full = button('', () => {
    canvas.focus()
    screenful.turn()
    applySettings()
  })
  full.hidden = !document.fullscreenEnabled
  const links = document.createElement('span')
  links.className = 'links'
  links.append(full, button('Settings', openSettings))
  const faults = watchFaults(link, worker, canvas, start, links, isOpen => {
    isMenuOpen = isOpen
    screenful.menu(isOpen)
    applySettings()
  })
  // Beside the windows of the game, whose own have no place for it.
  const corner = document.createElement('div')
  corner.className = 'beside'
  for (const kind of ['mousedown', 'wheel'] as const) corner.addEventListener(kind, event => event.stopPropagation())
  canvas.after(corner)
  const places = placesFrom(link)
  watchList(link, canvas, places, ended.signal)
  watchManyRoom(link, canvas, corner, places, ended.signal)
  watchCrewRoom(link, canvas, corner, ended.signal)
  const fold = foldAway(corner)
  /** In a room that leads back into it. */
  const reload = (): void => {
    ended.abort()
    location.reload()
  }
  const rules = watchRules(link, canvas, corner, fold), room = watchRoom(link, canvas, corner, fold, rules, start.isGenerals ?? false, reload)
  // The lists of the engine are as long as they are from its beginning, so a match of many takes a worker of its own.
  if (canTakeRust && !start.isGenerals) offerMatch(fold, link, places, crossOriginIsolated ? threadsForMany() : 1, asked => {
    end(null, true)
    prepared?.worker.terminate()
    prepared = prepare(String(asked.count))
    play({ armies: asked })
  })
  links.prepend(room.menu)
  watchOut(link, canvas, corner.lastElementChild!, fold.plate, ended.signal)
  watchResults(link, fold.plate, ended.signal)
  const screen = canvas.getContext('bitmaprenderer')!
  const clock = watchClock()
  let input: Input | null = null
  let editor: Editor | null = null
  const story = pack ? new StoryPage(link, canvas) : null
  let hasBegun = false
  let hasEnded = false
  /** `isAgain`: another game begins at once in its place. */
  const end = (error: { message: string; details: string; at?: Failure['at'] } | null, isAgain = false): void => {
    hasEnded = true
    applySettings = () => {}
    ended.abort()
    input?.end()
    editor?.end()
    story?.end()
    clock.end()
    corner.remove()
    worker.terminate()
    prepared = prepare(undefined, error !== null && wasForMany())
    miles.close()
    if (!isAgain) toStage(false)
    const wasInside = room.end(error !== null)
    show()
    const more = wasInside ? beginAgain(start.isGenerals ?? false, error?.at ?? null) : ''
    // A game that does not get beyond its files says more by them than by its error.
    if (error === null) faults.end(null, say)
    else void damageLine({ zeroHour, generals }).then(line => {
      const message = line || error.message
      faults.end({ ...error, message }, (words, act) => say(words === message ? words + more : words, act))
    })
    if (DEVELOPMENT) Object.assign(window, { failure: error?.details })
    tried(null) // Unless it has heard of the whole battle already.
  }
  if (leave !== '') corner.append(Object.assign(button(leave, () => end(null)), { className: 'leave' }))
  void error.then(event => hasEnded || end({ message: hasBegun ? 'The game stopped with an error.' : 'The game does not start. Load the page again, or try another browser.', details: event.message ?? '' }))
  const painter = pictureWorker(graphicsOf(settings).most > 0)
  const brush = painter && linkTo(painter)
  let isPainted = true
  brush?.on<string>('failed', message => hasEnded || end({ message: 'The game stopped with an error.', details: message }))
  brush?.on<number>('ticked', turns => {
    isPainted = true
    wanted = turns
  })
  // While little happens the worker that draws wants a tick in so many turns of the screen alone: to ask for each of them keeps a browser busy, also when nothing is drawn.
  let wanted = 1, sleeps: ReturnType<typeof setTimeout> | undefined
  const wake = (): void => {
    wanted = 1
    if (sleeps === undefined) return
    clearTimeout(sleeps)
    sleeps = undefined
    requestAnimationFrame(tick)
  }
  brush?.on('wake', wake)
  brush?.on('borne', rememberBorne)
  // A tool wants the size that it has asked for. ?spare: for whoever looks at this.
  if (!DEVELOPMENT || new URLSearchParams(location.search).has('spare')) brush?.on('too many points', () => void (!hasEnded && takePoints() && link.send('size', sizeOfPicture())))
  painter?.addEventListener('error', () => link.send('no painter')) // Then the engine draws by itself.
  ended.signal.addEventListener('abort', () => painter?.terminate())
  /** The engine loads something behind the picture that stands there. */
  let isStill = false
  link.on<boolean>('still', is => void (isStill = is))
  const showPicture = (picture: ImageBitmap): void => {
    if (isStill) return picture.close()
    if (!progress.hidden) undress()
    progress.hidden = true
    // The player can choose another resolution in the options of the game.
    if (canvas.width !== picture.width || canvas.height !== picture.height) {
      canvas.width = picture.width
      canvas.height = picture.height
      input?.refit()
    }
    screen.transferFromImageBitmap(picture)
    clock.count()
    pictures++
  }
  let pictures = 0, since = 0
  link.on('trial begins', () => [pictures, since] = [0, performance.now()])
  link.on<Tried>('tried', result => {
    tried({ ...result, pictures: pictures * 1000 / (performance.now() - since) })
    end(null)
  })
  link.on<{ read: number; all: number }>('new maps', ({ read, all }) => void (progress.textContent = `Reading your maps: ${read} of ${all}`))
  link.on('picture', showPicture)
  brush?.on('picture', showPicture)
  link.on<NotKept>('not kept', ({ name, content }) => {
    hold(name, content)
    if (content === null) return
    const leaf = name.slice(name.lastIndexOf('\\') + 1)
    const isSaved = /\.sav$/i.test(leaf)
    if (!isSaved && !/\.rep$/i.test(leaf)) return
    faults.show(`This ${isSaved ? 'saved game' : 'recording'} is gone when you close the page.`, button('Save to disk', () => {
      saveFile(leaf, content)
      faults.show('')
    }))
  })
  let isTold: ReturnType<typeof setTimeout> | undefined
  link.on<boolean>('card', hasCard => {
    clearTimeout(isTold)
    if (hasCard) return faults.show('')
    // Mostly it is there again at once. A room takes him back behind the reload, and has no game to save.
    isTold = setTimeout(() => faults.show('The graphics card is gone.', wasInRoom() ? button('Reload', reload) : button('Save game', () => {
      link.send('save now', new Date().toLocaleString())
      faults.show('Game saved. Reload the page.')
    })), 2000)
  })
  link.on<{ game: string; notes: Notes }>('read map', ({ game, notes }) => rememberMaps(game, notes))
  link.on<{ read: string[] }>('ready', ({ read }) => {
    hasBegun = true
    rememberRead(read, start.isGenerals)
    input?.refit()
    if (start.edit) editor = new Editor(link, canvas, start.isGenerals ?? false, start)
    if (DEVELOPMENT) Object.assign(window, { editor })
  })
  // What this game has asked the engine in Rust for and nobody has written yet. It stands in the corner for whoever works on it, and for a player in the file of a fault alone.
  const missing = document.createElement('p')
  missing.id = 'missing'
  element('stage').append(missing)
  ended.signal.addEventListener('abort', () => missing.remove())
  let known: string[] = []
  link.on<string[]>('missing', names => {
    const isNew = names.some(name => !known.includes(name))
    known = [...names.filter(name => !known.includes(name)), ...known.filter(name => names.includes(name))] // The newest first
    const SHOWN = 5
    const words = known.length === 0 ? '' : `Not there yet: ${known.slice(0, SHOWN).join(', ')}${known.length > SHOWN ? ` and ${known.length - SHOWN} more` : ''}`
    if (hasEyes) missing.textContent = words
    else if (isNew) console.warn(words)
    missing.dataset.all = known.join(', ')
  })
  link.on<{ id: number; sound: Uint8Array<ArrayBuffer> }>('hear', ({ id, sound }) => void hearSound(sound).then(heard => link.send('heard', { id, heard }, heard ? [heard.samples.buffer] : [])))
  link.on<PackSaid>('pack', ({ name, why, said, sum, logo, file, isOwn }) => {
    if (isOwn) showSaid(name, why, said)
    else if (why !== '') faults.show(`${name} cannot be played. ${why}`)
    if (sum && file) void keepPack(sum, file)
    showLogo(name, logo)
    rules.redraw()
    for (const { file, line, text } of said) console.warn(`${name}: ${file}, line ${line}: ${text}`)
  })
  link.on<PackWish>('get pack', async wish => link.send('pack comes', { id: wish.id, file: await findPack(wish, pack, (words, act) => faults.show(words, act)) }))
  link.on('quit', () => end(null))
  link.on('full server', () => faults.show('This server has no room for a new match now.', document.querySelector<HTMLTemplateElement>('#own-server')!.content.firstElementChild!.cloneNode(true) as HTMLElement))
  // The room has become larger or smaller than what the engine was made for. His place there is his as long as he has his token.
  link.on<{ code: string; isForMany: boolean }>('other size', ({ code, isForMany }) => {
    end(null, true)
    prepared?.worker.terminate()
    prepared = prepare(undefined, isForMany)
    play({ ...more, rooms: { ...more.rooms!, code, fell: null } })
  })
  // To a match beside the one of the link, or back from there.
  link.on<{ code: string; isForMany: boolean | null }>('other room', ({ code, isForMany }) => {
    const putBack = holdLink()
    end(null, true)
    putBack()
    goneTo(code)
    prepared?.worker.terminate()
    prepared = prepare(undefined, isForMany ?? wasForMany())
    play({ ...more, rooms: { ...more.rooms!, code, main: code === codeOfLink() ? '' : codeOfLink(), fell: null } })
  })
  // A recording of the program of 2005 plays in an engine that calculates as that one did, and behind it the usual one is here again.
  link.on<string>('as sold', recording => {
    end(null, true)
    prepared?.worker.terminate()
    prepared = prepare(undefined, false, soldWorker())
    play({ ...more, recording, ...(more.rooms && { rooms: { ...more.rooms, code: '', fell: null } }) }) // He has gone out of the room of his link to look at it, and does not come into it again behind it.
    element('progress').textContent = 'The program of 2005 has made this recording. It plays as that program calculated, or it would come to another end.'
  })
  link.on('as usual', () => {
    end(null, true)
    play({ ...more, recording: undefined })
  })
  link.on<string>('without mods', code => {
    ofTab.set(PLAIN_ROOM, code)
    end(null, true)
    play({ ...more, withMods: false, isPlainRoom: true, rooms: { ...more.rooms!, code } })
  })
  link.on<Failure>('failed', ({ message, stack, file, at }) => end({ at, message: file === null ? 'The game stopped with an error.' : `Cannot read ${file}. Is its disk still there? ${KEPT_ELSEWHERE}`, details: `${message}\n\n${stack}` }))

  if (hasEyes) {
    const waiting = new Map<number, (answer: { value?: unknown; error?: string }) => void>()
    link.on<{ id: number; value?: unknown; error?: string }>('answer', answer => waiting.get(answer.id)?.(answer))
    Object.assign(window, {
      ask: (code: string) => new Promise((resolve, reject) => {
        const id = waiting.size
        waiting.set(id, ({ value, error }) => (error === undefined ? resolve(value) : reject(new Error(error))))
        link.send('ask', { id, code })
      }),
    })
  }

  let isAnswered = true
  link.on<number | null>('ticked', frame => {
    isAnswered = true
    clock.show(settings.showClock ? frame : null, room.delay)
  })
  // While somebody pulls at the window it has a new size all the time.
  let isPulled: ReturnType<typeof setTimeout> | undefined
  const resize = (): void => {
    if (!hasEnded) input?.refit()
    clearTimeout(isPulled)
    isPulled = setTimeout(() => {
      if (!hasEnded && element('stage').clientWidth > 0) link.send('size', sizeOfPicture())
    }, 400)
  }
  const stepOf = watchScreen()
  /** From one picture of the screen to the next, and whether some were slept through before this one */
  let step = 1000 / 60, hasSlept = false
  let ratio = devicePixelRatio
  const tick = (time: number): void => {
    if (hasEnded) return
    // A window that comes to a screen with finer points keeps its size.
    if (ratio !== devicePixelRatio) {
      resize()
      brush?.send('graphics', graphicsOf(settings))
    }
    ratio = devicePixelRatio
    if (!hasSlept) step = stepOf(time)
    if (isAnswered) {
      isAnswered = false
      link.send('tick', { time, step } satisfies Tick)
    }
    if (brush && isPainted) {
      isPainted = false
      brush.send('tick', { time, step } satisfies Tick)
    }
    hasSlept = wanted > 1
    if (!hasSlept) return void requestAnimationFrame(tick)
    // A little behind the picture before the one that is meant
    sleeps = setTimeout(() => {
      sleeps = undefined
      requestAnimationFrame(tick)
    }, (wanted - 1) * step + 2)
  }
  requestAnimationFrame(tick)
  const resized = new ResizeObserver(resize)
  resized.observe(element('stage'))
  const { signal } = ended
  signal.addEventListener('abort', () => resized.disconnect())
  for (const touch of ['mousemove', 'mousedown', 'wheel', 'keydown'] as const) addEventListener(touch, wake, { signal, capture: true, passive: true })
  addEventListener('focus', () => link.send('focus', true), { signal })
  addEventListener('blur', () => link.send('focus', false), { signal })
  let awake: Promise<WakeLockSentinel | null> | null = null
  const stayAwake = (now: boolean): void => {
    void awake?.then(lock => lock?.release())
    awake = now && navigator.wakeLock ? navigator.wakeLock.request('screen').catch(() => null) : null // Not on every page, and not with an empty battery.
  }
  link.on<boolean>('awake', stayAwake)
  signal.addEventListener('abort', () => stayAwake(false))
  document.addEventListener('visibilitychange', () => {
    link.send('hidden', document.hidden)
    if ('GestureEvent' in window) miles.hum(document.hidden && wasInRoom()) // Safari
    if (document.hasFocus()) link.send('focus', true)
    if (awake && !document.hidden) stayAwake(true) // A hidden page loses it.
  }, { signal })
  document.addEventListener('freeze', () => link.send('put away'), { signal })
  addEventListener('beforeunload', event => event.preventDefault(), { signal }) // Or the game would be lost by a slip of the hand.

  canvas.width = start.width
  canvas.height = start.height
  input = attachInput(link, canvas, pointerScale(element('stage').clientHeight) * devicePixelRatio > 1 && picturesOf(graphicsOf(settings).most) > 1 ? largerPointers(ended.signal) : null)
  applySettings = () => {
    full.textContent = screenful.isFull ? 'Exit full screen' : 'Full screen'
    const pictures = more.paired ? 60 : settings.pictures // Both matches of the blind trial, whatever he has chosen.
    link.send('settings', { settings: { ...settings, pictures }, isFull: document.fullscreenElement !== null })
    brush?.send('pictures', pictures)
    brush?.send('graphics', graphicsOf(settings))
    input!.holdMouse(settings.holdMouse && !isMenuOpen)
    miles.setSpeakers(settings.speakers)
  }
  applySettings()
  document.addEventListener('fullscreenchange', applySettings, { signal })
  addEventListener('keydown', event => {
    if (event.code !== 'ArrowUp' || !event.shiftKey || !(event.ctrlKey || event.metaKey) || !settings.moreKeys) return
    event.preventDefault()
    event.stopImmediatePropagation()
    if (!event.repeat) chooseNext(dialog.querySelector('form')!, 'bar')
  }, { capture: true, signal })
  addEventListener('keydown', event => {
    if (event.code !== 'F12' || !settings.moreKeys) return
    event.preventDefault()
    event.stopImmediatePropagation()
    const name = `generals-${new Date().toISOString().slice(0, 19).replace(/[-:]/g, '').replace('T', '-')}.png`
    if (!event.repeat) canvas.toBlob(picture => picture && saveFile(name, picture))
  }, { capture: true, signal })
  if (brush) {
    const { port1, port2 } = new MessageChannel()
    brush.send('canvas', { port: port2, width: start.width, height: start.height, isCardIdle: start.isCardIdle ?? false, isCardCounted: start.isCardCounted ?? false, cardName: start.cardName ?? '', cardTakes: start.cardTakes ?? 0 } satisfies Canvas, [port2])
    link.send('start', { ...start, painter: port1 }, [port1])
  } else link.send('start', start)
  canvas.focus()
}

/** For tools: what they do not say is as in the original. `line` is the address of another relay than the one beside this page, and with `token` another browser is the same player. */
const playAsTold = async ({ line, token, ...start }: Partial<Start> & { line?: string; token?: number[] }): Promise<void> => {
  const rooms = await openRooms()
  if (!(await getPack())) throw new Error(`No pack: ${pack!.why}`)
  play({ rooms: rooms && { ...rooms, ...(line && { address: line }), ...(token && { token: Uint8Array.from(token) }) }, ...start, settings: start.settings ?? {} })
}

for (const isGenerals of [false, true]) {
  element(isGenerals ? 'first' : 'play').addEventListener('click', async () => {
    element('start').inert = true // One click is enough.
    if (!isCheck) await begin(isGenerals)
    else if (await finder.isReady('zeroHour')) await check?.start()
    element('start').inert = false
  })
}

/**
 * The program on this machine may have found the games already. The player still presses Play, since a browser lets no page make a sound before the first click.
 * tools/play.ts says behind the # what to begin, and then it begins at once.
 */
async function takeFromHost(): Promise<boolean> {
  if (hosted === null) return false
  replaceGames(games, hosted)
  const missing = missingLine(games, finder.isInvited())
  say(missing)
  show()
  if (missing === '') void sayOfCopy() // Of a game that is not whole only the names of its archives have come.
  if (DEVELOPMENT && isTen) await playTen(playAsTold)
  else if (DEVELOPMENT && /^#(\{|%7B)/i.test(location.hash)) {
    const start = JSON.parse(decodeURIComponent(location.hash.slice(1))) as Partial<Start>
    if (playable(games).includes(start.isGenerals ? 'generals' : 'zeroHour')) await playAsTold(start)
  }
  return playable(games).length > 0
}

hideLink()
Object.assign(window, { isStarted: true })
// Tools begin with it when they have chosen a folder in the way of a player.
if (DEVELOPMENT) Object.assign(window, { play: playAsTold })
if (DEVELOPMENT && isTen) carryFiles()
hosted = await gamesOfHost()
if (hasOwnFolder()) await finder.findLast().catch(console.warn)
if (finder.offers.length === 0 && !(await takeFromHost())) await finder.findLast().catch(console.warn)
if (hasFoundNone && finder.offers.length === 0) say('No game was found on this computer. If it is here all the same, press Find my game and choose its folder.')
show()
// Who loads the page again in the middle of a game goes on at once, if the browser gives the folder without a question.
if (!isCheck && !isBlindTrial && wasInRoom() && canDraw && finder.isAtHand) void begin(isLinkToGenerals())
// So does whoever has asked for a match in the address.
else if (!isCheck && matchAsked() && canDraw && finder.isAtHand && element('stage').hidden) void begin(false)
const storage = await openStorage()
const journal = storage && await takeOver(storage).catch(error => void console.warn('What the last game has left is not taken over.', error))
if (journal) await offerLost(storage, journal, say)
