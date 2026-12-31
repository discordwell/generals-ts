// The page: the player chooses the folders, and a worker runs the game. This thread shows the worker's pictures and tells it what the player does.

import { attachBink } from '../bink-page.ts'
import { attachDesktop, saveFile } from '../desktop-page.ts'
import { attachInput, type Input } from '../input-page.ts'
import { type Link, linkTo } from '../link.ts'
import { attachMiles, channelsOfMachine } from '../miles-page.ts'
import { CHANNELS, type Layout } from '../speakers.ts'
import { openStorage, takeOver } from '../storage.ts'
import { watchClock, watchScreen } from './clock.ts'
import { engineWorker, graphicsOf, pictureWorker, rememberBorne } from './engine.ts'
import { button, offerLost, type Say, watchFaults } from './fault.ts'
import { filesOfEntry, filesOfHandle, filesOfInput, findGames, type GameFile, type Games, missingLine, playable, replaceGames } from './folders.ts'
import { bindOwnFiles } from './owndialog.ts'
import { hold, unkeptFiles } from './ownfiles.ts'
import { type Remembered, rememberFolders, rememberedFolders } from './remember.ts'
import { codeOfLink, isLinkToGenerals, openRooms, wasInRoom, watchRoom } from './room.ts'
import { watchRules } from './rules.ts'
import { bindBox, bindSettings, ORIGINAL } from './settings.ts'
import type { Canvas } from './picture.ts'
import type { Failure, NotKept, Start, Tick } from './worker.ts'

/** Whether tools/page.ts serves this page to somebody who works on it. */
declare const DEVELOPMENT: boolean

const element = <T extends HTMLElement>(id: string): T => document.querySelector<T>(`#${id}`)!
const canvas = document.querySelector('canvas')!

/** The one line of the start page. */
const say: Say = (words, act) => element('note').replaceChildren(words, act ?? '')

/** What the player has chosen so far. The two games may come one after the other. */
const games: Games = { zeroHour: null, generals: null }
/** The folders in which they lie, as far as the browser gives them again at the next visit. */
let folders: { handle: FileSystemDirectoryHandle; files: GameFile[] }[] = []
/** The folders of the last visit, until they are read. `reading` is null as long as the browser wants a click before it gives them. */
let last: (Remembered & { reading: Promise<void> | null }) | null = null
let canDraw = true

function show(): void {
  const all = last?.offers ?? playable(games)
  // Who opens the link of a room plays the game of that room.
  const isInvited = codeOfLink() !== ''
  const offers = isInvited ? all.filter(game => (game === 'generals') === isLinkToGenerals()) : all
  element('play').hidden = !offers.includes('zeroHour')
  element('first').hidden = !offers.includes('generals')
  element('play').textContent = isInvited ? 'Join' : 'Play Zero Hour'
  element('first').textContent = isInvited ? 'Join' : 'Play Generals'
  const isReady = offers.length > 0
  element('games').hidden = element('row').hidden = !isReady
  element('choose').hidden = isReady
  area.classList.toggle('empty', !isReady)
  for (const button of area.querySelectorAll('button')) button.disabled = !canDraw
  if (!canDraw) say('This browser cannot draw the game: it has no WebGL 2.')
}

const area = element('area')
const own = bindOwnFiles()

async function add(read: Promise<GameFile[]>): Promise<void> {
  area.ariaBusy = 'true'
  try {
    const files = await read
    const found = findGames(files)
    if (found.zeroHour === null && found.generals === null) say((await own.take(files)) || 'No game in that folder.')
    else {
      replaceGames(games, found)
      const missing = missingLine({ zeroHour: found.zeroHour ?? games.zeroHour, generals: found.generals ?? games.generals })
      if (missing !== '' || last === null) say(missing)
    }
  } catch (error) {
    console.warn(error)
    say('Cannot read that folder.')
  }
  area.ariaBusy = 'false'
  if (playable(games).length > 0) last = null
  show()
}

async function addFolders(handles: FileSystemDirectoryHandle[]): Promise<void> {
  const added = Promise.all(handles.map(async handle => ({ handle, files: await filesOfHandle(handle) })))
  await add(added.then(added => added.flatMap(({ files }) => files)))
  const used = new Set([...(games.zeroHour ?? []), ...(games.generals ?? [])].map(({ source }) => source))
  folders = [...folders, ...(await added.catch(() => []))].filter(({ files }) => files.some(({ source }) => used.has(source)))
  if (folders.length > 0) await rememberFolders({ folders: folders.map(({ handle }) => handle), offers: playable(games) }).catch(console.warn)
}

