// In a room for more than eight nobody chooses a colour, a place on the map or a team: each slot has the place of its number, and for each place of the map the host's page has said which color it has and, where he wants teams, which team.

import { COLORS, TEAMS, USUAL_SLOTS, type Values } from './protocol.ts'

export const numberIn = (value: string | undefined, other: number): number => (/^-?\d{1,9}$/.test(value ?? '') ? Number(value) : other)
const listIn = (value: string | undefined): string[] => (value ? value.split(',') : [])

export type Deal = (place: number) => { color: number; start: number; team: number }
/** Of a room with so many slots and these values. Null: there everybody chooses for himself. -1 is left to chance. */
export function dealt(slots: number, values: Values): Deal | null {
  if (slots <= USUAL_SLOTS) return null
  const colors = listIn(values.get(COLORS)), teams = listIn(values.get(TEAMS))
  return place => ({ color: numberIn(colors[place], -1), start: place < colors.length ? place : -1, team: numberIn(teams[place], -1) })
}
