// Events of packs (docs/events.md) with rules that are made up here: what comes of an author's words, what he hears of his mistakes, and what a list may say that comes from somebody else.

import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import {
  ArmorStore, ControlBar, G, GameTextManager, INI, INILoadType, LocomotorStore, ModuleFactory, NameKeyGenerator, readChanges, ScienceStore, SpecialPowerStore, ThingFactory, UpgradeCenter, WeaponStore, writeChanges,
} from '../src/engine/all.ts'
import { whyNot } from '../src/packs/check.ts'
import { compile } from '../src/packs/compile.ts'
import { differences } from '../src/packs/differences.ts'

const RULES = `Object Hut
 DisplayName = OBJECT:Hut
 Side = America
End
Object Ghost
 DisplayName = OBJECT:Ghost
 Side = GLA
End
Object FirstSoldier
 DisplayName = OBJECT:Soldier
 Side = America
End
Object OtherSoldier
 DisplayName = OBJECT:Soldier
 Side = China
End
Upgrade Upgrade_Flag
 DisplayName = UPGRADE:Flag
 Type = PLAYER
End
`
const TEXTS = [['OBJECT:Ghost', 'Ghost'], ['OBJECT:Hut', 'Hut'], ['OBJECT:Soldier', 'Soldier'], ['UPGRADE:Flag', 'Flag']].map(([label, text]) => ({ label, text, speech: '' }))
const quiet = (part: object = {}): never => new Proxy(part, { get: (target, name) => Reflect.get(target, name) ?? (() => null) }) as never
before(() => {
  Object.assign(G, {
    TheNameKeyGenerator: new NameKeyGenerator(), TheThingFactory: new ThingFactory(), TheModuleFactory: new ModuleFactory(), TheWeaponStore: new WeaponStore(), TheArmorStore: new ArmorStore(), TheLocomotorStore: new LocomotorStore(),
    TheScienceStore: new ScienceStore(), TheSpecialPowerStore: new SpecialPowerStore(), TheUpgradeCenter: new UpgradeCenter(), TheGameText: Object.assign(new GameTextManager(), { m_stringInfo: TEXTS, m_stringLUT: TEXTS, m_textCount: TEXTS.length }),
    ThePlayerTemplateStore: { m_playerTemplates: [] }, TheWritableGlobalData: quiet(), TheControlBar: Object.assign(Object.create(ControlBar.prototype), { m_commandButtons: null, m_commandSets: null }),
    TheFileSystem: quiet({ openFile: () => ({ readEntireAndClose: () => new TextEncoder().encode(RULES) }) }),
  })
  G.TheNameKeyGenerator!.init()
  G.TheModuleFactory!.init()
  new INI().load('rules', INILoadType.INI_LOAD_OVERWRITE, null)
})

/** The lines of the events, without what stands around them */
function linesOf(events: string): string[] {
  const { list, mistakes } = compile(`name: "x", events: {\n${events}\n}`)
  assert.deepEqual(mistakes, [])
  assert.equal(whyNot(list), null, 'what an author says others take')
  return readChanges(list)!.all.map(change => ('words' in change ? [change.does, ...change.words] : [change.does, ...Object.values(change).slice(1)]).join(' '))
}
const mistakesOf = (events: string): string[] => compile(`events: {\n${events}\n}`).mistakes.map(({ line, text }) => `${line - 1}: ${text}`)
/** The scripts of the lines, each with what stands behind it */
const scriptsOf = (lines: readonly string[]): string[] => lines.join('\n').split(/\n(?=script )/).filter(text => text.startsWith('script '))

