// The page: the player chooses the folders, and a worker runs the game. This thread shows the worker's pictures and tells it what the player does.

import { attachBink } from '../bink-page.ts'
import { attachDesktop, saveFile } from '../desktop-page.ts'
import { attachInput, type Input } from '../input-page.ts'
import { type Link, linkTo } from '../link.ts'
import { attachMiles } from '../miles-page.ts'
import { openStorage, takeOver } from '../storage.ts'
import { watchClock, watchScreen } from './clock.ts'
import { button, offerLost, watchFaults } from './fault.ts'
import { filesOfEntry, filesOfHandle, filesOfInput, findGames, missingArchives, type GameFile } from './folders.ts'
import { bindOwnFiles } from './owndialog.ts'
import { hold, unkeptFiles } from './ownfiles.ts'
import { rememberFolders, rememberedFolders } from './remember.ts'
import { bindSettings, ORIGINAL } from './settings.ts'
import type { NotKept, Start, Tick } from './worker.ts'

/** Whether tools/page.ts serves this page to somebody who works on it. */
declare const DEVELOPMENT: boolean

const element = <T extends HTMLElement>(id: string): T => document.querySelector<T>(`#${id}`)!
const canvas = document.querySelector('canvas')!
const note = element('note')

/** Everything chosen so far. The two games may come one after the other. */
let files: GameFile[] = []
let folders: FileSystemDirectoryHandle[] = []
let canDraw = true

/** Shows what is there. Says whether the game can start. */
function show(): boolean {
  const found = findGames(files)
  const games = { zeroHour: 'INIZH.big', generals: 'INI.big' } as const
  let isWhole = true
  const isFirstWhole = canDraw && found.generals !== null && missingArchives('generals', found.generals).length === 0
  for (const id of ['first', 'firstFull']) element<HTMLButtonElement>(id).disabled = !isFirstWhole
  for (const game of ['zeroHour', 'generals'] as const) {
    const line = element(game)
    const missing = found[game] === null ? null : missingArchives(game, found[game])
    line.className = missing === null ? (files.length === 0 ? '' : 'bad') : missing.length === 0 ? 'good' : 'bad'
    if (missing === null) {
      if (files.length > 0) line.textContent = `not in what you chose: a folder with ${games[game]} is missing`
      if (game === 'zeroHour' && isFirstWhole) {
        line.className = ''
        line.textContent = 'not in what you chose. Generals, the first game, can be played without it'
      }
    } else line.textContent = missing.length === 0 ? 'complete' : `these files are missing: ${missing.join(', ')}`
    isWhole &&= missing?.length === 0
  }
  isWhole &&= canDraw
  for (const id of ['play', 'full']) element<HTMLButtonElement>(id).disabled = !isWhole
  element('play').className = isWhole ? 'main' : ''
  element('first').className = isFirstWhole && !isWhole ? 'main' : ''
  element('choose').className = isWhole || isFirstWhole || !canDraw ? '' : 'main'
  return isWhole
}

/** A folder that is chosen again replaces what was read of it before. */
async function add(what: string, more: () => Promise<GameFile[]>): Promise<void> {
  note.textContent = what
  try {
    const added = await more()
    const games = findGames(added)
    const { isTaken, words } = games.zeroHour === null && games.generals === null ? await own.take(added) : { isTaken: false, words: '' }
    note.textContent = added.length === 0 ? 'There were no files in it.' : words
    if (isTaken) return
    const paths = new Set(added.map(({ path }) => path))
    files = [...files.filter(({ path }) => !paths.has(path)), ...added]
  } catch (error) {
    note.textContent = `That did not work: ${error instanceof Error ? error.message : error}`
  }
  show()
}

const own = bindOwnFiles()

async function addFolders(handles: FileSystemDirectoryHandle[]): Promise<void> {
  await add('Reading the folder …', async () => (await Promise.all(handles.map(handle => filesOfHandle(handle)))).flat())
  // What was chosen by mistake would be read again at each visit.
  const { zeroHour, generals } = findGames(files)
  const used = new Set([...(zeroHour ?? []), ...(generals ?? [])].map(({ source }) => source))
  folders = [...folders.filter(({ name }) => !handles.some(handle => handle.name === name)), ...handles].filter(({ name }) => files.some(({ path, source }) => path.startsWith(`${name}/`) && used.has(source)))
  await rememberFolders(folders).catch(console.warn)
}

element('choose').addEventListener('click', async () => {
  if (window.showDirectoryPicker === undefined) return element('folder').click()
  const handle = await window.showDirectoryPicker({ id: 'game' }).catch(() => null) // It fails when the player chooses nothing.
  if (handle) await addFolders([handle])
})
element<HTMLInputElement>('folder').addEventListener('change', ({ target }) => void add('Reading the folder …', async () => filesOfInput((target as HTMLInputElement).files!)))

