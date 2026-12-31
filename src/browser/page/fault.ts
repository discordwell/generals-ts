// A fault that the player hands over without a word: one key or a link saves everything that is needed to play the game again, as one file on the player's own disk. tools/fault.ts plays it.
// Nothing is sent anywhere. The worker tells what happens (faultlog.ts), and this thread keeps it, since it can still answer when the worker has stopped.

import type { Link } from '../link.ts'
import { type Beginning, type Details, ENDING, type FaultFile, FORM, listen, type Log, type Seeds, toBase64 } from './faultfile.ts'
import type { Piece } from './faultlog.ts'
import { ORIGINAL } from './settings.ts'
import type { Start } from './worker.ts'

/** The commit of the program: tools/page.ts puts it in. */
declare const COMMIT: string

/** The original has no order on it, and neither has a browser. */
const KEY = 'F10'
/** So long nothing has come from the worker when the page says so. A map loads in less, and draws meanwhile. */
const SILENCE = 15_000

type Game = Omit<Log, 'seeds'> & { seeds: Uint32Array[] }

export interface Faults {
  /** The game is over. With an error the button stands beside its message. */
  end(error: FaultFile['error'], beside: HTMLElement): void
}

const said: string[] = []
/** The last hundred, each with the seconds since the page began. */
function say(text: string): void {
  if (said.at(-1)?.endsWith(text)) return
  if (said.push(`${(performance.now() / 1000).toFixed(1)} ${text}`) > 100) said.shift()
}
listen(say)

const timeOf = (frame: number): string => {
  const seconds = Math.floor(frame / 30)
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map(part => String(part).padStart(2, '0')).join(':')
}

function button(text: string, act: () => void): HTMLButtonElement {
  const element = document.createElement('button')
  element.type = 'button'
  element.textContent = text
  element.addEventListener('click', act)
  return element
}

/** `more` stands in the corner beside the link. `onMenu` hears when the game's Escape menu opens and closes. */
export function watchFaults(link: Link, worker: Worker, canvas: HTMLCanvasElement, start: Start, more: HTMLElement, onMenu: (isOpen: boolean) => void): Faults {
  document.querySelector('#offer')?.remove() // of the game before
  const games: Game[] = []
  let details: Details | null = null
  let error: FaultFile['error'] = null
  let hasEnded = false
  let hear: (() => void) | null = null
  let heard = performance.now()

  worker.addEventListener('message', () => void (heard = performance.now()))
  link.on('fault said', say)
  link.on<Beginning>('fault begin', begin => void games.push({ begin, orders: [], answers: [], sums: [], thefts: [], seeds: [], end: { rounds: 0, frame: 0, camera: null } }))
  link.on<Seeds>('fault seeds', seeds => void (games.at(-1)!.begin.seeds = seeds))
  link.on<Piece>('fault piece', ({ orders, answers, sums, thefts, seeds, end }) => {
    const game = games.at(-1)
    if (game === undefined) return
    game.orders.push(...orders)
    game.answers.push(...answers)
    game.sums.push(...sums)
    game.thefts.push(...thefts)
    if (seeds.length > 0) game.seeds.push(seeds)
    game.end = end
  })
  link.on<Details>('fault details', now => {
    details = now
    hear?.()
  })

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
  let told: ReturnType<typeof setTimeout> | undefined
  const show = (message = ''): void => {
    clearTimeout(told)
    words.textContent = message !== '' ? message : isSilent ? 'The game does not answer any more.' : `frame ${frame} · ${timeOf(frame)}`
    save.hidden = more.hidden = message !== ''
    corner.hidden = message === '' && !isMenuOpen && !isSilent
    if (message !== '') told = setTimeout(show, 8000)
  }
  link.on<number | null>('fault menu', now => {
    isMenuOpen = now !== null
    onMenu(isMenuOpen)
    frame = now ?? frame
    if (save.hidden && !corner.hidden) return // The words that are there go by themselves.
    show()
  })
  const watch = setInterval(() => {
    const is = !document.hidden && performance.now() - heard > SILENCE
    if (is === isSilent) return
    isSilent = is
    if (is) say(`error: the worker has not answered for ${SILENCE / 1000} seconds`)
    show()
  }, 1000)
  document.addEventListener('visibilitychange', () => void (heard = performance.now()))

  // The file ---------------------------------------------------------------------------------------------------------------------------------------------------

  async function collect(reason: FaultFile['reason']): Promise<Blob> {
    if (!hasEnded) {
      const answered = new Promise<void>(resolve => void (hear = resolve))
      link.send('fault')
      await Promise.race([answered, new Promise(resolve => setTimeout(resolve, 2000))])
      hear = null
    }
    const picture = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve))
    const file: FaultFile = {
      form: FORM, program: COMMIT, reason, time: new Date().toISOString(), isGenerals: start.isGenerals ?? false, error, said,
      browser: {
        name: navigator.userAgent, language: navigator.language, processors: navigator.hardwareConcurrency, memory: (navigator as { deviceMemory?: number }).deviceMemory ?? null,
        heap: (performance as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? null, ratio: devicePixelRatio, settings: { ...ORIGINAL, ...start.settings },
      },
      archives: [...start.zeroHour, ...start.generals].filter(({ path }) => /\.big$/i.test(path)).map(({ path, size, time }) => ({ name: path.split('/').at(-1)!, size, time: new Date(time).toISOString() })),
      details, games: await Promise.all(games.map(async game => ({ ...game, seeds: toBase64(new Uint8Array(await new Blob(game.seeds as BlobPart[]).arrayBuffer())) }))),
      picture: picture === null ? '' : toBase64(new Uint8Array(await picture.arrayBuffer())),
    }
    return new Response(new Blob([JSON.stringify(file)]).stream().pipeThrough(new CompressionStream('gzip'))).blob()
  }

  /** Says the name of the file, or why there is none. */
  async function write(reason: FaultFile['reason']): Promise<string> {
    try {
      const url = URL.createObjectURL(await collect(reason))
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `generals-${new Date().toISOString().slice(0, 19).replace(/[-:]/g, '').replace('T', '-')}-frame-${games.at(-1)?.end.frame ?? 0}${ENDING}`
      anchor.click()
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
      return `The file ${anchor.download} is on your disk now. Nothing was sent anywhere.`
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

  return {
    end(what, beside) {
      error = what
      hasEnded = true
      clearInterval(watch)
      clearTimeout(told)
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