test('each two minutes more ghosts come for each player', () => {
  const lines = linesOf(`
    counters: { night: 0 },
    "The dead rise": { at: 180, every: 120, do: [
      { add: { night: 1 } }, { say: "Night {night}" },
      { for: "each player", spawn: "Ghost", count: "3 + 2 * night", most: 30, owner: "the dead", at: "edge near his start", attack: "his start" },
    ] }`)
  const text = lines.join('\n')
  assert.match(text, /^event The dead rise\narmy the dead 5f7f6f\n/)
  assert.match(text, /\nplace Pack\.place\d+\.<start> edge:Player_<start>_Start 30 /)
  assert.match(text, /\narea Pack\.area\d+\.<start> way:Player_<start>_Start 250\n/)
  assert.match(text, /\nteam (Pack\.e1\.t\d+)  PackArmy Ghost 0   Pack\.idle\n[^]*do CREATE_REINFORCEMENT_TEAM \1 Pack\.place\d+\.<me start> 1\ndo TEAM_ATTACK_AREA \1 Pack\.area\d+\.<me start>\n/)
  // Three stand there before it grows, and two more for each night.
  const makers = scriptsOf(lines).filter(script => script.includes('CREATE_REINFORCEMENT_TEAM'))
  assert.deepEqual(makers.map(script => script.split('CREATE_REINFORCEMENT_TEAM').length - 1).slice(0, 3), [3, 2, 2])
  assert.equal(makers.reduce((sum, script) => sum + script.split('CREATE_REINFORCEMENT_TEAM').length - 1, 0), 30)
  for (const script of makers) assert.match(script, /if PLAYER_HAS_OBJECT_COMPARISON PackArmy 0 30\*<players> Ghost\n/)
  assert.match(text, /SET_TIMER Pack\.e1\.clock 5400\n/)
  assert.match(text, /SET_TIMER Pack\.e1\.clock 3600(\n|$)/)
  assert.match(text, /DISPLAY_TEXT PACK:Event1 night=Pack\.c\.night\n/)
})

test('an event about a player is there for each of them, and his enemies lose when he wins', () => {
  const scripts = scriptsOf(linesOf(`
    counters: { points: { each: "player", begins: 0 } }, places: { hill: { at: ["50%", "50%"], wide: 140 } }, show: ["points"],
    "Mine": { every: 1, for: "each player", if: { alone: "hill" }, do: { add: { points: 1 } } },
    "King": { when: { points: 60 }, do: [{ say: "{player} is king" }, { win: "him" }] }`)).join('\n')
  assert.match(scripts, /if PLAYER_HAS_COMPARISON_UNIT_KIND_IN_TRIGGER_AREA player<me> 3 1 SELECTABLE (Pack\.area\d+)\nif PLAYER_HAS_COMPARISON_UNIT_KIND_IN_TRIGGER_AREA player<enemy> 2 0 SELECTABLE \1\nif PLAYER_HAS_COMPARISON_UNIT_KIND_IN_TRIGGER_AREA PackArmy 2 0 SELECTABLE \1\n/, 'asked anew each time: whoever has come in between is there')
  assert.match(scripts, /do INCREMENT_COUNTER 1 Pack\.c\.points\.<me>\ndo DISPLAY_COUNTER Pack\.c\.points\.<me> PACK:Event\d+ to=<me> n=Pack\.c\.points\.<me>/)
  assert.match(scripts, /script Pack\.e2\.1\.<me> player once\nif COUNTER Pack\.c\.points\.<me> 3 60\n/)
  assert.match(scripts, /do PLAYER_KILL player<enemy>/)
  assert.match(scripts, /alone again\nif FLAG Pack\.e2\.go\.<me> 1\ndo VICTORY/)
})

test('what happens to one of the army happens for each, and the killer is known', () => {
  const text = linesOf(`
    counters: { lives: 20, score: 0 }, places: { home: { at: "Home", wide: 60 }, road: ["Gate", "Bend", "Home"] },
    "Wave": { every: 30, spawn: "Ghost", count: 5, apart: 0.5, at: "home", owner: "the wave", go: "road" },
    "Through": { when: { enters: "home", who: "the wave" }, do: [{ remove: "it" }, { add: { lives: -1 } }] },
    "Fallen": { when: { dies: "any", owner: "the wave" }, do: [{ add: { score: 10 } }, { give: 20, to: "everybody" }, { give: 5, to: "the killer" }] },
    "Won": { when: { gone: "the wave", score: 50 }, do: { win: "everybody" } }`).join('\n')
  assert.match(text, /\nway Pack\.way\d+ way:Gate way:Bend way:Home\n/)
  assert.match(text, /if TEAM_ENTERED_AREA_PARTIALLY Pack\.e1\.t\d+ Pack\.area\d+ 3\ndo CALL_SUBROUTINE Pack\.e2\.1\n[^]*?do TEAM_DELETE <This Team>/)
  assert.match(text, /script Pack\.e1\.t\d+\.died  called\nif CONDITION_TRUE\ndo TEAM_SET_STATE <This Team> Dying\ndo CALL_SUBROUTINE Pack\.e3\.1\n/)
  assert.match(text, /if TEAM_STATE_IS (Pack\.e1\.t\d+) Dying\nif TEAM_ATTACKED_BY_PLAYER \1 player<me>\nif FLAG Pack\.e3\.go 1\ndo PLAYER_GIVE_MONEY player<me> 5\n/)
  assert.match(text, /do CALL_SUBROUTINE Pack\.e3\.\d+k1\.<player>\n/, 'for the killer each player is asked')
  assert.match(text, /if PLAYER_ALL_DESTROYED PackArmy\nif COUNTER Pack\.e1\.t\d+\.left 1 0\nif COUNTER Pack\.c\.score 3 50\ndo/, 'who is still to come is not gone')
})