const drop = element('drop')
addEventListener('dragover', event => {
  event.preventDefault()
  drop.classList.add('over')
})
addEventListener('dragleave', () => drop.classList.remove('over'))
addEventListener('drop', async event => {
  event.preventDefault()
  drop.classList.remove('over')
  const items = [...(event.dataTransfer?.items ?? [])].filter(({ kind }) => kind === 'file')
  // Both have to be asked before the first wait, or the browser has forgotten what was dropped.
  const entries = items.map(item => item.webkitGetAsEntry())
  const handles = (await Promise.all(items.map(item => item.getAsFileSystemHandle?.()))).filter(handle => handle?.kind === 'directory')
  if (handles.length > 0) return addFolders(handles)
  await add('Reading what you dropped …', async () => (await Promise.all(entries.map(entry => (entry ? filesOfEntry(entry) : [])))).flat())
})

async function offerLastFolders(): Promise<void> {
  const last = await rememberedFolders().catch(() => [])
  if (last.length === 0) return
  const allowed = await Promise.all(last.map(async handle => (await handle.queryPermission?.({ mode: 'read' })) === 'granted'))
  if (allowed.every(Boolean)) return addFolders(last)
  const again = element('again')
  again.textContent = `Use ${last.map(({ name }) => name).join(' and ')} again`
  again.hidden = false
  again.addEventListener('click', async () => {
    for (const handle of last) if ((await handle.requestPermission?.({ mode: 'read' })) !== 'granted') return void (note.textContent = 'Your browser does not let this page read the folder.')
    again.hidden = true
    await addFolders(last)
  })
}

const dialog = element<HTMLDialogElement>('settings')
// What is done in it is not for the game.
for (const kind of ['keydown', 'mousedown', 'mousemove', 'wheel', 'contextmenu'] as const) dialog.addEventListener(kind, event => event.stopPropagation())
element('choices').addEventListener('click', () => dialog.showModal())
/** Of the game that runs. */
let applySettings = (): void => {}
const chosen = bindSettings(dialog.querySelector('form')!, () => applySettings())

const fillScreen = async (): Promise<void> => void (await element('stage').requestFullscreen({ navigationUI: 'hide' }).catch(console.warn))
if (!document.fullscreenEnabled) for (const id of ['full', 'firstFull']) element(id).hidden = true // As on an iPhone.

/** The original draws no smaller picture than 800 by 600. */
function sizeOfPicture(): { width: number; height: number } {
  const { width, height } = element('stage').getBoundingClientRect()
  const scale = Math.max(devicePixelRatio, 800 / width, 600 / height)
  return { width: Math.round(width * scale), height: Math.round(height * scale) }
}

/** The program of the game has megabytes. So it is read while the player still looks at this page. */
function prepare(): { worker: Worker; link: Link; error: Promise<ErrorEvent> } {
  const worker = new Worker(new URL('worker.js', document.baseURI), { type: 'module' })
  const link = linkTo(worker)
  link.on('unable', () => {
    canDraw = false
    element('unable').hidden = false
    show()
  })
  return { worker, link, error: new Promise(resolve => worker.addEventListener('error', resolve, { once: true })) }
}
let prepared = prepare()

