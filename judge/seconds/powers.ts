// Special powers: of units, of buildings and of generals. What comes of one, how long it goes on, and when it is there again.
import { CommandOption, CrateCollideModuleData, KindOfType as K, KEYNAME, OCLSpecialPowerModuleData, ScienceType, type SpecialPowerTemplate, SupplyCenterDockUpdateModuleData } from '../../src/engine/all.ts'
import { type Cell, cellOf, enter, type Experiment, HEALTH, ORDER, type Place, players, type World } from './cells.ts'
import type { Kind } from './kinds.ts'
import { drive, energy, fate, money, named, newcomers, only, returns, thrown, type Values, volleys } from './reading.ts'
import type { Line, Word } from './scene.ts'

const OBJECT = CommandOption.NEED_TARGET_ENEMY_OBJECT | CommandOption.NEED_TARGET_NEUTRAL_OBJECT | CommandOption.NEED_TARGET_ALLY_OBJECT
const CHOICES: readonly number[] = [CommandOption.OPTION_ONE, CommandOption.OPTION_TWO, CommandOption.OPTION_THREE]

/** The ways in which a power is used: without a target, at a place, at something. `far` is where that is. */
interface Use { how: string; power: SpecialPowerTemplate; science: string; far: number; aim: 'none' | 'place' | 'soldier' | 'tank' | 'house' | 'store' | 'mine'; option: number }
function usesOf(kind: Kind): Use[] {
  return kind.powers.flatMap(power => {
    const buttons = kind.buttons.filter(button => button.getSpecialPowerTemplate() === power).map(button => button.getOptions()), isUnit = !kind.is(K.KINDOF_STRUCTURE)
    // Better ones by what a general has learned.
    const steps = ['', ...kind.modules.flatMap(({ data }) => (data instanceof OCLSpecialPowerModuleData && data.m_specialPowerTemplate === power ? data.m_upgradeOCL.map(({ m_science }) => KEYNAME(m_science as never)) : []))]
    // What has no button is used as scripts do.
    return [...new Set(buttons.length ? buttons : [CommandOption.NEED_TARGET_POS])].flatMap(options => {
      const aims: Use['aim'][] = options & CommandOption.NEED_TARGET_POS ? ['place'] : options & OBJECT ? ['soldier', 'tank', 'house', 'store', ...(options & CommandOption.NEED_TARGET_ALLY_OBJECT ? ['mine' as const] : [])] : ['none']
      const option = CHOICES.find(choice => options & choice) ?? 0
      return steps.flatMap(science => aims.map(aim => ({ power, science, aim, option, far: isUnit ? 120 : 700, how: [power.getName(), aim === 'none' || aim === 'place' ? '' : `at a ${aim}`, option ? `choice ${CHOICES.indexOf(option) + 1}` : '', science].filter(Boolean).join(', ') })))
    })
  })
}

let store: Kind | undefined
function use(kind: Kind, { how, power, science, far, aim, option }: Use, { targets, kinds }: World, about: string, end: number, read: Cell['read'], hasAll = false): Cell {
  const upgrades = hasAll ? [...new Set(kind.upgrades.flat())] : []
  const needed = power.getRequiredScience(), isAt = (at: Place): Word[] => (aim === 'none' ? [] : aim === 'place' ? [at.x(far), at.y(0)] : [at.n({ soldier: 2, tank: 3, house: 4, mine: 5, store: 6 }[aim])])
  return cellOf(about, kind, hasAll ? `${how}, all upgrades` : how, {
    reach: 900, alone: true, shared: [...players({ upgrades }).shared, ...[...(needed > ScienceType.SCIENCE_INVALID ? [KEYNAME(needed as never)] : []), ...(science ? [science] : [])].map(name => `science 1 ${name}`)], end,
    lines: at => [
      [0, 'money', 1, 10000], [0, 'money', 2, 10000], ...enter(at, kind, { upgrades }), [0, 'watch', at.n(1)],
      ...(['soldier', 'tank', 'house'] as const).flatMap((name, i): Line[] => {
        const other = targets[name]!, n = at.n(i + 2)
        return [[0, 'put', n, other.name, 2, at.x(far + [0, 15, 80][i]!), at.y([-12, 12, 0][i]!), 0], ...(aim === 'place' || aim === 'none' ? [[0, 'health', n, HEALTH] as Line] : []), [0, 'still', n], [0, 'watch', n]]
      }),
      [0, 'put', at.n(5), targets.tank!.name, 1, at.x(far), at.y(80), 0], [0, 'still', at.n(5)], [0, 'hurt', at.n(5), 0.5],
      ...(aim === 'store' ? [[0, 'put', at.n(6), (store ??= kinds.find(other => other.makers.length > 0 && other.modules.some(({ data }) => data instanceof SupplyCenterDockUpdateModuleData))!).name, 2, at.x(far + 90), at.y(-120), 0] as Line] : []),
      [ORDER - 0.1, 'ready', at.n(1)], [ORDER, 'power', at.n(1), power.getName(), ...isAt(at), ...(option ? aim === 'none' ? ['option', option] : [option] : [])],
    ],
    read,
  })
}
const result = (kind: Kind): Cell['read'] => (log): Values => ({
  ...newcomers(log, ORDER), ...volleys(log, ORDER), ...fate(log, 1, ORDER), ...(kind.moves ? drive(log, 1, ORDER) : {}), ...money(log, ORDER),
  ...Object.assign({}, ...(['soldier', 'tank', 'house'] as const).map((name, i) => ({ ...fate(log, i + 2, ORDER, `the ${name}`), ...thrown(log, i + 2, ORDER, `the ${name}`) }))),
  ...fate(log, 5, ORDER, 'a hurt tank of his own'), ...fate(log, 6, ORDER, 'the store'),
})

