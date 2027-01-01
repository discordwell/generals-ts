// How things fare by themselves and beside each other: healing, hiding, dying, how long they last.
import {
  AutoHealBehaviorModuleData, CrateCollideModuleData, DeletionUpdateModuleData, DozerAIUpdateModuleData, G, HealContainModuleData, KindOfType as K, LifetimeUpdateModuleData, OpenContainModuleData, PropagandaTowerBehaviorModuleData, RepairDockUpdateModuleData, SlavedUpdateModuleData,
  StealthDetectorUpdateModuleData, StealthUpdateModuleData,
} from '../../src/engine/all.ts'
import { type Cell, cellOf, enter, type Experiment, HEALTH, ORDER, players, RANKS, say, type With } from './cells.ts'
import { type Kind, kindOf } from './kinds.ts'
import { fate, money, named, newcomers, ranks, shots, states, thrown, volleys } from './reading.ts'
import type { Line } from './scene.ts'

const has = (kind: Kind, ...types: (new (...args: never[]) => unknown)[]): boolean => kind.modules.some(({ data }) => types.some(type => data instanceof type))
const isAlive = (kind: Kind): boolean => kind.makers.length > 0 || kind.weapons.length > 0 || kind.moves

export const living: Record<string, Experiment> = {
  /** Half dead and left alone. */
  heal: kind => (isAlive(kind) ? [...RANKS.map((_, rank): With => ({ rank })), ...kind.upgrades.map(upgrades => ({ upgrades }))] : []).map(what => cellOf('heal', kind, say(what), {
    reach: kind.radius + 60, ...players(what), end: 20, lines: at => [...enter(at, kind, what), [0, 'hurt', at.n(1), 0.5]], read: log => fate(log, 1, 0),
  })),
  /** Beside somebody who heals, repairs or cheers, by itself and by order. */
  mend(kind, { targets }) {
    if (!has(kind, AutoHealBehaviorModuleData, HealContainModuleData, RepairDockUpdateModuleData, PropagandaTowerBehaviorModuleData, DozerAIUpdateModuleData, SlavedUpdateModuleData, OpenContainModuleData) && !kind.is(K.KINDOF_REPAIR_PAD)) return []
    return ['soldier', 'tank', 'house', 'aircraft'].flatMap(name => ['', ...(kind.is(K.KINDOF_STRUCTURE) || name === 'house' ? ['by order'] : [])].map(how => cellOf('mend', kind, [`a ${name}`, how].filter(Boolean).join(' '), {
      reach: kind.sight + targets[name]!.radius + 120, end: 30,
      lines(at) {
        const other = targets[name]!, far = kind.radius + other.radius + 12
        return [
          ...enter(at, kind, {}), [0, 'put', at.n(2), other.name, 1, at.x(far), at.y(0), 0], [0, 'hurt', at.n(2), 0.4],
          ...(!how ? [] : name === 'house' ? [[ORDER, 'repair', at.n(1), at.n(2)] as Line] : [[ORDER, name === 'soldier' ? 'heal' : 'mend', at.n(2), at.n(1)] as Line]),
        ]
      },
      read: log => fate(log, 2, 0),
    })))
  },
  /** Hides, is seen when it shoots or goes, and hides again. */
  hide(kind, { targets, kinds }) {
    if (!has(kind, StealthUpdateModuleData)) return []
    const ups: With[] = [{}, ...kind.upgrades.map(upgrades => ({ upgrades }))], target = targets.tank!, finder = kinds.find(other => !other.weapons.length && !other.flies && has(other, StealthDetectorUpdateModuleData))
    const cells = ups.flatMap((what): Cell[] => {
      const cell = (how: string, lines: Cell['lines'], read: Cell['read']): Cell => cellOf('hide', kind, [how, say(what)].filter(Boolean).join(', '), { reach: kind.sight + 180, ...players(what), end: 30, lines: at => [...enter(at, kind, what), ...lines(at)], read })
      return [
        cell('alone', () => [], log => states(log, 1, 0, /STEALTH|DETECT|DISGUISE/)),
        ...(kind.moves ? [cell('goes', at => [[10, 'move', at.n(1), at.x(120), at.y(0)]], log => states(log, 1, 10, /STEALTH|DETECT/))] : []),
        ...(kind.weapons.length ? [cell('shoots', at => [[10, 'put', at.n(2), target.name, 2, at.x(kind.radius + target.radius + 0.7 * Math.min(kind.range, 300)), at.y(0), 0], [10, 'health', at.n(2), HEALTH], [10, 'still', at.n(2)], [10, 'attack', at.n(1), at.n(2)], [15, 'remove', at.n(2)]],
          log => ({ ...states(log, 1, 10, /STEALTH|DETECT/), ...shots(log, 10), ...named('afterwards', states(log, 1, 15, /STEALTH|DETECT/)) }))] : []),
        cell('is hit', at => [[10, 'health', at.n(1), HEALTH], [10, 'put', at.n(2), target.name, 2, at.x(kind.radius + target.radius + 60), at.y(0), Math.PI], [10, 'ground', at.n(2), at.x(0), at.y(0)], [12, 'remove', at.n(2)]], log => states(log, 1, 10, /STEALTH|DETECT/)),
      ]
    })
    if (finder) cells.push(cellOf('hide', kind, 'is found', {
      reach: kind.sight + 200, end: 30, lines: at => [...enter(at, kind, {}), [10, 'put', at.n(2), finder.name, 2, at.x(kind.radius + finder.radius + 40), at.y(0), 0], [18, 'remove', at.n(2)]],
      read: log => ({ ...states(log, 1, 10, /STEALTH|DETECT/), ...named('afterwards', states(log, 1, 18, /STEALTH|DETECT/)) }),
    }))
    return cells
  },
  /** Finds somebody who hides. */
  find(kind, { kinds }) {
    const hidden = has(kind, StealthDetectorUpdateModuleData) && kinds.find(other => other.makers.length > 0 && other.is(K.KINDOF_INFANTRY) && other.modules.some(({ data }) => data instanceof StealthUpdateModuleData && data.m_innateStealth))
    return !hidden ? [] : [30, 120].map(far => cellOf('find', kind, `${far} away`, {
      reach: kind.sight + 200, end: 14, lines: at => [[0, 'put', at.n(2), hidden.name, 2, at.x(kind.radius + far), at.y(0), 0], [6, 'put', at.n(1), kind.name, 1, at.x(0), at.y(0), 0]], read: log => states(log, 2, 6, /STEALTH|DETECT/),
    }))
  },
  /** Dies: how long it lies there, what comes out of it, whom it hurts. */
  die: (kind, { targets }) => (isAlive(kind) ? [cellOf('die', kind, '', {
    reach: kind.sight + 180, end: 60,
    lines: at => [...enter(at, kind, {}), [0, 'watch', at.n(1)], [0, 'follow', at.n(1)], [0, 'put', at.n(2), targets.tank!.name, 2, at.x(kind.radius + targets.tank!.radius + 10), at.y(0), 0], [0, 'health', at.n(2), HEALTH], [0, 'still', at.n(2)], [ORDER, 'kill', at.n(1)]],
    read: log => ({ ...fate(log, 1, ORDER), ...thrown(log, 1, ORDER), ...newcomers(log, ORDER), ...volleys(log, ORDER), ...fate(log, 2, ORDER, 'who stands beside it') }),
  })] : []),
}

