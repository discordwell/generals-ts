// A match of so many armies that begins with the address of the page: ?rust&armies=64. Computers play all of them, everybody against everybody, and whoever sits here watches, or has one of them with &play=1. Nothing else has to be clicked.
// The menu of a skirmish begins one too (offer.ts), with more to choose.

import type { Level } from '../../browser/page/manyseats.ts'

/** What is chosen for it. Who says no more than the address does gets the rest as it always was. */
export interface Choice {
  /** How many computers */
  count: number
  /** The name of the map's folder */
  map: string
  /** &play=1: whoever sits here has one of the armies, that of this number, and does not watch. 0: he watches. */
  me: number
  /** Of all computers, &level=hard. Empty: medium and hard, by chance */
  level: Level | ''
  /** &teams=4: so many, and who stands beside each other belongs together. 0: everybody against everybody */
  teams: number
}
export interface Asked extends Choice {
  seed: number
  /** What he plays, as the game's files call it without the word Faction: &army=China. Empty: by chance */
  army: string
  /** What else the menu has, when it was begun there */
  menu?: { name: string; color: number; cash: number; limit: number; speed: number; reach: number; proRules: string; balance: string }
}

const MOST = 64
/** The maps of this repository that have room for so many. */
const MAPS: readonly (readonly [number, string])[] = [[16, 'Cinder Lake'], [32, 'Reedwater'], [MOST, 'Meridian']]

export const seedByChance = (): number => 1 + Math.floor(Math.random() * 1e6)
/** What is not asked for: the largest map, and another match each time */
export const usualMatch = (count: number, me = 0): Asked => ({ count, map: MAPS.find(([room]) => count <= room)![1], seed: seedByChance(), me, army: '', level: '', teams: 0 })

/** &show=64 says the same: so it was called first. */
export const armiesIn = (words: URLSearchParams): string | null => words.get('armies') ?? words.get('show')

const LEVELS: readonly string[] = ['easy', 'medium', 'hard', 'brutal'] satisfies Level[]
const levelIn = (word: string | null): Level | '' => (word !== null && LEVELS.includes(word) ? (word as Level) : '')
/** &map=Lantern City says another map, and &seed=7 always the same game. */
export function matchAsked(words = new URLSearchParams(location.search)): Asked | null {
  const armies = armiesIn(words)
  if (armies === null) return null
  const count = Math.min(MOST, Math.max(2, Math.trunc(Number(armies)) || MOST))
  const usual = usualMatch(count, words.has('play') ? Math.min(count, Math.max(1, Math.trunc(Number(words.get('play'))) || 1)) : 0)
  return { ...usual, map: words.get('map') ?? usual.map, seed: Number(words.get('seed')) || usual.seed, army: words.get('army') ?? '', level: levelIn(words.get('level')), teams: Math.max(0, Math.trunc(Number(words.get('teams'))) || 0) }
}
