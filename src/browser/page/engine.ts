// The workers of a page: the one with the engine, and the one that draws. Which engine has the frames says which.ts. As long as the one in Rust has no client of its own, it is the logic under the client of the one in TypeScript, in the same worker
// (src/rust/logic.ts). ?rust=show is the one in Rust alone, src/rust/page.ts, which only shows models yet. All have the same letters with the page.

import { enhanceFrom, USUAL, WITHOUT } from '../../rust/enhance.ts'
import { armiesIn } from '../../rust/match/asked.ts'
import type { Borne, Chosen } from './graphics.ts'
import { ofBrowser } from './kept.ts'
import type { Settings } from './settings.ts'
import { askedFor, chosenEngine, isWebKit, lackingForRust, WEBKIT_THREADS } from './which.ts'

/** Whether tools/page.ts serves this page to somebody who works on it. */
declare const DEVELOPMENT: boolean
declare const WORKER: string
declare const PICTURE: string
/** The engine in TypeScript once more, as the program of 2005 calculated (tools/sold.ts). Null when the page was built without it. */
declare const SOLD: string | null
/** Null when the page was built without the engine in Rust. */
declare const RUST: { rust: string } | null

const words = new URLSearchParams(location.search)
const isShown = words.get('rust') === 'show' && RUST !== null && lackingForRust() === ''

/**
 * Whether tools may look into the engine: where somebody works on the page, and where they have written this word into the window before the page began, as the robots of an evening do (tools/evening/guest.ts). So they play with the very page that
 * everybody gets. No link can do it. `isBlind` beside it: this one draws nothing, and needs no WebGL for it, which Firefox and WebKit have on no machine without a screen.
 */
export const hasEyes = DEVELOPMENT || 'hasEyes' in window, isBlind = hasEyes && 'isBlind' in window
/** Whether this browser can take the engine in Rust, and this page has it. */
export const canTakeRust = RUST !== null && lackingForRust() === ''
/** Whether this page can play the recordings of the program of 2005 as they were. */
export const hasSold = SOLD !== null
/** It has megabytes too, and nobody loads them who has no such recording. */
export const soldWorker = (): Worker => {
  const script = new URL(SOLD!, document.baseURI)
  if (hasEyes) script.searchParams.set('eyes', isBlind ? 'blind' : '')
  return new Worker(script, { type: 'module' })
}

/** For a match of many armies. Where nobody may share memory there is one thread, whatever it is asked for. */
export const threadsForMany = (): number => (isWebKit() ? Number(WEBKIT_THREADS) : Math.min(16, Math.max(1, navigator.hardwareConcurrency - 2)))

/**
 * The engine in TypeScript plays wherever the one in Rust cannot, and nobody is asked. ?rust&threads=4: on so many threads, for whoever measures. `count`: for a match of so many armies. `isForMany`: for a room of more than eight, which
 * only the one in Rust plays.
 */
export function engineWorker(count = armiesIn(words), isForMany = false): Worker {
  const asked = askedFor(words), isRust = (count !== null || isForMany || (asked ?? chosenEngine()) === 'rust') && canTakeRust
  if (asked === 'rust' && !isRust) console.warn(`The engine in TypeScript plays: ${RUST ? `this browser has no ${lackingForRust()}` : 'this page was built without the one in Rust'}.`)
  const script = new URL(isShown ? RUST!.rust : WORKER, document.baseURI)
  if (hasEyes) script.searchParams.set('eyes', isBlind ? 'blind' : '')
  if (isRust) {
    // Whoever has asked for it in the address, as tools do, would rather hear that it does not start than play with the other one.
    script.searchParams.set('rust', asked === 'rust' ? 'asked' : '')
    // A match of many armies (src/rust/match) is for this engine alone, and takes all that the machine has but for who draws and the page.
    const armies = count, threads = words.get('threads') ?? (isWebKit() ? WEBKIT_THREADS : armies === null ? null : String(threadsForMany()))
    if (armies !== null) script.searchParams.set('armies', armies)
    if (threads !== null) script.searchParams.set('threads', threads)
  }
  // It has room for 64 players (many.ts). ?many: for a match that another machine plays (src/guest), in tests.
  if (words.has('cores')) script.searchParams.set('cores', words.get('cores')!)
  if (isForMany || words.has('many')) script.searchParams.set('many', '')
  return new Worker(script, { type: 'module' })
}

/** A worker of its own draws (picture.ts). Null with ?draw=old, unless the better graphics are wanted: then the engine's worker does it. */
export function pictureWorker(isEnhanced: boolean): Worker | null {
  return (isEnhanced || words.get('draw') !== 'old') && !isShown ? new Worker(new URL(PICTURE, document.baseURI), { type: 'module' }) : null
}

const BORNE = 'generals-ts graphics'
/** Where the set of enlarged pictures lies (artset.ts), and where else when it does not answer. Whoever hands out the page writes it into its head: tools/page.ts. */
const art = (document.querySelector<HTMLMetaElement>('meta[name=art]')?.content ?? '').split(' ').filter(address => address !== '').map(address => new URL(address, document.baseURI).href)
/** With so many points of the screen for one of the page, or so many from the top of the picture to its bottom, nobody sees the steps of an edge, and several samples for a point cost the card the most there. */
const FINE = 1.5, FINE_HEIGHT = 1620
const isFine = (): boolean => devicePixelRatio >= FINE || innerHeight * devicePixelRatio >= FINE_HEIGHT
/** What of the better graphics is wanted (src/rust/enhance.ts): as the player has chosen, or for whoever tries one of them just what ?enhance=213 in the address says. */
export function graphicsOf({ graphics }: Settings): Chosen {
  const tried = words.get('enhance')
  return { most: tried ? enhanceFrom(tried) : graphics === 'upscaled' ? USUAL | (isFine() ? WITHOUT.samples : 0) : 0, isFixed: tried !== null, borne: ofBrowser.read<Borne>(BORNE), art }
}
export const rememberBorne = (borne: Borne): void => ofBrowser.set(BORNE, JSON.stringify(borne))