export const powers: Record<string, Experiment> = {
  /** All that comes of it in a minute and a half. */
  power: (kind, world) => usesOf(kind).flatMap(each => [false, ...(kind.upgrades.length ? [true] : [])].map(hasAll => use(kind, each, world, 'power', 90, result(kind), hasAll))),
  /** Until it can be used once more. */
  again: (kind, world) => usesOf(kind).filter(({ science, option }) => !science && option <= CHOICES[0]!).map(each => use(kind, each, world, 'again', ORDER + each.power.getReloadTime() / 30 + 45, log => only(returns(log, 1, ORDER)), true)),
  /** What one sees by it of the enemy, and for how long. */
  see: (kind, world) => usesOf(kind).filter(({ aim }) => aim === 'none' || aim === 'place').map(each => {
    const cell = use(kind, each, world, 'see', 90, log => {
      const values: Values = {}
      for (const [n, name] of [[2, 'the soldier'], [4, 'the house']] as const) {
        const from = log.first('seen', n, ([, , , seen]) => seen === 'yes', ORDER), to = log.first('seen', n, ([, , , seen]) => seen === 'no', from)
        Object.assign(values, only({ [`${name}: is seen after`]: [from - ORDER, 's'], [`${name}: is seen for`]: [to - from, 's'] }))
      }
      return values
    }, true)
    // His own tank would see them.
    return { ...cell, lines: at => [[0, 'dark', 1], ...cell.lines(at).filter(([, , who]) => who !== at.n(5))] } satisfies Cell
  }),
  /** A unit that is at it is told to go elsewhere: before, in the middle and when it is done. */
  then: (kind, world) => (kind.moves && !kind.is(K.KINDOF_STRUCTURE) ? usesOf(kind) : []).filter(({ aim, science }) => aim !== 'mine' && !science).flatMap(each => [3, 6, 10, 15, 25].map(late => {
    const cell = use(kind, each, world, 'then', ORDER + late + 12, log => named(`goes away at ${late} s`, drive(log, 1, ORDER + late)), true)
    return { ...cell, how: `${cell.how}, goes away at ${late} s`, lines: at => [...cell.lines(at), [ORDER + late, 'move', at.n(1), at.x(-150), at.y(0)]] } satisfies Cell
  })),
  /** Goes into what is the enemy's, as thieves, saboteurs and bombs on two legs do. */
  sneak(kind, { sides, targets }) {
    if (!kind.moves || !kind.modules.some(({ data }) => data instanceof CrateCollideModuleData)) return []
    const houses = new Set(['America', 'China', 'GLA'].flatMap(name => sides.find(({ faction }) => faction.side === name)?.offers ?? []).map(offer => offer.kind).filter(other => other.is(K.KINDOF_STRUCTURE)))
    return [targets.tank!, ...houses].map(other => cellOf('sneak', kind, `into ${other.name}`, {
      reach: 400 + other.radius, alone: true, end: 60,
      lines: at => [[0, 'money', 1, 10000], [0, 'money', 2, 10000], ...enter(at, kind, {}), [0, 'put', at.n(2), other.name, 2, at.x(other.radius + 60), at.y(0), 0], [ORDER, 'enter', at.n(1), at.n(2)]],
      read: log => ({ ...fate(log, 1, ORDER), ...fate(log, 2, ORDER, 'the target'), ...money(log, ORDER), ...newcomers(log, ORDER), ...returns(log, 2, ORDER), ...energy(log, ORDER) }),
    }))
  },
}
