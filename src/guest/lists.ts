// The player's files by the names and numbers that a letter has for what stands in them.

import { G, SpecialPowerModuleData, type SpecialPowerTemplate, type SpecialPowerType, type ThingTemplate, type UpgradeTemplate, type WeaponTemplate } from '../engine/all.ts'

function* chain<T>(first: T | null | undefined, next: (it: T) => T | null | undefined): Generator<T> {
  for (let it = first; it; it = next(it)) yield it
}
const placesOf = (names: readonly string[]): ReadonlyMap<string, number> => new Map(names.map((name, place) => [name, place]))

export class Lists {
  /** By the number that orders have for them. */
  readonly things = new Map<number, ThingTemplate>()
  readonly weapons: readonly WeaponTemplate[]
  readonly upgrades: readonly UpgradeTemplate[]
  /** The place of a weapon in that list. */
  readonly weaponOf: ReadonlyMap<string, number>

  constructor() {
    for (const it of chain(G.TheThingFactory!.firstTemplate(), it => it.friend_getNextTemplate())) this.things.set(it.getTemplateID(), it.getFinalOverride() as ThingTemplate)
    this.weapons = G.TheWeaponStore!.m_weaponTemplateVector
    this.weaponOf = placesOf(this.weapons.map(weapon => weapon.getName()))
    // As the files have them: each new one comes in front of this list.
    this.upgrades = [...chain(G.TheUpgradeCenter!.firstUpgradeTemplate(), it => it.friend_getNext())].reverse()
  }
  /** What this kind of thing has by its description. */
  static powersOf(template: ThingTemplate | undefined): SpecialPowerType[] {
    const info = template?.getBehaviorModuleInfo(), all: SpecialPowerType[] = []
    for (let i = 0; i < (info?.getCount() ?? 0); i++) {
      const data = info!.getNthData(i)
      if (data instanceof SpecialPowerModuleData && data.m_specialPowerTemplate) all.push(data.m_specialPowerTemplate.getSpecialPowerType())
    }
    return all
  }
  static power(name: string): SpecialPowerTemplate | null { return G.TheSpecialPowerStore!.findSpecialPowerTemplate(name) }
}
