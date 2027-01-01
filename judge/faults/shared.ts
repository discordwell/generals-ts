/**
 * Repaired faults as scenes in the words of judge/seconds/scene.ts, so that both engines play the very same: judge/faults.ts --both. Here are those of number 4 (docs/repairs.md). What a scene needs it finds in the player's own files by what it is, not by its name.
 */
import {
  DamageType, type FireWeaponWhenDeadBehaviorModuleData, G, GeometryType, KindOfType as K, type ModuleData, ObjectCreationList, type ThingTemplate, type UpgradeModuleData, type VeterancyCrateCollideModuleData, WeaponAntiMaskType as Anti, type WeaponTemplate,
} from '../../src/engine/all.ts'
import type { Line, Scene, Word } from '../seconds/scene.ts'
import { first, kindOf, offers, partOf, type Result, templates } from './lab.ts'

const { max, min } = Math
/** So much health that nobody kills it */
const STRONG = 1_000_000
const weaponsOf = (t: ThingTemplate): WeaponTemplate[] => t.m_weaponTemplateSets.flatMap(set => set.m_template).filter(weapon => weapon !== null)
const modulesOf = (t: ThingTemplate): { first: string; second: unknown }[] => t.getBehaviorModuleInfo().m_info
/** What it waits for. The names go when it is asked for the first time. */
function upgradesOf(data: unknown): string[] {
  const { m_activationUpgradeNames: names, m_activationMask: mask } = (data as UpgradeModuleData).m_upgradeMuxData, found: string[] = [...names]
  for (let u = G.TheUpgradeCenter!.firstUpgradeTemplate(); u; u = u.friend_getNext()) if (mask.any() && mask.testForAll(u.getUpgradeMask())) found.push(u.getUpgradeName())
  return found
}

/** One scene, and what its answer says */
export interface Shared { lines: Line[]; end: number; read: (log: Log) => Result }

/** What an engine has said of a scene */
export class Log {
  readonly lines: readonly Line[]
  constructor(lines: readonly Line[]) { this.lines = lines }
  of(verb: string, who?: Word): Line[] { return this.lines.filter(([, it, whom]) => it === verb && (who === undefined || whom === who)) }
  /** What it lost at once, each time */
  hits(who: number): number[] {
    const all = this.lines.filter(([, verb, whom]) => (verb === 'whole' || verb === 'health') && whom === who).map(line => line[3] as number)
    return all.slice(1).map((health, i) => all[i]! - health).filter(loss => loss > 0)
  }
  harm(who: number): number { return this.hits(who).reduce((sum, hit) => sum + hit, 0) }
  rank(who: number): number { return max(0, ...this.of('rank', who).map(line => line[3] as number)) }
  says(who: number, state: string): boolean { return this.of('state', who).some(line => line.includes(state)) }
}

