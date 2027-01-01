// Who goes where: speed, turning, stopping, falling, going in and out, flying from an airfield.
import { JetAIUpdateModuleData, KindOfType as K, OpenContainModuleData } from '../../src/engine/all.ts'
import { type Cell, cellOf, distanceTo, enter, type Experiment, HEALTH, ORDER, type Place, players, say, standing, type With } from './cells.ts'
import { needs } from './kinds.ts'
import { drive, fate, type Log, named, only, shots, stop, thrown, track, type Values } from './reading.ts'
import type { Line } from './scene.ts'

export const moving: Record<string, Experiment> = {
  /** Setting off, speed, turning, stopping. */
  drive(kind) {
    if (!kind.moves || kind.is(K.KINDOF_STRUCTURE)) return []
    const withs: With[] = [{}, ...kind.upgrades.map(upgrades => ({ upgrades }))], cell = (how: string, what: With, end: number, more: (at: Place) => Line[], read: (log: Log) => Values, reach = 500): Cell => ({
      about: 'drive', kind, how: [how, say(what)].filter(Boolean).join(', '), reach, ...players(what), end, lines: at => [...enter(at, kind, what), [0, 'watch', at.n(1)], ...more(at)], read,
    })
    const start = ORDER
    return [
      ...withs.map(what => cell('straight on', what, start + 25, at => [[start, 'move', at.n(1), at.x(400), at.y(0)]], log => drive(log, 1, start))),
      cell('back', {}, start + 15, at => [[start, 'move', at.n(1), at.x(-200), at.y(0)]], log => drive(log, 1, start), 300), cell('to the side', {}, start + 15, at => [[start, 'move', at.n(1), at.x(0), at.y(200)]], log => drive(log, 1, start), 300),
      cell('nearly dead', {}, start + 25, at => [[0, 'hurt', at.n(1), 0.05], [start, 'move', at.n(1), at.x(400), at.y(0)]], log => drive(log, 1, start)),
      cell('and stop', {}, start + 10, at => [[start, 'move', at.n(1), at.x(400), at.y(0)], [start + 3, 'stop', at.n(1)]], log => stop(log, 1, start + 3)),
    ]
  },
  /** Drives on after it has shot: what has to be packed first is seen here. */
  leave(kind, { targets }) {
    const target = targets.tank!, found = kind.moves && !kind.flies ? distanceTo(kind, target) : null
    if (!found) return []
    const go = ORDER + Math.min(8, 3 + Math.max(...found.weapons.map(({ cycle }) => cycle)) / 2)
    return [cellOf('leave', kind, 'after shooting', {
      reach: kind.sight + kind.radius + 100, end: go + 10,
      lines: at => [...enter(at, kind, {}), [0, 'watch', at.n(1)], [ORDER, 'put', at.n(2), target.name, 2, at.x(found.distance), at.y(0), 0], [ORDER, 'health', at.n(2), HEALTH], [ORDER, 'still', at.n(2)], [ORDER, 'attack', at.n(1), at.n(2)], [go, 'move', at.n(1), at.x(-100), at.y(0)]],
      read: log => ({ ...drive(log, 1, go), ...named('meanwhile', shots(log.between(ORDER, log.end), ORDER)) }),
    })]
  },
  /** Attacks on the way, and goes on when there is nobody left. */
  march(kind, { targets }) {
    const target = targets.tank!, found = kind.moves && !kind.flies ? distanceTo(kind, target) : null
    if (!found || kind.range > 1000) return []
    const far = kind.range + 80, gone = 25
    return [cellOf('march', kind, 'past a tank', {
      reach: kind.sight + far + 150, end: gone + 10,
      lines: at => [...enter(at, kind, {}), [0, 'watch', at.n(1)], [ORDER, 'put', at.n(2), target.name, 2, at.x(far), at.y(20), 0], [ORDER, 'health', at.n(2), HEALTH], [ORDER, 'still', at.n(2)], [ORDER, 'march', at.n(1), at.x(far + 150), at.y(0)], [gone, 'remove', at.n(2)]],
      read: log => ({ ...shots(log, ORDER), ...drive(log, 1, ORDER, gone), ...named('goes on', drive(log, 1, gone)) }),
    })]
  },
  /** From the air to the ground. */
  // Not from 40: that is as high as one may fall unharmed, and there a hair decides.
  fall: kind => (kind.moves && !kind.flies ? [60, 120] : []).map(high => cellOf('fall', kind, `from ${high}`, {
    reach: 60 + kind.radius, end: 12, lines: at => [[0, 'put', at.n(1), kind.name, 1, at.x(0), at.y(0), 0, high], [0, 'watch', at.n(1)]],
    read(log) {
      const { t, z } = track(log, 1), low = Math.min(...z), down = t[z.findIndex(height => height < low + 1)]!
      return { 'reaches the ground after': [down, 's'], ...thrown(log, 1, 0), ...fate(log, 1, 0) }
    },
  })),
  /** Three soldiers go in, shoot from there if they may, and are let out. */
  inside(kind, { targets, kinds }) {
    if (!kind.modules.some(({ data }) => data instanceof OpenContainModuleData)) return []
    const soldier = targets.soldier!, tank = targets.tank!, start = ORDER, rocket = kinds.find(other => other.makers.length > 0 && other.is(K.KINDOF_INFANTRY) && other.weapons.some(({ weapons }) => weapons.some(({ projectile }) => projectile?.isKindOf(K.KINDOF_SMALL_MISSILE)))) ?? soldier
    return [soldier, rocket].map(guest => cellOf('inside', kind, guest === soldier ? 'soldiers' : 'with rockets', {
      reach: 260 + kind.radius + kind.sight, end: start + 40,
      lines: at => [
        ...enter(at, kind, {}), ...[2, 3, 4].flatMap((n, i): Line[] => [[0, 'put', at.n(n), guest.name, 1, at.x(-kind.radius - 30), at.y(20 * i - 20), 0], [start, 'enter', at.n(n), at.n(1)]]),
        [start + 18, 'put', at.n(5), tank.name, 2, at.x(kind.radius + 80), at.y(0), 0], [start + 18, 'health', at.n(5), HEALTH], [start + 18, 'still', at.n(5)], [start + 28, 'remove', at.n(5)], [start + 30, 'leave', at.n(1)],
      ],
      read(log) {
        const values: Values = named('from inside', shots(log.between(start + 18, start + 28), start + 18, who => who !== 5))
        const ins = [2, 3, 4].map(who => log.first('in', who, ([, , , holder]) => holder !== 0, start) - start), outs = [2, 3, 4].map(who => log.first('in', who, ([, , , holder]) => holder === 0, start + 30) - start - 30).sort((a, b) => a - b)
        ins.sort((a, b) => a - b)
        return only({ ...values, 'the first is in after': [ins[0]!, 's'], 'the last is in after': [ins[2]!, 's'], 'the first is out after': [outs[0]!, 's'], 'the last is out after': [outs[2]!, 's'], ...fate(log, 1, start, 'the house itself') })
      },
    }))
  },
  /** From the airfield and back, twice. */
  sortie(kind, { sides, kinds, targets }) {
    if (!kind.modules.some(({ data }) => data instanceof JetAIUpdateModuleData)) return []
    const side = sides.find(({ offers }) => offers.some(offer => offer.kind === kind)), maker = side?.offers.find(offer => offer.kind === kind)?.maker
    if (!side || !maker) return []
    const ready = ORDER + kind.template.getBuildTime() + 8, second = ready + 60, full = (log: Log, order: number): Values => {
      const ammo = log.of('ammo', 1).filter(([time]) => time >= order), most = Math.max(...ammo.map(([, , , , count]) => count as number)), empty = ammo.findIndex(([, , , , count]) => count === 0)
      return empty < 0 ? {} : only({ 'is empty after': [ammo[empty]![0] - order, 's'], 'is full again after': [(ammo.slice(empty).find(([, , , , count]) => count === most)?.[0] ?? NaN) - order, 's'] })
    }
    return [0, 3].flatMap(rank => (['tank', 'house', 'aircraft'] as const).filter(name => distanceTo(kind, targets[name]!)).map(name => cellOf('sortie', kind, say({ rank }) ? `at a ${name}, ${say({ rank })}` : `at a ${name}`, {
      reach: 900, faction: side.faction.name, sciences: [...needs(kind, kinds).sciences], end: second + 60,
      lines: at => [
        [0, 'money', 1, 1e6], ...standing(at, kind, kinds, [maker]), [0, 'put', at.n(9), maker.name, 1, at.x(-500), at.y(0), 0], [ORDER, 'make', at.n(9), kind.name], [ready - 1, 'take', at.n(1), kind.name, at.n(9)],
        [ready - 1, 'watch', at.n(1)], ...(rank ? [[ready - 1, 'rank', at.n(1), rank] as Line] : []), [ready, 'put', at.n(2), targets[name]!.name, 2, at.x(400), at.y(0), 0, ...(targets[name]!.flies ? [targets[name]!.height] : [])], [ready, 'health', at.n(2), HEALTH],
        ...(targets[name]!.flies ? [] : [[ready, 'still', at.n(2)] as Line]), [ready + 0.5, 'attack', at.n(1), at.n(2)], [second, 'attack', at.n(1), at.n(2)],
      ],
      read(log) {
        const first = log.between(ready, second), last = log.between(second, log.end)
        return { ...shots(first, ready + 0.5), ...full(first, ready + 0.5), ...fate(first, 2, ready + 0.5, 'the target'), ...named('flight', drive(first, 1, ready + 0.5)), ...named('again', { ...shots(last, second), ...fate(last, 2, second, 'the target'), ...drive(last, 1, second) }) }
      },
    })))
  },
}
