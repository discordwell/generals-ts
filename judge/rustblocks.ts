/**
 * Lets both engines go on from the same saved game, as judge/rustframes.ts does, save it again, and holds a block of the two files against each other, field by field.
 *
 *   node judge/rustblocks.ts <folder of Zero Hour, with Generals in ZH_Generals> <file.sav> [--last 6100] [--turns PhysicsBehavior] [--parts touch] [--holes damage,make]
 *   node judge/rustblocks.ts <folder> --start "SETTINGS" --last 30       both begin this skirmish themselves, as judge/rustframes.ts has it
 *
 * Without --last it is the moment in which the file is loaded. So far it knows CHUNK_TeamFactory (each kind of team, its teams, who is in them and how they stand) and CHUNK_Players. A new block gets a function in BLOCKS below.
 * While the original loads a game it makes all things anew, for the neutral player and with other numbers, before it reads them: so its lists of warehouses have numbers afterwards that nobody has, and the neutral player a radar.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'

const { values, positionals } = parseArgs({ allowPositionals: true, options: { last: { type: 'string' }, turns: { type: 'string', default: 'all' }, parts: { type: 'string', default: 'all' }, holes: { type: 'string', default: '' }, start: { type: 'string' } } })
const [game, file] = positionals
if (!game || !(file || values.start && values.last)) throw new Error('usage: node judge/rustblocks.ts <folder of Zero Hour> <file.sav> [--last <frame>]')

class Bytes {
  private at = 0
  private readonly data: Buffer
  constructor(data: Buffer) { this.data = data }
  get isAtEnd(): boolean { return this.at >= this.data.length }
  private skip(size: number): number { return (this.at += size) - size }
  get peek(): number { return this.data.readUInt8(this.at) }
  get byte(): number { return this.data.readUInt8(this.skip(1)) }
  get short(): number { return this.data.readUInt16LE(this.skip(2)) }
  get int(): number { return this.data.readInt32LE(this.skip(4)) }
  get text(): string { return this.take(this.byte).toString('latin1') }
  take(size: number): Buffer { return this.data.subarray(this.skip(size), this.at) }
  list<T>(read: () => T): T[] { return Array.from({ length: this.short }, read) }
}
/** The blocks of a saved game by their names. */
function blocks(path: string): Map<string, Buffer> {
  const bytes = new Bytes(readFileSync(path)), all = new Map<string, Buffer>()
  for (let name = bytes.text; name !== 'SG_EOF'; name = bytes.text) all.set(name, bytes.take(bytes.int))
  return all
}

