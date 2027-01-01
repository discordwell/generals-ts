// Who is in a mission: the sides of a map, who of them is played by a person, and the groups that each has.

import { type Change, inOrder } from './doc.ts'
import type { MapData, Props, Side, Spot, Team, Thing } from './map.ts'
import { textOf, usesOf } from './names.ts'

export const nameOf = (side: Side): string => textOf(side.props.playerName)
/** The side of whoever plays: the first that a map gives to a person. Another one is on the map for together, and comes in no file. */
export const playerOf = (map: MapData): Side | null => inOrder(map.sides).find(({ props }) => props.playerIsHuman === true) ?? null
/** A map for a skirmish has a side for each army that a computer may have there. In a mission nobody is in them. */
export const isSpare = (side: Side): boolean => /^Skirmish/.test(nameOf(side))
/** Sides that somebody fights: not the one without a name, who owns what belongs to nobody, and no civilians. */
const fights = (side: Side): boolean => nameOf(side) !== '' && !isSpare(side) && !/Civilian$/.test(textOf(side.props.playerFaction))
/** Whom the player fights: who is called his enemy, else the first who fights at all */
export function enemyOf(map: MapData): Side | null {
  const player = playerOf(map), others = inOrder(map.sides).filter(side => side !== player && fights(side)), name = player ? nameOf(player) : ''
  const called = player ? textOf(player.props.playerEnemies).split(/\s+/) : []
  const isEnemy = (side: Side): boolean => called.includes(nameOf(side)) || textOf(side.props.playerEnemies).split(/\s+/).includes(name)
  const hasSome = (side: Side): boolean => groupsOf(map, side).some(group => membersOf(map, textOf(group.props.teamName)).length > 0)
  return others.find(side => isEnemy(side) && hasSome(side)) ?? others.find(isEnemy) ?? others.find(hasSome) ?? others[0] ?? null
}

export const groupsOf = (map: MapData, side: Side): Team[] => inOrder(map.teams).filter(({ props }) => textOf(props.teamOwner) === nameOf(side))
export const groupOf = (map: MapData, name: string): Team | null => [...map.teams.values()].find(({ props }) => textOf(props.teamName) === name) ?? null
/** Who of a group stands on the map from the beginning */
export const membersOf = (map: MapData, group: string): Thing[] => inOrder(map.things).filter(({ props }) => textOf(props.originalOwner) === group)

/** Whoever has somebody, a group or a script, or of whom a sentence speaks, is needed. */
export const isNeeded = (map: MapData, side: Side, uses = usesOf(map)): boolean => groupsOf(map, side).length > 1 || membersOf(map, `team${nameOf(side)}`).length > 0 || side.builds.length > 0
  || [...map.scripts.values()].some(script => script.side === side.id) || uses.some(({ named, name, in: list }) => named === 'side' && name === nameOf(side) && list === 'scripts')
export const withoutSide = (map: MapData, side: Side): Change[] => [{ in: 'sides', was: side, is: null }, ...groupsOf(map, side).map((was): Change => ({ in: 'teams', was, is: null }))]
/** The game has room for 16, and puts somebody who looks on beside them. */
export const MOST_SIDES = 15

/** A new side with the group that each has, as SidesList::addPlayerByTemplate makes them. Whoever is played by a person is everybody's enemy who fights, until somebody says otherwise. */
export function newSide(map: MapData, newId: () => number, wish: string, title: string, faction: string, isHuman: boolean): Change[] {
  const name = wish.replaceAll(' ', '') // Friends and enemies stand in one text with a space between them.
  const others = inOrder(map.sides).filter(fights), foes = others.filter(side => isHuman || side.props.playerIsHuman === true)
  const with_ = (list: string, one: string): string => [...list.split(/\s+/).filter(name => name !== '' && name !== one), one].join(' ')
  const props: Props = { playerName: name, playerIsHuman: isHuman, playerDisplayName: { text: title }, playerFaction: faction, playerAllies: '', playerEnemies: foes.map(nameOf).join(' ') }
  // With the first who plays, a map for a skirmish becomes a mission, and the sides that wait there for computers would take the room of others.
  const uses = usesOf(map), gone = isHuman ? inOrder(map.sides).filter(side => isSpare(side) && !isNeeded(map, side, uses)) : []
  if (map.sides.size - gone.length >= MOST_SIDES) throw new Error(`There is room for ${MOST_SIDES} sides and no more.`)
  return [
    ...gone.flatMap(side => withoutSide(map, side)),
    ...foes.map((was): Change => ({ in: 'sides', was, is: { ...was, props: { ...was.props, playerEnemies: with_(textOf(was.props.playerEnemies), name) } } })),
    { in: 'sides', was: null, is: { id: newId(), props, builds: [] } },
    { in: 'teams', was: null, is: { id: newId(), props: { teamName: `team${name}`, teamOwner: name, teamIsSingleton: true } } },
  ]
}

