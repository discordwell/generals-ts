// What ten.ts counts, for tools/macround.ts too.

export interface Ten {
  games: number
  begun: number
  good: number
  /** The browser has ended the page so many seconds after this game began. */
  fell: { game: number; second: number }[]
  /** This one has not come to its end, and the page was still there. */
  stopped: { game: number; why: string }[]
  /** Milliseconds of Date.now(): when this game began, and when the page was last seen alive. Whoever finds it on a page that is just being loaded knows that the one before was ended. */
  running: { since: number; alive: number } | null
  /** What plays, as the page has found it */
  engine: string
  /** Of a match in a room that somebody else has made: the code of the last one */
  room?: string
}

export const fresh = (games: number): Ten => ({ games, begun: 0, good: 0, fell: [], stopped: [], running: null, engine: '' })
/** What a page that is just being loaded makes of what the one before has left. */
export function arrive(ten: Ten): Ten {
  const { running, begun, fell } = ten
  return running === null ? ten : { ...ten, running: null, fell: [...fell, { game: begun, second: Math.round((running.alive - running.since) / 1000) }] }
}
export const isOver = ({ begun, games, running }: Ten): boolean => begun >= games && running === null
/** The word in large letters, and what stands below it. */
export function wordsOf(ten: Ten): [string, ...string[]] {
  const { begun, games, good, fell, stopped, engine } = ten, done = good + fell.length + stopped.length
  return [
    `${fell.length} of ${done}`, `${isOver(ten) ? 'Done. ' : ''}So many games have ended the page.`, isOver(ten) ? `${good} of ${games} went on to their end.` : `Game ${begun} of ${games}. Leave this page in front.`,
    ...fell.map(({ game, second }) => `Game ${game}: the page was gone ${second} s after the start.`), ...stopped.map(({ game, why }) => `Game ${game}: ${why}`), engine,
  ].filter(text => text !== '') as [string, ...string[]]
}
/** For whoever can read nothing but the title of a window */
export const titleOf = ({ begun, games, fell, good, stopped }: Ten, now: string): string => `begun ${begun} of ${games}, ended by itself ${fell.length}, good ${good}, stopped ${stopped.length}, now: ${now}`
