// A fault that the player hands over without a word: one key or a link saves everything that is needed to play the game again, as one file on the player's own disk. tools/fault.ts plays it.
// Nothing is sent anywhere. The worker tells what happens (faultlog.ts), and this thread keeps it, since it can still answer when the worker has stopped. For the case that the whole page goes the
// worker writes it into the browser's storage as well, and the next visit offers it.

import type { Link } from '../link.ts'
import { saveFile } from '../desktop-page.ts'
import type { Storage } from '../storage.ts'
import { type About, ENDING, type FaultFile, listen, readJournal, Told } from './faultfile.ts'
import { ofBrowser } from './kept.ts'
import { wasPutAway } from './putaway.ts'
import { ORIGINAL } from './settings.ts'
import type { Start } from './worker.ts'

/** The commit of the program: tools/page.ts puts it in. */
declare const COMMIT: string

/** The original has no order on it, and neither has a browser. */
const KEY = 'F10'
/** So many seconds nothing has come from the worker when the page says so. A map loads in less, and draws meanwhile. */
const SILENCE = 15

/** In ofBrowser, with the name of a game that the player has left by closing the page. */
const LEFT = 'generals-ts left '

export interface Faults {
  /** Says something in the corner, with a button behind it or not. */
  show: Say
  /** The game is over, and the start page says why. */
  end(error: FaultFile['error'], say: Say): void
}

export type Say = (words: string, act?: HTMLElement) => void

let told = new Told()
listen(text => told.take['fault said'](text))

export function button(text: string, act: () => void): HTMLButtonElement {
  const element = document.createElement('button')
  element.type = 'button'
  element.textContent = text
  element.addEventListener('click', act)
  return element
}

const SAVE = 'Save fault file'
const SAVED = 'Fault file saved. It replays your game up to here. It holds a picture of the game, so do not make it public.'

const nameOf = (told: Told, time: Date): string =>
  `generals-${time.toISOString().slice(0, 19).replace(/[-:]/g, '').replace('T', '-')}-frame-${told.games.at(-1)?.end.frame ?? 0}${ENDING}`

/** Of the game before, when the whole page went away without a word: the browser or the computer has stopped, or the player has closed a page that did not answer. It is said once. */
export async function offerLost({ running }: Storage, journal: FileSystemFileHandle, say: Say): Promise<void> {
  const file = await journal.getFile()
  const time = new Date(file.lastModified)
  const lost = readJournal(await file.text())
  const isLeft = lost !== null && ofBrowser.get(LEFT + lost.visit) !== null
  for (const key of ofBrowser.keys()) if (key.startsWith(LEFT)) ofBrowser.set(key, null)
  await running.removeEntry(journal.name)
  if (lost === null || isLeft) return
  if (wasPutAway()) return say('Your browser closed the game to save memory. Load Game has it.')
  say('The last game crashed.', button(SAVE, async () => {
    saveFile(nameOf(lost, time), await lost.file('lost', time, null, null))
    say(SAVED)
  }))
}

