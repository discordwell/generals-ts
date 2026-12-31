// A fault that the player hands over without a word: one key or a link saves everything that is needed to play the game again, as one file on the player's own disk. tools/fault.ts plays it.
// Nothing is sent anywhere. The worker tells what happens (faultlog.ts), and this thread keeps it, since it can still answer when the worker has stopped. For the case that the whole page goes the
// worker writes it into the browser's storage as well, and the next visit offers it.

import type { Link } from '../link.ts'
import { saveFile } from '../desktop-page.ts'
import type { Storage } from '../storage.ts'
import { type About, ENDING, type FaultFile, listen, readJournal, Told } from './faultfile.ts'
import { ORIGINAL } from './settings.ts'
import type { Start } from './worker.ts'

/** The commit of the program: tools/page.ts puts it in. */
declare const COMMIT: string

/** The original has no order on it, and neither has a browser. */
const KEY = 'F10'
/** So many seconds nothing has come from the worker when the page says so. A map loads in less, and draws meanwhile. */
const SILENCE = 15

/** In localStorage, with the name of a game that the player has left by closing the page. */
const LEFT = 'generals-ts left '

export interface Faults {
  /** Says something in the corner, with a button behind it or not. */
  show(message: string, act?: HTMLElement): void
  /** The game is over. With an error the button stands beside its message. */
  end(error: FaultFile['error'], beside: HTMLElement): void
}

let told = new Told()
listen(text => told.take['fault said'](text))

const timeOf = (frame: number): string => {
  const seconds = Math.floor(frame / 30)
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map(part => String(part).padStart(2, '0')).join(':')
}

export function button(text: string, act: () => void): HTMLButtonElement {
  const element = document.createElement('button')
  element.type = 'button'
  element.textContent = text
  element.addEventListener('click', act)
  return element
}

const saved = (name: string): string => `The file ${name} is on your disk now, and nothing was sent anywhere. It holds parts of the game, such as its texts and a picture: keep it, and do not publish it.`

const nameOf = (told: Told, time: Date): string =>
  `generals-${time.toISOString().slice(0, 19).replace(/[-:]/g, '').replace('T', '-')}-frame-${told.games.at(-1)?.end.frame ?? 0}${ENDING}`

/** Of the game before, when the whole page went away without a word: the browser or the computer has stopped, or the player has closed a page that did not answer. */
export async function offerLost({ running }: Storage, journal: FileSystemFileHandle, beside: HTMLElement): Promise<void> {
  const file = await journal.getFile()
  const time = new Date(file.lastModified)
  const lost = readJournal(await file.text())
  const isLeft = lost !== null && localStorage.getItem(LEFT + lost.visit) !== null
  for (const key of Object.keys(localStorage)) if (key.startsWith(LEFT)) localStorage.removeItem(key)
  if (lost === null || isLeft) return running.removeEntry(journal.name)
  const line = document.createElement('p')
  line.id = 'offer'
  const forget = (words: string): void => {
    line.textContent = words
    void running.removeEntry(journal.name).catch(console.warn)
  }
  const { frame } = lost.games.at(-1)!.end
  line.append(
    `Your game of ${time.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })} broke off after ${timeOf(frame)}. Was it a fault? `,
    button('Save what is needed to repeat it', async () => {
      const name = nameOf(lost, time)
      saveFile(name, await lost.file('lost', time, null, null))
      forget(saved(name))
    }),
    ' ', button('Forget it', () => forget('')),
  )
  beside.after(line)
}

/** `more` stands in the corner beside the link. `onMenu` hears when the game's Escape menu opens and closes. */
export function watchFaults(link: Link, worker: Worker, canvas: HTMLCanvasElement, start: Start, more: HTMLElement, onMenu: (isOpen: boolean) => void): Faults {
  document.querySelector('#offer')?.remove() // of the game before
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
  const save = button('Save this for a fault report', () => void keep('link'))
  corner.append(words, save, more)
  canvas.after(corner)
  // What is done here is not for the game.
  for (const kind of ['mousedown', 'mouseup', 'wheel'] as const) corner.addEventListener(kind, event => event.stopPropagation())

  let isMenuOpen = false
  let frame = 0
  let isSilent = false
  let shown: ReturnType<typeof setTimeout> | undefined
  const show = (message = '', act: HTMLElement | '' = ''): void => {
    clearTimeout(shown)
    words.replaceChildren(message !== '' ? message : isSilent ? 'The game does not answer any more.' : `frame ${frame} · ${timeOf(frame)}`, ' ', act)
    save.hidden = more.hidden = message !== ''
    corner.hidden = message === '' && !isMenuOpen && !isSilent
    if (message !== '') shown = setTimeout(show, act === '' ? 12_000 : 60_000)
  }
  link.on<number | null>('fault menu', now => {
    isMenuOpen = now !== null
    onMenu(isMenuOpen)
    frame = now ?? frame
    if (save.hidden && !corner.hidden) return // The words that are there go by themselves.
    show()
  })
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

  /** Says the name of the file, or why there is none. */
  async function write(reason: FaultFile['reason']): Promise<string> {
    try {
      const file = await collect(reason) // Then the last frame is known too.
      const name = nameOf(told, new Date())
      saveFile(name, file)
      return saved(name)
    } catch (reason) {
      return `The file could not be written: ${reason instanceof Error ? reason.message : reason}`
    }
  }
  async function keep(reason: 'key' | 'link'): Promise<void> {
    show('One moment …')
    canvas.focus()
    show(await write(isSilent ? 'silence' : reason))
  }

  const keyDown = (event: KeyboardEvent): void => {
    if (event.code !== KEY) return
    event.preventDefault()
    event.stopImmediatePropagation()
    if (event.type === 'keydown' && !event.repeat) void keep('key')
  }
  for (const kind of ['keydown', 'keyup'] as const) addEventListener(kind, keyDown, { capture: true })

  // The journal in the browser's storage is for a page that went away without this. One that the player closes because nothing answers is meant too.
  const visit = crypto.randomUUID?.() ?? ''
  link.send('fault visit', visit)
  const leave = (): void => void (isSilent || localStorage.setItem(LEFT + visit, ''))
  addEventListener('pagehide', leave)

  return {
    show,
    end(what, beside) {
      error = what
      hasEnded = true
      clearInterval(watch)
      removeEventListener('pagehide', leave)
      clearTimeout(shown)
      corner.remove()
      for (const kind of ['keydown', 'keyup'] as const) removeEventListener(kind, keyDown, { capture: true })
      if (error === null) return
      const offer = button('Save what is needed to repeat it', async () => {
        offer.disabled = true
        const words = document.createElement('p')
        words.id = 'offer'
        words.textContent = await write('error')
        offer.replaceWith(words)
      })
      offer.id = 'offer'
      beside.after(offer)
    },
  }
}
