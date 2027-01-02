// The dice and the count of the blind trial (blind.ts), and what it says of them.

export type Steps = 30 | 60
export type Letter = 'A' | 'B'
export const LETTERS: readonly Letter[] = ['A', 'B']

/** A match as the page asks for it. All but `steps` is the same for both of a round. */
export interface Pairing {
  steps: Steps
  seed: number
  /** As the game's files call it, without the word Faction */
  army: string
  /** So many computers, on the smallest of the game's own maps that has just as many places as there are armies */
  foes: number
}
/** So many frames a match had with so many steps a second, as the engine that had them says. */
export type Ran = Record<Steps, number>

/** Which of both has 60. */
export const throwDice = (): Letter => LETTERS[crypto.getRandomValues(new Uint8Array(1))[0]! & 1]!

/** How many rounds he has liked 60 better, 30 better, and neither */
export interface Count { sixty: number; thirty: number; neither: number }
export const NONE: Count = { sixty: 0, thirty: 0, neither: 0 }
export const counted = (count: Count, sixty: Letter, answer: Letter | null): Count =>
  answer === null ? { ...count, neither: count.neither + 1 } : answer === sixty ? { ...count, sixty: count.sixty + 1 } : { ...count, thirty: count.thirty + 1 }

/** How often somebody who only guesses prefers one of them, whichever, at least `same` times in so many rounds */
export function byChance(same: number, rounds: number): number {
  let ways = 1, sum = 0
  for (let times = 0; times <= rounds; times++) {
    if (times >= same) sum += ways
    ways = ways * (rounds - times) / (times + 1)
  }
  return Math.min(1, sum * 2 / 2 ** rounds)
}
/** With fewer rounds even the same answer each time is luck. */
const ENOUGH = 5
/** Parts of a hundred, and what of a count may be luck in the same */
const LUCK = 5, chanceOf = ({ sixty, thirty }: Count): number => Math.round(byChance(Math.max(sixty, thirty), sixty + thirty) * 100)
/** Whoever has said so many times that he could not tell, and does not plainly prefer one of them, has answered too. */
const TIMES = 3
export const isTooSmall = (count: Count): boolean => count.neither >= TIMES && chanceOf(count) > LUCK
export function sayCount(count: Count): string {
  const { sixty, thirty, neither } = count, rounds = sixty + thirty, [steps, same] = sixty >= thirty ? [60, sixty] : [30, thirty]
  const untold = neither === 0 ? '' : ` ${neither === 1 ? 'Once' : `${neither} times`} you could not tell.`
  // 2027-01-02: asked for in these words.
  const answer = isTooSmall(count) ? " Then the difference is too small for you to feel, and that's good to know." : ''
  if (rounds === 0) return `${untold}${answer}`.trim()
  const chance = chanceOf(count)
  const luck = rounds < ENOUGH ? `That can be luck: play ${ENOUGH} rounds or more.` : chance <= LUCK ? 'That is hardly luck.' : `That can be luck: whoever only guesses gets there in ${chance} of 100 tries.`
  return `You preferred ${steps} in ${same} of ${rounds}.${untold}${answer || ` ${luck}`}`
}

/** Seconds from the click to the picture in which the unit moves, in a match alone: tools/blindtrial.ts */
const SEEN_AFTER: Record<Steps, number> = { 60: 0.04, 30: 0.07 }
/** A match that had other steps than it was to have for more than this part of its frames was no trial: this computer was too slow for 60, or he has loaded another game in it. */
const STRAYS = 0.05
const isTrue = (ran: Ran, steps: Steps): boolean => ran[steps] >= (1 - STRAYS) * (ran[30] + ran[60])
export function sayRound(sixty: Letter, ran: Record<Letter, Ran>): { isGood: boolean; words: string } {
  const thirty = sixty === 'A' ? 'B' : 'A', which = `In ${sixty} the game thought 60 times a second, and in ${thirty} 30 times.`
  if (!isTrue(ran[sixty], 60) || !isTrue(ran[thirty], 30)) return { isGood: false, words: `${which} But not all the time, so this round does not count. Your computer may have had too much to do: take fewer opponents.` }
  return { isGood: true, words: `${which} With 60 a unit moves about ${SEEN_AFTER[60]} seconds after your click, and with 30 about ${SEEN_AFTER[30]}.` }
}