/** `more` stands in the corner beside the link. `onMenu` hears when the game's Escape menu opens and closes. */
export function watchFaults(link: Link, worker: Worker, canvas: HTMLCanvasElement, start: Start, more: HTMLElement, onMenu: (isOpen: boolean) => void): Faults {
  const { said } = told // of the page
  told = new Told()
  told.said.push(...said)
  let error: FaultFile['error'] = null
  let hasEnded = false
  let hear: (() => void) | null = null
  let silent = 0

  const about: About = {
    program: COMMIT, isGenerals: start.isGenerals ?? false,
    browser: {
      name: navigator.userAgent, language: navigator.language, processors: navigator.hardwareConcurrency, memory: (navigator as { deviceMemory?: number }).deviceMemory ?? null,
      heap: (performance as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? null, ratio: devicePixelRatio, settings: { ...ORIGINAL, ...start.settings },
    },
    archives: [...start.zeroHour, ...start.generals].filter(({ path }) => /\.big$/i.test(path)).map(({ path, size, time }) => ({ name: path.split('/').at(-1)!, size, time: new Date(time).toISOString() })),
  }
  told.take['fault about'](about)
  link.send('fault about', about)
  for (const [kind, take] of Object.entries(told.take)) link.on(kind, take as (data: never) => void)
  link.on<NonNullable<Told['details']>>('fault details', details => {
    told.take['fault details'](details)
    hear?.()
  })
  worker.addEventListener('message', () => void (silent = 0))

  // The corner -------------------------------------------------------------------------------------------------------------------------------------------------

  const corner = document.createElement('div')
  corner.className = 'fault'
  corner.hidden = true
  const words = document.createElement('span')
  const save = button(`${SAVE} (${KEY})`, () => void keep('link'))
  // How many steps a match of the blind trial has stands in the file.
  const isSecret = start.paired !== undefined
  corner.append(words, ...(isSecret ? [] : [save]), more)
  canvas.after(corner)
  // What is done here is not for the game.
  for (const kind of ['mousedown', 'wheel'] as const) corner.addEventListener(kind, event => event.stopPropagation())

  let isMenuOpen = false
  let isSilent = false
  /** No picture has come yet: whoever loads the page again then begins from nothing. */
  const isLoading = (): boolean => !document.querySelector<HTMLElement>('#progress')!.hidden
  /** The program that hands out the game's files has ended, and the worker waits for it (disk.ts). */
  let isWaiting = false
  let shown: ReturnType<typeof setTimeout> | undefined
  const show = (message = '', act?: HTMLElement): void => {
    clearTimeout(shown)
    words.replaceChildren(message || (isWaiting ? 'Reconnecting' : isSilent ? isLoading() ? 'Still loading. That takes a while over a slow line.' : 'The game does not respond. Wait a little, or load the page again.' : ''), ' ', act ?? '')
    save.hidden = more.hidden = message !== '' || isWaiting
    corner.hidden = message === '' && !isMenuOpen && !isSilent && !isWaiting
    if (message !== '') shown = setTimeout(show, act ? 60_000 : 12_000)
  }
  link.on<number | null>('fault menu', now => {
    isMenuOpen = now !== null
    onMenu(isMenuOpen)
    if (save.hidden && !corner.hidden) return // The words that are there go by themselves.
    show()
  })
  link.on<boolean>('waits', is => {
    isWaiting = is
    show()
  })
  // In a game against others.
  link.on('differs', () => show('Your game went another way than the others\'.', button(SAVE, () => void keep('link'))))
  link.on('parted', () => show('Your game was out of step with the others and is back in step.', button(SAVE, () => void keep('link'))))
  const watch = setInterval(() => {
    // Seconds in which this page ran. By the clock they would be many when the computer has slept.
    const is = !document.hidden && ++silent > SILENCE
    if (is === isSilent) return
    isSilent = is
    if (is) console.error(`The worker has not answered for ${SILENCE} seconds.`)
    show()
  }, 1000)

  // The file ---------------------------------------------------------------------------------------------------------------------------------------------------

  async function collect(reason: FaultFile['reason']): Promise<Blob> {
    if (!hasEnded) {
      const answered = new Promise<void>(resolve => void (hear = resolve))
      link.send('fault')
      await Promise.race([answered, new Promise(resolve => setTimeout(resolve, 2000))])
      hear = null
    }
    const picture = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve))
    return told.file(reason, new Date(), error, picture)
  }

  /** Returns what there is to say about it. */
  async function write(reason: FaultFile['reason']): Promise<string> {
    try {
      const file = await collect(reason) // Then the last frame is known too.
      saveFile(nameOf(told, new Date()), file)
      return SAVED
    } catch (error) {
      console.error(error)
      return 'The fault file cannot be saved.'
    }
  }
  async function keep(reason: 'key' | 'link'): Promise<void> {
    show('Saving')
    canvas.focus()
    show(await write(isSilent ? 'silence' : reason))
  }

  const keyDown = (event: KeyboardEvent): void => {
    if (event.code !== KEY) return
    event.preventDefault()
    event.stopImmediatePropagation()
    if (isSecret) return
    if (event.type === 'keydown' && !event.repeat) void keep('key')
  }
  for (const kind of ['keydown', 'keyup'] as const) addEventListener(kind, keyDown, { capture: true })

  // The journal in the browser's storage is for a page that went away without this. One that the player closes because nothing answers is meant too.
  const visit = crypto.randomUUID?.() ?? ''
  link.send('fault visit', visit)
  const leave = (): void => void (isSilent || ofBrowser.set(LEFT + visit, ''))
  addEventListener('pagehide', leave)

  return {
    show,
    end(what, say) {
      error = what
      hasEnded = true
      clearInterval(watch)
      removeEventListener('pagehide', leave)
      clearTimeout(shown)
      corner.remove()
      for (const kind of ['keydown', 'keyup'] as const) removeEventListener(kind, keyDown, { capture: true })
      if (error === null) say('')
      else say(error.message, button(SAVE, async () => say(await write('error'))))
    },
  }
}