/** Chromium hands out no folder below Program Files, where games lie on Windows. Behind a try that gave nothing comes the older way to choose, which has no such limit, but does not remember the folder. */
let isRefused = false
const folder = element<HTMLInputElement>('folder')
async function choose(): Promise<void> {
  say('')
  if (window.showDirectoryPicker === undefined || isRefused) {
    area.ariaBusy = 'true' // The browser reads the folder before it hands it over.
    return folder.click()
  }
  const handle = await window.showDirectoryPicker({ id: 'game' }).catch(() => null) // It fails when the player chooses nothing.
  if (handle) await addFolders([handle])
  else isRefused = /^Win/.test(navigator.platform)
}
folder.addEventListener('cancel', () => void (area.ariaBusy = 'false'))
folder.addEventListener('change', () => void add(Promise.resolve(filesOfInput(folder.files!))))
element('choose').addEventListener('click', choose)

addEventListener('dragover', event => {
  event.preventDefault()
  area.classList.add('over')
})
addEventListener('dragleave', () => area.classList.remove('over'))
addEventListener('drop', async event => {
  event.preventDefault()
  area.classList.remove('over')
  if (element('start').hidden) return // A game runs.
  say('')
  const items = [...(event.dataTransfer?.items ?? [])].filter(({ kind }) => kind === 'file')
  // Both have to be asked before the first wait, or the browser has forgotten what was dropped.
  const entries = items.map(item => item.webkitGetAsEntry())
  const handles = (await Promise.all(items.map(item => item.getAsFileSystemHandle?.().catch(() => null)))).filter(handle => handle?.kind === 'directory')
  if (handles.length > 0) return addFolders(handles)
  await add(Promise.all(entries.map(entry => (entry ? filesOfEntry(entry) : []))).then(files => files.flat()))
})

async function offerLastFolders(): Promise<void> {
  if (window.showDirectoryPicker === undefined) return // Only Chromium gives a folder again.
  const { folders, offers } = await rememberedFolders()
  if (folders.length === 0) return
  const allowed = await Promise.all(folders.map(async handle => (await handle.queryPermission?.({ mode: 'read' })) === 'granted'))
  last = { folders, offers, reading: null }
  if (allowed.every(Boolean)) last.reading = addFolders(folders).finally(forgetLast)
}
function forgetLast(): void {
  last = null
  show()
}

const dialog = element<HTMLDialogElement>('settings')
// What is done in it is not for the game.
for (const kind of ['keydown', 'mousedown', 'mousemove', 'wheel', 'contextmenu'] as const) dialog.addEventListener(kind, event => event.stopPropagation())
function openSettings(): void {
  element('change').hidden = element('start').hidden // A game that runs stays with its folder.
  const channels = channelsOfMachine()
  for (const option of dialog.querySelector<HTMLSelectElement>('[name=speakers]')!.options) option.hidden = option.disabled = CHANNELS[option.value as Layout] > channels
  dialog.showModal()
}
element('choices').addEventListener('click', openSettings)
element('change').querySelector('button')!.addEventListener('click', () => {
  dialog.close()
  void choose()
})
if (/^Mac/.test(navigator.platform)) for (const key of dialog.querySelectorAll('dd')) key.textContent = key.textContent!.replace('Ctrl', '⌘')
/** Of the game that runs. */
let applySettings = (): void => {}
const chosen = bindSettings(dialog.querySelector('form')!, () => applySettings())

const full = element<HTMLInputElement>('full')
bindBox(full)
full.parentElement!.hidden = !document.fullscreenEnabled // As on an iPhone.
const fillScreen = (): Promise<void> => element('stage').requestFullscreen({ navigationUI: 'hide' })

/** The original draws no smaller picture than 800 by 600. */
function sizeOfPicture(): { width: number; height: number } {
  const { width, height } = element('stage').getBoundingClientRect()
  const scale = Math.max(devicePixelRatio, 800 / width, 600 / height)
  return { width: Math.round(width * scale), height: Math.round(height * scale) }
}

/** The program of the game has megabytes. So it is read while the player still looks at this page. */
function prepare(): { worker: Worker; link: Link; error: Promise<ErrorEvent> } {
  const worker = engineWorker()
  const link = linkTo(worker)
  link.on('unable', () => {
    canDraw = false
    show()
  })
  return { worker, link, error: new Promise(resolve => worker.addEventListener('error', resolve, { once: true })) }
}
let prepared = prepare()

/** From the start page to the game and back. */
function toStage(is: boolean): void {
  element('start').hidden = is
  element('stage').hidden = !is
  element('progress').hidden = false
  if (!is && document.fullscreenElement) void document.exitFullscreen()
}

