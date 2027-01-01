// Weapons that nobody fires who is only told to attack somebody: behind a button, in the hands of a rider, after a plan, with the help of a neighbour, against mines, poison or those in a house.
import { AssistedTargetingUpdateModuleData, BattlePlanUpdateModuleData, CleanupHazardUpdateModuleData, CommandOption, type CommandButton, CommandSetUpgradeModuleData, DamageType, GarrisonContainModuleData, GUICommandType, KindOfType as K, MinefieldBehaviorModuleData, RiderChangeContainModuleData } from '../../src/engine/all.ts'
import { buttonsOf } from '../people.ts'
import { type Cell, cellOf, distanceTo, enter, type Experiment, ORDER, type World } from './cells.ts'
import { fire, withsOf } from './fighting.ts'
import type { Kind } from './kinds.ts'
import { everything } from './living.ts'
import { drive, fate, harm, named, shots, subdual } from './reading.ts'
import type { Line } from './scene.ts'

const OBJECT = CommandOption.NEED_TARGET_ENEMY_OBJECT | CommandOption.NEED_TARGET_NEUTRAL_OBJECT | CommandOption.NEED_TARGET_ALLY_OBJECT
const PLANS = [CommandOption.OPTION_ONE, CommandOption.OPTION_TWO, CommandOption.OPTION_THREE]
const hurtsBy = (kind: Kind, type: DamageType): boolean => kind.weapons.some(({ weapons }) => weapons.some(({ damage }) => damage === type))
/** As if it had this weapon alone: from how far it is fired, and for how long one has to look. */
const withSlot = (kind: Kind, slot: number): Kind => ({ ...kind, weapons: kind.weapons.map(set => ({ ...set, weapons: set.weapons.filter(weapon => weapon.slot === slot) })).filter(({ weapons }) => weapons.length) })

/** Each weapon that has a button, also one that comes with an upgrade or a rider. */
function buttons(kind: Kind, { targets }: World): Cell[] {
  const more = kind.modules.flatMap(({ data }) => (data instanceof CommandSetUpgradeModuleData ? [data.m_newCommandSet] : data instanceof RiderChangeContainModuleData ? data.m_riders.map(({ m_commandSet }) => m_commandSet) : [])), found = new Map<string, CommandButton>()
  const aimOf = (button: CommandButton): string => (isSwitch(button) || button.getOptions() & OBJECT ? 'at' : button.getOptions() & CommandOption.NEED_TARGET_POS ? 'beside' : 'by itself'), isSwitch = (button: CommandButton): boolean => button.getCommandType() === GUICommandType.GUI_COMMAND_SWITCH_WEAPON
  for (const button of [...kind.buttons, ...more.flatMap(buttonsOf)]) if (isSwitch(button) || button.getCommandType() === GUICommandType.GUI_COMMAND_FIRE_WEAPON) found.set(`weapon ${button.getWeaponSlot() + 1} ${aimOf(button)}`, button)
  return [...found].flatMap(([how, button]) => {
    const slot = button.getWeaponSlot() as number, aim = aimOf(button), one = withSlot(kind, slot)
    return Object.entries(targets).filter(([, target]) => aim === 'at' || !target.flies).flatMap(([name, target]) => withsOf(kind).flatMap(what => fire(one, target, aim === 'at' ? `${how} a ${name}` : `${how}, a ${name} there`, what, { about: 'arms' }).map(cell => ({
      ...cell, kind,
      lines: at => cell.lines(at).flatMap((line): Line[] => {
        const [time, verb, who] = line
        if (verb !== 'attack') return [line]
        if (isSwitch(button)) return [[time - 0.5, 'weapon', who!, slot], line]
        return [[time, 'fire', who!, slot, ...(aim === 'at' ? [at.n(2)] : aim === 'beside' ? [at.x(distanceTo(one, target)!.distance), at.y(0)] : [])]]
      }),
      read: log => ({ ...fate(log, 2, ORDER), ...cell.read(log) }),
    } satisfies Cell))))
  })
}
/** The cells of `fire`, later and with something else before them. */
const later = (cells: readonly Cell[], how: string, by: number, before: Cell['lines'], read: Cell['read'] = log => ({ ...shots(log, ORDER + by), ...harm(log, 2, ORDER + by), ...subdual(log, 2, ORDER + by) })): Cell[] => cells.map(cell => ({
  ...cell, how: [how, cell.how].join(', '), end: cell.end + by, lines: at => [...before(at), ...cell.lines(at).map(([time, ...rest]): Line => [time >= ORDER ? time + by : time, ...rest])],
  read,
}))

