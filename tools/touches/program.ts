/** The engine as TypeScript's checker sees it: files, classes with their heirs, and what kind of thing each class belongs to. For tools/touches.ts and tools/touches/trace.ts. */
import { readdirSync, readFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import ts from 'typescript'

export const ROOT = resolve(import.meta.dirname, '../..')
export const ENGINE = join(ROOT, 'src/engine')

/**
 * Whose state a class holds. `unit` is an object with all its modules, weapons and states: what one unit may change of itself. The others are shared by many units.
 * `value` belongs to whatever holds it, `template` does not change once the files are read, `client` is never read by the logic.
 */
export type Kind = 'unit' | 'player' | 'team' | 'group' | 'world' | 'client' | 'template' | 'value'

const HEIRS_OF: Record<string, Kind> = {
  Object: 'unit', ObjectModule: 'unit', State: 'unit', StateMachine: 'unit', DrawableModule: 'client', Drawable: 'client', ModuleData: 'template', RenderObjClass: 'client', AIPlayer: 'player',
  PartitionFilter: 'value', Xfer: 'value', AudioEventRTS: 'client', Snapshot: 'value',
}
const NAMED: Record<Exclude<Kind, 'value'>, string> = {
  unit: `Thing Weapon WeaponSet WeaponSetFile Locomotor LocomotorSet ExperienceTracker PartitionData CellAndObjectIntersection TurretAI Path PathNode SightingInfo BehaviorInterfaces SleepyUpdate TTriggerInfo LargeOrder
    LargeWay GetToTarget AttackExitConditionsInterface NotifyWeaponFiredInterface ExitConditions ObjectHeldHelper DozerPrimaryStateMachine SimpleObjectListNode`,
  player: `Player PlayerList Energy Money ScoreKeeper ResourceGatheringManager TunnelTracker AcademyStats Upgrade BuildListInfo TeamInQueue WorkOrder Handicap PlayerRelationMap SpecialPowerReadyTimerType Squad MissionStats
    TSpecialPowerReadyTimer CashHackInfo`,
  team: 'Team TeamPrototype TeamFactory TeamRelationMap TeamTemplateInfo CreateUnitsInfo',
  group: 'AIGroup',
  world: `GameLogic AI Pathfinder PathfindCell PathfindCellInfo PathfindCellBlock PathfindZoneManager PathfindZoneBlock PathfindLayer PathfindOpenList PartitionManager PartitionCell PartitionCells ShroudStatus TerrainLogic Bridge
    Waypoint PolygonTrigger ScriptEngine ScriptActions ScriptConditions Script ScriptGroup ScriptList OrCondition Condition ScriptAction Parameter SequentialScript CrateSystem CaveSystem BuildAssistant VictoryConditions Radar
    RadarObject GhostObject GhostObjectManager W3DGhostObject WeaponStore LocomotorStore SidesList SidesInfo RecorderClass CommandList GameMessage GameInfo SkirmishGameInfo GameSlot GameState GameStateMap LargeCrowd LargeGround
    LargeRoutes ObjectSellInfo WeaponDelayedDamageInfo GameLogicFile AttackPriorityInfo NamedReveal TCounter TFlag BaseHeightMapRenderObjClass WorldHeightMap MapObject NameKeyGenerator TheGameLogicRandom StatsCollector
    LargeField LargeGroup RankInfoStore MoveHandler`,
  client: `GameClient InGameUI ControlBar Display View Mouse Keyboard AudioManager ParticleSystemManager ParticleSystem Particle ParticleSystemInfo ParticleEmitter Eva Shell GameWindowManager GameWindow DisplayString FXList FXListStore
    FXNugget W3DView DynamicAudioEventRTS RayEffectSystem SnowManager SmudgeManager MessageStream GameLODManager GameEngine TerrainVisual WaterRenderObjClass Anim2D DrawGroupInfo CampaignManager GameText FramePacer Network
    LANRoom`,
  template: `ThingTemplate WeaponTemplate WeaponTemplateSet ArmorTemplate ArmorStore ThingFactory ModuleFactory GlobalData UpgradeTemplate UpgradeCenter SpecialPowerTemplate SpecialPowerStore ScienceStore ScienceInfo
    PlayerTemplate PlayerTemplateStore LocomotorTemplate ObjectCreationListStore ObjectCreationList CommandSet CommandButton DamageFX DamageFXStore TurretAIData TAiData AISideInfo MultiplayerSettings TerrainType RankInfo
    WeaponBonusSet ArmorTemplateSet FireWeaponTemplate UpgradeMux UpgradeMuxData DieMuxData CrateTemplate GameTextInterface FileSystem ArchiveFileSystem LocalFileSystem ProductionPrerequisite`,
}
const KIND = new Map<string, Kind>(Object.entries(NAMED).flatMap(([kind, names]) => names.split(/\s+/).map(name => [name, kind as Kind] as const)))

export interface Class { name: string; file: string; line: number; kind: Kind; node: ts.ClassDeclaration; bases: Class[]; heirs: Class[]; made: boolean }

/** `also` are programs outside of the engine that belong to it, `emit` is where a changed program goes. */
export function load(also: string[] = [], emit?: string): { program: ts.Program; checker: ts.TypeChecker; sources: ts.SourceFile[]; classes: Map<ts.ClassDeclaration, Class> } {
  const { config } = ts.readConfigFile(join(ROOT, 'tsconfig.json'), path => readFileSync(path, 'utf8')) as { config: { compilerOptions: object } }
  const { options } = ts.convertCompilerOptionsFromJson(config.compilerOptions, ROOT)
  if (emit) Object.assign(options, { noEmit: false, outDir: emit, rootDir: ROOT, rewriteRelativeImportExtensions: true, sourceMap: false, types: ['node'] })
  const files = readdirSync(ENGINE).filter(f => f.endsWith('.ts')).sort().map(f => join(ENGINE, f))
  const program = ts.createProgram([...files, ...also], options), checker = program.getTypeChecker()
  const sources = program.getSourceFiles().filter(s => /\/src\/(engine|formats|net)\/\w+\.ts$/.test(s.fileName))
  const classes = new Map<ts.ClassDeclaration, Class>()
  const visit = (node: ts.Node, file: ts.SourceFile): void => {
    if (ts.isClassDeclaration(node) && node.name) {
      const it: Class = { name: node.name.text, file: basename(file.fileName), line: lineOf(node), kind: 'value', node, bases: [], heirs: [], made: false }
      classes.set(node, it)
    }
    ts.forEachChild(node, n => visit(n, file))
  }
  for (const s of sources) visit(s, s)
  for (const c of classes.values()) for (const clause of c.node.heritageClauses ?? []) for (const type of clause.types) {
    const base = classOf(checker.getTypeAtLocation(type), classes)
    if (base && base !== c) { c.bases.push(base); base.heirs.push(c) }
  }
  const all = [...classes.values()]
  for (const c of all) c.kind = KIND.get(c.name) ?? ancestors(c).map(a => HEIRS_OF[a.name] && a.name !== 'Snapshot' ? HEIRS_OF[a.name] : KIND.get(a.name)).find(k => k) ?? 'value'
  // An interface belongs to what stands behind it.
  for (const c of all) if (c.kind === 'value') for (const kind of ['unit', 'client', 'world'] as const) if (/Interface$/.test(c.name) && c.kind === 'value' && heirs(c).some(h => h.kind === kind)) c.kind = kind
  return { program, checker, sources, classes }
}

export function ancestors(c: Class): Class[] {
  const found = [c]
  for (const at of found) for (const b of at.bases) if (!found.includes(b)) found.push(b)
  return found
}
const heirsOf = new Map<Class, Class[]>()
export function heirs(c: Class): Class[] {
  const known = heirsOf.get(c)
  if (known) return known
  const found = [c]
  for (const at of found) for (const h of at.heirs) if (!found.includes(h)) found.push(h)
  heirsOf.set(c, found)
  return found
}

export function classOf(type: ts.Type, classes: Map<ts.ClassDeclaration, Class>): Class | null {
  const symbol = type.getSymbol() ?? type.aliasSymbol
  for (const d of symbol?.declarations ?? []) if (ts.isClassDeclaration(d)) return classes.get(d) ?? null
  if (type.isUnion()) for (const t of type.types) { const c = classOf(t, classes); if (c) return c }
  if (type.isIntersection()) for (const t of type.types) { const c = classOf(t, classes); if (c) return c }
  return null
}

export const lineOf = (node: ts.Node): number => node.getSourceFile().getLineAndCharacterOfPosition(node.getStart()).line + 1
