// Ours and not translated: the rules by which a game is played. GameInfo carries them, GameLogic::startNewGame puts them into force.

/** As in the original, bit by bit, with its limits */
export const RULES_ORIGINAL = 0
/** Thousands of units: another path finder, and none of the fixed numbers that forget or cut something */
export const RULES_LARGE_BATTLES = 1
export const RULES_COUNT = 2
/**
 * What a program says of itself in a room, for each of these rules. Two programs that say the same come to the same states bit for bit, whatever they are made of and whenever, so they can play with each other. The number goes up with
 * each change after which a game comes to other states. That of the original's rules is the reference's. The word is the order in which units take their turns within a frame: that of the original.
 */
export const RULES_NUMBERS = ['1 exact', '5 exact']

/**
 * Who has the frames of the games that begin here: with ?rust the engine in Rust says its name and its build (src/rust/logic.ts), else it is this one. A room has one engine, and a recording is played by the one that has made it.
 */
export const PlayedBy = { engine: '', build: '' }

/**
 * Whether the game that runs is a large battle. It is set when a game starts, before the map loads, and again off at the end of GameEngine::reset: what depends on it is made while the map loads, and not in a constructor or in reset.
 */
export const Large = { on: false }
