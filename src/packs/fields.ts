// The words with which a balance set says what it changes, in one table: what each does, its unit, its ends, and where it stands in the game's own files. The reader, the check of what comes from others, the page's list of
// differences and the tables of docs/balance.md (tools/packs.ts) all come from here, so none of them can be older than the others.

/** In the files: a number; one without a fraction; milliseconds, which count in frames of a thirtieth of a second; a length or an angle a second; percent. */
export type Form = 'number' | 'whole' | 'time' | 'speed' | 'angle' | 'share'
export type Unit = '' | 's' | '$' | '%' | '°/s'

/** A line of the files. The first one of a field gets the new number. Others go along in the same proportion: who is damaged stays as much slower as he was. */
export interface Place { ini: string; form: Form }
export interface Field {
  name: string
  says: string
  unit: Unit
  /** What keeps the game from breaking */
  least: number
  most: number
  places: readonly Place[]
  /** So many numbers side by side: one for each rank of a unit */
  row?: number
}
const field = (name: string, says: string, unit: Unit, [least, most]: [number, number], form: Form, ...ini: string[]): Field => ({ name, says, unit, least, most, places: ini.map(ini => ({ ini, form })) })
const row = (count: number, it: Field): Field => ({ ...it, row: count })

const FRAME = 1 / 30
const TIME: [number, number] = [0, 3600], EVERY: [number, number] = [FRAME, 3600], LENGTH: [number, number] = [0, 3000], MONEY: [number, number] = [0, 50000]

/** Of a unit or a building itself */
export const THING: readonly Field[] = [
  field('price', 'What it costs', '$', MONEY, 'whole', 'BuildCost'),
  field('time', 'Seconds to build it, with enough power', 's', [0.1, 3600], 'number', 'BuildTime'),
  field('sight', 'How far it sees, and how far it uncovers the map', '', [0, 1000], 'number', 'VisionRange', 'ShroudClearingRange'),
  field('power', 'What a building gives, or takes with a minus', '', [-1000, 1000], 'whole', 'EnergyProduction'),
  row(4, field('worth', 'Experience for whoever destroys it: as recruit, veteran, elite, hero', '', [0, 100000], 'whole', 'ExperienceValue')),
  row(4, field('experience', 'What it needs for each rank. The first is 0', '', [0, 1000000], 'whole', 'ExperienceRequired')),
]
/** Of its body: each class of bodies has the first two. */
export const BODY: readonly Field[] = [field('health', 'What it takes to destroy it', '', [1, 1000000], 'number', 'MaxHealth', 'InitialHealth', 'SecondLifeMaxHealth')]
/** Of each way it has to move */
export const WAY: readonly Field[] = [
  field('speed', 'How far it goes in a second', '', [1, 1000], 'speed', 'Speed', 'SpeedDamaged', 'MinSpeed'),
  field('turn', 'How far it turns in a second', '°/s', [1, 3600], 'angle', 'TurnRate', 'TurnRateDamaged'),
]
/** Of each of its weapons */
export const WEAPON: readonly Field[] = [
  field('damage', 'Of a hit', '', [0, 100000], 'number', 'PrimaryDamage'),
  field('radius', 'How far around the hit that reaches. 0: only who was aimed at', '', [0, 500], 'number', 'PrimaryDamageRadius'),
  field('outerDamage', 'Farther out', '', [0, 100000], 'number', 'SecondaryDamage'),
  field('outerRadius', 'How far that reaches', '', [0, 500], 'number', 'SecondaryDamageRadius'),
  field('reload', 'Seconds until the magazine is full again, or between two shots for a weapon without one', 's', EVERY, 'time', 'ClipReloadTime'),
  field('pause', 'Seconds between two shots out of the magazine', 's', TIME, 'time', 'DelayBetweenShots'),
  field('shots', 'How many are in the magazine', '', [1, 1000], 'whole', 'ClipSize'),
  field('range', 'How far it shoots', '', [1, 3000], 'number', 'AttackRange'),
  field('minRange', 'How near is too near', '', LENGTH, 'number', 'MinimumAttackRange'),
  field('aim', 'Seconds that it aims: before each shot, or where the files of the game have it so only before the first one of a magazine or at somebody', 's', TIME, 'time', 'PreAttackDelay'),
  field('scatter', 'How far it may miss', '', [0, 500], 'number', 'ScatterRadius'),
  field('scatterInfantry', 'How far it may miss soldiers', '', [0, 500], 'number', 'ScatterRadiusVsInfantry'),
  field('shell', 'How far its shell or missile flies in a second. 999999 and more: it hits at once', '', [10, 1e8], 'speed', 'WeaponSpeed'),
  field('shove', 'How hard it pushes whoever it hits, and how far around', '', [0, 300], 'number', 'ShockWaveAmount', 'ShockWaveRadius'),
]
export const SLOTS = ['primary', 'secondary', 'tertiary'] as const
/** How much of a hit gets through, for each kind of damage */
export const ARMOR: Field = field('armor', 'How much of a hit of this kind gets through: 100% is all of it', '%', [0, 10], 'share', 'Armor')