type Lines = Map<string, string>
/** Of Team.cpp: TeamFactory::xfer, TeamPrototype::xfer, Team::xfer. */
function teams(bytes: Bytes): Lines {
  const lines: Lines = new Map()
  const put = (who: string, fields: Record<string, unknown>): void => { for (const [name, value] of Object.entries(fields)) lines.set(`${who} ${name}`, String(value)) }
  const relations = (): string => {
    bytes.byte
    return bytes.list(() => `${bytes.int}:${bytes.int}`).join(' ')
  }
  bytes.byte
  put('TeamFactory', { m_uniqueTeamID: bytes.int })
  const order = bytes.list(() => {
    const id = bytes.int, kind = `kind ${id}`
    bytes.byte
    put(kind, { m_owningPlayer: bytes.int, m_attackPriorityName: bytes.text, m_productionConditionAlwaysFalse: bytes.byte })
    bytes.byte
    put(kind, { m_productionPriority: bytes.int })
    const instances = bytes.list(() => {
      const team = `team ${bytes.int} of ${kind}`
      bytes.byte
      bytes.int
      put(team, {
        members: bytes.list(() => bytes.int).join(' '), m_state: bytes.text, m_enteredOrExited: bytes.byte, m_active: bytes.byte, m_created: bytes.byte, m_checkEnemySighted: bytes.byte, m_seeEnemy: bytes.byte,
        m_prevSeeEnemy: bytes.byte, m_wasIdle: bytes.byte, m_destroyThreshold: bytes.int, m_curUnits: bytes.int, m_currentWaypoint: bytes.int, m_shouldAttemptGenericScript: bytes.list(() => bytes.byte).join(''),
        m_isRecruitablitySet: bytes.byte, m_isRecruitable: bytes.byte, m_commonAttackTarget: bytes.int, m_teamRelations: relations(), m_playerRelations: relations(),
      })
      return team
    })
    put(kind, { m_teamInstances: instances.map(team => team.split(' ')[1]).join(' ') })
    return id
  })
  put('TeamFactory', { m_prototypes: order.join(' ') })
  return lines
}
/** Of Player.cpp: PlayerList::xfer, Player::xfer. One who plays is told by his number. */
function players(bytes: Bytes): Lines {
  const lines: Lines = new Map()
  const snapshot = <T>(read: () => T): T => { bytes.byte; return read() }
  const ints = (count: number): string => Array.from({ length: count }, () => bytes.int).join(' ')
  const texts = (): string => bytes.list(() => bytes.text).join(' ')
  const sciences = (): string => snapshot(texts)
  const squad = (): string => snapshot(() => bytes.list(() => bytes.int).join(' '))
  const relations = (): string => snapshot(() => bytes.list(() => `${bytes.int}:${bytes.int}`).join(' '))
  const kinds = (): string => snapshot(() => Array.from({ length: bytes.int }, () => bytes.text).join(' '))
  const counts = (): string => snapshot(() => bytes.list(() => `${bytes.text}:${bytes.int}`).join(' '))
  const workOrders = (): string => bytes.list(() => snapshot(() => [bytes.text, bytes.int, bytes.int, bytes.int, bytes.byte, bytes.byte].join(':'))).join(' ')
  const teamsInQueue = (): string => bytes.list(() => snapshot(() => [`[${workOrders()}]`, bytes.byte, bytes.int, bytes.int, bytes.byte, bytes.byte, bytes.byte, bytes.int].join(','))).join(' ')
  bytes.byte
  for (let i = 0, count = bytes.int; i < count; i++) {
    const put = (fields: Record<string, unknown>): void => { for (const [name, value] of Object.entries(fields)) lines.set(`player ${i} ${name}`, String(value)) }
    bytes.byte
    const money = snapshot(() => bytes.int), upgrades = bytes.short
    put({ m_money: money, m_isPreorder: bytes.byte, m_sciencesDisabled: sciences(), m_sciencesHidden: sciences(), m_upgradeList: Array.from({ length: upgrades }, () => `${bytes.text}:${snapshot(() => bytes.int)}`).sort().join(' ') })
    put({ m_radarCount: bytes.int, m_isPlayerDead: bytes.byte, m_disableProofRadarCount: bytes.int, m_radarDisabled: bytes.byte, m_upgradesInProgress: snapshot(texts), m_upgradesCompleted: snapshot(texts) })
    put({ m_energy: snapshot(() => ints(2)), m_playerTeamPrototypes: bytes.list(() => bytes.int).join(' ') })
    for (let j = 0, infos = bytes.short; j < infos; j++) {
      bytes.byte
      put({ [`m_pBuildList ${j}`]: [bytes.text, bytes.text, ints(6), bytes.byte, bytes.int, bytes.text, bytes.int, bytes.byte, bytes.byte, bytes.byte, bytes.byte, bytes.int, bytes.int, bytes.byte, ints(10), bytes.byte, bytes.int, bytes.byte, bytes.int].join(' ') })
    }
    if (bytes.byte) {
      // Of whoever plays a skirmish it begins with one more version: 1, 1 and then a list, which is not that long.
      const isSkirmish = bytes.byte === 1 && bytes.peek === 1
      if (isSkirmish) bytes.byte
      put({ 'AI m_teamBuildQueue': teamsInQueue(), 'AI m_teamReadyQueue': teamsInQueue(), 'AI m_playerIndex': bytes.int, 'AI m_readyToBuildTeam': bytes.byte, 'AI m_readyToBuildStructure': bytes.byte, 'AI m_teamTimer': bytes.int, 'AI m_structureTimer': bytes.int })
      put({ 'AI m_buildDelay': bytes.int, 'AI m_teamDelay': bytes.int, 'AI m_teamSeconds': bytes.int, 'AI m_curWarehouseID': bytes.int, 'AI m_frameLastBuildingBuilt': bytes.int, 'AI m_difficulty': bytes.int, 'AI m_skillsetSelector': bytes.int })
      put({ 'AI m_baseCenter': ints(3), 'AI m_baseCenterSet': bytes.byte, 'AI m_baseRadius': bytes.int, 'AI m_structuresToRepair': ints(2), 'AI m_repairDozer': bytes.int, 'AI m_structuresInQueue': bytes.int })
      put({ 'AI m_dozerQueuedForRepair': bytes.byte, 'AI m_dozerIsRepairing': bytes.byte, 'AI m_bridgeTimer': bytes.int })
      if (isSkirmish) put({ 'AI of a skirmish': ints(8) })
    }
    if (bytes.byte) put({ m_resourceGatheringManager: snapshot(() => `${squad()} | ${squad()}`) })
    if (bytes.byte) put({ m_tunnelSystem: snapshot(() => `${squad()} | ${ints(bytes.int)} | ${bytes.int}`) })
    put({ m_defaultTeam: bytes.int, m_sciences: sciences(), m_rankLevel: bytes.int, m_skillPoints: bytes.int, m_sciencePurchasePoints: bytes.int, m_levelUp: bytes.int, m_levelDown: bytes.int, m_generalName: bytes.take(bytes.byte * 2).toString('utf16le') })
    put({ m_playerRelations: relations(), m_teamRelations: relations(), m_canBuildUnits: bytes.byte, m_canBuildBase: bytes.byte, m_observer: bytes.byte, m_skillPointsModifier: bytes.int, m_listInScoreScreen: bytes.byte, m_attackedBy: bytes.take(16).toString('hex') })
    put({ m_cashBountyPercent: bytes.int, 'score money': snapshot(() => ints(2)), 'score units': ints(18), 'score buildings': ints(18), 'score captured': ints(2), 'score m_currentScore': bytes.int, 'score m_myPlayerIdx': bytes.int })
    put({ 'score m_objectsBuilt': counts(), 'score m_objectsDestroyed': bytes.list(counts).join(' | '), 'score m_objectsLost': counts(), 'score m_objectsCaptured': counts() })
    put({ m_kindOfPercentProductionChangeList: bytes.list(() => `${kinds()}:${bytes.int}:${bytes.int}`).join(' '), m_specialPowerReadyTimerList: bytes.list(() => `${bytes.int}:${bytes.int}`).join(' '), m_squads: bytes.list(squad).join(' | ') })
    if (bytes.byte) put({ m_currentSelection: squad() })
    if (bytes.byte) put({ m_battlePlanBonuses: `${ints(5)} ${kinds()} | ${kinds()}` })
    put({ 'battle plans': ints(3), m_unitsShouldHunt: bytes.byte })
  }
  return lines
}
const BLOCKS: Record<string, (bytes: Bytes) => Lines> = { CHUNK_TeamFactory: teams, CHUNK_Players: players }

