// Groups and sides beside the map: who is in a group, what he does until something happens, and who fights whom.

import { BLANKS } from '../../../editor/blanks.ts'
import { type Change, inOrder } from '../../../editor/doc.ts'
import { freeName } from '../../../editor/deeds.ts'
import type { Props, Side, Team, Value } from '../../../editor/map.ts'
import { namesOf, rename, textOf, usesOf } from '../../../editor/names.ts'
import { groupOf, isNeeded, isSpare, laterOf, membersOf, nameOf, newSide, playerOf, setCount, withLater, withoutSide } from '../../../editor/people.ts'
import { type Desk, inUse } from './desk.ts'
import { check, choice, field, make, press, text } from './look.ts'
import { type Option, pick } from './pick.ts'

const title = (side: Side): string => textOf(side.props.playerDisplayName) || nameOf(side) || 'Nobody'
export const sideTitles = (desk: Desk): [string, string][] => inOrder(desk.doc.map.sides).map(side => [nameOf(side), title(side)])
const armyOf = (desk: Desk, side: Side | undefined): string => desk.names.armies.find(({ name }) => name === textOf(side?.props.playerFaction))?.side ?? ''
/** Who can be in a group of this side: his own first */
function fighters(desk: Desk, side: Side | undefined): Option[] {
  const own = armyOf(desk, side)
  return desk.kinds.filter(({ sort }) => sort === 'INFANTRY' || sort === 'VEHICLE').sort(inUse(own)).map(({ name, title, side }) => ({ value: name, says: title || name, more: title ? `${side} ${name}` : side }))
}
export const soldierOf = (desk: Desk, side: Side): string => {
  const { soldiers } = desk.names, army = armyOf(desk, side)
  // A general has his own men or those of his country, and whoever has none at all takes the first there is.
  return soldiers[army] ?? Object.entries(soldiers).find(([name]) => army.startsWith(name))?.[1] ?? Object.values(soldiers)[0] ?? ''
}
const titleOf = (desk: Desk, kind: string): string => desk.kinds.find(({ name }) => name === kind)?.title || kind

const BY_THEMSELVES = [['teamOnCreateScript', 'When they come'], ['teamOnIdleScript', 'When they have nothing to do'], ['teamEnemySightedScript', 'When they see an enemy'], ['teamAllClearScript', 'When he is gone again'], ['teamOnUnitDestroyedScript', 'When one of them falls'], ['teamOnDestroyedScript', 'When all have fallen']] as const