async function begin(isGenerals: boolean): Promise<void> {
  say('')
  if (last && last.reading === null) {
    // One after the other, and before the full screen, which the browser leaves for its question.
    for (const handle of last.folders) if ((await handle.requestPermission?.({ mode: 'read' }).catch(console.warn)) !== 'granted') return forgetLast()
    last.reading = addFolders(last.folders).finally(forgetLast)
  }
  const reading = last?.reading
  toStage(true)
  // A browser that wants another click for it gets the first one in the game.
  if (full.checked) await fillScreen().catch(() => canvas.addEventListener('click', () => void fillScreen().catch(console.warn), { once: true }))
  await reading
  if (playable(games).includes(isGenerals ? 'generals' : 'zeroHour')) play({ isGenerals, rooms: await openRooms() })
  else toStage(false)
}

function play(more: Partial<Start> = {}): void {
  const { zeroHour, generals } = games
  if (navigator.vendor !== '') void navigator.storage?.persist?.() // Firefox would ask the player, with a box on top of the game: there owndialog.ts offers it.
  toStage(true)
  const progress = element('progress')

  const { worker, link, error } = prepared
  attachDesktop(link)
  // Tools say themselves what they want otherwise than in the original.
  const settings = more.settings ? { ...ORIGINAL, ...(more.pictures && { pictures: more.pictures }), ...more.settings } : chosen
  const start: Start = { zeroHour: zeroHour ?? [], generals: generals!, ...sizeOfPicture(), words: [], unkept: unkeptFiles(), ...more, settings }
  const miles = attachMiles(link, settings.speakers)
  attachBink(link, miles)
  if (DEVELOPMENT) Object.assign(window, { miles })
  let isMenuOpen = false
  const full = button('', () => {
    canvas.focus()
    void (document.fullscreenElement ? document.exitFullscreen() : fillScreen().catch(console.warn))
  })
  full.hidden = !document.fullscreenEnabled
  const links = document.createElement('span')
  links.className = 'links'
  links.append(full, button('Settings', openSettings))
  const faults = watchFaults(link, worker, canvas, start, links, isOpen => {
    isMenuOpen = isOpen
    applySettings()
  })
  // Beside the windows of the game, whose own have no place for it.
  const corner = document.createElement('div')
  corner.className = 'beside'
  for (const kind of ['mousedown', 'wheel'] as const) corner.addEventListener(kind, event => event.stopPropagation())
  canvas.after(corner)
  watchRules(link, canvas, corner)
  const room = watchRoom(link, canvas, corner, start.isGenerals ?? false)
  const screen = canvas.getContext('bitmaprenderer')!
  const clock = watchClock()
  let input: Input | null = null
  let hasEnded = false
  const ended = new AbortController()
  const end = (error: { message: string; details: string } | null): void => {
    hasEnded = true
    applySettings = () => {}
    ended.abort()
    input?.end()
    clock.end()
    corner.remove()
    worker.terminate()
    prepared = prepare()
    miles.close()
    toStage(false)
    room.end()
    show()
    faults.end(error, say)
    if (DEVELOPMENT) Object.assign(window, { failure: error?.details })
  }
  void error.then(event => hasEnded || end({ message: 'The game does not start.', details: event.message ?? '' }))
  const painter = pictureWorker(graphicsOf(settings).most > 0)
  const brush = painter && linkTo(painter)
  let isPainted = true
  brush?.on<string>('failed', message => hasEnded || end({ message: 'The game stopped with an error.', details: message }))
  brush?.on('ticked', () => void (isPainted = true))
  brush?.on('borne', rememberBorne)
  ended.signal.addEventListener('abort', () => painter?.terminate())
  const showPicture = (picture: ImageBitmap): void => {
    progress.hidden = true
    // The player can choose another resolution in the options of the game.
    if (canvas.width !== picture.width || canvas.height !== picture.height) {
      canvas.width = picture.width
      canvas.height = picture.height
      input?.refit()
    }
    screen.transferFromImageBitmap(picture)
    clock.count()
  }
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
    // Mostly it is there again at once.
    isTold = setTimeout(() => faults.show('The graphics card is gone.', button('Save game', () => {
      link.send('save now', new Date().toLocaleString())
      faults.show('Game saved. Reload the page.')
    })), 2000)
  })
  link.on('ready', () => {
    input?.refit()
  })
  link.on('quit', () => end(null))
  link.on<Failure>('failed', ({ message, stack, file }) => end({ message: file === null ? 'The game stopped with an error.' : `Cannot read ${file}.`, details: `${message}\n\n${stack}` }))

  if (DEVELOPMENT) {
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
  let ratio = devicePixelRatio
  const tick = (time: number): void => {
    if (hasEnded) return
    // A window that comes to a screen with finer points keeps its size.
    if (ratio !== devicePixelRatio) resize()
    ratio = devicePixelRatio
    const step = stepOf(time)
    if (isAnswered) {
      isAnswered = false
      link.send('tick', { time, step } satisfies Tick)
    }
    if (brush && isPainted) {
      isPainted = false
      brush.send('tick', { time, step } satisfies Tick)
    }
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
  const resized = new ResizeObserver(resize)
  resized.observe(element('stage'))
  const { signal } = ended
  signal.addEventListener('abort', () => resized.disconnect())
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
    if (document.hasFocus()) link.send('focus', true)
    if (awake && !document.hidden) stayAwake(true) // A hidden page loses it.
  }, { signal })
  addEventListener('beforeunload', event => event.preventDefault(), { signal }) // Or the game would be lost by a slip of the hand.

  canvas.width = start.width
  canvas.height = start.height
  input = attachInput(link, canvas)
  applySettings = () => {
    full.textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen'
    link.send('settings', { settings, isFull: document.fullscreenElement !== null })
    brush?.send('pictures', settings.pictures)
    brush?.send('graphics', graphicsOf(settings))
    input!.holdMouse(settings.holdMouse && !isMenuOpen)
    miles.setSpeakers(settings.speakers)
  }
  applySettings()
  document.addEventListener('fullscreenchange', applySettings, { signal })
  addEventListener('keydown', event => {
    if (event.code !== 'F12' || !settings.moreKeys) return
    event.preventDefault()
    event.stopImmediatePropagation()
    const name = `generals-${new Date().toISOString().slice(0, 19).replace(/[-:]/g, '').replace('T', '-')}.png`
    if (!event.repeat) canvas.toBlob(picture => picture && saveFile(name, picture))
  }, { capture: true, signal })
  if (brush) {
    const { port1, port2 } = new MessageChannel()
    brush.send('canvas', { port: port2, width: start.width, height: start.height, isCardIdle: start.isCardIdle ?? false } satisfies Canvas, [port2])
    link.send('start', { ...start, painter: port1 }, [port1])
  } else link.send('start', start)
  canvas.focus()
}

