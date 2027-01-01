import type { Second } from './track.ts'

/** Who was beaten, in which second, and by whom. `isLate`: that one was gone himself by then, and it was done by what he had fired before. */
export interface Fall { at: number; player: number; by: number | null; isLate: boolean }

/** A blow counts half after 23 seconds of the game: who beat somebody is who struck him at the end, and not who struck him most in an hour. */
const LEFT = 0.97

/**
 * Of a whole war. An army falls once, behind the last second in which it has anything at all: for a moment it may have nothing, and then build again. Only who is still there himself can have beaten it, as long as any of those has struck it.
 */
export function fallsOf(players: readonly number[], seconds: readonly Pick<Second, 'things' | 'hits'>[]): Fall[] {
  const last = new Map(players.map(player => [player, -1]))
  for (const [at, { things }] of seconds.entries()) for (let i = 0; i < things.length; i += 6) last.set(things[i]!, at)
  const falls: Fall[] = [], blows = new Map<number, Map<number, number>>()
  for (const [at, { hits }] of seconds.entries()) {
    for (const his of blows.values()) for (const [who, many] of his) if (many < 1e-6) his.delete(who); else his.set(who, many * LEFT)
    for (let i = 0; i < hits.length; i += 2) {
      const [who, whom] = [hits[i]!, hits[i + 1]!], his = blows.get(whom) ?? new Map<number, number>()
      blows.set(whom, his.set(who, (his.get(who) ?? 0) + 1))
    }
    for (const player of players) {
      if (last.get(player)! !== at - 1) continue
      const all = [...blows.get(player) ?? []].filter(([who]) => who !== player).sort(([, a], [, b]) => b - a), by = all.find(([who]) => last.get(who)! >= at) ?? all[0]
      falls.push({ at, player, by: by?.[0] ?? null, isLate: by !== undefined && last.get(by[0])! < at })
    }
  }
  return falls
}
