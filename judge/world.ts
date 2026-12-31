/**
 * Makes a world in which everything happens soon, for judge/orders.ts: a map.ini beside each map, which both the reference and the port read. Ranks come after a few points,
 * who is slow walks twice as fast, everything is built in two seconds, special powers are ready after ten, a command centre sees the whole map, bridges break, and the factories of all sides offer things that no side can have otherwise,
 * chosen by the seed so that each kind of module has the same chance. The file is made from the player's own rules and stays in the folder.
 *
 *   cp -rs <folder of Zero Hour, with Generals in ZH_Generals> <world>
 *   node judge/world.ts <folder of Zero Hour> <world> <map> [--seed 1] [--strangers 6]        with --generals and its folder the first game
 *   node judge/orders.ts <world> <out.rep> <map> --seed 1        and both play out.rep in <world>
 *
 * --strangers is how many buttons a factory gets at most, 0 for none. With --ruled they offer only what the rules of src/engine/prorules.ts speak of.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { type CommandButton, type CommandSet, File_access, G, GUICommandType, KindOfType, MAX_COMMANDS_PER_SET, type ModuleData, type SpecialPowerModuleData, type ThingTemplate, type UpgradeModuleData, UPGRADES_OF_RULES, UpgradeType, kindsOf } from '../src/engine/all.ts'
import { rulesOf } from './battles-rules.ts'
import { Dice } from './dice.ts'

const { values, positionals } = parseArgs({ allowPositionals: true, options: { generals: { type: 'boolean', default: false }, seed: { type: 'string', default: '1' }, strangers: { type: 'string', default: '6' }, ruled: { type: 'boolean', default: false } } })
const [game, world, map] = positionals
if (!game || !world || !map) throw new Error('usage: node judge/world.ts <folder of Zero Hour> <world> <map> [--seed 1] [--strangers 6]')
rulesOf(game, values.generals)
/** Generals has twelve buttons in a set. */
const places = values.generals ? 12 : MAX_COMMANDS_PER_SET
const dice = new Dice(Number(values.seed))
const strangers = Number(values.strangers)

const text: string[] = []
const block = (head: string, ...lines: string[]): void => { text.push(head, ...lines.map(l => `  ${l}`), 'End', '') }

const ranks = G.TheRankInfoStore!.getRankLevelCount()
for (let r = 2; r <= ranks; r++) block(`Rank ${r}`, `SkillPointsNeeded = ${(r - 1) * 20}`, 'SciencePurchasePointsGranted = 8')
for (const p of G.TheSpecialPowerStore!.m_specialPowerTemplates) if (p.getReloadTime() > 300) block(`SpecialPower ${p.getName()}`, `ReloadTime = ${10000 + (p.getReloadTime() % 7) * 1000}`)
const upgrades: string[] = []
for (let u = G.TheUpgradeCenter!.firstUpgradeTemplate(); u; u = u.friend_getNext()) {
  upgrades.push(u.getUpgradeName())
  block(`Upgrade ${u.getUpgradeName()}`, 'BuildTime = 2.0')
}

for (const l of G.TheLocomotorStore!.m_locomotorTemplates.values()) if (l.m_maxSpeed > 0 && l.m_maxSpeed < 2) block(`Locomotor ${l.m_name}`, `Speed = ${(l.m_maxSpeed * 60).toFixed(1)}`)

const templates: ThingTemplate[] = []
for (let t = G.TheThingFactory!.firstTemplate(); t; t = t.friend_getNextTemplate()) templates.push(t)
interface Part { name: string; tag: string; data: ModuleData }
const partsOf = (t: ThingTemplate): Part[] => t.getBehaviorModuleInfo().m_info.map(n => ({ name: n.first, tag: n.m_moduleTag, data: n.second }))

// Trains and their like stop at once without a track, and projectiles need somebody who shoots them.
const never = /^(RailroadBehavior|RailedTransport|WaveGuide|Bridge|DumbProjectile|MissileAI|NeutronMissileUpdate)/
const unfit = [KindOfType.KINDOF_PROJECTILE, KindOfType.KINDOF_DRAWABLE_ONLY, KindOfType.KINDOF_BRIDGE, KindOfType.KINDOF_SHRUBBERY, KindOfType.KINDOF_MINE]
const byPart = new Map<string, ThingTemplate[]>()
for (const t of templates) {
  const parts = partsOf(t)
  if (t.getName() === 'DefaultThingTemplate' || parts.length < 2 || unfit.some(k => t.isKindOf(k)) || parts.some(p => never.test(p.name))) continue
  for (const { name } of parts) byPart.set(name, [...(byPart.get(name) ?? []), t])
}
const kinds = [...byPart.keys()].sort()
// A carrier under construction crashes the original, so a building with a flight deck comes out of a factory.
const isBuilt = (t: ThingTemplate): boolean => t.isKindOf(KindOfType.KINDOF_STRUCTURE) && !partsOf(t).some(p => p.name === 'FlightDeckBehavior')
const ruled = templates.filter(t => kindsOf(t) !== 0 && t.getName() !== 'DefaultThingTemplate')
function stranger(built: boolean): ThingTemplate {
  if (values.ruled) {
    // First one of the kinds, so that each has the same chance.
    const those = ruled.filter(t => isBuilt(t) === built), kind = dice.one(Array.from({ length: 31 }, (_, bit) => 1 << bit).filter(bit => those.some(t => kindsOf(t) & bit)))
    return dice.one(those.filter(t => kindsOf(t) & kind))
  }
  for (;;) {
    const t = dice.one(byPart.get(dice.one(kinds))!)
    if (isBuilt(t) === built) return t
  }
}