/** One group. `open` is the kind whose list is open, and `turn` opens another one: both by the number of the group, since its name can change under the hand. */
export function groupCard(desk: Desk, name: string, open: string, turn: (open: string) => void): HTMLElement | null {
  const { doc } = desk, { map } = doc, group = groupOf(map, name)
  if (!group) return null
  const members = membersOf(map, name), later = laterOf(group), side = inOrder(map.sides).find(one => nameOf(one) === textOf(group.props.teamOwner)), newId = (): number => doc.newId()
  const set = (words: string, props: Props, more: readonly Change[] = []): void => doc.do(words, [{ in: 'teams', was: group, is: { ...group, props } }, ...more])
  const put = (key: string, value: Value): void => set('Change a group', { ...group.props, [key]: value })
  const line = (kind: string, count: number, change: (kind: string, count: number) => void): HTMLElement => {
    const key = `${group.id} ${kind}`
    return make('div', { className: 'who' }, text(String(count), to => change(kind, Math.min(100, Math.max(0, Math.round(Number(to)) || 0))), { type: 'number', min: '0', max: '100', ariaLabel: `How many: ${titleOf(desk, kind)}` }),
      make('button', { type: 'button', className: 'blank', textContent: titleOf(desk, kind), title: kind, data: { key }, onclick: () => turn(open === key ? '' : key) }), open === key ? pick(fighters(desk, side), kind, to => { turn(''); change(to, count) }) : null)
  }
  const kinds = [...new Set(members.map(({ name }) => name))]
  const mood = members.length > 0 ? Number(members[0]!.props.objectAggressiveness ?? 0) : Number(group.props.teamAggressiveness ?? 0)
  const scripts = namesOf(map, 'script')
  return make('section', { className: 'group', data: { of: String(group.id) } }, make('h3', { textContent: members.length > 0 ? `Group: ${members.length} there from the beginning` : later.length > 0 ? 'Group: comes later' : 'Group: nobody yet' }),
    field('Name', text(name, to => to.trim() !== '' && to.trim() !== name && doc.do('Rename a group', rename(map, 'group', name, freeName(new Set(namesOf(map, 'group')), to.trim()))))),
    ...kinds.map(kind => line(kind, members.filter(one => one.name === kind).length, (to, count) => doc.do('Change who is in a group',
      to === kind ? setCount(map, newId, name, kind, count) : members.filter(one => one.name === kind).map((was): Change => ({ in: 'things', was, is: { ...was, name: to } }))))),
    ...later.map(({ slot, kind, count }) => line(kind, count, (to, many) => set('Change who is in a group', withLater(group.props, slot, to, many)))),
    make('div', { className: 'row' }, press('And others', () => turn(open === `${group.id} +` ? '' : `${group.id} +`)), members.length > 0 ? press('Show them', () => desk.choose({ things: members.map(({ id }) => id), areas: [] })) : null),
    open === `${group.id} +` ? pick(fighters(desk, side), '', kind => {
      turn('')
      if (members.length > 0) doc.do('More for a group', setCount(map, newId, name, kind, members.filter(one => one.name === kind).length + 1))
      else set('More for a group', withLater(group.props, [1, 2, 3, 4, 5, 6, 7].find(slot => !later.some(one => one.slot === slot)) ?? 7, kind, 1))
    }) : null,
    field('Whose', choice(sideTitles(desk), textOf(group.props.teamOwner), to => put('teamOwner', to))),
    field('Until something happens they', choice(BLANKS.AI_MOOD.choices!.map(({ value, says }) => [String(value), says]), String(mood), to => set('Change what a group does', { ...group.props, teamAggressiveness: Number(to) },
      members.map((was): Change => ({ in: 'things', was, is: { ...was, props: { ...was.props, objectAggressiveness: Number(to) } } }))))),
    make('details', { open: BY_THEMSELVES.some(([key]) => textOf(group.props[key]) !== '') }, make('summary', { textContent: 'What they do by themselves' }),
      ...BY_THEMSELVES.map(([key, says]) => {
        const now = textOf(group.props[key]), all = [...new Set([...scripts, now])].filter(one => one !== '')
        return field(says, choice([['', 'nothing'], ...all.map((one): [string, string] => [one, one])], now, to => put(key, to)))
      })))
}

/** All groups of a map, for who looks for one */
export const groupList = (desk: Desk): Option[] => inOrder(desk.doc.map.teams).filter(({ props }) => textOf(props.teamName) !== `team${textOf(props.teamOwner)}`).map(({ props }: Team) => {
  const name = textOf(props.teamName), count = membersOf(desk.doc.map, name).length
  return { value: name, says: name, more: `${sideTitles(desk).find(([side]) => side === textOf(props.teamOwner))?.[1] ?? ''}${count > 0 ? `, ${count} there` : ''}` }
})

