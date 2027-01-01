// A mistake on purpose: a number of the player's files times so much, after they have been read.
import { G } from '../../src/engine/all.ts'

const FIND: Record<string, (name: string) => object | null> = {
  weapon: name => G.TheWeaponStore!.m_weaponTemplateVector.find(weapon => weapon.getName() === name) ?? null,
  thing: name => G.TheThingFactory!.findTemplate(name),
  power: name => G.TheSpecialPowerStore!.findSpecialPowerTemplate(name),
  upgrade: name => G.TheUpgradeCenter!.findUpgrade(name),
  locomotor: name => [...G.TheLocomotorStore!.m_locomotorTemplates.values()].find(locomotor => locomotor.m_name === name) ?? null,
}
/** `weapon NAME m_minDelayBetweenShots,m_maxDelayBetweenShots 1.02` */
export function plant(fault: string): void {
  const [where = '', name = '', fields = '', factor] = fault.split(' '), found = FIND[where]?.(name) as Record<string, unknown> | null | undefined
  for (const field of fields.split(',')) {
    const old = found?.[field]
    if (!found || typeof old !== 'number') throw new Error(`there is no ${field} of ${where} ${name}`)
    // What the files give in seconds is steps here, but for the time of building.
    found[field] = /(Time|Delay|Frames|Shots)$/.test(field) && where !== 'thing' ? Math.round(old * Number(factor)) : old * Number(factor)
    console.error(`${where} ${name}: ${field} is ${String(found[field])} and not ${old}`)
  }
}
