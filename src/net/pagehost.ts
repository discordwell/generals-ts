// What a page that works a match out for its room (src/host/machine.ts) and the relay (tools/relay/pages.ts) say to each other. docs/hosted.md, "The computer of a player".
//
// The page calls, over three WebSockets side by side as every page has them. What a guest sends ends at the relay and goes on over one of the three with the number of his line, and back in the same way. What the program writes down of the match goes to the relay too, which keeps
// it without reading it: with that another page goes on when this one is gone.

import { blob, exactly, flag, message, oneOf, text, uint, upTo, type ValueOf, word } from './bytes.ts'
import { MOST_SETTINGS } from './machines.ts'
import { MOST } from './protocol.ts'

/** Both sides have to have the same. It goes up with each change of a form in this file. */
export const PAGE_HOST = 2
/** WebSockets side by side. What comes over the one goes back over the same. */
export const LANES = 3
/** Bytes of a kept state that go at once. */
export const PIECE = 1 << 12
/** Bytes of something that goes to a page which begins: nothing else is on its way then. */
export const LARGE_PIECE = 1 << 16
/** The longest message: a match that begins, with the map of its host. */
export const MOST_SAID = MOST.file + MOST_SETTINGS + (1 << 16)
/** A file of a match, packed: its state with sixty-four armies has some MB. */
export const MOST_KEPT = 1 << 26

const name = text(24)
export const SAVED = 'saved-'
/** The file with which a match begins that goes on from another day */
export const BROUGHT = 'brought'
/** Why a page plays no more: its program has made a fault, its player goes, or it could not even get the program. */
export const PAGE_ENDS = ['fault', 'goes', 'cannot'] as const
/** What the program does with a file of the match: rust/host/src/disk.rs. `back`: the match goes on from before this step, and no state behind it has been. */
export const DISK = ['write', 'add', 'cut', 'remove', 'all', 'back'] as const

export const fromPage = message({
  /**
   * The first word over each of the three. `life` is another number each time the page is loaded. `threads`: what it has for the rules. `loads`: kbit/s with which it was loaded, or 0. `plays`, `map`, `follows` and `word`: of the match that its program has now, if it has one.
   * A relay that has begun anew knows by that who has it.
   */
  hello: { protocol: uint, lane: upTo(LANES - 1), code: text(40), token: exactly(16), life: word, threads: upTo(64), loads: uint, plays: text(40), map: text(200), follows: flag, word: exactly(16) },
  /** What the program says to the relay: fromMachine of machines.ts */
  said: { bytes: blob(MOST_SAID) },
  send: { line: uint, bytes: blob(0x10000) },
  close: { line: uint },
  disk: { does: oneOf(...DISK), name, bytes: blob(MOST_SAID) },
  /** A piece of a file that is too large for that, packed, and how large all of it is. One with the name SAVED and the second of the match is for another day, and the host has asked for it. */
  piece: { name, size: upTo(MOST_KEPT), at: uint, bytes: blob(PIECE) },
  ends: { why: oneOf(...PAGE_ENDS) },
  /** Also with half the steps the clock of the match falls behind here. Whoever has played it along may be quicker. */
  slow: {},
  /** Whoever plays along has played all that is there, and could lead at once. */
  ready: {},
  /** Each second. `took`: milliseconds from one of these to its answer, the least of the last ones, or 0 */
  here: { took: uint },
})
export const toPage = message({
  /**
   * It plays this match from now on, or with `follows` plays it along beside another page until it hears 'leads'. What is kept of it comes first, then `starts`. `tries`: so often it has ended by a fault, one time shortly after the other. `map`: as the settings name it, since a page
   * may have to get its files first.
   */
  begins: { match: text(40), map: text(200), tries: upTo(99), follows: flag },
  /** A piece of what is kept, or has come of the program's words for the relay before. */
  file: { name, isPacked: flag, size: upTo(MOST_KEPT), at: uint, bytes: blob(LARGE_PIECE) },
  starts: {},
  /** What the page that leads has written down since, for the one that plays along. */
  entries: { bytes: blob(MOST_SAID) },
  /** That one is gone. */
  leads: {},
  /** By this the relay knows again who has had the match, also when it has lost everything else. It changes with those who are in it. */
  word: { word: exactly(16) },
  /** The relay has begun anew, or something was lost when a line broke off. The lines of guests with a lower number than `from` are no more, and the relay needs all that is written down of the match. */
  again: { from: uint },
  /** To the page that leads: another one plays along, and gives the states. */
  followed: { is: flag },
  /** The match is over, or somebody else has it. */
  ends: {},
  /** What the relay says to the program: toMachine of machines.ts */
  said: { bytes: blob(MOST_SAID) },
  opened: { line: uint, name: text(40) },
  message: { line: uint, bytes: blob(0x10000) },
  closed: { line: uint },
  /** So many pieces of the newest file have come. */
  has: { at: uint },
  here: {},
})
export type FromPage = ValueOf<typeof fromPage>
export type ToPage = ValueOf<typeof toPage>
