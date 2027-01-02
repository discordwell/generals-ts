// Not in the C++, which has 8 slots and 16 players: what both numbers are on a page for more of them. Only the engine in Rust plays such a game. This one begins its map and shows it.
// The lists of the engine are as long as these numbers from the moment in which its files are loaded, so whoever wants more says it before that: src/browser/page/many.ts.

import { MAX_SLOTS as SLOTS } from './constants.ts'
import { MAX_PLAYER_COUNT as PLAYERS } from './enums.ts'

const isForMany = 'isForMany' in globalThis

/** So many players the windows of the original have a row for. */
export const ROWS = SLOTS
/** 64 who play. Beside them the neutral one, the civilian, the watcher, and whoever a map brings of its own. */
export const MAX_SLOTS: number = isForMany ? 64 : SLOTS
export const MAX_PLAYER_COUNT: number = isForMany ? 80 : PLAYERS
/** So many counters, flags and lists of targets the scripts can have: those of each computer have names of their own. MAX_COUNTERS, MAX_FLAGS and MAX_ATTACK_PRIORITIES of ScriptEngine.h */
export const MAX_SCRIPT_NAMES: number = isForMany ? 0xffff : 256
/** Of so many armies the scripts of computers may speak: 16 in the C++, and the game has 13 with the civilians. A mod with four more has the last ones behind them, and their computers did nothing. */
export const MOST_SKIRMISH_SIDES = 64
