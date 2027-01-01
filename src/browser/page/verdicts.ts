// What ready.ts says of what it has found, in words for people who do not know what a browser is: what is good enough, and else what to do about it.

import { inShort } from './folders.ts'
import type { Tried } from './trial.ts'

export type Verdict = [isGood: boolean, words: string]
const good = (words = 'Good.'): Verdict => [true, words]
const bad = (words: string): Verdict => [false, words]

/** What the battle has come to, and how many pictures a second were there. */
export type Battle = Tried & { pictures: number }

/** What is enough: milliseconds to the host and back, and so many more now and then, kilobits a second, parts of the full speed, and pictures a second. */
const ENOUGH = { trip: 250, uneven: 250, line: 1000, speed: 0.95, pictures: 25 }
/** Names under which browsers let the processor draw. */
const PROCESSOR = /swiftshader|llvmpipe|softpipe|software|basic render/i

export const aboutBrowser = (isNew: boolean): Verdict => (isNew ? good() : bad('Too old. Get the newest Chrome, Edge or Firefox.'))

const isCard = (name: string | null): boolean => name !== null && !PROCESSOR.test(name)
/** `card` is null where there is no WebGL 2, and `battle` where the game did not run to its end. */
export function aboutGraphics(card: string | null, battle: Battle | null): Verdict {
  if (!isCard(card)) return bad('None. Update the driver of your graphics card, or use another computer.')
  if (!battle) return good()
  const pictures = Math.round(battle.pictures)
  return isWeak(card, battle) ? bad(`Weak: ${pictures} pictures a second. Make the window smaller.`) : good(`Good: ${pictures} pictures a second.`)
}
/** Then Graphics: Original may be enough, and the page offers it. */
export const isWeak = (card: string | null, battle: Battle | null): battle is Battle => isCard(card) && battle !== null && Math.round(battle.pictures) < ENOUGH.pictures

/** `isDamaged`: what to do stands in the line about the files. */
export function aboutBattle(battle: Battle | null, isDamaged = false): Verdict {
  if (!battle) return bad(isDamaged ? 'The game does not run with these files.' : 'The game does not run here. Load this page again, or try another browser.')
  const speed = battle.ran / battle.wanted
  return speed >= ENOUGH.speed ? good('Full speed.') : bad(`${Math.floor(speed * 100)} % of full speed. Close other programs, and plug in the charger.`)
}

const CABLE = 'Use a cable in place of Wi-Fi, or sit close to the router.'
/** `trips` are milliseconds there and back of small questions, one after the other, and `speed` kilobits a second. Null: nobody answers. */
export function aboutLine(line: { trips: number[]; speed: number } | null): Verdict {
  if (!line || line.trips.length < 3) return bad('The host does not answer. Ask for a new link.')
  const trips = line.trips.toSorted((a, b) => a - b), trip = trips[trips.length >> 1]!, late = trips.at(-2)! // One may be late for any reason.
  if (trip > ENOUGH.trip || line.speed < ENOUGH.line) return bad(`Slow: ${Math.round(trip)} ms. ${CABLE}`)
  return late - trip > ENOUGH.uneven ? bad(`Unsteady. ${CABLE}`) : good(`Good: ${Math.round(trip)} ms.`)
}

/** Whether the rules are those of the host, by their checksums. `mods` are those with other rules that the player has chosen to use: the page can leave them out. */
export function aboutRules(host: string, own: string, mods: string[]): Verdict {
  if (host === own) return good('Yes.')
  return bad(mods.length > 0 ? `No. You use a mod: ${inShort(mods)}.` : 'No. Yours is an old version. Install the patch 1.04.')
}
