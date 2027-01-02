// Rules of a game that is made up here, for tests without the player's files: two soldiers, a hut that trains them, and what they have.

import {
  ArmorStore, ControlBar, G, GameTextManager, INI, INILoadType, LocomotorStore, ModuleFactory, NameKeyGenerator, ScienceStore, SpecialPowerStore, ThingFactory, UpgradeCenter, WeaponStore,
} from '../src/engine/all.ts'

const RULES = `Object Shell
End
Weapon Gun
 PrimaryDamage = 10
 ProjectileObject = Shell
 DelayBetweenShots = 1000
End
Armor Skin
 Armor = FLAME 50%
End
Locomotor Feet
 Speed = 30
End
Object Hut
 DisplayName = OBJECT:Hut
 CommandSet = Bar
End
Object Soldier
 DisplayName = OBJECT:Soldier
 BuildCost = 500
 Body = ActiveBody Body_1
  MaxHealth = 300
  InitialHealth = 300
 End
 Behavior = AIUpdateInterface AI_1
 End
 Locomotor = SET_NORMAL Feet
 WeaponSet
  Conditions = None
  Weapon = PRIMARY Gun
 End
 ArmorSet
  Conditions = None
  Armor = Skin
 End
End
Weapon Bow
 PrimaryDamage = 5
 DelayBetweenShots = Min:100 Max:1000
End
Object Archer
 DisplayName = OBJECT:Archer
 ButtonImage = Small
 SelectPortrait = Large
 WeaponSet
  Conditions = None
  Weapon = PRIMARY Bow
 End
End
Object Market
 KindOf = FS_TECHNOLOGY
End
Upgrade Upgrade_Flag
 DisplayName = UPGRADE:Flag
 BuildCost = 1000
End
Science SCIENCE_Archer
 DisplayName = OBJECT:Archer
 SciencePurchasePointCost = 1
End
Object CartBase
 BuildCost = 400
 BuildVariations = CartRed CartBlue
End
Object CartRed
 DisplayName = OBJECT:Cart
 Body = ActiveBody Body_1
  MaxHealth = 200
  InitialHealth = 200
 End
End
Object CartBlue
 DisplayName = OBJECT:Cart
End
ObjectReskin Guard Soldier
End
CommandButton Make
 Command = UNIT_BUILD
 Object = CartBase
End
CommandButton Train
 Command = UNIT_BUILD
 Object = Soldier
End
CommandSet Bar
 1 = Train
 13 = Make
End
`
const TEXTS = [['OBJECT:Archer', 'Archer'], ['OBJECT:Cart', 'Cart'], ['OBJECT:Hut', 'Hut'], ['OBJECT:Soldier', 'Soldier'], ['UPGRADE:Flag', 'Flag']].map(([label, text]) => ({ label, text, speech: '' }))
export const quiet = (part: object = {}): never => new Proxy(part, { get: (target, name) => Reflect.get(target, name) ?? (() => null) }) as never

/** Once, before all tests of a file */
export function useSmallRules(): void {
  Object.assign(G, {
    TheNameKeyGenerator: new NameKeyGenerator(), TheThingFactory: new ThingFactory(), TheModuleFactory: new ModuleFactory(), TheWeaponStore: new WeaponStore(), TheArmorStore: new ArmorStore(), TheLocomotorStore: new LocomotorStore(),
    TheScienceStore: new ScienceStore(), TheSpecialPowerStore: new SpecialPowerStore(), TheUpgradeCenter: new UpgradeCenter(), TheGameText: Object.assign(new GameTextManager(), { m_stringInfo: TEXTS, m_stringLUT: TEXTS, m_textCount: TEXTS.length }), ThePlayerTemplateStore: { m_playerTemplates: [] }, TheWritableGlobalData: quiet(), TheControlBar: Object.assign(Object.create(ControlBar.prototype), { m_commandButtons: null, m_commandSets: null }),
    TheFileSystem: quiet({ openFile: () => ({ readEntireAndClose: () => new TextEncoder().encode(RULES) }) }),
  })
  G.TheNameKeyGenerator!.init()
  G.TheModuleFactory!.init()
  new INI().load('rules', INILoadType.INI_LOAD_OVERWRITE, null)
}
