// What is made, bought and earned: units, buildings, upgrades, money.
import { AutoDepositUpdateModuleData, G, GUICommandType, HackInternetAIUpdateModuleData, KindOfType as K, MAX_COMMANDS_PER_SET, OCLUpdateModuleData, SupplyCenterDockUpdateModuleData, SupplyTruckAIUpdateModuleData, SupplyWarehouseDockUpdateModuleData } from '../../src/engine/all.ts'
import { type Cell, cellOf, enter, type Experiment, ORDER, standing } from './cells.ts'
import { needs, type Offer, type Kind } from './kinds.ts'
import { drive, fate, type Log, money, newcomers, only, ranks, type Values } from './reading.ts'
import type { Line } from './scene.ts'

const isHouse = (kind: Kind): boolean => kind.is(K.KINDOF_STRUCTURE)
/** Of some only one or so may be there, and in a scene with others one may be. */
const isLimited = (kind: Kind): { alone?: boolean } => (kind.template.getMaxSimultaneousOfType() > 0 ? { alone: true } : {})
const RICH: Line = [0, 'money', 1, 1e6]
/** What is paid, and what is left of it. */
const paid = (log: Log, order: number): Values => {
  const all = log.of('money', 1), before = all.findLast(([time]) => time < order)?.[3] as number | undefined, after = all.find(([time]) => time >= order)?.[3] as number | undefined
  return before === undefined || after === undefined ? {} : { 'costs': [before - after, 'x'] }
}

const isForSale = ({ template }: Kind): boolean => {
  const set = G.TheControlBar!.findCommandSet(template.friend_getCommandSetString())
  return Array.from({ length: MAX_COMMANDS_PER_SET }, (_, i) => set?.getCommandButton(i)).some(button => button?.getCommandType() === GUICommandType.GUI_COMMAND_SELL)
}