/** What a new thing says of itself, as the original's editor writes it */
export const USUAL: Props = { objectInitialHealth: 100, objectEnabled: true, objectIndestructible: false, objectUnsellable: false, objectPowered: true, objectRecruitableAI: true, objectTargetable: false }

/** So far two men stand from each other. */
const APART = 16
/** The places of a crowd around one: the middle, then round after round, the nearest first. Nobody stands where somebody is. */
export function placesAround([x, y]: Spot, many: number, taken: readonly Spot[]): Spot[] {
  const free: Spot[] = []
  for (let ring = 0; free.length < many && ring < 60; ring++) {
    for (let n = 0, count = Math.max(1, ring * 6); n < count && free.length < many; n++) {
      const angle = 2 * Math.PI * n / count, at: Spot = [Math.round(x + Math.cos(angle) * ring * APART), Math.round(y + Math.sin(angle) * ring * APART)]
      if (taken.every(([a, b]) => Math.hypot(a - at[0], b - at[1]) >= APART * 0.9)) free.push(at)
    }
  }
  return free
}
/** So many of a kind for a group, around a place. Who came last goes first when there shall be fewer. */
export function setCount(map: MapData, newId: () => number, group: string, kind: string, count: number, at?: Spot, looksAt?: Spot): Change[] {
  const all = membersOf(map, group), some = all.filter(({ name }) => name === kind), model = some[0] ?? all[0]
  if (count < some.length) return some.slice(Math.max(0, count)).map((was): Change => ({ in: 'things', was, is: null }))
  const middle: Spot = at ?? (all.length > 0 ? [all.reduce((sum, { x }) => sum + x, 0) / all.length, all.reduce((sum, { y }) => sum + y, 0) / all.length] : [0, 0])
  const angle = looksAt ? Math.atan2(looksAt[1] - middle[1], looksAt[0] - middle[0]) : model?.angle ?? 0
  const { objectName: _, ...props } = model?.props ?? { ...USUAL, originalOwner: group }
  return placesAround(middle, count - some.length, [...map.things.values()].filter(({ x, y }) => Math.hypot(x - middle[0], y - middle[1]) < 1000).map(({ x, y }): Spot => [x, y]))
    .map(([x, y]): Change => ({ in: 'things', was: null, is: { id: newId(), name: kind, x, y, z: 0, angle, flags: 0, props } }))
}

/** What stands in a group that comes later: up to seven kinds, with how many of each (teamUnitType1 to 7) */
export const laterOf = ({ props }: Team): { slot: number; kind: string; count: number }[] => [1, 2, 3, 4, 5, 6, 7].flatMap(slot => {
  const kind = textOf(props[`teamUnitType${slot}`]), count = Number(props[`teamUnitMaxCount${slot}`] ?? 0)
  return kind === '' || count <= 0 ? [] : [{ slot, kind, count }]
})
/** The properties of a group with so many of a kind in a slot. 0 takes it out. */
export function withLater(props: Props, slot: number, kind: string, count: number): Props {
  const { [`teamUnitType${slot}`]: _, [`teamUnitMinCount${slot}`]: _min, [`teamUnitMaxCount${slot}`]: _max, ...rest } = props
  return kind === '' || count <= 0 ? rest : { ...rest, [`teamUnitType${slot}`]: kind, [`teamUnitMinCount${slot}`]: count, [`teamUnitMaxCount${slot}`]: count }
}
