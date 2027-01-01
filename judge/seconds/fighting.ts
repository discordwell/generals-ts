// Who shoots at whom: rate of fire, harm, aiming, and what is left when nobody shoots any more.
import { CountermeasuresBehaviorModuleData, KindOfType as K, PointDefenseLaserUpdateModuleData, TheWeaponBonusNames } from '../../src/engine/all.ts'
import { ANTI, type Cell, cellOf, distanceTo, enter, type Experiment, HEALTH, lasts, ORDER, players, say, type With } from './cells.ts'
import { armours, isPlayers, type Kind } from './kinds.ts'
import { drive, fate, harm, named, newcomers, only, ranks, shots, subdual, thrown, turret, volleys } from './reading.ts'
import type { Line } from './scene.ts'

/** Shoots at somebody who stands still and does nothing. */
export function fire(kind: Kind, target: Kind, how: string, what: With = {}, { about = 'fire', angle = 0, far = 0, health = HEALTH } = {}): Cell[] {
  const found = distanceTo(kind, target)
  if (!found) return []
  const { weapons } = found, distance = far || found.distance
  return [{
    about, kind, how: [how, say(what)].filter(Boolean).join(', '), reach: kind.sight + kind.radius + 40 + Math.max(0, distance - kind.sight), ...players(what), end: lasts(weapons) + (far ? 15 : 0),
    // The target comes with the order, so that nobody shoots at it before.
    lines: at => [
      ...enter(at, kind, what, angle), [ORDER, 'put', at.n(2), target.name, 2, at.x(distance), at.y(0), Math.PI, ...(target.flies ? [target.height] : [])], [ORDER, 'health', at.n(2), health], ...(target.flies ? [] : [[ORDER, 'still', at.n(2)] as Line]),
      [0, 'watch', at.n(1)], [ORDER + (target.flies ? 0.1 : 0), 'attack', at.n(1), at.n(2)], // Only after a step it counts as something in the air.
    ],
    read: log => ({ ...shots(log, ORDER), ...harm(log, 2, ORDER), ...subdual(log, 2, ORDER), ...(about === 'fire' ? {} : { ...turret(log, 1, ORDER), ...(kind.moves ? drive(log, 1, ORDER) : {}) }) }),
  }]
}

/** At each rank, with each upgrade, with all of them, and with scrap */
export function withsOf(kind: Kind): With[] {
  const withs: With[] = [0, 1, 2, 3].map(rank => ({ rank })), salvages = kind.weapons.some(({ when }) => /CRATEUPGRADE_TWO/.test(when)) ? [1, 2] : kind.weapons.some(({ when }) => /CRATEUPGRADE_ONE/.test(when)) ? [1] : []
  const all = [...new Set(kind.upgrades.flat())].sort()
  for (const upgrades of kind.upgrades) withs.push({ upgrades }, { upgrades, rank: 3 })
  if (kind.upgrades.length > 1) withs.push({ upgrades: all, rank: 3 })
  for (const salvage of salvages) withs.push({ salvage }, { salvage, rank: 3 }, ...(all.length ? [{ salvage, upgrades: all, rank: 3 }] : []))
  return withs
}