/** What a thing does by itself: a module of the engine, which works on anything that has it. With `like` or not, a thing that has none of it gets one. */
export interface Block {
  name: string
  says: string
  /** The class of the module */
  of: string
  fields: readonly Field[]
  /** Lines that a new one needs to work at all */
  begins?: readonly (readonly [string, string])[]
  /** One that is there can be changed, and nothing gets it that has none. */
  isFixed?: boolean
  /** One that waits for an upgrade, a rank or a power does nothing by itself, until this is so. */
  isOn?: string
  /** There is room for one in a thing: one that waits is the one that it gets. */
  isSingle?: boolean
}
const HOLDS: readonly Field[] = [field('places', 'How many it carries', '', [1, 100], 'whole', 'Slots')]
export const BLOCKS: readonly Block[] = [
  { name: 'earns', says: 'Gives its owner money every so often', of: 'AutoDepositUpdate', begins: [['DepositTiming', '2000'], ['DepositAmount', '5'], ['ActualMoney', 'Yes']], fields: [
    field('cash', 'How much each time', '$', [0, 10000], 'whole', 'DepositAmount'),
    field('every', 'Seconds between two times', 's', EVERY, 'time', 'DepositTiming'),
    field('capture', 'How much once for whoever captures it', '$', MONEY, 'whole', 'InitialCaptureBonus'),
  ] },
  { name: 'hacks', says: 'Earns money while it sits and hacks', of: 'HackInternetAIUpdate', isFixed: true, fields: [
    field('cash', 'How much each time, in proportion also for each rank', '$', [0, 10000], 'whole', 'RegularCashAmount', 'VeteranCashAmount', 'EliteCashAmount', 'HeroicCashAmount'),
    field('every', 'Seconds between two times', 's', EVERY, 'time', 'CashUpdateDelay', 'CashUpdateDelayFast'),
    field('unpack', 'Seconds to begin', 's', TIME, 'time', 'UnpackTime'),
    field('pack', 'Seconds to stop', 's', TIME, 'time', 'PackTime'),
  ] },
  { name: 'heals', says: 'Heals itself, or with a range all of its owner around it', of: 'AutoHealBehavior', isOn: 'm_initiallyActive', begins: [['StartsActive', 'Yes'], ['HealingAmount', '2'], ['HealingDelay', '1000']], fields: [
    field('amount', 'How much each time', '', [0, 100000], 'whole', 'HealingAmount'),
    field('every', 'Seconds between two times', 's', EVERY, 'time', 'HealingDelay'),
    field('range', 'How far. 0: only itself', '', [0, 1000], 'number', 'Radius'),
    field('wait', 'Seconds after a hit until it begins', 's', TIME, 'time', 'StartHealingDelay'),
  ] },
  { name: 'hides', says: 'Nobody sees it until it shoots', of: 'StealthUpdate', isOn: 'm_innateStealth', isSingle: true, begins: [['InnateStealth', 'Yes'], ['GrantedBySpecialPower', 'No'], ['StealthForbiddenConditions', 'ATTACKING USING_ABILITY'], ['StealthDelay', '2000'], ['FriendlyOpacityMin', '50%'], ['FriendlyOpacityMax', '100%']], fields: [
    field('after', 'Seconds until it is hidden again', 's', TIME, 'time', 'StealthDelay'),
  ] },
  { name: 'detects', says: 'Sees who hides', of: 'StealthDetectorUpdate', begins: [['DetectionRate', '900'], ['DetectionRange', '150']], fields: [
    field('range', 'How far. 0: as far as it sees', '', [0, 1000], 'number', 'DetectionRange'),
    field('every', 'Seconds between two looks', 's', EVERY, 'time', 'DetectionRate'),
  ] },
  { name: 'spawns', says: 'Has others around it that come back', of: 'SpawnBehavior', isFixed: true, fields: [
    field('count', 'How many', '', [1, 50], 'whole', 'SpawnNumber'),
    field('every', 'Seconds until one comes back', 's', EVERY, 'time', 'SpawnReplaceDelay'),
  ] },
  { name: 'inspires', says: 'Heals all around it and makes them shoot faster', of: 'PropagandaTowerBehavior', isFixed: true, fields: [
    field('range', 'How far', '', [0, 1000], 'number', 'Radius'),
    field('heals', 'How much of their health in a second', '%', [0, 1], 'share', 'HealPercentEachSecond', 'UpgradedHealPercentEachSecond'),
  ] },
  { name: 'repairs', says: 'A drone that repairs its master', of: 'SlavedUpdate', isFixed: true, fields: [field('amount', 'How much in a second', '', [0, 100000], 'number', 'RepairRatePerSecond')] },
  { name: 'carries', says: 'Takes others with it', of: 'TransportContain', isFixed: true, fields: HOLDS },
  { name: 'holds', says: 'Others go inside', of: 'GarrisonContain', isFixed: true, fields: [field('places', 'How many', '', [1, 100], 'whole', 'ContainMax')] },
  { name: 'gathers', says: 'Brings supplies', of: 'SupplyTruckAIUpdate', isFixed: true, fields: [
    field('boxes', 'How many it carries', '', [1, 100], 'whole', 'MaxBoxes'),
    field('load', 'Seconds to load one', 's', TIME, 'time', 'SupplyWarehouseActionDelay'),
    field('unload', 'Seconds to unload one', 's', TIME, 'time', 'SupplyCenterActionDelay'),
  ] },
  { name: 'airfield', says: 'Aircraft land here', of: 'ParkingPlaceBehavior', isFixed: true, fields: [field('repairs', 'How much in a second', '', [0, 100000], 'number', 'HealAmountPerSecond')] },
  { name: 'drops', says: 'Something comes by air every so often', of: 'OCLUpdate', isFixed: true, fields: [field('every', 'Seconds between two times', 's', [1, 3600], 'time', 'MinDelay', 'MaxDelay')] },
  { name: 'lives', says: 'Goes by itself after a time', of: 'LifetimeUpdate', begins: [['MinLifetime', '60000'], ['MaxLifetime', '60000']], fields: [field('for', 'Seconds', 's', EVERY, 'time', 'MinLifetime', 'MaxLifetime')] },
]
/** Some classes are one above the other: a helicopter that carries is one that carries. */
export const ALSO: Record<string, readonly string[]> = { TransportContain: ['HelixContain', 'OverlordContain', 'RiderChangeContain', 'InternetHackContain'], SupplyTruckAIUpdate: ['ChinookAIUpdate', 'WorkerAIUpdate'] }

export const UPGRADE: readonly Field[] = [
  field('price', 'What it costs', '$', MONEY, 'whole', 'BuildCost'),
  field('time', 'Seconds to get it', 's', [0.1, 3600], 'number', 'BuildTime'),
]
export const SCIENCE: readonly Field[] = [field('price', "How many of a general's points it costs", '', [1, 100], 'whole', 'SciencePurchasePointCost')]
/** Beside them a general's point has this one, which is no number of the files but one of the sciences that it asks for. */
export const RANK: Field = field('rank', 'From how many stars on it can be chosen', '', [1, 8], 'whole')
export const POWER: readonly Field[] = [field('recharge', 'Seconds until it can be used again', 's', EVERY, 'time', 'ReloadTime')]
