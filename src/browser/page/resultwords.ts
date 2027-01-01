// How the host reads what stays of a match (results.ts).

import type { MatchFile } from '../../net/record.ts'

export const timeOf = (seconds: number): string => `${seconds >= 3600 ? `${Math.floor(seconds / 3600)}:${String(Math.floor(seconds / 60) % 60).padStart(2, '0')}` : Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
export const nameOf = ({ name, computer, place }: MatchFile['players'][number]): string => name || (computer ? `Computer ${place} (${computer})` : `Player ${place}`)
export const mapOf = ({ map }: Pick<MatchFile, 'map'>): string => map.slice(map.lastIndexOf('/') + 1)

/** In a few words, as the host reads it and says it aloud. */
export function outcome({ ended, players }: Pick<MatchFile, 'ended' | 'players'>): string {
  if (ended === 'ended') return 'Ended by the host'
  if (ended === 'left') return 'Everybody left'
  if (ended === 'unclear') return 'Not clear: the players\' computers disagree'
  const winners = players.filter(({ won }) => won), teams = new Set(winners.map(({ team }) => team)), [team] = teams
  if (winners.length === 0) return 'Nobody won'
  if (winners.length > 3 && teams.size === 1 && team) return `Team ${team} won (${winners.length} players)`
  return `${winners.slice(0, 3).map(nameOf).join(', ')}${winners.length > 3 ? ` and ${winners.length - 3} more` : ''} won`
}