export const arms: Record<string, Experiment> = {
  arms(kind, world) {
    const { targets, kinds } = world, all = [...new Set(kind.upgrades.flat())], at = (what = {}): Cell[] => Object.entries(targets).flatMap(([name, target]) => fire(kind, target, `at a ${name}`, what, { about: 'arms' })), cells = buttons(kind, world)
    for (const { data } of kind.modules) {
      if (data instanceof AssistedTargetingUpdateModuleData) cells.push(...later(at(), 'with one of its kind beside it', 0, at => [[0, 'put', at.n(3), kind.name, 1, at.x(0), at.y(2 * kind.radius + 40), 0]]))
      if (data instanceof BattlePlanUpdateModuleData && data.m_specialPowerTemplate) {
        // It looks for its victims by itself: an order to attack only ends that.
        const power = data.m_specialPowerTemplate.getName(), alone = at().map((cell): Cell => ({ ...cell, end: cell.end + 20, lines: at => cell.lines(at).filter(([, verb]) => verb !== 'attack') }))
        for (const [i, plan] of PLANS.entries()) cells.push(...later(alone, `plan ${i + 1}`, 20, at => [[ORDER - 0.1, 'ready', at.n(1)], [ORDER, 'power', at.n(1), power, 'option', plan]]))
      }
      if (data instanceof RiderChangeContainModuleData) {
        // Who sat there before gets off and shoots too, when he likes.
        for (const { m_templateName: rider } of data.m_riders) if (kinds.some(({ name }) => name === rider)) cells.push(...later([...at(), ...(all.length ? at({ upgrades: all }) : [])], `ridden by ${rider}`, 8, at => [[0, 'put', at.n(3), rider, 1, at.x(-30), at.y(0), 0], [ORDER, 'enter', at.n(3), at.n(1)]], log => shots(log, ORDER + 8, who => who === 1)))
      }
      if (data instanceof CleanupHazardUpdateModuleData) {
        // Of nobody: who is hurt by an enemy's forgets to clean.
        const [poison] = everything(other => other.is(K.KINDOF_CLEANUP_HAZARD))
        if (poison) cells.push(cellOf('arms', kind, 'poison beside it', { reach: kind.sight + 100, end: 20, lines: at => [...enter(at, kind, {}), [ORDER, 'put', at.n(2), poison.name, 0, at.x(60), at.y(0), 0]], read: log => ({ ...shots(log, ORDER), ...named('the poison', fate(log, 2, ORDER)) }) }))
      }
    }
    const [mine] = everything(other => other.modules.some(({ data }) => data instanceof MinefieldBehaviorModuleData)), [house] = everything(other => other.side === 'Civilian' && other.is(K.KINDOF_STRUCTURE) && other.modules.some(({ data }) => data instanceof GarrisonContainModuleData)), three = [3, 4, 5]
    if (mine && hurtsBy(kind, DamageType.DAMAGE_DISARM)) cells.push(cellOf('arms', kind, 'clears mines', {
      reach: kind.sight + 200, end: 40, lines: at => [...enter(at, kind, {}), [0, 'watch', at.n(1)], ...three.map((n, i): Line => [0, 'put', at.n(n), mine.name, 2, at.x(80 + 25 * i), at.y(0), 0]), [ORDER, 'disarm', at.n(1), at.x(80), at.y(0)]],
      read: log => ({ ...shots(log, ORDER, who => who === 1), ...drive(log, 1, ORDER), ...fate(log, 1, ORDER), ...Object.assign({}, ...three.map((n, i) => fate(log, n, ORDER, `mine ${i + 1}`))) }),
    }))
    if (house && hurtsBy(kind, DamageType.DAMAGE_KILL_GARRISONED)) {
      const far = distanceTo(kind, house)!.distance, late = 12
      cells.push(cellOf('arms', kind, 'at a full house', {
        reach: kind.sight + far + 100, end: late + 40,
        lines: at => [[0, 'put', at.n(2), house.name, 0, at.x(far), at.y(0), 0], ...three.flatMap((n, i): Line[] => [[0, 'put', at.n(n), targets.soldier!.name, 2, at.x(far + house.radius + 12), at.y(20 * i - 20), 0], [ORDER, 'enter', at.n(n), at.n(2)]]), ...enter(at, kind, {}).map(([, ...rest]): Line => [late, ...rest])],
        read: log => ({ ...shots(log, late), ...harm(log, 2, late), ...subdual(log, 2, late), ...Object.assign({}, ...three.map((n, i) => fate(log, n, late, `guest ${i + 1}`))) }),
      }))
    }
    return cells
  },
}