function play(more: Partial<Start> = {}): void {
  const { zeroHour, generals } = findGames(files)
  if (navigator.vendor !== '') void navigator.storage?.persist?.() // Firefox would ask the player, with a box on top of the game: there owndialog.ts offers it.
  element('start').hidden = true
  element('stage').hidden = false
  element('error').hidden = true
  const progress = element('progress')
  progress.hidden = false
  progress.textContent = 'Reading the game …'

  const { worker, link, error } = prepared
  attachDesktop(link)
  const miles = attachMiles(link)
  attachBink(link, miles)
  if (DEVELOPMENT) Object.assign(window, { miles })
  // Tools say themselves what they want otherwise than in the original.
  const settings = more.settings ? { ...ORIGINAL, ...(more.pictures && { pictures: more.pictures }), ...more.settings } : chosen
  const start: Start = { zeroHour: zeroHour ?? [], generals: generals!, ...sizeOfPicture(), words: [], unkept: unkeptFiles(), ...more, settings }
  let isMenuOpen = false
  const full = button('', () => {
    canvas.focus()
    void (document.fullscreenElement ? document.exitFullscreen() : fillScreen())
  })
  full.hidden = !document.fullscreenEnabled
  const links = document.createElement('span')
  links.className = 'links'
  links.append(full, button('Settings', () => dialog.showModal()))
  const faults = watchFaults(link, worker, canvas, start, links, isOpen => {
    isMenuOpen = isOpen
    applySettings()
  })
  const screen = canvas.getContext('bitmaprenderer')!
  const clock = watchClock()
  let input: Input | null = null
  let hasEnded = false
  const ended = new AbortController()
  const end = (message: string, details: string): void => {
    hasEnded = true
    applySettings = () => {}
    ended.abort()
    input?.end()
    clock.end()
    worker.terminate()
    prepared = prepare()
    miles.close()
    if (document.fullscreenElement) void document.exitFullscreen()
    element('stage').hidden = true
    element('start').hidden = false
    note.textContent = message
    void own.show().catch(console.warn)
    element('error').hidden = details === ''
    element('error').textContent = details
    faults.end(details === '' ? null : { message, details }, note)
  }
  void error.then(event => hasEnded || end('The game does not start.', event.message ?? ''))
  link.on<ImageBitmap>('picture', picture => {
    progress.hidden = true
    // The player can choose another resolution in the options of the game.
    if (canvas.width !== picture.width || canvas.height !== picture.height) {
      canvas.width = picture.width
      canvas.height = picture.height
      input?.refit()
    }
    screen.transferFromImageBitmap(picture)
    clock.count()
  })
  link.on<NotKept>('not kept', ({ name, content, hasStorage, reason }) => {
    hold(name, content)
    if (content === null) return
    const leaf = name.slice(name.lastIndexOf('\\') + 1)
    const isSaved = /\.sav$/i.test(leaf)
    if (!isSaved && !/\.rep$/i.test(leaf)) return
    const why = !hasStorage ? 'This browser keeps no files for this page' : reason.startsWith('QuotaExceededError') ? 'The browser has no more room' : 'The browser could not write it'
    const act = button(`Save ${leaf} to your disk`, () => {
      saveFile(leaf, content)
      faults.show('')
    })
    faults.show(`${why}: the ${isSaved ? 'saved game' : 'recording'} is gone when you close this page.`, act)
  })
  let isTold: ReturnType<typeof setTimeout> | undefined
  link.on<boolean>('card', hasCard => {
    clearTimeout(isTold)
    if (hasCard) return faults.show('')
    // Mostly it is there again at once.
    isTold = setTimeout(() => faults.show('The browser has taken the graphics card away, and the game waits for it. If it does not come back:', button('Save the game', () => {
      link.send('save now', new Date().toLocaleString())
      faults.show('The game is saved. Load this page again and go on with it.')
    })), 2000)
  })
  link.on('ready', () => {
    progress.textContent = 'Beginning …'
    input?.refit()
  })
  link.on('quit', () => end('Until next time.', ''))
  link.on<{ message: string; stack: string }>('failed', ({ message, stack }) => end('The game has stopped with an error.', `${message}\n\n${stack}`))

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
    clock.show(settings.showClock ? frame : null)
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
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
  const resized = new ResizeObserver(resize)
  resized.observe(element('stage'))
  const { signal } = ended
  signal.addEventListener('abort', () => resized.disconnect())
  addEventListener('focus', () => link.send('focus', true), { signal })
  addEventListener('blur', () => link.send('focus', false), { signal })
  document.addEventListener('visibilitychange', () => {
    link.send('hidden', document.hidden)
    if (document.hasFocus()) link.send('focus', true)
  }, { signal })
  addEventListener('beforeunload', event => event.preventDefault(), { signal }) // Or the game would be lost by a slip of the hand.

  canvas.width = start.width
  canvas.height = start.height
  input = attachInput(link, canvas)
  applySettings = () => {
    full.textContent = document.fullscreenElement ? 'Leave full screen' : 'Full screen'
    link.send('settings', { settings, isFull: document.fullscreenElement !== null })
    input!.holdMouse(settings.holdMouse && !isMenuOpen)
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
  link.send('start', start)
  canvas.focus()
}

/** For tools: what they do not say is as in the original. */
const playAsTold = (start: Partial<Start>): void => play({ ...start, settings: start.settings ?? {} })

for (const isGenerals of [false, true]) {
  element(isGenerals ? 'first' : 'play').addEventListener('click', () => play({ isGenerals }))
  element(isGenerals ? 'firstFull' : 'full').addEventListener('click', async () => {
    element('stage').hidden = false
    await fillScreen()
    play({ isGenerals })
  })
}

/**
 * tools/page.ts can hand the games out of a folder of its machine. The player still presses Play, since a browser lets no page make a sound before the first click.
 * tools/play.ts says behind the # what to begin, and then it begins at once.
 */
async function playFromServer(): Promise<boolean> {
  const list = (await (await fetch('games/index.json')).json()) as { path: string; size: number; time: number }[]
  if (list.length === 0) return false
  files = list.map(file => ({ ...file, source: new URL(`games/${file.path.split('/').map(encodeURIComponent).join('/')}`, document.baseURI).href }))
  const isWhole = show()
  if (location.hash.length > 1) {
    const start = JSON.parse(decodeURIComponent(location.hash.slice(1))) as Partial<Start>
    if (isWhole || start.isGenerals) playAsTold(start)
  }
  return true
}

Object.assign(window, { isStarted: true })
// Tools begin with it when they have chosen a folder in the way of a player.
if (DEVELOPMENT) Object.assign(window, { play: playAsTold })
void (async () => {
  const storage = await openStorage()
  if (storage === null) {
    element('nothingKept').hidden = false
    return
  }
  const journal = await takeOver(storage).catch(error => void console.warn('What the last game has left is not taken over.', error))
  await own.show()
  if (journal) await offerLost(storage, journal, note)
})().catch(console.warn)
if (!DEVELOPMENT || !(await playFromServer())) void offerLastFolders()
