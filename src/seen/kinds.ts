// What the numbers in events, notes and facts of a letter mean. The host in Rust has the same in rust/seen/src/kinds.rs, and test/seen.test.ts holds the two lists against each other.

/** An event: [things: names, or -1 for whom he does not see] {number} (words), and where. Of the kinds in NAMED the number is for a text: NOTE.NAME of this number has it. */
export const KIND = {
  /** [on whom] {effect}, or at a place */
  EFFECT: 0,
  /** [from whom] {sound}, or from a place */
  SOUND: 1,
  /** [who, at whom] {weapon} (slot, barrel), end: where it goes */
  SHOT: 2,
  /** [whose] {weapon}: it bursts there */
  BURST: 3,
  /** [who] {kind of damage} */
  HIT: 4,
  /** [who] {kind of death} (kind of damage) */
  DIED: 5,
  /** {label} */
  MESSAGE: 6,
  /** {message of the headquarters} */
  EVA: 7,
  /** {label} (amount, color) */
  FLOATING: 8,
  /** [laser, from whom, at whom] {bone} , place: from, end: to */
  LASER: 9,
  /** [stream, source, drop, at whom], end: where it goes */
  STREAM: 10,
  /** [on whom] {system} (frames, x, y, z seen from him) */
  PARTICLES: 11,
  /** {system} (the 9 numbers of its matrix that turn it, of 1024) */
  PARTICLES_AT: 12,
  /** [from whom] {sound} (is it on) */
  LOOP: 13,
  /** [who] (frames, is it a loop) */
  ANIMATION: 14,
  /** [who, by whom] */
  FLASH: 15,
  /** [who] {its state} (laser, does it leave a mark), end: where the beam burns */
  UPLINK: 16,
  /** [on whom] {system} (slot, x, y, z seen from him) */
  SMOKE: 17,
  /** [on whom] (first slot, last slot + 1) */
  SMOKE_ENDS: 18,
  /** [whose] {texture} (place, player, radius, opacities of 1024, kind, frames of its throb, color, only for its owner) */
  DECAL: 19,
  DECAL_MOVES: 20,
  DECAL_ENDS: 21,
  /** {system} */
  STRAFED: 22,
  /** (size) */
  SCORCH: 23,
  /** [who] {tint} (is it on) */
  TINT: 24,
  SELECTED: 25,
  DESELECTED: 26,
  /** [who] (x, y, z of 64) */
  OFFSET: 27,
  /** [who] (is he) */
  HIDDEN: 28,
  /** [from whom] {sound} */
  ONCE: 29,
  /** [who] (is it on, range, whole range, frames) */
  GRID: 30,
  /** [who] {event of the radar} */
  RADAR: 31,
  /** [who, by whom] {what} (number) */
  DONE: 32,
  /** [from whom] {sound of MiscAudio} */
  MISC_SOUND: 33,
  HEALED: 34,
  /** [who] {1: yours} */
  DETECTED: 35,
  /** [who, whom he has found ...] */
  PING: 36,
  /** {animation} (1/64 seconds, 1/64 that it rises in a second) */
  ICON: 37,
  /** [who] (how many are shown, their names, those that are hidden) */
  SUB_OBJECTS: 38,
  /** {script} (is it false, place, calling team, team, player) */
  SCRIPT: 39,
  /** [who] (is it over): a wave runs from there */
  WAVE: 40,
  /** [who] (picture): its animation stands at this one of its pictures */
  ANIMATION_AT: 41,
  /** [who] (in the colour of his side, shadow, and the names of its model, of three animations and of an effect): what a piece of debris looks like */
  DEBRIS: 42,
  /** [who] (frames, does it come) */
  FADE: 43,
  /** [who] (length now, and when it is down, in 64ths of a unit): the rope with this number hangs from the place. */
  ROPE: 44,
  /** [who] (frames until they are gone): it lets go of all its ropes */
  ROPES_FALL: 45,
  /** [who] (1024 times its pitch, and its roll): so a parachute sways with whom it carries */
  SWAY: 47,
  /** [who] (for each gun at its windows: which of them, does it flash, 1024 times its angle, and 64 times x, y and z from the middle of the house): all that it has from now on */
  GUNS: 46,
} as const
/** Their number is for a text. */
export const NAMED: ReadonlySet<number> = new Set([
  KIND.EFFECT, KIND.SOUND, KIND.SHOT, KIND.BURST, KIND.MESSAGE, KIND.FLOATING, KIND.LASER, KIND.PARTICLES, KIND.PARTICLES_AT, KIND.LOOP, KIND.SMOKE, KIND.DECAL, KIND.STRAFED, KIND.ONCE, KIND.MISC_SOUND, KIND.ICON,
])