/** What only lasts for a while: fields of poison and fire, wrecks, crates, mines. They are no units, so they are looked for among all things of the files. */
export const lasting: Record<string, (world: { targets: Record<string, Kind> }) => Cell[]> = {
  life: ({ targets }) => everything(kind => has(kind, LifetimeUpdateModuleData, DeletionUpdateModuleData)).flatMap(kind => [cellOf('life', kind, '', {
    reach: 160 + kind.radius, end: 120,
    lines: at => [...enter(at, kind, {}), [0, 'put', at.n(2), targets.soldier!.name, 2, at.x(3), at.y(0), 0], [0, 'health', at.n(2), HEALTH], [0, 'still', at.n(2)]],
    read: log => ({ ...fate(log, 1, 0), ...newcomers(log, 0), ...volleys(log, 0), ...fate(log, 2, 0, 'who stands in it') }),
  })]),
  /** Somebody goes over a mine, a trap, a crate. */
  step: ({ targets }) => everything(kind => has(kind, CrateCollideModuleData) && !kind.moves || kind.is(K.KINDOF_MINE) || kind.is(K.KINDOF_DEMOTRAP)).flatMap(kind => ['soldier', 'tank'].map(name => cellOf('step', kind, `a ${name}`, {
    reach: 220 + kind.radius, alone: true, end: 40,
    lines: at => [[0, 'money', 2, 1000], [0, 'money', 1, 1000], ...enter(at, kind, {}), [ORDER, 'put', at.n(2), targets[name]!.name, 2, at.x(-kind.radius - 60), at.y(0), 0], [ORDER + 0.5, 'move', at.n(2), at.x(kind.radius + 60), at.y(0)], [18, 'move', at.n(2), at.x(-kind.radius - 60), at.y(0)]],
    read: log => ({ ...fate(log, 1, ORDER), ...fate(log, 2, ORDER, 'who comes'), ...ranks(log, 2, ORDER), ...newcomers(log, ORDER), ...volleys(log, ORDER), ...money(log, ORDER) }),
  }))),
  /** Somebody stands on it. */
  stand: ({ targets }) => everything(kind => kind.is(K.KINDOF_MINE)).flatMap(kind => ['soldier', 'tank'].map(name => cellOf('stand', kind, `a ${name}`, {
    reach: 120 + kind.radius, end: 20, lines: at => [...enter(at, kind, {}), [ORDER, 'put', at.n(2), targets[name]!.name, 2, at.x(2), at.y(0), 0], [ORDER, 'health', at.n(2), HEALTH]],
    read: log => ({ ...fate(log, 1, ORDER), ...fate(log, 2, ORDER, 'who stands there'), ...volleys(log, ORDER) }),
  }))),
}

let found: Kind[] | undefined
/** Also what is no unit and cannot be bought. */
export function everything(is: (kind: Kind) => boolean): Kind[] {
  found ??= [...allThings()]
  return found.filter(is)
}
function* allThings(): Generator<Kind> {
  let number = 0
  for (let template = G.TheThingFactory!.firstTemplate(); template; template = template.friend_getNextTemplate()) yield kindOf(template, number++)
}