/** For tools: what they do not say is as in the original. `line` is the address of another relay than the one beside this page, and with `token` another browser is the same player. */
const playAsTold = async ({ line, token, ...start }: Partial<Start> & { line?: string; token?: number[] }): Promise<void> => {
  const rooms = await openRooms()
  play({ rooms: rooms && { ...rooms, ...(line && { address: line }), ...(token && { token: Uint8Array.from(token) }) }, ...start, settings: start.settings ?? {} })
}

for (const isGenerals of [false, true]) {
  element(isGenerals ? 'first' : 'play').addEventListener('click', async () => {
    element('start').inert = true // One click is enough.
    await begin(isGenerals)
    element('start').inert = false
  })
}

/**
 * tools/page.ts can hand the games out of a folder of its machine. The player still presses Play, since a browser lets no page make a sound before the first click.
 * tools/play.ts says behind the # what to begin, and then it begins at once.
 */
async function playFromServer(): Promise<boolean> {
  const list = (await (await fetch('games/index.json')).json()) as { path: string; size: number; time: number }[]
  if (list.length === 0) return false
  replaceGames(games, findGames(list.map(file => ({ ...file, source: new URL(`games/${file.path.split('/').map(encodeURIComponent).join('/')}`, document.baseURI).href }))))
  show()
  if (/^#(\{|%7B)/i.test(location.hash)) {
    const start = JSON.parse(decodeURIComponent(location.hash.slice(1))) as Partial<Start>
    if (playable(games).includes(start.isGenerals ? 'generals' : 'zeroHour')) await playAsTold(start)
  }
  return true
}

Object.assign(window, { isStarted: true })
// Tools begin with it when they have chosen a folder in the way of a player.
if (DEVELOPMENT) Object.assign(window, { play: playAsTold })
if (!DEVELOPMENT || !(await playFromServer())) await offerLastFolders().catch(console.warn)
show()
// Who loads the page again in the middle of a game goes on at once, if the browser gives the folder without a question.
const hasFolder = (): boolean => playable(games).length > 0 || (last !== null && last.reading !== null)
if (wasInRoom() && canDraw && hasFolder()) void begin(isLinkToGenerals())
const storage = await openStorage()
const journal = storage && await takeOver(storage).catch(error => void console.warn('What the last game has left is not taken over.', error))
if (journal) await offerLost(storage, journal, say)
