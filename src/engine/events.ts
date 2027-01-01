// Ours and not translated: the events of a pack (docs/events.md), as the list of changes has them when somebody's words have become plain lines (src/packs/events.ts). They are scripts of the original, with conditions and actions that
// its maps have too, and here they are put into the game that begins: one more player, who is everybody's enemy and owns all of these scripts, places and areas beside those of the map, and kinds of teams. From then on the script
// engine does what it does in a mission, so saved games and recordings know nothing new. rust/rules/src/events.rs and rust/start/src/events.rs do the same in the same order.

import {
  Condition, Condition_ConditionType, Coord3D, Dict, G, type GameInfo, ICoord3D, KindOfType, Large, MAX_SLOTS, NAMEKEY, OrCondition, type Parameter, Parameter_ParameterType, PLAYERTEMPLATE_OBSERVER, PolygonTrigger, Region3D, Script, ScriptAction, ScriptAction_ScriptActionType,
  ScriptList, TheKey_multiplayerIsLocal, TheKey_multiplayerStartIndex, TheKey_playerAllies, TheKey_playerColor, TheKey_playerDisplayName, TheKey_playerEnemies, TheKey_playerFaction, TheKey_playerIsHuman, TheKey_playerName, TheKey_playerNightColor,
  TheKey_teamIsAIRecruitable, TheKey_teamIsSingleton, TheKey_teamName, TheKey_teamOnCreateScript, TheKey_teamOnIdleScript, TheKey_teamOnUnitDestroyedScript, TheKey_teamOwner, TheKey_teamUnitMaxCount1, TheKey_teamUnitMinCount1, TheKey_teamUnitType1, VictoryType, Waypoint, type WaypointID,
} from './all.ts'

/**
 * The first word of each line, and how many follow it, at least and at most.
 * event NAME               that there is one of this name: for people
 * army NAME COLOR          there are events, and who belongs to nobody belongs to this player
 * beaten WHEN              when somebody has lost: 'buildings' as ever, 'units', 'all', or 'events' when only an event says so
 * place NAME WHERE COUNT DX,DY...   so many way points, NAME 1 and on, at the first of these distances from there where one can stand. With <start> in NAME and not in WHERE all players have theirs around one place: each the next ones
 * area NAME WHERE HALF     a square
 * way NAME WHERE...        way points that are linked, NAME 1 and on, and NAME is the path
 * team NAME WHOSE OWNER THINGS FREE BORN DIED IDLE   a kind of team of one unit: of several things that which its owner's side has. FREE 1: a computer may take it for its own plans. The scripts for when it is made, when it dies and when it has nothing to do
 * script NAME WHOSE HOW    HOW: 'once', 'again', or 'called' by others alone. The lines behind it belong to it
 * if CONDITION WORDS...    all of them up to the next 'or'
 * or
 * do ACTION WORDS...
 * else ACTION WORDS...     when the conditions do not hold
 *
 * WHOSE: '' for the game, or 'player', 'human', 'computer', or 'alone' for who has no enemy: then there is one for each of them, with <me> as the number of his slot, <me start> that of his place, from 1 on, and <me team> his own team. With <enemy>, <ally> or <player> in
 * a condition or an action it stands there for each of these. A number can be a product, as 30*<players>. Of places, areas and ways whose name has <start> there is one for each place where somebody can begin.
 */
export const EVENT_WORDS = { event: [1, 1], army: [2, 2], beaten: [1, 1], place: [4, 400], area: [3, 3], way: [3, 60], team: [8, 8], script: [3, 3], if: [1, 9], or: [0, 0], do: [1, 9], else: [1, 9] } as const satisfies Record<string, readonly [number, number]>
export type EventWord = keyof typeof EVENT_WORDS
export interface EventLine { does: EventWord; words: readonly string[] }
export const isEventWord = (word: string): word is EventWord => Object.hasOwn(EVENT_WORDS, word)

/** Of the game that runs. changes.ts fills it. */
export const Events = { lines: [] as EventLine[] }

export const PACK_ARMY = 'PackArmy'
/** Not in the original: nobody has lost before a script has beaten him. */
export const VICTORY_BY_EVENTS = 4
const BEATEN: Record<string, number> = { buildings: VictoryType.VICTORY_NOBUILDINGS, units: VictoryType.VICTORY_NOUNITS, all: VictoryType.VICTORY_NOBUILDINGS | VictoryType.VICTORY_NOUNITS, events: VICTORY_BY_EVENTS }