export const making: Record<string, Experiment> = {
  /** From the click until it is there and until it stands before the door, for each side that has it. */
  make: (kind, { sides, kinds }) => (isHouse(kind) ? [] : sides.flatMap(({ faction, offers }) => offers.filter(offer => offer.kind === kind).map(({ maker }) => cellOf('make', kind, `for ${faction.name}`, {
    reach: 320 + maker.radius, ...isLimited(kind), faction: faction.name, sciences: [...needs(kind, kinds).sciences], end: ORDER + kind.template.getBuildTime() + 15,
    lines: at => [RICH, ...standing(at, kind, kinds, [maker]), ...enter(at, maker, {}), [0, 'follow', at.n(1)], [ORDER, 'make', at.n(1), kind.name]],
    read(log) {
      const [born, , who] = log.of('born').find(([time, , , name, , , , , from]) => time >= ORDER && name === kind.name && from === 1) ?? [NaN]
      return who === undefined ? {} : { 'is there after': [born - ORDER, 's'], ...ranks(log, who as number, ORDER), ...drive(log, who as number, born) }
    },
  })))),
  /** Four of one kind ordered at once: how they leave the building, for the first unit of each. */
  row: (kind, { sides, kinds }) => (isHouse(kind) ? [] : sides.flatMap(({ faction, offers }) => offers.filter((offer, i) => offer.kind === kind && isHouse(offer.maker) && offers.findIndex(other => other.maker === offer.maker && !isHouse(other.kind)) === i).map(({ maker }) => cellOf('row', kind, `for ${faction.name}`, {
    reach: 320 + maker.radius, ...isLimited(kind), faction: faction.name, sciences: [...needs(kind, kinds).sciences], end: ORDER + 4 * kind.template.getBuildTime() + 15,
    lines: at => [RICH, ...standing(at, kind, kinds, [maker]), ...enter(at, maker, {}), ...[0, 1, 2, 3].map((): Line => [ORDER, 'make', at.n(1), kind.name])],
    read: log => Object.fromEntries(log.of('born').filter(([time, , , name]) => time >= ORDER && name === kind.name).map(([time], i) => [`number ${i + 1} is there after`, [time - ORDER, 's'] as const])),
  })))),
  /** The same with too little power, for the first two that each side has. */
  poor: (kind, { sides, kinds }) => sides.flatMap(({ faction, offers }) => offers.filter(offer => !isHouse(offer.kind) && isHouse(offer.maker)).slice(0, 2).filter(offer => offer.kind === kind).flatMap(({ maker }) => [0.75, 0.5, 0.2].map(part => cellOf('poor', kind, `for ${faction.name}, ${part} of the power`, {
    reach: 320 + maker.radius, alone: true, faction: faction.name, sciences: [...needs(kind, kinds).sciences], end: ORDER + kind.template.getBuildTime() * 5 + 5,
    // Of a power that nobody uses for anything else: so much is made and so much is needed.
    lines: at => [RICH, ...standing(at, kind, kinds, [maker]), ...enter(at, maker, {}), [0, 'energy', 1, -1000000], [0, 'energy', 1, 1000000 * part - 100000], [ORDER, 'make', at.n(1), kind.name]],
    read: log => only({ 'is there after': [log.first('born', undefined, ([, , , name, , , , , from]) => name === kind.name && from === 1, ORDER) - ORDER, 's'] }),
  })))),
  /** From the click until the building stands. */
  build: (kind, { sides, kinds }) => (!isHouse(kind) ? [] : sides.flatMap(({ faction, offers }) => offers.filter(offer => offer.kind === kind && !isHouse(offer.maker)).map(({ maker }) => cellOf('build', kind, `for ${faction.name}`, {
    reach: 320 + kind.radius, ...isLimited(kind), faction: faction.name, sciences: [...needs(kind, kinds).sciences], end: ORDER + kind.template.getBuildTime() + 20,
    lines: at => [RICH, ...standing(at, kind, kinds, [kind]), [0, 'put', at.n(1), maker.name, 1, at.x(-kind.radius - 60), at.y(0), 0], [ORDER, 'build', at.n(1), kind.name, at.x(0), at.y(0), 0]],
    read(log) {
      const [placed, , who] = log.of('born').find(([time, , , name]) => time >= ORDER && name === kind.name) ?? [NaN]
      if (who === undefined) return {}
      const begun = log.first('built', who, ([, , , part]) => (part as number) > 0), half = log.first('built', who, ([, , , part]) => (part as number) >= 0.5), done = log.first('built', who, ([, , , part]) => part === 1, placed + 0.01)
      return only({ 'is laid out after': [placed - ORDER, 's'], 'is begun after': [begun - ORDER, 's'], 'is half built after': [half - begun, 's'], 'is built after': [done - begun, 's'] })
    },
  })))),
  /** Everything that a building or a unit can learn. */
  research: (kind, { sides }) => sides.flatMap(({ faction, offers }) => (offers.some((offer: Offer) => offer.kind === kind) || faction.template.getStartingBuilding() === kind.name ? kind.buttons : []).flatMap(button => {
    const upgrade = button.getUpgradeTemplate(), type = button.getCommandType()
    return upgrade && (type === GUICommandType.GUI_COMMAND_PLAYER_UPGRADE || type === GUICommandType.GUI_COMMAND_OBJECT_UPGRADE) ? [cellOf('research', kind, `${upgrade.getUpgradeName()} for ${faction.name}`, {
      reach: kind.radius + 200, alone: true, faction: faction.name, end: ORDER + upgrade.m_buildTime + 5,
      lines: at => [RICH, ...enter(at, kind, {}), [ORDER, 'research', at.n(1), upgrade.getUpgradeName()]],
      read: log => only({ 'is there after': [log.first('has', undefined, ([, , , name]) => name === upgrade.getUpgradeName(), ORDER) - ORDER, 's'], ...paid(log, ORDER), ...newcomers(log, ORDER) }),
    })] : []
  })),
  /** A building is sold, if it has a button for it. */
  sell: kind => (isHouse(kind) && kind.makers.length > 0 && isForSale(kind) ? [cellOf('sell', kind, '', {
    reach: kind.radius + 40, alone: true, end: 15, lines: at => [[0, 'money', 1, 1000], ...enter(at, kind, {}), [ORDER, 'sell', at.n(1)]], read: log => ({ ...fate(log, 1, ORDER), ...money(log, ORDER) }),
  })] : []),
  /** All that brings money: by itself, from a pile, out of the net, by air. */
  income(kind, { kinds }) {
    const has = (type: new (...args: never[]) => unknown, other = kind): boolean => other.modules.some(({ data }) => data instanceof type), cells: Cell[] = [], alone = { alone: true, reach: 600 }
    const read = (log: Log): Values => ({ ...money(log, ORDER), ...newcomers(log, ORDER) })
    if (has(AutoDepositUpdateModuleData) || has(OCLUpdateModuleData)) for (const upgrades of [[], ...kind.upgrades]) cells.push(cellOf('income', kind, upgrades.join(), { ...alone, end: has(OCLUpdateModuleData) ? 300 : 90, lines: at => enter(at, kind, { upgrades }), read }))
    if (has(HackInternetAIUpdateModuleData)) for (const rank of [0, 1, 2, 3]) cells.push(cellOf('income', kind, `rank ${rank}`, { ...alone, end: 60, lines: at => [...enter(at, kind, { rank }), [ORDER, 'hackmoney', at.n(1)]], read: log => ({ ...read(log), ...ranks(log, 1, ORDER) }) }))
    if (has(SupplyTruckAIUpdateModuleData)) {
      const pile = kinds.find(other => has(SupplyWarehouseDockUpdateModuleData, other) && isHouse(other)), centre = kinds.find(other => other.makers.length > 0 && other.side === kind.side && has(SupplyCenterDockUpdateModuleData, other)) ?? kinds.find(other => has(SupplyCenterDockUpdateModuleData, other))
      if (pile && centre) for (const upgrades of [[], ...kind.upgrades]) cells.push(cellOf('income', kind, ['from a pile', ...upgrades].join(', '), {
        ...alone, end: 120, lines: at => [[0, 'put', at.n(3), pile.name, 0, at.x(0), at.y(200), 0], [0, 'put', at.n(4), centre.name, 1, at.x(0), at.y(-200), 0], ...enter(at, kind, { upgrades }), [ORDER, 'dock', at.n(1), at.n(3)]], read,
      }))
    }
    return cells
  },
}