/** A note: a list of words about a thing or a player. */
export const NOTE = {
  /** His own thing: 4 words of ObjectStatusMaskType, 4 of DisabledMaskType, 4 of its own upgrades, what it is at (`deeds` in rust/engine/src/twins.rs), its bonus and its set of weapons, the most health it can have, 1 + the names of who has made it and who builds it, and its command set when it is another than its kind's */
  STATE: 0,
  /** What is being made there: of each entry its type, what, its number, how far in percent, frames, how many of how many, door */
  PRODUCTION: 1,
  /** Of each of its powers 6: the frame in which it is ready, how often it is halted, since when, at which part, the frame of its player, is it at work */
  POWERS: 2,
  /** The slot in hand, and of each of 3 weapons: state, shots, and the frames in which it may shoot, is ready to shoot, began to load */
  WEAPONS: 3,
  /** A player's own: rank (5), radars (3), until when his power is off, upgrades that he has (4) and that are being made (4), and then 6 for each change of his prices: for which kinds (4), by what part (the bits of a float), by how many buildings */
  PLAYER: 4,
  /** His sciences: how many he has, how many are forbidden, how many hidden, and then their names */
  SCIENCES: 5,
  /** Of a player, for all: of each superweapon that has a clock on the screen the frame in which it is ready and whether it is halted, and then their names */
  CLOCKS: 6,
  /** Of a player, for all: is he alive, and does he only watch. What he plays chance may have decided, and then it is nobody's business before the end. Behind that, for whoever watches and for nobody who plays: what he has, what he has lost and who has beaten him (`rowOf` in src/warmap/person.ts) */
  WHO: 7,
  /** Of a player, for all when it is over: what stands in the score (9), and then the name of his side */
  SCORE: 8,
  /** Of any thing, for all who see it: the 4 words of ObjectStatusMaskType and the 4 of DisabledMaskType that can be seen, its bonus as far as it shows, where its second turret looks and how far up (256 and 64 steps) */
  SEEMS: 9,
  /** For its own side: as what it is disguised, and as whose */
  DISGUISE: 10,
  /** About the number that an event or a note gives: how many bytes the text has, and its bytes, four in a word */
  NAME: 11,
  /** His airfield or carrier: of each of its places 1 when somebody is being made there, and then 1 + the name of who has it */
  PARKING: 12,
  /** How many boxes there are: in a pile of supplies for whoever sees it, in a truck or on a worker for his own side */
  BOXES: 13,
  /** His hole: what rises from it (a look), and then 1 + the name of the building that does so already */
  HOLE: 14,
  /** What only few of his own have: which of it (`more` in rust/engine/src/twins.rs), a dozer's task, what a transport helicopter does near the ground, until when a missile is locked on to a jet, which of its modules have had their upgrade, when a charge goes off, when it makes something the next time and since when it waits for that, its formation, and how many words of its way from waypoint to waypoint follow. Then 1 + the names of what the task is about, of whose it is, on whom the charge sticks, and of its own people */
  MORE: 15,
} as const

/** Places in the facts of a player */
export const FACT = { MONEY: 0, PRODUCTION: 1, CONSUMPTION: 2, SKILL: 3, SCIENCE: 4, RANK: 5 } as const

export function wordsOf(text: string): Int32Array {
  const words = new Int32Array(1 + Math.ceil(text.length / 4))
  words[0] = text.length
  for (let i = 0; i < text.length; i++) words[1 + (i >> 2)]! |= (text.charCodeAt(i) & 0xff) << 8 * (i & 3)
  return words
}
/** The texts that stand one behind the other from this place to the end. */
export function textsOf(words: ArrayLike<number>, at: number): string[] {
  const texts: string[] = []
  for (; at < words.length && words[at]! >= 0; at += 1 + Math.ceil(words[at]! / 4)) texts.push(textOf(words, at))
  return texts
}
export function textOf(words: ArrayLike<number>, at = 0): string {
  let text = ''
  for (let i = 0; i < Math.min(words[at]!, 4 * words.length); i++) text += String.fromCharCode((words[at + 1 + (i >> 2)]! >> 8 * (i & 3)) & 0xff)
  return text
}
