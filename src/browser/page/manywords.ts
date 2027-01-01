// What the list of a room for more than eight says and how it is laid out (manyroom.ts), without a page.

import type { Row, Seats } from './manyseats.ts'

/** As in "Fred, Ann and 10 more" */
export function some(names: readonly string[], most = 2): string {
  const rest = names.length - most
  return rest > 1 ? `${names.slice(0, most).join(', ')} and ${rest} more` : names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0] ?? ''
}
/** For whom the host waits before he can start. */
export const waitedFor = ({ rows }: Pick<Seats, 'rows'>): Row[] => rows.filter(({ kind, isReady, isHere, isHost }) => kind === 'player' && !isHost && !(isReady && isHere))
/** So many columns make the letters largest in a list of this size, and how large they are then, in points. */
export function columnsFor(count: number, width: number, height: number): { columns: number; size: number } {
  const sizes = [1, 2, 3, 4].map(columns => ({ columns, size: Math.min(height / Math.ceil(count / columns) * 0.68, width / columns / 21) }))
  return sizes.reduce((best, it) => (it.size > best.size ? it : best))
}