/** All scenes, for the files that are loaded */
export function sharedScenes(): Record<string, Shared> {
  const buildings = offers(t => kindOf(t, K.KINDOF_DOZER)), units = offers(t => kindOf(t, K.KINDOF_STRUCTURE)), name = (t: ThingTemplate): string => t.getName()
  const building = (is: (t: ThingTemplate) => boolean): string => name(first(buildings.keys(), is)), unit = (is: (t: ThingTemplate) => boolean): ThingTemplate => first(units.keys(), is)
  const isTank = (t: ThingTemplate): boolean => kindOf(t, K.KINDOF_VEHICLE, K.KINDOF_CAN_ATTACK) && !kindOf(t, K.KINDOF_AIRCRAFT) && t.getCrusherLevel() > 1
  const tank = name(unit(isTank)), factory = building(t => kindOf(t, K.KINDOF_FS_WARFACTORY))
  const scenes: Record<string, () => Shared> = {
    /** From all sides and distances at one that is round */
    wideRockets() {
      const rocket = unit(t => weaponsOf(t).some(weapon => weapon.m_secondaryDamage > 0 && weapon.m_primaryDamage > weapon.m_secondaryDamage && weapon.m_primaryDamageRadius < (weapon.getProjectileTemplate()?.getTemplateGeometryInfo().getMajorRadius() ?? 0)))
      const weapon = weaponsOf(rocket)[0]!, share = weapon.m_secondaryDamage / weapon.m_primaryDamage
      const round = building(t => t.getTemplateGeometryInfo().getGeomType() === GeometryType.GEOMETRY_CYLINDER && kindOf(t, K.KINDOF_CAN_ATTACK) && t.getTemplateGeometryInfo().getMajorRadius() < 20 && t.getTemplateGeometryInfo().getMajorRadius() > 8)
      const places = Array.from({ length: 6 }, (_, i) => ({ x: 400 + 500 * (i % 3), y: 500 + 700 * (i / 3 | 0), angle: i * 0.9, far: 130 + 25 * i }))
      return {
        lines: places.flatMap(({ x, y, angle, far }, i): Line[] => [[0, 'put', 10 + i, round, 2, x, y, 0], [0, 'health', 10 + i, STRONG], [0, 'still', 10 + i], [0, 'put', 20 + i, name(rocket), 1, x + far * Math.cos(angle), y + far * Math.sin(angle), angle + Math.PI], [0.5, 'force', 20 + i, 10 + i]]),
        end: 20,
        read(log) {
          const hits = places.flatMap((_, i) => log.hits(10 + i)), most = max(...hits), few = hits.filter(hit => hit < most * (share + 1) / 2).length
          return { fault: few > 0, right: hits.length > 20, says: `${few} of ${hits.length} hits count ${share} of the others` }
        },
      }
    },
    /** An aircraft that hovers before the nose of one who carries a gun, and a tank below another one */
    carriedGun() {
      const gunOf = (t: ThingTemplate): { gun: ThingTemplate; upgrade: string } | null => {
        for (const { first: kind, second } of modulesOf(t)) if (kind === 'ObjectCreationUpgrade') {
          const list = (second as { m_ocl: ObjectCreationList | null }).m_ocl, gun = list?.m_nuggets.flatMap(nugget => (nugget as { m_names?: string[] }).m_names ?? []).map(name => G.TheThingFactory!.findTemplate(name, false)).find(it => it && kindOf(it, K.KINDOF_PORTABLE_STRUCTURE) && weaponsOf(it).some(weapon => weapon.m_antiMask & Anti.WEAPON_ANTI_AIRBORNE_VEHICLE))
          if (gun) return { gun, upgrade: upgradesOf(second)[0]! }
        }
        return null
      }
      const carrier = unit(t => kindOf(t, K.KINDOF_AIRCRAFT, K.KINDOF_TRANSPORT) && gunOf(t) !== null), { gun, upgrade } = gunOf(carrier)!
      const plane = name(unit(t => kindOf(t, K.KINDOF_AIRCRAFT, K.KINDOF_CAN_ATTACK, K.KINDOF_PRODUCED_AT_HELIPAD) && !kindOf(t, K.KINDOF_TRANSPORT) && !weaponsOf(t).some(weapon => weapon.m_antiMask & Anti.WEAPON_ANTI_AIRBORNE_VEHICLE)))
      const upInTheAir = new Set(weaponsOf(gun).filter(weapon => weapon.m_antiMask & Anti.WEAPON_ANTI_AIRBORNE_VEHICLE).map(weapon => weapon.m_name))
      const carry = (number: number, x: number, y: number): Line[] => [[0, 'put', number, name(carrier), 1, x, y, 0, 100], [0, 'health', number, STRONG], [0, 'give', number, upgrade]]
      return {
        lines: [...carry(1, 400, 400), [0, 'put', 2, plane, 2, 560, 400, 0, 100], [0, 'health', 2, STRONG], ...carry(3, 400, 1400), [0, 'put', 4, tank, 2, 560, 1400, 0], [0, 'health', 4, STRONG], [0, 'still', 4]],
        end: 20,
        read(log) {
          const shots = log.of('shot').filter(line => upInTheAir.has(line[3] as string)).length, born = log.of('born').filter(line => line[3] === gun.getName()).map(line => line[2]!)
          return { fault: shots > 0, right: born.length === 2 && log.of('shot').some(line => born.includes(line[2]!) && !upInTheAir.has(line[3] as string)), says: `${shots} shots at the aircraft` }
        },
      }
    },
    /** Before his last upgrade and with it */
    deadlyField() {
      const deaths = (t: ThingTemplate): FireWeaponWhenDeadBehaviorModuleData[] => modulesOf(t).filter(({ first: kind }) => kind === 'FireWeaponWhenDeadBehavior').map(({ second }) => second as FireWeaponWhenDeadBehaviorModuleData)
      const fieldOf = (data: FireWeaponWhenDeadBehaviorModuleData): boolean => data.m_deathWeapon?.m_fireOCLs.some(list => list !== null) ?? false
      const man = unit(t => kindOf(t, K.KINDOF_INFANTRY) && deaths(t).filter(fieldOf).length > 2), last = deaths(man).filter(fieldOf).find(({ m_deathWeapon }) => m_deathWeapon!.m_primaryDamage === 0)!
      const others = deaths(man).filter(data => fieldOf(data) && data !== last).flatMap(upgradesOf)
      const attack = (second: number, number: number, x: number): Line[] => [[0, 'put', number, factory, 2, x, 700, 0], [0, 'health', number, STRONG], [second, 'put', number + 1, name(man), 1, x - 200, 700, 0], [second + 0.5, 'attack', number + 1, number]]
      return {
        lines: [...others.map((upgrade): Line => [0, 'upgrade', 1, upgrade]), ...attack(0, 10, 500), ...upgradesOf(last).map((upgrade): Line => [18, 'upgrade', 1, upgrade]), ...attack(20, 20, 1300)],
        end: 38,
        read(log) {
          const before = max(0, ...log.hits(10)), after = max(0, ...log.hits(20))
          const fields = log.of('born').filter(line => kindOf(G.TheThingFactory!.findTemplate(line[3] as string)!, K.KINDOF_CLEANUP_HAZARD)).length
          return { fault: log.harm(10) > log.harm(20) * 1.05, right: before > 0 && after > 0 && fields >= 2, says: `${log.harm(10).toFixed()} before the upgrade, ${log.harm(20).toFixed()} with it, and ${fields} fields` }
        },
      }
    },
    /** Nobody tells them to, and then somebody does: to attack, and to guard a place */
    jammers() {
      const isJammer = (t: ThingTemplate): boolean => weaponsOf(t).length > 0 && weaponsOf(t).every(weapon => weapon.m_damageType === DamageType.DAMAGE_SUBDUAL_VEHICLE), all = [...units.keys()].filter(isJammer)
      return {
        lines: [...all.flatMap((t, i): Line[] => [[0, 'put', 10 + i, name(t), 1, 400, 300 + 450 * i, 0], [0, 'put', 20 + i, tank, 2, 520, 300 + 450 * i, 0], [0, 'still', 20 + i], [0, 'health', 20 + i, STRONG], [0, 'health', 10 + i, STRONG], [10, 'attack', 10 + i, 20 + i],
          [0, 'put', 30 + i, name(t), 1, 1200, 300 + 450 * i, 0], [0, 'put', 40 + i, tank, 2, 1320, 300 + 450 * i, 0], [0, 'still', 40 + i], [0, 'health', 40 + i, STRONG], [0, 'health', 30 + i, STRONG], [0, 'guard', 30 + i, 1200, 300 + 450 * i]])],
        end: 20,
        read(log) {
          const subdued = (who: number, from: number, to: number): boolean => log.of('subdued', who).some(line => line[0] > from && line[0] < to), some = all.filter((_, i) => subdued(20 + i, 0, 10)).length
          return { fault: some > 0, right: all.length > 1 && all.every((_, i) => subdued(20 + i, 0, 20) && subdued(40 + i, 0, 20)), says: `${some} of ${all.length} by themselves` }
        },
      }
    },
    /** Each of them into each building that one of them can do something to */
    saboteurs() {
      const sabotages = (t: ThingTemplate): string[] => modulesOf(t).map(({ first: kind }) => kind).filter(kind => /^Sabotage/.test(kind)), all = [...units.keys()].filter(t => sabotages(t).length > 0)
      const targets = [building(t => kindOf(t, K.KINDOF_FS_INTERNET_CENTER)), name(first(templates(), t => kindOf(t, K.KINDOF_FS_FAKE))), building(t => kindOf(t, K.KINDOF_FS_SUPPLY_CENTER) && !kindOf(t, K.KINDOF_FS_FAKE))]
      const pairs = all.flatMap(t => targets.map(target => ({ man: name(t), target })))
      return {
        lines: pairs.flatMap(({ man, target }, i): Line[] => { const x = 400 + 500 * (i % 3), y = 300 + 450 * (i / 3 | 0); return [[0, 'put', 10 + i, target, 2, x, y, 0], [0, 'put', 20 + i, man, 1, x, y - 150, 0], [0, 'watch', 20 + i], [1, 'enter', 20 + i, 10 + i]] }),
        end: 20,
        read(log) {
          const goes = (i: number): boolean => log.of('gone', 20 + i).length > 0, count = (from: number): number => pairs.filter((_, i) => i % 3 === from && goes(i)).length
          return { fault: count(0) < all.length || count(1) < all.length, right: count(0) > 0 && count(1) > 0 && count(2) === all.length, says: `${count(0)} of ${all.length} into an internet center, ${count(1)} into a fake building, ${count(2)} into a supply center` }
        },
      }
    },
    /** A shell that leaves something behind, and men who come into it when it has burst */
    learning() {
      const isField = (name: string): boolean => (it => it !== null && partOf(it, 'FireWeaponUpdate') !== null)(G.TheThingFactory!.findTemplate(name, false))
      const leaves = (weapon: WeaponTemplate): boolean => [...weapon.m_projectileDetonationOCLs, ...weapon.m_fireOCLs].some(list => list?.m_nuggets.some(nugget => (nugget as { m_names?: string[] }).m_names?.some(isField)))
      const gun = name(unit(t => kindOf(t, K.KINDOF_VEHICLE) && !kindOf(t, K.KINDOF_AIRCRAFT) && t.isTrainable() && weaponsOf(t).some(weapon => leaves(weapon) && weapon.m_antiMask & Anti.WEAPON_ANTI_GROUND && weapon.m_attackRange > 150)))
      const man = name(unit(t => kindOf(t, K.KINDOF_INFANTRY, K.KINDOF_CAN_ATTACK) && !kindOf(t, K.KINDOF_MOB_NEXUS) && t.getMaxSimultaneousOfType() === 0))
      const men = Array.from({ length: 24 }, (_, i) => 100 + i)
      return {
        lines: [[0, 'put', 1, gun, 1, 500, 700, 0], [0, 'health', 1, STRONG], [1, 'ground', 1, 680, 700], [9, 'stop', 1], ...men.flatMap((number, i): Line[] => [[12 + i * 0.3, 'put', number, man, 2, 660 + 10 * (i % 5), 700, 0], [12 + i * 0.3, 'rank', number, 3], [12 + i * 0.3, 'hurt', number, 0.05]])],
        end: 30,
        read(log) {
          const dead = men.filter(number => log.of('dead', number).length > 0).length
          return { fault: log.rank(1) === 0, right: dead > 10, says: `rank ${log.rank(1)} after ${dead} who came to harm in what it left behind` }
        },
      }
    },
    /** From the middle of the vehicle to far away */
    pilots() {
      const pilot = name(first(templates(), t => partOf<ModuleData & VeterancyCrateCollideModuleData>(t, 'VeterancyCrateCollide')?.m_isPilot === true && t.isTrainable()))
      const car = name(unit(t => kindOf(t, K.KINDOF_VEHICLE, K.KINDOF_TRANSPORT) && !kindOf(t, K.KINDOF_AIRCRAFT) && t.isTrainable() && partOf(t, 'EjectPilotDie') !== null)), distances = [3, 6, 9, 12, 20, 60]
      return {
        lines: distances.flatMap((far, i): Line[] => [[0, 'put', 10 + i, car, 1, 400 + 300 * i, 600, 0], [0, 'put', 20 + i, pilot, 1, 400 + 300 * i, 600 + far, 0], [0, 'rank', 20 + i, 1], [1, 'enter', 20 + i, 10 + i]]),
        end: 10,
        read(log) {
          const sits = distances.filter((_, i) => log.of('in', 20 + i).some(line => line[3] !== 0)), gives = distances.filter((_, i) => log.rank(10 + i) === 1)
          return { fault: gives.length < distances.length, right: gives.includes(60), says: `${gives.length} of ${distances.length} give their rank, ${sits.length} sit down` }
        },
      }
    },
    /** Armor and then the rank, the rank and then the armor, and made with both */
    armor() {
      const armored = unit(t => isTank(t) && t.isTrainable() && partOf(t, 'MaxHealthUpgrade') !== null), [upgrade] = upgradesOf(partOf(armored, 'MaxHealthUpgrade')), it = name(armored)
      const all: Line[][] = [[[0, 'put', 1, it, 1, 400, 400, 0], [1, 'give', 1, upgrade!], [2, 'rank', 1, 2]], [[0, 'put', 2, it, 1, 400, 700, 0], [1, 'rank', 2, 2], [2, 'give', 2, upgrade!]], [[0, 'put', 3, it, 1, 400, 1000, 0], [1, 'rank', 3, 1], [2, 'give', 3, upgrade!], [3, 'rank', 3, 2]]]
      return {
        lines: [...all.flat(), ...[1, 2, 3].map((who): Line => [4, 'hurt', who, 1])],
        end: 5,
        read(log) {
          const healths = [1, 2, 3].map(who => max(0, ...log.of('whole', who).map(line => line[3] as number), ...log.of('health', who).map(line => line[3] as number)))
          return { fault: max(...healths) - min(...healths) > 0.01, right: healths[0]! > healths[1]! - 0.01, says: healths.map(health => health.toFixed(1)).join(', ') }
        },
      }
    },
  }
  return Object.fromEntries(Object.entries(scenes).map(([name, make]) => [name, make()]))
}
export const WIDTH = 2000
export const sceneOf = (name: string, { lines, end }: Shared, factions: readonly [string, string], seed: number): Scene => ({ name, width: WIDTH, factions, seed, end, lines })