const out = mkdtempSync(join(tmpdir(), 'rustblocks-'))
const root = resolve(import.meta.dirname, '..')
/** The frame of GameLogic's block: behind its version. */
const frameOf = (path: string): number => blocks(path).get('CHUNK_GameLogic')!.readUInt32LE(1)
let isSame = true
try {
  const last = values.last ?? String(frameOf(file!)), beside = join(out, 'beside'), ours = join(out, 'rust.sav')
  const parts = [values.turns, values.parts, values.holes] as const
  const theirs = execFileSync(process.execPath, [join(root, 'judge/port.ts'), game, '--start', values.start ? `skirmish ${values.start}` : `load ${resolve(file!)}`, '--last', String(Number(last) - 1), '--save', last, '--to', out, '--beside', beside, '--client-draws', '--dump', join(out, 'ts.txt'),
    ...['--turns', '--parts', '--holes'].flatMap((name, i) => [name, parts[i]!])], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] })
  if (!existsSync(join(out, `${last}.sav`))) throw new Error(`no saved game of frame ${last}: ${theirs}`)
  const draws = readFileSync(join(out, 'ts.txt'), 'latin1').split('\n', 1)[0]!.split(' ')[3]
  const generals = resolve(game, 'ZH_Generals')
  const said = execFileSync(join(root, 'rust/x'), [...values.start ? ['run', 'start', values.start] : ['run', 'saves', 'frames', resolve(file!), `beside=${beside}`, `turns=${values.turns}`, `parts=${values.parts}`, `holes=${values.holes}`, `draws=${draws}`], `last=${last}`, `save=${ours}`],
    { env: { ...process.env, ZEROHOUR: resolve(game), GENERALS: existsSync(generals) ? generals : '' }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] })
  const [a, b] = [blocks(join(out, `${last}.sav`)), blocks(ours)]
  for (const [name, read] of Object.entries(BLOCKS)) {
    const [x, y] = [a.get(name)!, b.get(name)!]
    const [one, two] = [read(new Bytes(x)), read(new Bytes(y))]
    const wrong = [...new Set([...one.keys(), ...two.keys()])].filter(key => one.get(key) !== two.get(key))
    console.log(`${name} at frame ${last}: ${x.equals(y) ? 'the same byte for byte' : `${wrong.length} of ${one.size} fields differ`}, ${x.length} bytes${values.last ? '' : y.equals(blocks(file!).get(name)!) ? '. Written as it was read' : '. Not written as it was read'}`)
    for (const key of wrong.slice(0, 40)) console.log(`  ${key}: ${one.get(key) ?? 'not there'} | ${two.get(key) ?? 'not there'}`)
    isSame &&= x.equals(y)
  }
  console.log(said.trim())
} finally { rmSync(out, { recursive: true, force: true }) }
process.exitCode = isSame ? 0 : 1