interface Who { slot: number; start: number; team: number; isHuman: boolean }
/** Whoever watches has the side of those who watch from the first frame on, and so in a saved game too. */
const onlyWatches = (side: number): boolean => side === PLAYERTEMPLATE_OBSERVER || (G.ThePlayerTemplateStore!.getNthPlayerTemplate(side)?.isObserver() ?? false)
const whoPlays = (game: GameInfo): Who[] => Array.from({ length: MAX_SLOTS }, (_, slot) => [slot, game.getSlot(slot)] as const).filter(([, it]) => it?.isOccupied() && !onlyWatches(it.getPlayerTemplate()))
  .map(([slot, it]) => ({ slot, start: it!.getStartPos() + 1, team: it!.getTeamNumber(), isHuman: it!.isHuman() }))
const isFriend = (a: Who, b: Who): boolean => a.team !== -1 && a.team === b.team
const playerOf = (slot: number) => G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${slot}`))

// ---- The ground: behind loadMap, also of a saved game

const startOf = (place: number): Coord3D | null => G.TheTerrainLogic!.getWaypointByName(`Player_${place}_Start`)?.getLocation() ?? null
/** So far from the edge of the map somebody still stands on it. */
const BORDER = 30

/** `way:NAME`, `area:NAME`, `at:X:Y`, `map:X:Y` in percent, `front:DISTANCE:NAME` from that way point towards the middle of the map, `edge:NAME` from the middle through it to the edge. null: this map has none of that name. */
function placeOf(where: string, map: Region3D): { x: number; y: number } | null {
  const [kind, a = '', b = ''] = where.split(':'), middle = { x: Math.fround(Math.fround(map.lo.x + map.hi.x) / 2), y: Math.fround(Math.fround(map.lo.y + map.hi.y) / 2) }
  const wayPoint = (name: string): Coord3D | null => G.TheTerrainLogic!.getWaypointByName(name)?.getLocation() ?? null
  if (kind === 'way') return wayPoint(where.slice(4))
  if (kind === 'area') {
    const area = G.TheTerrainLogic!.getTriggerAreaByName(where.slice(5)), at = new Coord3D()
    area?.getCenterPoint(at)
    return area ? at : null
  }
  const share = (lo: number, hi: number, percent: string): number => Math.fround(lo + Math.fround(Math.fround(Math.fround(hi - lo) * Number(percent)) / 100))
  if (kind === 'at') return { x: Math.fround(Number(a)), y: Math.fround(Number(b)) }
  if (kind === 'map') return { x: share(map.lo.x, map.hi.x, a), y: share(map.lo.y, map.hi.y, b) }
  const at = wayPoint(where.slice(kind === 'edge' ? 5 : 7 + a.length))
  if (!at) return null
  const way = { x: Math.fround(at.x - middle.x), y: Math.fround(at.y - middle.y) }, long = Math.fround(Math.sqrt(Math.fround(Math.fround(way.x * way.x) + Math.fround(way.y * way.y))))
  if (long < 1) return at
  const [x, y] = [Math.fround(way.x / long), Math.fround(way.y / long)]
  if (kind === 'front') return { x: Math.fround(at.x - Math.fround(x * Number(a))), y: Math.fround(at.y - Math.fround(y * Number(a))) }
  // How far it is to the edge that comes first
  const toEdge = (part: number, half: number): number => (part === 0 ? Infinity : Math.fround(Math.fround(half - BORDER) / Math.abs(part)))
  const far = Math.min(toEdge(x, Math.fround(Math.fround(map.hi.x - map.lo.x) / 2)), toEdge(y, Math.fround(Math.fround(map.hi.y - map.lo.y) / 2)))
  return { x: Math.fround(middle.x + Math.fround(x * far)), y: Math.fround(middle.y + Math.fround(y * far)) }
}
const canStand = ({ x, y }: { x: number; y: number }, { lo, hi }: Region3D): boolean =>
  x >= lo.x + BORDER && y >= lo.y + BORDER && x <= hi.x - BORDER && y <= hi.y - BORDER && !G.TheTerrainLogic!.isCliffCell(x, y) && !G.TheTerrainLogic!.isUnderwater(x, y)
/** Of these distances as many places as are wanted where somebody can stand, behind the first `skip`. Where there are too few several stand at one. */
function roomAt(base: { x: number; y: number }, map: Region3D, count: number, distances: readonly string[], skip: number): { x: number; y: number }[] {
  const all = distances.map(text => text.split(',').map(Number)).map(([dx, dy]) => ({ x: Math.fround(base.x + dx!), y: Math.fround(base.y + dy!) })), good = all.filter(at => canStand(at, map))
  return Array.from({ length: count }, (_, i) => (good.length === 0 ? base : good[(skip + i) % good.length]!))
}

/** Places, areas and ways, behind those of the map. */
export function addEventPlaces(): void {
  const ground = G.TheTerrainLogic!, map = new Region3D()
  if (Events.lines.length === 0) return
  ground.getExtent(map)
  let last: Waypoint | null = ground.getFirstWaypoint(), number = 0, lastArea = PolygonTrigger.getFirstPolygonTrigger()
  for (let way = last; way; way = way.getNext()) [last, number] = [way, Math.max(number, way.getID())]
  for (let area = lastArea; area; area = area.getNext()) lastArea = area
  const addWay = (name: string, { x, y }: { x: number; y: number }, path: string): Waypoint => {
    const at = new Coord3D()
    at.x = x
    at.y = y
    at.z = ground.getGroundHeight(x, y)
    const way = new Waypoint(++number as WaypointID, name, at, path, '', '', false)
    last ? last.setNext(way) : ground.friend_setFirstWaypoint(way)
    return (last = way)
  }
  for (const { does, words } of Events.lines) {
    if (does !== 'place' && does !== 'area' && does !== 'way') continue
    for (let start = 1; ; start++) {
      if (words[0]!.includes('<start>') ? !startOf(start) : start > 1) break
      const [name, where, ...more] = words.map(word => word.replaceAll('<start>', String(start))) as [string, string, ...string[]]
      if (does === 'way') {
        let before: Waypoint | null = null
        for (const at of [where, ...more].map(where => placeOf(where, map))) {
          if (!at) continue
          const way = addWay(`${name} ${before ? Number(before.getName().slice(name.length)) + 1 : 1}`, at, name)
          before?.addLink(way)
          before = way
        }
        continue
      }
      const base = placeOf(where, map)
      if (!base) continue
      if (does === 'place') for (const [i, at] of roomAt(base, map, Number(more[0]), more.slice(1), words[1]!.includes('<start>') ? 0 : (start - 1) * Number(more[0])).entries()) addWay(`${name} ${i + 1}`, at, '')
      else {
        const area = square(name, base, Number(more[0]), map)
        lastArea ? lastArea.setNextPoly(area) : PolygonTrigger.addPolygonTrigger(area)
        lastArea = area
      }
    }
  }
}
/** PolygonTrigger::square of rust/ground */
function square(name: string, middle: { x: number; y: number }, half: number, map: Region3D): PolygonTrigger {
  const area = new PolygonTrigger(4), corner = new ICoord3D()
  area.setTriggerName(name)
  for (const [right, up] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
    corner.x = Math.trunc(Math.min(Math.max(Math.fround(middle.x + right * half), map.lo.x), map.hi.x))
    corner.y = Math.trunc(Math.min(Math.max(Math.fround(middle.y + up * half), map.lo.y), map.hi.y))
    area.addPoint(corner)
  }
  return area
}

// ---- The player whom nobody plays: before the sides become players

export const hasEventArmy = (): boolean => Events.lines.some(({ does }) => does === 'army')
/** Who plays together against him is the only alliance from the first frame on. Then the events alone say when it ends. */
export function doEventsAloneEnd(game: GameInfo): boolean {
  const all = hasEventArmy() ? whoPlays(game) : []
  return all.length > 0 && all.every(who => who === all[0] || isFriend(who, all[0]!))
}
/** Behind all others, so that nobody has another number because of him */
export function addEventArmy(game: GameInfo): void {
  const army = Events.lines.find(({ does }) => does === 'army')
  if (!army) return
  const [name, color] = army.words as [string, string], d = new Dict()
  d.setAsciiString(TheKey_playerName.key(), PACK_ARMY)
  d.setBool(TheKey_playerIsHuman.key(), false)
  d.setUnicodeString(TheKey_playerDisplayName.key(), name)
  d.setAsciiString(TheKey_playerFaction.key(), 'FactionCivilian')
  d.setAsciiString(TheKey_playerAllies.key(), '')
  d.setAsciiString(TheKey_playerEnemies.key(), whoPlays(game).map(({ slot }) => `player${slot}`).join(' '))
  d.setInt(TheKey_playerColor.key(), parseInt(color, 16))
  d.setInt(TheKey_playerNightColor.key(), parseInt(color, 16))
  d.setInt(TheKey_multiplayerStartIndex.key(), 0)
  d.setBool(TheKey_multiplayerIsLocal.key(), false)
  G.TheSidesList!.addSide(d)
  d.clear()
  d.setAsciiString(TheKey_teamName.key(), `team${PACK_ARMY}`)
  d.setAsciiString(TheKey_teamOwner.key(), PACK_ARMY)
  d.setBool(TheKey_teamIsSingleton.key(), true)
  G.TheSidesList!.addTeam(d)
}

// ---- Teams and scripts: when the players are there

const LOOPS = { enemy: (me: Who, it: Who) => it !== me && !isFriend(me, it), ally: (me: Who, it: Who) => it !== me && isFriend(me, it), player: () => true } as const
const named = (word: string, who: string, { slot, start }: Who): string =>
  word.replaceAll(`<${who}>`, String(slot)).replaceAll(`<${who} start>`, String(start)).replaceAll(`<${who} team>`, () => playerOf(slot)?.getDefaultTeam()?.getName() ?? '')
/** The line once for each of those whom it means */
function* forEach(words: readonly string[], me: Who | null, all: readonly Who[]): Generator<readonly string[]> {
  const loop = (Object.keys(LOOPS) as (keyof typeof LOOPS)[]).find(who => words.some(word => word.includes(`<${who}>`) || word.includes(`<${who} `)))
  if (!loop) return void (yield words)
  // Of a line that belongs to nobody everybody is a player, and no one's enemy.
  for (const it of all) if (loop === 'player' || (me && LOOPS[loop](me, it))) yield* forEach(words.map(word => named(word, loop, it)), me, all)
}

const { INT, REAL, BOOLEAN, COMPARISON, SURFACES_ALLOWED, KIND_OF_PARAM } = Parameter_ParameterType
const NUMBERS: ReadonlySet<Parameter_ParameterType> = new Set([INT, REAL, BOOLEAN, COMPARISON, SURFACES_ALLOWED])
function put(parameter: Parameter, word: string): void {
  if (parameter.getParameterType() === KIND_OF_PARAM) parameter.friend_setInt(KindOfType[`KINDOF_${word}` as keyof typeof KindOfType] ?? wrong([word]))
  if (!NUMBERS.has(parameter.getParameterType())) return parameter.friend_setString(word)
  const n = word.split('*').reduce((product, part) => product * Number(part), 1)
  parameter.friend_setInt(Math.trunc(n))
  parameter.m_real = Math.fround(n)
}
const wrong = (words: readonly string[]): never => { throw new Error(`INI_INVALID_DATA: no script says this: ${words.join(' ')}`) }
function filled<T extends Condition | ScriptAction>(it: T, words: readonly string[]): T {
  if (it.getNumParameters() !== words.length - 1) wrong(words)
  for (const [i, word] of words.slice(1).entries()) put(it.getParameter(i)!, word)
  return it
}
const conditionOf = (words: readonly string[]): Condition => filled(new Condition(Condition_ConditionType[words[0] as keyof typeof Condition_ConditionType] ?? wrong(words)), words)
const actionOf = (words: readonly string[]): ScriptAction => filled(new ScriptAction(ScriptAction_ScriptActionType[words[0] as keyof typeof ScriptAction_ScriptActionType] ?? wrong(words)), words)
/** Makes a chain of them, and gives back the first. */
function chained<T>(all: readonly T[], link: (from: T, to: T) => void): T | null {
  for (const [i, it] of all.entries()) if (i > 0) link(all[i - 1]!, it)
  return all[0] ?? null
}

function scriptOf([name, , how]: readonly string[], body: readonly EventLine[], me: Who | null, all: readonly Who[]): Script {
  const script = new Script(), clauses: Condition[][] = [[]], does: ScriptAction[] = [], otherwise: ScriptAction[] = []
  script.m_scriptName = name!
  script.m_isOneShot = how === 'once'
  script.m_isSubroutine = how === 'called'
  for (const { does: what, words } of body) {
    if (what === 'or') clauses.push([])
    else for (const line of forEach(me ? words.map(word => named(word, 'me', me)) : words, me, all)) {
      if (what === 'if') clauses.at(-1)!.push(conditionOf(line))
      else (what === 'do' ? does : otherwise).push(actionOf(line))
    }
  }
  script.setOrCondition(chained(clauses.map(clause => {
    const or = new OrCondition()
    or.setFirstAndCondition(chained(clause, (from, to) => from.setNextCondition(to)))
    return or
  }), (from, to) => from.setNextOrCondition(to)))
  script.setAction(chained(does, (from, to) => from.setNextAction(to)))
  script.setFalseAction(chained(otherwise, (from, to) => from.setNextAction(to)))
  return script
}

const IS_FOR: Record<string, (who: Who, all: readonly Who[]) => boolean> = { player: () => true, human: ({ isHuman }) => isHuman, computer: ({ isHuman }) => !isHuman, alone: (who, all) => all.every(it => it === who || isFriend(it, who)) }
/** Whom a line with this WHOSE is for: null is the game itself. */
const whomFor = (whose: string, all: readonly Who[]): (Who | null)[] => (whose === '' ? [null] : all.filter(who => (IS_FOR[whose] ?? wrong([whose]))(who, all)))

/** The kinds of teams, and all scripts, which belong to the army. Behind ScriptEngine::newMap */
export function addEventScripts(game: GameInfo): void {
  const army = G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(PACK_ARMY))
  if (!hasEventArmy() || !army) return
  const all = whoPlays(game), count = String(all.length), lines = Events.lines.map(({ does, words }) => ({ does, words: words.map(word => word.replaceAll('<players>', count)) }))
  for (const { does, words: [name, whose, ...more] } of lines) {
    if (does !== 'team') continue
    for (const me of whomFor(whose!, all)) addTeam([name!, ...more].map(word => (me ? named(word, 'me', me) : word)))
  }
  const side = G.TheSidesList!.getSideInfo(army.getPlayerIndex())
  if (!side.getScriptList()) side.setScriptList(new ScriptList())
  const list = side.getScriptList()!, scripts: Script[] = []
  for (const [at, { does, words }] of lines.entries()) {
    if (does !== 'script') continue
    let end = at + 1
    while (end < lines.length && ['if', 'or', 'do', 'else'].includes(lines[end]!.does)) end++
    for (const me of whomFor(words[1]!, all)) scripts.push(scriptOf(me ? words.map(word => named(word, 'me', me)) : words, lines.slice(at + 1, end), me, all))
  }
  // They come from behind, each before the one that was made before it.
  for (const script of scripts.reverse()) {
    G.TheScriptEngine!.checkConditionsForTeamNames(script)
    list.addScript(script, 0)
  }
}
function addTeam([name, owner, things, free, born, died, idle]: string[]): void {
  const player = G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(owner!)), side = player?.getSide() ?? '', d = new Dict()
  const all = things!.split(' '), its = all.find(thing => G.TheThingFactory!.findTemplate(thing, false)?.getDefaultOwningSide() === side) ?? all[0]!
  d.setAsciiString(TheKey_teamName.key(), name!)
  d.setAsciiString(TheKey_teamOwner.key(), owner!)
  d.setBool(TheKey_teamIsSingleton.key(), false)
  d.setInt(TheKey_teamUnitMinCount1.key(), 1)
  d.setInt(TheKey_teamUnitMaxCount1.key(), 1)
  d.setAsciiString(TheKey_teamUnitType1.key(), its)
  d.setBool(TheKey_teamIsAIRecruitable.key(), free === '1')
  d.setAsciiString(TheKey_teamOnCreateScript.key(), born!)
  d.setAsciiString(TheKey_teamOnUnitDestroyedScript.key(), died!)
  d.setAsciiString(TheKey_teamOnIdleScript.key(), idle!)
  G.TheSidesList!.addTeam(d)
  G.TheTeamFactory!.initTeam(name!, owner!, false, d)
}

/** When somebody has lost, if the events say it otherwise */
export function beatenByEvents(): number {
  const line = Events.lines.find(({ does }) => does === 'beaten')
  return line ? BEATEN[line.words[0]!] ?? wrong(line.words) : VictoryType.VICTORY_NOBUILDINGS
}

/**
 * What a label of an event puts on the screen: `PACK:Event7 to=2 player=2 wave=Pack.c.wave` is the text of PACK:Event7, for the player in slot 2 alone, with his name in the place of {player} and the number of this counter in that of {wave}.
 * null: it is for somebody else. undefined: it is no label of an event.
 */
export function ownWords(word: string): string | null | undefined {
  if (!word.startsWith('PACK:Event')) return undefined
  const [label, ...pairs] = word.split(' '), its = new Map(pairs.map(pair => pair.split('=') as [string, string])), to = its.get('to')
  if (to !== undefined && G.ThePlayerList!.getLocalPlayer() !== playerOf(Number(to))) return null
  return G.TheGameText!.fetch(label!).replace(/\{(\w+)\}/g, (all, name: string) => {
    const what = its.get(name)
    if (what === undefined) return all
    return name === 'player' || name === 'killer' ? playerOf(Number(what))?.getPlayerDisplayName() ?? '' : String(G.TheScriptEngine!.getCounter(what)?.value ?? 0)
  })
}
