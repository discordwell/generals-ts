// Ours and not translated: the rules by which a game is played. GameInfo carries them, GameLogic::startNewGame puts them into force.

/** As in the original, bit by bit, with its limits */
export const RULES_ORIGINAL = 0
/** Thousands of units: another path finder, and none of the fixed numbers that forget or cut something */
export const RULES_LARGE_BATTLES = 1
export const RULES_COUNT = 2

/**
 * Whether the game that runs is a large battle. It is set when a game starts, before the map loads, and again off at the end of GameEngine::reset: what depends on it is made while the map loads, and not in a constructor or in reset.
 */
export const Large = { on: false }
