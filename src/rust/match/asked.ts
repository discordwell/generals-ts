// A match of so many armies, everybody against everybody, that begins with the address of the page: ?rust&armies=64. Computers play all of them, and whoever sits here watches, or has one of them with &play=1. Nothing else
// has to be clicked.

export interface Asked {
  /** How many computers */
  count: number
  /** The name of the map's folder */
  map: string
  seed: number
  /** &play=1: whoever sits here has one of the armies, that of this number, and does not watch. 0: he watches. */
  me: number
  /** What he plays, as the game's files call it without the word Faction: &army=China. Empty: by chance */
  army: string
}

const MOST = 64
/** The maps of this repository that have room for so many. */
const MAPS: readonly (readonly [number, string])[] = [[16, 'Cinder Lake'], [32, 'Reedwater'], [MOST, 'Meridian']]

/** What is not asked for: the largest map, and another match each time */
export const usualMatch = (count: number, me = 0): Asked => ({ count, map: MAPS.find(([room]) => count <= room)![1], seed: 1 + Math.floor(Math.random() * 1e6), me, army: '' })

/** &show=64 says the same: so it was called first. */
export const armiesIn = (words: URLSearchParams): string | null => words.get('armies') ?? words.get('show')

/** &map=Lantern City says another map, and &seed=7 always the same game. */
export function matchAsked(words = new URLSearchParams(location.search)): Asked | null {
  const armies = armiesIn(words)
  if (armies === null) return null
  const count = Math.min(MOST, Math.max(2, Math.trunc(Number(armies)) || MOST))
  const usual = usualMatch(count, words.has('play') ? Math.min(count, Math.max(1, Math.trunc(Number(words.get('play'))) || 1)) : 0)
  return { ...usual, map: words.get('map') ?? usual.map, seed: Number(words.get('seed')) || usual.seed, army: words.get('army') ?? '' }
}
