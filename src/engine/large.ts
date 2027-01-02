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
 * Who has the frames of the games that begin here: where the engine in Rust is there, its name and its build (src/rust/line.ts), as in rust1.5D0C41AA. '' is this engine. A room plays the one that all its players have (room.ts), and a recording is played by the one that has made it.
 */
export const PlayedBy = {
  engine: '',
  /** These are left to the engine in TypeScript: MISSIONS in src/browser/page/which.ts. */
  leavesMissions: false,
  leavesChallenge: false,
  /** In a room for up to eight this page says nothing of its engine in Rust, so all of them play the one in TypeScript. With more there is no other. */
  leavesRooms: false,
}
/** Two builds of it may come to other states. */
export const isSameEngine = (a: string, b: string): boolean => a.split('.')[0] === b.split('.')[0]

/**
 * Whether the game that runs is a large battle. It is set when a game starts, before the map loads, and again off at the end of GameEngine::reset: what depends on it is made while the map loads, and not in a constructor or in reset.
 */
export const Large = { on: false }

/**
 * The fourth level of computer players, above Hard (docs/levels.md). The engine in Rust has it, by the rules Optimized; anywhere else it plays like Hard, and whoever chooses it reads so.
 * The name was asked for on 2027-01-01, and so was its place behind Hard.
 */
export const BRUTAL = 'Brutal'
/** The same where somebody chooses it. The owner, 2027-01-02: until it beats Hard the menus say "in progress" behind it (docs/levels.md has the numbers). Then this goes away and BRUTAL stands there. */
export const BRUTAL_CHOICE = `${BRUTAL} (in progress)`
/** Why it is not itself here, or '' */
export function whyNoBrutal(rules: number): string {
  if (PlayedBy.engine === '') return 'Brutal is a computer player of the engine in Rust. This page plays the one in TypeScript, and there Brutal plays like Hard. You choose the engine in the settings of the start page.'
  return rules === RULES_LARGE_BATTLES ? '' : 'Brutal needs the rules Optimized. By the rules Original it plays like Hard.'
}