let buttons = 0
function button(command: string, ...lines: string[]): string {
  const name = `World_Button_${buttons++}`
  block(`CommandButton ${name}`, `Command = ${command}`, ...lines)
  return name
}

const changes = new Map<ThingTemplate, string[]>()
function offer(t: ThingTemplate): void {
  if (changes.has(t)) return
  const lines = ['Buildable = Yes', 'BuildTime = 2.0', 'BuildCost = 200', 'Prerequisites', 'End']
  if (!t.friend_getCommandSetString()) {
    // Nobody could order it about, so it gets a control bar of its own.
    const own: string[] = [], powers = new Set<string>(), improvements = new Set<string>()
    for (const { data } of partsOf(t)) {
      const power = (data as SpecialPowerModuleData).m_specialPowerTemplate
      if (power) powers.add(power.getName())
      for (const u of (data as UpgradeModuleData).m_upgradeMuxData?.m_activationUpgradeNames ?? []) improvements.add(u)
    }
    for (const p of powers) {
      own.push(button('SPECIAL_POWER', `SpecialPower = ${p}`, 'Options = NEED_TARGET_POS'))
      own.push(button('SPECIAL_POWER', `SpecialPower = ${p}`, 'Options = NEED_TARGET_ENEMY_OBJECT NEED_TARGET_NEUTRAL_OBJECT NEED_TARGET_ALLY_OBJECT CONTEXTMODE_COMMAND'))
    }
    for (const u of improvements) if (own.length < 9) own.push(button('OBJECT_UPGRADE', `Upgrade = ${u}`))
    const slots = ['PRIMARY', 'SECONDARY', 'TERTIARY']
    own.push(
      button('FIRE_WEAPON', 'WeaponSlot = PRIMARY', 'Options = NEED_TARGET_POS'), button('FIRE_WEAPON', `WeaponSlot = ${dice.one(slots)}`, 'Options = NEED_TARGET_ENEMY_OBJECT'), button('SWITCH_WEAPON', `WeaponSlot = ${dice.one(slots)}`),
      button('EVACUATE'), button('EXIT_CONTAINER'), button('STOP'), button('GUARD', 'Options = NEED_TARGET_POS'), button('SET_RALLY_POINT', 'Options = NEED_TARGET_POS'), button('SELL'),
    )
    const set = `World_Set_${changes.size}`
    block(`CommandSet ${set}`, ...own.slice(0, places).map((b, i) => `${i + 1} = ${b}`))
    lines.unshift(`CommandSet = ${set}`)
  }
  changes.set(t, lines)
}

if (strangers) {
  for (let set: CommandSet | null = G.TheControlBar!.m_commandSets; set; set = set.friend_getNext()) {
    const all: (CommandButton | null)[] = Array.from({ length: places }, (_, i) => set!.getCommandButton(i))
    const offers = (type: GUICommandType): boolean => all.some(b => b?.getCommandType() === type)
    const builds = offers(GUICommandType.GUI_COMMAND_DOZER_CONSTRUCT)
    if (!builds && !offers(GUICommandType.GUI_COMMAND_UNIT_BUILD)) continue
    const lines: string[] = []
    all.forEach((taken, i) => {
      if (taken || lines.length >= strangers) return
      if (!builds && lines.length === strangers - 1) {
        const upgrade = values.ruled ? dice.one([...UPGRADES_OF_RULES.keys()].filter(name => upgrades.includes(name))) : dice.one(upgrades)
        if (upgrade) lines.push(`${i + 1} = ${button(G.TheUpgradeCenter!.findUpgrade(upgrade)!.getUpgradeType() === UpgradeType.UPGRADE_TYPE_OBJECT && values.ruled ? 'OBJECT_UPGRADE' : 'PLAYER_UPGRADE', `Upgrade = ${upgrade}`)}`)
        return
      }
      const t = stranger(builds)
      offer(t)
      lines.push(`${i + 1} = ${button(builds ? 'DOZER_CONSTRUCT' : 'UNIT_BUILD', `Object = ${t.getName()}`)}`)
    })
    if (lines.length) block(`CommandSet ${set.getName()}`, ...lines)
  }
}

// Nobody can harm a bridge in the game's own files. Here they break.
for (const t of templates) {
  const parts = partsOf(t)
  if (!parts.some(p => p.name === 'BridgeBehavior' || p.name === 'BridgeTowerBehavior')) continue
  const body = parts.find(p => p.name === 'ImmortalBody' || p.name === 'ActiveBody')
  if (body) changes.set(t, ['KindOf = -UNATTACKABLE', `RemoveModule ${body.tag}`, 'ArmorSet', '  Conditions = None', '  Armor = None', '  DamageFX = None', 'End', 'AddModule', '  Body = ActiveBody World_Body', '    MaxHealth = 400.0', '    InitialHealth = 400.0', '  End', 'End'])
}
for (const t of templates) {
  const lines = changes.get(t) ?? ['BuildTime = 2.0']
  // Who sees nobody has nobody to hijack.
  if (t.isKindOf(KindOfType.KINDOF_COMMANDCENTER)) lines.push('ShroudClearingRange = 6000.0')
  block(`Object ${t.getName()}`, ...lines)
}

const own = G.TheFileSystem!.openFile(`Maps\\${map}\\map.ini`, File_access.READ | File_access.BINARY)
if (own) text.unshift(Buffer.from(own.readEntireAndClose()).toString('latin1'))
mkdirSync(join(world, 'Maps', map), { recursive: true })
writeFileSync(join(world, 'Maps', map, 'map.ini'), text.join('\r\n'), 'latin1')
console.log(`${changes.size} changed things of ${templates.length}, ${kinds.length} kinds of modules`)
process.exit(0)
