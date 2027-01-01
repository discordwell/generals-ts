// Which of the two engines has the frames of the games on this page: the one in Rust (rust/) or the one in TypeScript (src/engine). docs/two-engines.md

import { armiesIn } from '../../rust/match/asked.ts'
import { packIn } from '../../packs/address.ts'
import { ofBrowser } from './kept.ts'

export type Which = 'rust' | 'typescript'

/** The one that plays when nobody has said anything. The day on which everybody plays the engine in Rust is this word. */
export const USUAL: Which = 'typescript'

/**
 * Who plays the missions and the Generals Challenge of each game where the engine in Rust is the one that plays. 'typescript' leaves them to the other one, in a game as in a saved one of either; skirmish and rooms are not touched by it, and whoever
 * asks for Rust in the address gets it in missions too.
 */
export const MISSIONS: { zeroHour: Which; generals: Which } = { zeroHour: 'rust', generals: 'rust' }
export const leavesMissions = (isGenerals: boolean, missions = MISSIONS): boolean => missions[isGenerals ? 'generals' : 'zeroHour'] === 'typescript'
/** What the settings say below "Engine". */
export function aboutMissions(missions = MISSIONS): string {
  const [zeroHour, generals] = [leavesMissions(false, missions), leavesMissions(true, missions)]
  return zeroHour && generals ? 'Missions play with TypeScript.' : zeroHour ? 'Missions of Zero Hour play with TypeScript.' : generals ? 'Missions of Generals play with TypeScript.' : ''
}

/** A program of one function that does nothing but use SIMD. */
const SIMD = Uint8Array.of(0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11)

/** What the engine in Rust needs and this browser has not, or ''. Threads are not among it: on one it comes to the same. */
export function lackingForRust(): string {
  if (typeof WebAssembly === 'undefined') return 'WebAssembly' // As with "strict" security in Edge, or in Apple's lockdown mode.
  return WebAssembly.validate(SIMD) ? '' : 'SIMD' // Browsers from before 2022, and processors from before 2008.
}

/** In the address of the page: ?engine=rust or ?engine=ts, and ?rust for the first. A match of many armies is for the one in Rust alone (src/rust/match). Null: nothing is said there. */
export function askedFor(words: URLSearchParams): Which | null {
  const engine = words.get('engine')
  if (engine === 'ts' || engine === 'typescript') return 'typescript'
  return engine === 'rust' || words.has('rust') || armiesIn(words) !== null ? 'rust' : null
}

const KEY = 'generals-ts engine'
/** Of the settings. Only what is not the usual one is kept, so whoever has never chosen goes along when that changes. */
export const chosenEngine = (): Which => (ofBrowser.get(KEY) === 'rust' ? 'rust' : ofBrowser.get(KEY) === 'typescript' ? 'typescript' : USUAL)
/** What the link of a room says, so that whoever comes by it plays the same as its host: the engine, when that is not the usual one, and the pack of his page. */
export function wordForOthers(words: URLSearchParams): string {
  const which = askedFor(words) ?? chosenEngine(), pack = packIn(words)
  const all = [...(which === USUAL ? [] : [`engine=${which === 'rust' ? 'rust' : 'ts'}`]), ...(pack === '' ? [] : [`pack=${pack}`])]
  return all.length === 0 ? '' : `?${all.join('&')}`
}
export const chooseEngine = (which: Which): void => ofBrowser.set(KEY, which === USUAL ? null : which)
