// Which of the two engines has the frames of the games on this page: the one in Rust (rust/) or the one in TypeScript (src/engine). docs/two-engines.md

import { armiesIn } from '../../rust/match/asked.ts'
import { packIn } from '../../packs/address.ts'
import { ofBrowser } from './kept.ts'

export type Which = 'rust' | 'typescript'

/** The one that plays when nobody has said anything. The day on which everybody plays the engine in Rust is this word. */
export const USUAL: Which = 'rust'

/**
 * Who plays the missions of each game, and Zero Hour's Generals Challenge, where the engine in Rust is the one that plays. 'typescript' leaves them to the other one, in a game as in a saved one of either; skirmish and rooms are not touched by it, and whoever
 * asks for Rust in the address gets it in missions too.
 */
export const MISSIONS: { zeroHour: Which; challenge: Which; generals: Which } = { zeroHour: 'rust', challenge: 'rust', generals: 'typescript' }
/** What a page of this game leaves to the other engine, for PlayedBy. */
export const leavesOf = (isGenerals: boolean, missions = MISSIONS): { leavesMissions: boolean; leavesChallenge: boolean } =>
  ({ leavesMissions: missions[isGenerals ? 'generals' : 'zeroHour'] === 'typescript', leavesChallenge: !isGenerals && missions.challenge === 'typescript' })
/** What the settings say below "Engine". */
export function aboutMissions(missions = MISSIONS): string {
  const left = [['Zero Hour', missions.zeroHour], ['the Challenge', missions.challenge], ['Generals', missions.generals]].filter(([, which]) => which === 'typescript').map(([name]) => name)
  return left.length === 0 ? '' : left.length === 3 ? 'Missions play with TypeScript.' : `Missions of ${left.join(' and ')} play with TypeScript.`
}

/** Safari, and every browser of an iPhone. Those of Chromium's family name themselves after it too. */
export const isWebKit = (agent = navigator.userAgent): boolean => /AppleWebKit\//.test(agent) && !/Chrom(e|ium)\//.test(agent)
/** Where it has the engine in Rust all the same, as with more than eight players: of some 140 games on four threads one ended so, of 50 on eight five. On one thread none of 45 did, but a match of so many is too much for one. */
export const WEBKIT_THREADS = '4'
/**
 * The one that plays in this browser when nobody has said anything. With the engine in Rust on eight threads WebKit ended itself some 15 seconds after the start of a game, 5 of 48 times (2 January 2027), and with the other one never: a helper
 * thread of its own gives up. Until the cause is found it has the one in TypeScript, in rooms also where somebody has chosen Rust (PlayedBy.leavesRooms), since there it would end the match of others.
 */
export const usualHere = (agent?: string): Which => (isWebKit(agent) ? 'typescript' : USUAL)

/** A program of one function that does nothing but use SIMD. */
const SIMD = Uint8Array.of(0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11)

/** What the engine in Rust needs and this browser has not, or ''. Threads are not among it: on one it comes to the same. */
export function lackingForRust(): string {
  if (typeof WebAssembly === 'undefined') return 'WebAssembly' // As with "strict" security in Edge, or in Apple's lockdown mode.
  return WebAssembly.validate(SIMD) ? '' : 'SIMD' // Browsers from before 2022, and processors from before 2008.
}

/** What the page says when the worker that draws has given up: the engine's own worker draws from there on, without the better graphics. The player plays on, so a tool has to listen for it. */
export const DRAWS_ITSELF = 'The engine draws by itself now'

/** In the address of the page: ?engine=rust or ?engine=ts, and ?rust for the first. A match of many armies is for the one in Rust alone (src/rust/match), and so is the blind trial (blind.ts). Null: nothing is said there. */
export function askedFor(words: URLSearchParams): Which | null {
  const engine = words.get('engine')
  if (engine === 'ts' || engine === 'typescript') return 'typescript'
  return engine === 'rust' || words.has('rust') || words.has('blind') || armiesIn(words) !== null ? 'rust' : null
}

const KEY = 'generals-ts engine'
/** Of the settings. Only what is not the usual one is kept, so whoever has never chosen goes along when that changes. */
export const chosenEngine = (): Which => (ofBrowser.get(KEY) === 'rust' ? 'rust' : ofBrowser.get(KEY) === 'typescript' ? 'typescript' : usualHere())
/** What the link of a room says, so that whoever comes by it plays the same as its host: the engine, when that is not the usual one, and the pack of his page. */
export function wordForOthers(words: URLSearchParams): string {
  const which = askedFor(words) ?? chosenEngine(), pack = packIn(words)
  const all = [...(which === usualHere() ? [] : [`engine=${which === 'rust' ? 'rust' : 'ts'}`]), ...(pack === '' ? [] : [`pack=${pack}`])]
  return all.length === 0 ? '' : `?${all.join('&')}`
}
export const chooseEngine = (which: Which): void => ofBrowser.set(KEY, which === usualHere() ? null : which)