/** Who is in the mission: each side with its army, who plays it, its money, and how it stands to the player */
export function whoIsIn(desk: Desk, open: string, turn: (open: string) => void): HTMLElement {
  const { doc } = desk, { map } = doc, player = playerOf(map), sides = inOrder(map.sides).filter(side => nameOf(side) !== ''), uses = usesOf(map)
  const armies = desk.names.armies.map(({ name, title, side }): [string, string] => [name, title || side || name]), played = armies.filter((_, n) => desk.names.armies[n]!.isPlayed)
  const listed = (list: Value | undefined): string[] => textOf(list).split(/\s+/).filter(name => name !== '')
  /** How a side stands to the player is said by both of them. */
  const stands = (side: Side, how: string): void => {
    const change = (was: Side, other: string): Change => {
      const without = (key: string): string[] => listed(was.props[key]).filter(name => name !== other)
      return { in: 'sides', was, is: { ...was, props: { ...was.props, playerAllies: [...without('playerAllies'), ...how === 'friend' ? [other] : []].join(' '), playerEnemies: [...without('playerEnemies'), ...how === 'enemy' ? [other] : []].join(' ') } } }
    }
    doc.do('Who fights whom', [change(player!, nameOf(side)), change(side, nameOf(player!))])
  }
  const fight = (was: Side, other: Side, is: boolean): Change => {
    const without = (key: string): string[] => listed(was.props[key]).filter(name => name !== nameOf(other))
    return { in: 'sides', was, is: { ...was, props: { ...was.props, playerAllies: without('playerAllies').join(' '), playerEnemies: [...without('playerEnemies'), ...is ? [nameOf(other)] : []].join(' ') } } }
  }
  // A card that is drawn open says so too. Drawn anew at that it would be for ever, and nobody could write into it.
  const card = (side: Side): HTMLElement => {
    const { props } = side, set = (more: Props): void => doc.do('Change a side', [{ in: 'sides', was: side, is: { ...side, props: { ...props, ...more } } }]), isPlayer = side === player
    const how = player && listed(player.props.playerEnemies).includes(nameOf(side)) ? 'enemy' : player && listed(player.props.playerAllies).includes(nameOf(side)) ? 'friend' : 'neutral'
    return make('details', { data: { of: nameOf(side) }, open: open === `side ${nameOf(side)}`, ontoggle: event => { if ((event.target as HTMLDetailsElement).open && open !== `side ${nameOf(side)}`) turn(`side ${nameOf(side)}`) } }, make('summary', {}, title(side), make('small', { textContent: isPlayer ? 'you' : how })),
      field('Name', text(title(side), to => set({ playerDisplayName: { text: to } }))),
      field('Army', choice(armies.some(([name]) => name === textOf(props.playerFaction)) ? armies : [[textOf(props.playerFaction), textOf(props.playerFaction) || 'none'], ...armies], textOf(props.playerFaction), to => set({ playerFaction: to }))),
      check('A person plays it', props.playerIsHuman === true, to => doc.do('Who plays', sides.filter(one => one === side || to && one.props.playerIsHuman === true).map((was): Change => ({ in: 'sides', was, is: { ...was, props: { ...was.props, playerIsHuman: was === side && to } } })))),
      // The game puts it on top of what everybody begins with.
      field('More money', text(String(Number(props.playerStartMoney ?? 0)), to => set({ playerStartMoney: Math.max(0, Math.round(Number(to)) || 0) }), { type: 'number', min: '0', step: '500', title: 'On top of what the game gives everybody at the beginning. For less there is a sentence at "What happens": Set player’s money' })),
      field('Colour', make('input', { type: 'color', value: `#${(Number(props.playerColor ?? 0x808080) & 0xffffff).toString(16).padStart(6, '0')}`, onchange: event => { const color = Number.parseInt((event.target as HTMLInputElement).value.slice(1), 16); set({ playerColor: color, playerNightColor: color }) } })),
      player && !isPlayer ? field('To you', choice([['enemy', 'enemy'], ['neutral', 'neutral'], ['friend', 'friend']], how, to => stands(side, to))) : null,
      ...isPlayer ? [] : sides.filter(one => one !== side && one !== player && !isSpare(one)).map(one => check(`Fights ${title(one)}`, listed(props.playerEnemies).includes(nameOf(one)), is => doc.do('Who fights whom', [fight(side, one, is), fight(one, side, is)]))),
      isNeeded(map, side, uses) ? null : make('div', { className: 'row' }, press('Take it out', () => doc.do('Take a side out', withoutSide(map, side)))))
  }
  const add = make('div', { className: 'row' }, press(player ? 'Add an enemy' : 'Add you', () => turn(open === 'add' ? '' : 'add')))
  return make('section', {}, make('h3', { textContent: 'Who is in it' }), 
    // A map for a skirmish has a side for each army that somebody could choose. Only who is needed here is shown.
    ...sides.filter(side => !isSpare(side) || isNeeded(map, side, uses)).map(card), add,
    open === 'add' ? pick(played.map(([value, says]) => ({ value, says })), '', army => {
      turn('')
      const name = freeName(new Set(sides.map(nameOf)), player ? 'Enemy' : 'You'), says = armies.find(([value]) => value === army)![1]
      doc.do(player ? 'Add an enemy' : 'Add you', newSide(map, () => doc.newId(), name, player ? says : 'You', army, !player))
    }) : null)
}