export const fighting: Record<string, Experiment> = {
  /** Rate of fire, time of the first shot, flight and harm, at each rank and with each upgrade. */
  fire(kind, { targets }) {
    if (!kind.weapons.length) return []
    return withsOf(kind).flatMap(what => Object.entries(targets).flatMap(([name, target]) => fire(kind, target, `at a ${name}`, what)))
  },
  /** The first shot at somebody behind it, beside it and out of reach. */
  aim(kind, { targets }) {
    return Object.entries(targets).filter(([name]) => name === 'tank' || name === 'aircraft').flatMap(([name, target]) => [
      ...fire(kind, target, `at a ${name} behind it`, {}, { about: 'aim', angle: Math.PI }), ...fire(kind, target, `at a ${name} beside it`, {}, { about: 'aim', angle: Math.PI / 2 }),
      ...(kind.moves && name === 'tank' && kind.range < 1000 ? fire(kind, target, `at a ${name} far away`, {}, { about: 'aim', far: kind.range + kind.radius + target.radius + 150 }) : []),
    ])
  },
  /** Harm to each kind of armour, by the first one who has the weapon. */
  armour(kind, { kinds, targets }) {
    const mine = kind.weapons.flatMap(set => set.weapons.map(({ name }) => name)), isFirst = mine.some(name => firstWith(kinds).get(name) === kind)
    if (!isFirst) return []
    armoursOf ??= armours(kinds)
    return armoursOf.flatMap(({ armour, kind: target, wearing }) => fire(kind, target, `${armour} of ${[target.name, say(wearing)].filter(Boolean).join(', ')}`, {}, { about: 'armour' }).map(cell => ({
      ...cell, shared: (wearing.upgrades ?? []).filter(isPlayers).map(name => `upgrade 2 ${name}`),
      lines: at => [
        ...cell.lines(at), ...(wearing.upgrades ?? []).filter(name => !isPlayers(name)).map(name => [ORDER, 'give', at.n(2), name] as Line), ...(wearing.salvage ? [[ORDER, 'salvage', at.n(2), wearing.salvage] as Line] : []),
        ...(wearing.rank ? [[ORDER, 'rank', at.n(2), wearing.rank] as Line] : []),
      ],
    } satisfies Cell)))
  },
  /** With each of the conditions that change weapons, by the first one who has the weapon. */
  bonus(kind, { kinds, targets }) {
    if (!kind.weapons.some(({ weapons }) => weapons.some(({ name }) => firstWith(kinds).get(name) === kind))) return []
    const target = distanceTo(kind, targets.tank!) ? targets.tank! : targets.aircraft!
    return TheWeaponBonusNames.flatMap(bonus => (bonus && !/OBSOLETE|VETERAN|ELITE|HERO|SOLO_/.test(bonus) ? fire(kind, target, '', { bonus }, { about: 'bonus' }) : []))
  },
  /** Somebody comes into reach, and no order is given. */
  notice: (kind, { targets }) => Object.entries(targets).flatMap(([name, target]) => fire(kind, target, `a ${name} comes`, {}, { about: 'notice' }).map(cell => ({
    ...cell, end: 8, lines: at => cell.lines(at).filter(([, verb]) => verb !== 'attack'), read: log => shots(log, ORDER),
  } satisfies Cell))),
  /** It shoots, the target goes, and some seconds later there is another one: what has it loaded meanwhile? */
  pause(kind, { targets }) {
    const target = distanceTo(kind, targets.tank!) ? targets.tank! : targets.aircraft!, found = distanceTo(kind, target)
    if (!found) return []
    // In the middle of a clip, as well as one can say that before.
    const until = ORDER + 2.5 + Math.max(...found.weapons.map(({ cycle }) => cycle)) / 3, again = until + 6
    return fire(kind, target, `at a ${target === targets.tank ? 'tank' : 'aircraft'}, and 6 s later again`, {}, { about: 'pause' }).map(cell => ({
      ...cell, end: again + cell.end,
      lines(at) {
        const lines = cell.lines(at), other = (line: Line): Line => [line[0] - ORDER + again, line[1], ...line.slice(2).map(word => (word === at.n(2) ? at.n(3) : word))]
        return [...lines, [until, 'remove', at.n(2)], ...lines.filter(([time, , who]) => time >= ORDER && who !== at.n(1)).map(other), ...lines.filter(([, verb]) => verb === 'attack').map(other)]
      },
      read: log => ({ ...shots(log.between(ORDER, until), ORDER, who => who === 1), ...named('again', shots(log.between(again, log.end), again, who => who === 1)) }),
    }))
  },
  /** Somebody as he really is, until he is dead, or can do nothing. */
  kill: (kind, { targets }) => [0, 3].flatMap(rank => Object.entries(targets).flatMap(([name, target]) => fire(kind, target, `a ${name}`, { rank }, { about: 'kill' }).map(cell => ({
    ...cell, end: 40, lines: at => cell.lines(at).filter(([, verb]) => verb !== 'health' && verb !== 'watch'), read: log => ({ ...fate(log, 2, ORDER), ...ranks(log, 1, ORDER) }),
  } satisfies Cell)))),
  /** At somebody who drives across, there and back. */
  chase(kind, { kinds, targets }) {
    if (!kind.weapons.some(({ weapons }) => weapons.some(({ name }) => firstWith(kinds).get(name) === kind))) return []
    return (['tank', 'aircraft'] as const).flatMap(name => fire(kind, targets[name]!, `a ${name}`, {}, { about: 'chase' }).map(cell => {
      const away = distanceTo(kind, targets[name]!)!.distance * 0.75, turns = Array.from({ length: 6 }, (_, i) => 6 * i)
      return {
        ...cell, reach: cell.reach + 120, end: ORDER + 36,
        lines: at => [
          ...enter(at, kind, {}), [ORDER, 'put', at.n(2), targets[name]!.name, 2, at.x(away), at.y(-90), Math.PI / 2, ...(targets[name]!.flies ? [targets[name]!.height] : [])], ...cell.lines(at).filter(([, verb]) => verb !== 'still' && verb !== 'put'),
          ...turns.map((time, i): Line => [ORDER + time, 'move', at.n(2), at.x(away), at.y(i % 2 ? -90 : 90)]),
        ],
        read: log => ({ ...shots(log, ORDER, who => who === 1 || who > 10), ...harm(log, 2, ORDER) }),
      } satisfies Cell
    }))
  },
  /** What is still burning, poisoned, thrown or disabled when he who did it is gone. */
  after(kind, { kinds, targets }) {
    if (!kind.weapons.some(({ weapons }) => weapons.some(({ name }) => firstWith(kinds).get(name) === kind))) return []
    return Object.entries(targets).flatMap(([name, target]) => fire(kind, target, `at a ${name}`, {}, { about: 'after' }).map(cell => {
      const until = ORDER + 2 + Math.max(...distanceTo(kind, target)!.weapons.map(({ cycle }) => cycle)) / 2
      return {
        ...cell, end: until + 25, lines: at => [...cell.lines(at).map(line => (line[1] === 'watch' ? [line[0], 'watch', at.n(2)] as Line : line)), [0, 'follow', at.n(1)], [until, 'remove', at.n(1)]],
        read: log => ({ ...fate(log, 2, until), ...named('disabling', subdual(log, 2, until)), ...thrown(log, 2, ORDER), ...newcomers(log, ORDER) }),
      } satisfies Cell
    }))
  },
  /** Rockets at somebody who shoots them down or leads them away. */
  defend(kind, { kinds }) {
    if (!kind.modules.some(({ data }) => data instanceof PointDefenseLaserUpdateModuleData || data instanceof CountermeasuresBehaviorModuleData)) return []
    const shooter = kinds.find(other => other.makers.length > 0 && other.is(K.KINDOF_INFANTRY) && other.weapons.some(({ weapons }) => weapons.some(({ anti, projectile }) => projectile?.isKindOf(K.KINDOF_SMALL_MISSILE) && anti & ANTI.air && anti & ANTI.ground)))
    if (!shooter) return []
    return [{}, ...kind.upgrades.map(upgrades => ({ upgrades }))].map((what: With) => cellOf('defend', kind, say(what), {
      reach: 350, ...players(what), end: 20,
      lines: at => [
        ...enter(at, kind, what), [0, 'health', at.n(1), HEALTH], ...(kind.flies ? [] : [[0, 'still', at.n(1)] as Line]),
        ...[2, 3, 4, 5].flatMap((n, i): Line[] => [[0, 'put', at.n(n), shooter.name, 2, at.x(kind.radius + 90), at.y(20 * i - 30), Math.PI], [ORDER + i / 4, 'attack', at.n(n), at.n(1)]]),
      ],
      read: log => ({ ...fate(log, 1, ORDER), ...volleys(log, ORDER) }),
    }))
  },
  /** A row of soldiers to be shot, for the ranks that come of it. */
  rise(kind, { targets }) {
    if (!kind.template.isTrainable()) return []
    return fire(kind, targets.soldier!, 'soldiers', {}, { about: 'rise' }).map(cell => ({
      ...cell, end: 60,
      lines(at) {
        const lines = cell.lines(at).filter(([, verb]) => verb !== 'health' && verb !== 'watch'), more = lines.filter(([time, , who]) => time === ORDER && who === at.n(2))
        return [...lines, ...Array.from({ length: 11 }, (_, i) => more.map(([time, verb, , ...rest]): Line => [time, verb, at.n(i + 3), ...rest.map((word, k) => (verb === 'put' && k === 3 ? (word as number) + (i % 2 ? 9 : -9) * Math.ceil((i + 1) / 2) : word))])).flat()]
      },
      read(log) {
        const dead = log.of('dead').filter(([time, , who]) => time >= ORDER && who !== 1)
        return only({ ...ranks(log, 1, ORDER), 'dead in all': [dead.length, 'x'], 'the last one dead after': [(dead.at(-1)?.[0] ?? NaN) - ORDER, 's'] })
      },
    }))
  },
}
let armoursOf: ReturnType<typeof armours> | undefined, firstOnes: Map<string, Kind> | undefined
function firstWith(kinds: Kind[]): Map<string, Kind> {
  if (!firstOnes) {
    firstOnes = new Map()
    for (const kind of kinds) for (const { weapons } of kind.weapons) for (const { name } of weapons) if (!firstOnes.has(name)) firstOnes.set(name, kind)
  }
  return firstOnes
}