test('a name for things of several sides means the one of each, and what can be asked once all hear', () => {
  const text = linesOf(`
    "One": { when: { loses: "Soldier" }, again: 1, give: 100 },
    "Two": { when: { loses: "Soldier", upgrade: "Flag" }, spawn: "Soldier", at: "in front of his base" }`).join('\n')
  assert.match(text, /do OBJECTLIST_ADDOBJECTTYPE Pack\.list1 OtherSoldier\ndo OBJECTLIST_ADDOBJECTTYPE Pack\.list1 FirstSoldier\n/)
  assert.equal(text.split('PLAYER_LOST_OBJECT_TYPE').length, 2)
  assert.match(text, /team Pack\.e2\.t\d+\.<me> player player<me> OtherSoldier FirstSoldier 1   \n/)
})

test('everybody reads what events do before he plays, out of the lines and not out of what somebody says of them', () => {
  const { list } = compile(`name: "x", events: {
    counters: { night: 0 }, beaten: "events",
    "The dead rise": { at: 180, every: 120, do: [{ add: { night: 1 } }, { for: "each player", spawn: "Ghost", count: 5, owner: "the dead", at: "north", attack: "his start" }] },
    "Rich": { when: { money: 50000 }, do: [{ give: { upgrade: "Flag" }, to: "his enemies" }, { win: "him" }] } }`)
  assert.deepEqual(differences(list).map(({ title, what }) => `${title}: ${what.join('; ')}`), [
    'The dead rise: for each player; when the dead has less than 200 for each player Ghost; after 180 s; after 120 s; night +1; up to 5 × Ghost at 50%, 94% of the map; up to 5 × attacks his start',
    'Rich: for each player; when money of him at least $50000; Flag for each of his enemies; the game is won if he has no enemy; each of his enemies loses everything',
    'the dead: everybody\'s enemy, and nobody plays it', 'The game: nobody has lost before an event says so; looks for somebody to fight; night 0',
  ])
})

test('a mistake in an event says its line and what was meant', () => {
  const wrong: [string, RegExp][] = [
    ['"A": { do: { say: "x" } }', /^1: "A" has to say at which second/], ['"A": { at: 1,\n sai: "x" }', /^2: an event has no "sai": say\?/], ['"A": { at: 1 }', /^1: "A" does nothing/], ['"A": { at: 1, spawn: "Gost", at: "middle" }', /twice/],
    ['"A": { at: 1, do: { spawn: "Gost", at: "middle", owner: "the dead" } }', /^1: There is no "Gost"/], ['"A": { at: 1, do: { spawn: "Ghost", at: "hil", owner: "the dead" } }, places: { hill: ["1%", "2%"] }', /^1: there is no place "hil": hill\?/],
    ['"A": { at: 1, give: 100 }', /^1: to whom\?/], ['"A": { when: { monny: 5 }, give: 1 }', /^1: nobody can ask for "monny": money\?/], ['"A": { at: 1, add: { livs: 1 } }, counters: { lives: 1 }', /^1: there is no counter "livs": lives\?/],
    ['"A": { every: 0, say: "x" }', /^1: every, in seconds, is a number from 1 to 3600/], ['"A": { at: 1, do: { spawn: "Ghost", count: 101, at: "middle", owner: "the dead" } }', /count is a whole number from 1 to 100/],
    ['"A": { at: 1, do: [{ spawn: "Ghost", at: "middle", owner: "the dead" }, { spawn: "Ghost", at: "middle", owner: "the living" }] }', /^1: there is one army/], ['"A": { at: 1, say: "{player} is here" }', /^1: \{player\} is no counter, and who is meant/],
    ['"A": { when: { happened: "B" }, say: "x" }', /^1: there is no event "B"/], ['"A": { at: 1, do: [{ add: { points: 1 }, for: "the dead" }, { spawn: "Ghost", at: "middle", owner: "the dead" }] }, counters: { points: { each: "player" } }', /^1: only players have points/], ['"A": { at: 1, do: [{ say: "x", to: "the dead" }, { spawn: "Ghost", at: "middle", owner: "the dead" }] }', /^1: nobody reads/], ['"A": { at: 1, do: { say: "x", to: "the killer" } }', /^1: there is a killer only/],
  ]
  for (const [events, what] of wrong) assert.match(mistakesOf(events).join('\n'), what, events)
})

test('a place or a player called like something of the language that this is written in is a mistake as any other', () => {
  for (const word of ['constructor', 'toString', '__proto__']) for (const events of [`"A": { at: 1, for: "each player", reveal: "${word}" }`, `"A": { at: 1, for: "${word}", say: "x" }`, `"A": { at: 1, ${word}: 1, say: "x" }`, `"A": { when: { ${word}: 1 }, say: "x" }`]) assert.equal(mistakesOf(events).length, 1, events)
})

test('a list from somebody who means ill does no more than events can', () => {
  const list = (...lines: string[][]): string => writeChanges({ name: 'x', version: '1', text: '', all: [['army', 'A', 'ffffff'], ...lines].map(([does, ...words]) => ({ does, words })) as never })
  const script = (...lines: string[][]): string => list(['script', 'Pack.a', '', 'again'], ...lines)
  assert.equal(whyNot(script(['if', 'CONDITION_TRUE'], ['do', 'PLAYER_GIVE_MONEY', 'PackArmy', '5'])), null)
  const ill = [
    script(['do', 'NAMED_DELETE', 'x']), script(['do', 'PLAYER_GIVE_MONEY', 'PackArmy', '1e9']), script(['do', 'PLAYER_GIVE_MONEY', 'player0', '5']), script(['do', 'SET_FLAG', 'USA Team is Building0', '1']), script(['do', 'CALL_SUBROUTINE', 'Attack3']),
    script(['if', 'CONDITION_TRUE'], ['do', 'CREATE_REINFORCEMENT_TEAM', 'Pack.t', 'Pack.p 1']), script(['if', 'PLAYER_HAS_OBJECT_COMPARISON', 'PackArmy', '0', '100000', 'Ghost'], ['do', 'CREATE_REINFORCEMENT_TEAM', 'Pack.t', 'Pack.p 1']),
    script(['if', 'PLAYER_HAS_OBJECT_COMPARISON', 'PackArmy', '0', '50', 'Ghost'], ['or'], ['if', 'CONDITION_TRUE'], ['do', 'CREATE_REINFORCEMENT_TEAM', 'Pack.t', 'Pack.p 1']), list(['do', 'VICTORY']), list(['army', 'B', 'ffffff']),
    list(['place', 'Pack.p', 'way:x', '1000', '0,0']), list(['team', 'Pack.t', '', 'player0', 'Ghost', '0', '', '', '']), list(['script', 'Attack', '', 'again']), script(['do', 'DISPLAY_TEXT', 'GUI:Chat']), script(['do', 'constructor']), 'B1*x*1|script*Pack.a**again',
  ]
  for (const text of ill) assert.match(whyNot(text) ?? 'IT IS TAKEN', /^no set says this/, text)
  assert.match(whyNot('B1*x*1|do')!, /no set that this program knows/)

  // Who makes somebody asks how many of these there are. Whoever is called calls nobody. And no line stands for each player three times over.
  const team = ['team', 'Pack.t', '', 'PackArmy', 'Ghost', '0', '', '', ''], make = ['do', 'CREATE_REINFORCEMENT_TEAM', 'Pack.t', 'Pack.p 1'], room = (thing: string, most = '50', side = 'PackArmy'): string[] => ['if', 'PLAYER_HAS_OBJECT_COMPARISON', side, '0', most, thing]
  const named = (name: string, how: string, ...lines: string[][]): string[][] => [['script', name, '', how], ['if', 'CONDITION_TRUE'], ...lines], calls = (name: string): string[] => ['do', 'CALL_SUBROUTINE', name]
  const fine = [
    list(team, ...named('Pack.a', 'again', room('Ghost'), make)), list(team, ...named('Pack.l', 'once', ['do', 'OBJECTLIST_ADDOBJECTTYPE', 'Pack.list1', 'Ghost']), ...named('Pack.a', 'again', room('Pack.list1'), make)),
    list(...named('Pack.a', 'again', calls('Pack.b'), calls('Pack.b')), ...named('Pack.b', 'called', ['do', 'VICTORY'])), list(team, ...named('Pack.a', 'again', room('Ghost'), ['or'], room('Ghost'), make)),
  ]
  for (const text of fine) assert.equal(whyNot(text), null, text)
  const endless = [
    list(team, ...named('Pack.a', 'again', room('Ghost'), ['or'], ['if', 'CONDITION_TRUE'], make)), list(team, ...named('Pack.a', 'again', room('Hut'), make)), list(team, ...named('Pack.a', 'again', room('Ghost', '50', 'player<player>'), make)), list(team, ...named('Pack.a', 'again', room('Pack.list1'), make)), list(...named('Pack.a', 'again', room('Ghost'), make)),
    list([...team.slice(0, 6), 'Pack.b', '', ''], ...named('Pack.b', 'called', room('Ghost'), make)), list(...named('Pack.a', 'called', calls('Pack.a'))), list(...named('Pack.a', 'called', calls('Pack.b')), ...named('Pack.b', 'called', calls('Pack.a'))),
    list(...named('Pack.a', 'again', calls('Pack.b')), ...named('Pack.b', 'called', calls('Pack.c')), ...named('Pack.c', 'called', ['do', 'VICTORY'])), list(...named('Pack.a', 'again', calls('Pack.nobody'))), list(...named('Pack.a', 'again'), ...named('Pack.a', 'called')),
    script(['if', 'CONDITION_TRUE'], ['do', 'DISPLAY_TEXT', 'PACK:x a=<enemy> b=<ally>']), script(['do', 'OBJECTLIST_ADDOBJECTTYPE', 'Hut', 'Ghost']), list(['script', 'Pack.a', 'player', 'again'], ...Array.from({ length: 600 }, () => ['do', 'PLAYER_GIVE_MONEY', 'player<enemy>', '5'])),
    list(...Array.from({ length: 1100 }, (_, i) => ['place', `Pack.p${i}`, 'map:50:50', '100', '0,0', '1,1'])), list(...Array.from({ length: 2100 }, (_, i) => ['area', `Pack.p${i}`, 'map:50:50', '100'])),
    list(...Array.from({ length: 50 }, (_, i) => [[...team.slice(0, 1), `Pack.t${i}`, ...team.slice(2, 4), `T${i}`, ...team.slice(5)], ...named(`Pack.a${i}`, 'again', room(`T${i}`, '500'), ['do', 'CREATE_REINFORCEMENT_TEAM', `Pack.t${i}`, 'Pack.p 1'])]).flat()),
  ]
  for (const text of endless) assert.match(whyNot(text) ?? 'IT IS TAKEN', /^no set says this/, text.slice(0, 300))
})

test('a row of units stands in lines around its place, and who hunts for ever does so again whenever he has nothing to do', () => {
  const lines = linesOf('"One": { for: "each player", at: 5, do: [{ spawn: "Soldier", count: 3, at: "in front of his base", rows: true, go: "hunt for ever" }] }')
  const place = lines.find(line => line.startsWith('place '))!.split(' ')
  assert.deepEqual(place.slice(1, 7), ['Pack.place1.<start>', 'front:220:Player_<start>_Start', '3', '0,-12', '0,0', '0,12'])
  assert.match(lines.find(line => line.startsWith('team '))!, /Pack\.idle$/)
})
