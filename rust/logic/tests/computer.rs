//! A computer player with a side that is made up here, in both orders: it lays out its base, builds what its scripts want, sends trucks for supplies, makes teams, builds again what it has lost, and knows whom it hates.

#![allow(clippy::unwrap_used)]

use computer::*;
use enums::*;
use math::basetype::Coord3D;
use object::*;
use players::PlayerMembers as _;
use std::sync::Arc;
use teams::PlayerTeams as _;
use text::AsciiString;
use threads::Threads;
use world::{Idx, Order, World};

const FAST: Order = Order::Fast(1);
const SECOND: i32 = 30;
/// The order, and how many steps a second has. Times in here are in the original's 30.
const GAMES: [(Order, u32); 3] = [(Order::Exact, 30), (FAST, 30), (FAST, 60)];

/// The files of a small game. Its side has a center, where it begins, with a dozer; all else it builds.
const GAME: &str = "
GameData
  Gravity = -64
  ValuePerSupplyBox = 100
  MinLowEnergyProductionSpeed = 0.5
  MaxLowEnergyProductionSpeed = 0.8
  LowEnergyPenaltyModifier = 1.0
  AllowedHeightVariationForBuilding = 10
  SellPercentage = 50%
  PartitionCellSize = 40
End
Locomotor Legs
  Surfaces = GROUND
  Speed = 40
  TurnRate = 360
  Acceleration = 300
  Braking = 300
  Appearance = TWO_LEGS
  StickToGround = Yes
End
Weapon FlakGun
  PrimaryDamage = 1
  AttackRange = 250
  AntiAirborneVehicle = Yes
  AntiGround = No
End
SpecialPower Take
  Enum = SPECIAL_INFANTRY_CAPTURE_BUILDING
  ReloadTime = 1000
End
Object Parcel
  KindOf = CRATE
  Behavior = MoneyCrateCollide Tag_1
    MoneyProvided = 250
  End
End
ObjectCreationList Parcels
  DeliverPayload
    Transport = Parcel
    FormationSize = 1
    Payload = Parcel 6
  End
End
Object Warehouse
  KindOf = STRUCTURE IMMOBILE SUPPLY_SOURCE
  Body = ActiveBody Tag_1
    MaxHealth = 500
    InitialHealth = 500
  End
  Behavior = SupplyWarehouseDockUpdate Tag_2
    NumberApproachPositions = 3
    StartingBoxes = 40
  End
  Behavior = SupplyWarehouseCreate Tag_3
  End
  Geometry = BOX
  GeometryMajorRadius = 20
  GeometryMinorRadius = 20
  GeometryHeight = 20
End
";
fn building(name: &str, kinds: &str, needs: &str, cost: i32, energy: i32, more: &str) -> String {
    let needs = if needs.is_empty() { String::new() } else { format!("  Prerequisites\n    Object = {needs}\n  End\n") };
    format!(
        "Object {name}\n  Side = Blue\n  CommandSet = {name}Set\n  KindOf = STRUCTURE IMMOBILE MP_COUNT_FOR_VICTORY {kinds}\n  BuildCost = {cost}\n  BuildTime = 5\n  EnergyProduction = {energy}\n{needs}  Body = ActiveBody Tag_1\n    MaxHealth = 500\n    InitialHealth = 500\n  End\n{more}  Geometry = BOX\n  GeometryMajorRadius = 20\n  GeometryMinorRadius = 20\n  GeometryHeight = 20\nEnd\n"
    )
}
fn unit(name: &str, kinds: &str, needs: &str, cost: i32, ai: &str) -> String {
    format!(
        "Object {name}\n  Side = Blue\n  CommandSet = {name}Set\n  KindOf = {kinds}\n  TransportSlotCount = 1\n  BuildCost = {cost}\n  BuildTime = 3\n  Prerequisites\n    Object = {needs}\n  End\n  Body = ActiveBody Tag_1\n    MaxHealth = 100\n    InitialHealth = 100\n  End\n  Behavior = PhysicsBehavior Tag_2\n    Mass = 5\n  End\n{ai}  Locomotor = SET_NORMAL Legs\n  Geometry = CYLINDER\n  GeometryIsSmall = Yes\n  GeometryMajorRadius = 5\n  GeometryHeight = 5\nEnd\n"
    )
}
const CLICKS: &str = "  Behavior = HackInternetAIUpdate Tag_3\n    UnpackTime = 1000\n    PackTime = 1000\n    CashUpdateDelay = 2000\n    CashUpdateDelayFast = 1000\n    RegularCashAmount = 5\n    XpPerCashUpdate = 1\n  End\n";
const TAKES: &str = "  Behavior = SpecialAbility Tag_4\n    SpecialPowerTemplate = Take\n  End\n  Behavior = SpecialAbilityUpdate Tag_5\n    SpecialPowerTemplate = Take\n    StartAbilityRange = 5\n    PreparationTime = 3000\n  End\n";
const MAKES: &str = "  Behavior = ProductionUpdate Tag_2\n  End\n  Behavior = QueueProductionExitUpdate Tag_3\n    NaturalRallyPoint = X:40 Y:0 Z:0\n    ExitDelay = 300\n  End\n";
/// `more` are buttons of the dozer and of the barracks that only some tests want.
fn game(more: [&[&str]; 2]) -> String {
    let dock = "  Behavior = SupplyCenterDockUpdate Tag_4\n    NumberApproachPositions = 3\n  End\n  Behavior = SupplyCenterCreate Tag_5\n  End\n  Behavior = SpawnBehavior Tag_6\n    SpawnNumber = 1\n    OneShot = Yes\n    SpawnTemplateName = Truck\n  End\n";
    let structure = |name: &str, x: i32, y: i32, rebuilds: i32, more: &str| {
        format!("    Structure {name}\n      Location = X:{x} Y:{y}\n      Rebuilds = {rebuilds}\n      Angle = 0\n{more}    END\n")
    };
    let list = [
        structure("Center", 1000, 1000, 0, "      InitiallyBuilt = Yes\n"),
        structure("Plant", 1100, 1000, 2, "      AutomaticallyBuild = No\n"),
        structure("Barracks", 1000, 1100, 2, "      AutomaticallyBuild = No\n"),
        structure("Plant", 1100, 1100, 2, "      AutomaticallyBuild = Yes\n"),
        structure("Shack", 900, 1000, 0, "      AutomaticallyBuild = No\n"),
    ];
    let truck = "  Behavior = SupplyTruckAIUpdate Tag_3\n    MaxBoxes = 4\n    SupplyCenterActionDelay = 1000\n    SupplyWarehouseActionDelay = 500\n    SupplyWarehouseScanDistance = 500\n  End\n";
    let dozer = "  Behavior = DozerAIUpdate Tag_3\n    RepairHealthPercentPerSecond = 2%\n    BoredTime = 5000\n    BoredRange = 200\n  End\n";
    [
        GAME.to_string(),
        building("Center", "COMMANDCENTER", "", 2000, 0, MAKES),
        building("Plant", "FS_POWER", "", 800, 5, ""),
        building("Shack", "FS_TECHNOLOGY", "", 400, 0, "  Behavior = RebuildHoleExposeDie Tag_2\n    HoleName = Hole\n    HoleMaxHealth = 300\n  End\n"),
        building("Hole", "REBUILD_HOLE", "", 0, 0, "  Behavior = RebuildHoleBehavior Tag_2\n    WorkerObjectName = Dozer\n    WorkerRespawnDelay = 3000\n    HoleHealthRegen%PerSecond = 10%\n  End\n"),
        building("Barracks", "FS_BARRACKS", "Plant", 500, -4, MAKES),
        building("Depot", "CASH_GENERATOR FS_SUPPLY_CENTER", "Plant", 1500, -1, &format!("{MAKES}{dock}")),
        building("Market", "FS_BLACK_MARKET", "Barracks", 2500, 0, "  Behavior = AutoDepositUpdate Tag_2\n    DepositTiming = 2000\n    DepositAmount = 20\n  End\n"),
        building("Zone", "FS_SUPPLY_DROPZONE", "Shack", 2500, -4, "  Behavior = OCLUpdate Tag_2\n    OCL = Parcels\n    MinDelay = 120000\n    MaxDelay = 120000\n  End\n"),
        building("House", "FS_INTERNET_CENTER", "Barracks", 2500, 0, "  Behavior = InternetHackContain Tag_2\n    Slots = 2\n    AllowInsideKindOf = MONEY_HACKER\n  End\n"),
        building("Garage", "REPAIR_PAD", "", 800, 0, "  Behavior = RepairDockUpdate Tag_2\n    TimeForFullHeal = 3000\n    NumberApproachPositions = 3\n  End\n"),
        building("Silo", "FS_SUPERWEAPON", "Barracks", 5000, 0, ""),
        building("Flak", "FS_BASE_DEFENSE CAN_ATTACK", "Barracks", 600, 0, "  WeaponSet\n    Conditions = None\n    Weapon = PRIMARY FlakGun\n  End\n"),
        building("Well", "CAPTURABLE TECH_BUILDING", "", 0, 0, "  Behavior = AutoDepositUpdate Tag_2\n    DepositTiming = 12000\n    DepositAmount = 200\n    InitialCaptureBonus = 1000\n  End\n"),
        building("Tower", "FS_BASE_DEFENSE", "Barracks", 600, 0, ""),
        unit("Dozer", "VEHICLE DOZER SELECTABLE", "Center", 1000, dozer),
        unit("Truck", "VEHICLE HARVESTER SELECTABLE", "Depot", 600, truck),
        unit("Worker", "INFANTRY DOZER HARVESTER SELECTABLE", "Depot", 200, &truck.replace("SupplyTruck", "Worker")),
        unit("Soldier", "INFANTRY SELECTABLE CAN_ATTACK", "Barracks", 200, "  VisionRange = 250\n  ShroudClearingRange = 250\n  Behavior = AIUpdateInterface Tag_3\n  End\n"),
        unit("Taker", "INFANTRY SELECTABLE CAN_ATTACK", "Barracks", 200, &format!("  Behavior = AIUpdateInterface Tag_3\n  End\n{TAKES}")),
        "Weapon Gun\n  PrimaryDamage = 20\n  AttackRange = 100\n  AcceptableAimDelta = 5\n  DelayBetweenShots = 200\nEnd\n".into(),
        "Weapon Rifle\n  PrimaryDamage = 20\n  AttackRange = 200\n  AcceptableAimDelta = 5\n  DelayBetweenShots = 200\nEnd\n".into(),
        unit("Marksman", "INFANTRY SELECTABLE CAN_ATTACK", "Barracks", 300, "  Behavior = AIUpdateInterface Tag_3\n  End\n  WeaponSet\n    Weapon = PRIMARY Rifle\n  End\n"),
        building("Nest", "FS_BASE_DEFENSE", "Barracks", 600, 0, "  Behavior = GarrisonContain Tag_2\n    ContainMax = 2\n    ImmuneToClearBuildingAttacks = Yes\n  End\n"),
        unit("Plane", "AIRCRAFT SELECTABLE CAN_ATTACK", "Barracks", 900, "  Behavior = AIUpdateInterface Tag_3\n  End\n  WeaponSet\n    Weapon = PRIMARY Gun\n  End\n"),
        unit("Clicker", "INFANTRY SELECTABLE MONEY_HACKER", "Barracks", 600, CLICKS),
        buttons("Dozer", &[&["Plant", "Barracks", "Depot", "Tower", "Shack"], more[0]].concat()),
        buttons("Center", &["Dozer"]),
        buttons("Barracks", &[&["Soldier"], more[1]].concat()),
        buttons("Depot", &["Truck"]),
        format!(
            "AIData\n  StructureSeconds = 0\n  TeamSeconds = 10\n  Wealthy = 7000\n  Poor = 2000\n  StructuresWealthyRate = 2\n  TeamsWealthyRate = 2\n  StructuresPoorRate = 0.6\n  TeamsPoorRate = 0.6\n  TeamResourcesToStart = 0.1\n  MaxRecruitRadius = 500\n  RebuildDelayTimeSeconds = 5\n  SupplyCenterSafeRadius = 250\n  SkirmishBaseDefenseExtraDistance = 50\n  RotateSkirmishBases = Yes\n  SideInfo Blue\n    ResourceGatherersEasy = 1\n    ResourceGatherersNormal = 2\n    ResourceGatherersHard = 3\n    BaseDefenseStructure1 = Tower\n  End\n  SkirmishBuildList Blue\n{}  End\nEnd\n",
            list.concat()
        ),
    ]
    .concat()
}

/// The buttons of a set: what its owner can build or train
fn buttons(of: &str, what: &[&str]) -> String {
    let command = if of == "Dozer" { "DOZER_CONSTRUCT" } else { "UNIT_BUILD" };
    let each: String = what.iter().map(|it| format!("CommandButton Make{it}\n  Command = {command}\n  Object = {it}\nEnd\n")).collect();
    let set: String = what.iter().enumerate().map(|(i, it)| format!("  {} = Make{it}\n", i + 1)).collect();
    format!("{each}CommandSet {of}Set\n{set}End\n")
}

/// Of each script of the side: it is there, and it is time.
fn everything_is_due() {
    const ALWAYS: u32 = 1;
    slots::ScriptEngine_findScript.fill(|_, name| (!name.is_empty()).then(|| if name[..] == *b"always" { ALWAYS } else { 0 }));
    slots::ScriptEngine_getScript.fill(|_, _| ScriptHead { m_easy: true, m_normal: true, m_hard: true, m_isOneShot: false, m_delayEvaluationSeconds: 0 });
    slots::ScriptEngine_evaluateConditions.fill(|_, script, _, _| script == ALWAYS);
}

struct Skirmish {
    w: World,
    me: Idx<Player>,
}
/// Player 1 is the computer, at 1000, 0 from the middle. Player 2 has nothing yet.
fn skirmish(order: (Order, u32)) -> Skirmish {
    among(order, 2)
}
/// The same with so many players, the computer one of them
fn among(order: (Order, u32), players: u8) -> Skirmish {
    amongWith(order, players, [&[], &[]])
}
/// He sees the whole map.
fn amongWith(order: (Order, u32), players: u8, more: [&[&str]; 2]) -> Skirmish {
    let mut it = inTheDark(order, players, more);
    it.w.now_nobody(|w| PartitionManager_revealMapForPlayerPermanently(w, 1));
    it
}
/// He sees only what his own things see, and most of this game see nothing.
fn inTheDark((order, steps): (Order, u32), players: u8, more: [&[&str]; 2]) -> Skirmish {
    let mut rules = Rules::default();
    let mut text = game(more).into_bytes();
    INI::ready(&mut text);
    INI::new(&text, b"game", INILoadType::INI_LOAD_OVERWRITE, None).load(&mut rules, theTypeTable).unwrap();
    rules.resolveAllNames();
    // Optimized has its repairs, also those that are newer than what a new game has today
    rules.repairs = if order == FAST { object::REPAIRS.max(12) } else { 0 };
    let mut w = logic::begin(order, 7, Arc::new(rules.finish(steps)), players as usize + 1, Arc::new(Threads::new(if order == FAST { 3 } else { 1 })));
    everything_is_due();
    for player in 0..=players {
        let list = w.the_mut::<PlayerList>();
        list.setPlayerRelationship(0, player, Relationship::NEUTRAL);
        list.setPlayerRelationship(player, 0, Relationship::NEUTRAL)
    }
    let me = w.the::<PlayerList>().getNthPlayer(1);
    w[me].m_money.m_money = 10000;
    (w[me].m_side, w[me].m_playerType) = ("Blue".into(), PlayerType::PLAYER_COMPUTER);
    let mut it = Skirmish { w, me };
    it.put("Center", 1, 1000.0, 0.0);
    it.put("Dozer", 1, 1050.0, 0.0);
    it.w.now(me, |w| {
        newAIPlayer(w, me, true);
        Player::newMap(w, me)
    });
    it
}
fn at(x: Real, y: Real) -> Coord3D {
    Coord3D { x, y, z: 0.0 }
}
impl Skirmish {
    fn template(&self, name: &str) -> ThingTemplateRef {
        let rules = self.w.rules::<Rules>();
        rules.TheThingFactory.find(rules.TheNameKeyGenerator.findKey(name.as_bytes()).unwrap())
    }
    fn put(&mut self, name: &str, player: u8, x: Real, y: Real) -> Obj {
        let (template, team) = (self.template(name), self.w[self.w.the::<PlayerList>().getNthPlayer(player)].m_defaultTeam);
        self.w.now_nobody(|w| {
            let it = TheThingFactory_newObject(w, template, team);
            setPosition(&mut w.be(it), &at(x, y));
            it
        })
    }
    /// So many steps until it is so, or it fails.
    #[track_caller]
    fn until(&mut self, most: i32, is: impl Fn(&Skirmish) -> bool) -> i32 {
        let steps = self.w.steps() as i32;
        for step in 0..most * steps / SECOND {
            if is(self) {
                return step * SECOND / steps;
            }
            logic::update(&mut self.w)
        }
        panic!("not in {most} steps: {}", self.says())
    }
    /// What there is, for who looks for a mistake
    fn says(&self) -> String {
        let w = &self.w;
        let thing = |it: Obj| {
            let (row, name) = (&w[it], &w.rules::<Rules>().TheThingFactory[w[it].m_template].m_nameString);
            format!("{} {} at {:.0} {:.0} built {}\n", w.number(it), text::shown(name), row.getPosition().x, row.getPosition().y, row.m_constructionPercent)
        };
        let list = |it: &BuildListInfo| {
            format!(
                "{} at {:.0} {:.0}: {:?} again {} wanted {}\n",
                text::shown(&it.m_templateName),
                it.m_location.x,
                it.m_location.y,
                it.m_objectID,
                it.m_numRebuilds,
                it.m_priorityBuild
            )
        };
        let things: String = w.all::<Object>().map(thing).collect();
        let wants: String = w[self.me].m_pBuildList.iter().map(list).collect();
        format!("${} at {}\n{things}{wants}{:?}\nnot there yet: {:?}", w[self.me].m_money.m_money, w.frame, w[self.w[self.me].m_ai.unwrap()], world::missing())
    }
    /// What a script of the side does
    fn wants(&mut self, building: &str) {
        let (me, name) = (self.me, AsciiString::from(building));
        self.w.now(me, |w| Player::buildSpecificBuilding(w, me, &name))
    }
    fn all(&self, player: u8, name: &str) -> Vec<Obj> {
        let template = self.template(name);
        let isIt = |it: &Obj| {
            self.w[*it].m_template == template
                && !self.w[*it].isEffectivelyDead()
                && !self.w[*it].isDestroyed()
                && !self.w[*it].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION)
        };
        self.w.all::<Object>().filter(isIt).filter(|it| self.w[self.w[*it].m_team.unwrap()].m_player == player).collect()
    }
    fn count(&self, name: &str) -> usize {
        self.all(1, name).len()
    }
    /// A kind of team, as the scripts of a side have it
    fn team(&mut self, name: &str, unit: &str, count: i32, most: i32) -> Idx<TeamPrototype> {
        let units = vec![TCreateUnitsInfo { minUnits: count, maxUnits: count, unitThingName: unit.into() }];
        let m_teamTemplate = TeamTemplateInfo {
            m_unitsInfo: units,
            m_maxInstances: most,
            m_productionPriority: 10,
            m_productionCondition: "always".into(),
            ..Default::default()
        };
        let id = self.w.the::<TeamFactory>().m_uniqueTeamPrototypeID + 1;
        let kind = TeamPrototype { m_id: id, m_name: name.into(), m_owningPlayer: 1, m_teamTemplate, ..Default::default() };
        self.w.now_nobody(|w| TeamFactory::addPrototype(w, kind))
    }
}

/// The list of the side stands around another center, and turns with the place where it starts. What a script wants comes first and next, each costs, and nobody has to do anything for it.
#[test]
fn it_builds_its_base() {
    for order in GAMES {
        let mut s = skirmish(order);
        assert_eq!((s.count("Center"), s.w[s.me].m_pBuildList.len()), (1, 5));
        let center = s.all(1, "Center")[0];
        assert!((*s.w[center].getPosition() - at(1000.0, 0.0)).length() < 0.1, "where it stood: {:?}", s.w[center].getPosition());
        let plant = s.w[s.me].m_pBuildList[1].m_location;
        assert!(((plant - at(1000.0, 0.0)).length() - 100.0).abs() < 0.1, "as far from it as in the list: {plant:?}");

        // By itself it begins with what gives power.
        s.until(40 * SECOND, |s| s.count("Plant") == 1);
        assert!(s.count("Barracks") == 0);
        s.wants("Barracks");
        s.until(40 * SECOND, |s| s.count("Barracks") == 1);
        let barracks = s.all(1, "Barracks")[0];
        assert!((*s.w[barracks].getPosition() - s.w[s.me].m_pBuildList[2].m_location).length() < 30.0);
        assert!(s.w[s.me].m_money.countMoney() <= 10000 - 800 - 500, "{order:?}: {}", s.w[s.me].m_money.countMoney())
    }
}

/// What is done to a building while it is built is still there when it stands. The original makes it whole.
#[test]
fn what_is_shot_at_while_it_is_built_is_not_whole() {
    for order in GAMES {
        let mut s = skirmish(order);
        let bodyOf = |s: &Skirmish, it: Obj| s.w.down::<_, ActiveBody>(s.w[it].m_body.unwrap()).unwrap();
        let begun = |s: &Skirmish| s.w.all::<Object>().find(|it| s.w[*it].m_template == s.template("Plant") && s.w[bodyOf(s, *it)].m_currentHealth > 60.0);
        s.until(40 * SECOND, |s| begun(s).is_some());
        let (it, n) = (begun(&s).unwrap(), s.count("Plant"));
        let body = bodyOf(&s, it);
        assert_eq!(n, 0);
        s.w.now(it, |w| w[body].m_currentHealth -= 50.0);
        s.until(40 * SECOND, |s| s.count("Plant") == 1);
        let (health, most) = (s.w[body].m_currentHealth, s.w[body].m_maxHealth);
        let wanted = if order.0 == FAST { most - 50.0 } else { most };
        assert!((health - wanted).abs() < 2.0, "{order:?}: {health} of {most}")
    }
}

/// A building that is gone is built again after some seconds, as often as its list says, and a dozer that is gone is ordered anew.
#[test]
fn it_builds_again_what_it_has_lost() {
    for order in GAMES {
        let mut s = skirmish(order);
        s.until(40 * SECOND, |s| s.count("Plant") == 1);
        let (plant, dozer) = (s.all(1, "Plant")[0], s.all(1, "Dozer")[0]);
        s.w.now(plant, |w| {
            TheGameLogic_destroyObject(w, plant);
            TheGameLogic_destroyObject(w, dozer)
        });
        logic::update(&mut s.w);
        assert_eq!((s.count("Plant"), s.count("Dozer")), (0, 0));
        s.until(40 * SECOND, |s| s.count("Dozer") == 1);
        let time = s.until(60 * SECOND, |s| s.count("Plant") == 1);
        assert!(time > 5 * SECOND, "{order:?}: {time}")
    }
}

/// A team is ordered when its script says so, its soldiers gather in it, and when all are there it is ready to go. Not more of them than there may be at a time.
#[test]
fn it_makes_teams() {
    for order in GAMES {
        let mut s = skirmish(order);
        let squad = s.team("squad", "Soldier", 2, 1);
        s.wants("Plant");
        s.until(40 * SECOND, |s| s.count("Plant") == 1);
        s.wants("Barracks");
        s.until(40 * SECOND, |s| s.count("Barracks") == 1);
        s.until(40 * SECOND, |s| s.count("Soldier") == 2);
        let team = s.w[squad].m_teamInstances[0];
        s.until(70 * SECOND, |s| s.w[team].m_active);
        assert_eq!(s.w[team].m_members.len(), 2, "{order:?}");
        (0..30 * SECOND).for_each(|_| logic::update(&mut s.w));
        assert_eq!((s.count("Soldier"), s.w[squad].m_teamInstances.len()), (2, 1), "{order:?}")
    }
}

/// A map of the challenge orders a team again for each one of its kind that has nobody in it, and those that wait to be built have nobody either. They doubled until the game stood still.
#[test]
fn teams_that_wait_do_not_double_for_ever() {
    for order in GAMES {
        let mut s = skirmish(order);
        let squad = s.team("squad", "Soldier", 2, 1);
        for building in ["Plant", "Barracks"] {
            s.wants(building);
            s.until(40 * SECOND, |s| s.count(building) == 1);
        }
        let me = s.me;
        s.w[me].m_money.m_money = 0;
        s.w.now(me, |w| Player::buildSpecificTeam(w, me, squad));
        for _ in 0..12 {
            s.w.now(me, |w| {
                for _ in w[squad].m_teamInstances.clone() {
                    Player::buildSpecificTeam(w, me, squad)
                }
            });
            logic::update(&mut s.w)
        }
        assert_eq!(s.w[s.w[me].m_ai.unwrap()].m_teamBuildQueue.len(), MOST_WAITING_TEAMS, "{order:?}")
    }
}

/// Where supplies lie near its base it builds a depot, makes the trucks that its level has, and earns. Nobody builds there while an enemy is near.
#[test]
fn it_earns_money() {
    for order in GAMES {
        let mut s = skirmish(order);
        s.put("Warehouse", 0, 1000.0, -300.0);
        s.until(40 * SECOND, |s| s.count("Plant") == 1);
        let me = s.me;
        let (depot, ai) = (AsciiString::from("Depot"), s.w[me].m_ai.unwrap());
        s.w[ai].m_difficulty = GameDifficulty::DIFFICULTY_EASY;
        assert!(s.w.now(me, |w| Player::isSupplySourceSafe(w, me, 1000)));
        s.w.now(me, |w| Player::buildBySupplies(w, me, 1000, &depot));
        s.until(60 * SECOND, |s| s.count("Depot") == 1);
        // The first truck comes with the depot, the others are ordered: one for an easy computer. And all of them go to work by themselves.
        let money = s.w[me].m_money.countMoney();
        s.until(SECOND, |s| s.count("Truck") == 1);
        // The next one is ordered at once.
        assert!(s.w[me].m_money.countMoney() >= money - 600, "{order:?}");
        s.until(60 * SECOND, |s| s.count("Truck") > 1);
        let least = s.w[me].m_money.countMoney();
        s.until(120 * SECOND, |s| s.w[me].m_money.countMoney() > least + 1200);
        assert_eq!(s.count("Truck"), 2, "{order:?}")
    }
}

/// A worker is told at the door of the supply centre that he shall gather, and does so when he has come out. He had forgotten it on his way and stood there, the computer took him for somebody who had nothing to do, and
/// sent him back to his supplies from the middle of a building, which nobody ever finished.
#[test]
fn a_worker_gathers_when_he_has_come_out() {
    for order in GAMES {
        let mut s = skirmish(order);
        s.put("Warehouse", 0, 1000.0, -300.0);
        let worker = s.put("Worker", 2, 1000.0, -200.0);
        let truck = s.w.now_nobody(|w| Object::getSupplyTruckAI(w, worker).unwrap());
        s.w.now(worker, |w| {
            SupplyTruckInterface::setForceWantingState(w, truck, true);
            let way = AICommandParms {
                m_coords: vec![at(1040.0, -200.0)],
                ..AICommandParms::new(AICommandType::AICMD_FOLLOW_EXITPRODUCTION_PATH, CommandSourceType::CMD_FROM_AI)
            };
            let mut w = w.be(worker);
            let ai = w.mine(truck);
            AIInterface::aiDoCommand(&mut w, ai, &way)
        });
        let ferries = |s: &mut Skirmish| s.w.now_nobody(|w| SupplyTruckInterface::isCurrentlyFerryingSupplies(w, truck));
        let steps = (0..10 * s.w.steps()).find(|_| {
            logic::update(&mut s.w);
            ferries(&mut s)
        });
        assert!(steps.is_some(), "{order:?}: he stands at {:?}", s.w[worker].getPosition())
    }
}

/// Who comes out of a dock and asks for his next way at once waits a second for it, as in the original, whenever the dock answers him: workers bring the same in both orders, and in macro mode, however long its steps are.
/// From one of the dozen states of a dock to the next everybody goes 30 times a second, also with 60 steps: as long as each cost him a step and no frame, a worker brought some hundredths more, and a truck, for which that was 'at once',
/// stood a second behind each load and brought a twelfth less.
#[test]
fn workers_bring_as_much_in_both_orders() {
    let bring = |order, who: &str, places: &[f32]| {
        let mut s = skirmish(order);
        let warehouse = s.put("Warehouse", 0, 0.0, -900.0);
        let depot = s.put("Depot", 2, 0.0, -740.0);
        let workers: Vec<_> = places.iter().map(|x| s.put(who, 2, *x, -820.0)).collect();
        let him = s.w.the::<PlayerList>().getNthPlayer(2);
        s.w[him].m_playerType = PlayerType::PLAYER_COMPUTER; // who knows where the warehouse is
        let money = s.w[him].m_money.countMoney();
        // When the tenth load was there, in seconds
        let mut tenth = 0.0;
        s.w.now_nobody(|w| {
            economy::onBuildComplete(w, depot);
            let dock = economy::SupplyWarehouseDockUpdate::of(w, warehouse).unwrap();
            w[dock].m_boxesStored = 1000;
            for worker in workers {
                let truck = Object::getSupplyTruckAI(w, worker).unwrap();
                SupplyTruckInterface::setForceWantingState(w, truck, true)
            }
        });
        let (mut loads, mut has) = (0, money);
        for step in 0..240 * s.w.steps() {
            logic::update(&mut s.w);
            let now = s.w[him].m_money.countMoney();
            if now != has {
                (loads, has) = (loads + 1, now);
                if loads == 10 {
                    tenth = step as f32 / s.w.steps() as f32
                }
            }
        }
        (has - money, tenth)
    };
    let workers = |order| bring(order, "Worker", &[-60.0, 0.0, 60.0]).0;
    let brought = GAMES.map(workers);
    let isLike = |it: u32, parts: u32| it > 0 && it.abs_diff(brought[0]) * parts <= brought[0];
    assert!(brought.iter().all(|it| isLike(*it, 25)), "by the original's order, by the fast one, and with 60 steps: {brought:?}");
    let few = [15, 10, 6, 5].map(|steps| workers((FAST, steps)));
    assert!(few.iter().all(|it| isLike(*it, 8)), "{} with 30 steps, and with 15, 10, 6 and 5 {few:?}", brought[0]);
    for who in ["Truck", "Worker"] {
        let [exact, half, whole] = GAMES.map(|order| bring(order, who, &[0.0]).1);
        assert!(
            exact > 0.0 && [half, whole].iter().all(|it| (it / exact - 1.0).abs() < 0.01),
            "the tenth load of one {who} after {exact} s by the original's order, {half} by the fast one, {whole} with 60 steps"
        )
    }
}

/// Who is repaired in a dock is whole after the time that the dock says, however many steps a second has.
#[test]
fn a_dock_repairs_as_quickly() {
    let took = GAMES.map(|order| {
        let mut s = skirmish(order);
        let (garage, truck) = (s.put("Garage", 1, 1000.0, -200.0), s.put("Truck", 1, 1000.0, -150.0));
        let body = s.w.down::<_, ActiveBody>(s.w[truck].m_body.unwrap()).unwrap();
        s.w.now(truck, |w| w[body].m_currentHealth = 0.25 * w[body].m_maxHealth);
        let ai = s.w[truck].m_ai.unwrap();
        let dock = AICommandParms { m_obj: Some(garage), ..AICommandParms::new(AICommandType::AICMD_DOCK, CommandSourceType::CMD_FROM_PLAYER) };
        s.w.now(truck, |w| {
            let mut w = w.be(truck);
            let ai = w.mine(ai);
            AIInterface::aiDoCommand(&mut w, ai, &dock)
        });
        let health = |s: &Skirmish| s.w[body].m_currentHealth / s.w[body].m_maxHealth;
        s.until(30 * SECOND, |s| health(s) > 0.25);
        s.until(30 * SECOND, |s| health(s) >= 1.0)
    });
    // `until` says it in the original's frames.
    assert!(took.iter().all(|it| it.abs_diff(3 * SECOND) <= 3), "{took:?}")
}

/// Who gathers and is sent to build has no supply centre any more, and nobody counts him as one of its workers: else he was called back from the middle of a building.
#[test]
fn a_worker_who_builds_gathers_no_more() {
    for order in GAMES {
        let mut s = skirmish(order);
        let (depot, worker) = (s.put("Depot", 1, 1000.0, -200.0), s.put("Worker", 1, 1100.0, -100.0));
        let truck = s.w.now_nobody(|w| Object::getSupplyTruckAI(w, worker).unwrap());
        let dock = AICommandParms { m_obj: Some(depot), ..AICommandParms::new(AICommandType::AICMD_DOCK, CommandSourceType::CMD_FROM_PLAYER) };
        s.w.now(worker, |w| {
            let mut w = w.be(worker);
            let ai = w.mine(truck);
            AIInterface::aiDoCommand(&mut w, ai, &dock)
        });
        (0..3).for_each(|_| logic::update(&mut s.w));
        let hasDock = |s: &mut Skirmish| s.w.now_nobody(|w| SupplyTruckInterface::getPreferredDockID(w, truck) == w.getID(depot));
        assert!(hasDock(&mut s), "{order:?}");
        let (me, shack) = (s.me, s.template("Shack"));
        let site = s.w.now(me, |w| economy::construct(w, worker, shack, &at(1200.0, -100.0), 0.0, me, false)).unwrap();
        (0..3).for_each(|_| logic::update(&mut s.w));
        assert!(!hasDock(&mut s), "{order:?}");
        s.until(40 * SECOND, |s| !s.w[site].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION));
    }
}

/// It hates the nearest enemy who can still do something, and two computers do not go for the same one if there is another.
#[test]
fn it_chooses_an_enemy() {
    for order in GAMES {
        let mut s = skirmish(order);
        let me = s.me;
        assert!(s.w.now(me, |w| Player::getCurrentEnemy(w, me)).is_none());
        s.put("Center", 2, -1000.0, 0.0);
        s.put("Soldier", 2, -900.0, 0.0);
        (0..6 * s.w.steps()).for_each(|_| logic::update(&mut s.w));
        let enemy = s.w.now(me, |w| Player::getCurrentEnemy(w, me));
        assert_eq!(enemy, Some(s.w.the::<PlayerList>().getNthPlayer(2)), "{order:?}")
    }
}

/// What leaves a hole comes back out of it by itself, and the computer knows it again: nobody pays, and no dozer of his is sent.
#[test]
fn it_waits_for_what_comes_out_of_a_hole() {
    for order in GAMES {
        let mut s = skirmish(order);
        s.wants("Shack");
        s.until(40 * SECOND, |s| s.count("Shack") == 1);
        s.until(40 * SECOND, |s| s.count("Plant") == 1);
        let (me, shack, money) = (s.me, s.all(1, "Shack")[0], s.w[s.me].m_money.countMoney());
        // Else the original builds another one beside the hole: see processBaseBuilding.
        s.w[me].m_pBuildList.iter_mut().for_each(|it| it.m_priorityBuild = false);
        s.w.now(shack, |w| Object_kill(w, shack));
        s.until(SECOND, |s| s.count("Hole") == 1);
        s.w.now(shack, |w| TheGameLogic_destroyObject(w, shack));
        let time = s.until(60 * SECOND, |s| s.count("Shack") == 1);
        assert!(time > 3 * SECOND, "{order:?}: {time}");
        (0..3 * SECOND).for_each(|_| logic::update(&mut s.w));
        assert_eq!((s.count("Hole"), s.count("Dozer"), s.w[s.me].m_money.countMoney()), (0, 1, money), "{order:?}");
        let info = s.w[s.me].m_pBuildList.iter().find(|it| it.m_templateName[..] == *b"Shack").unwrap();
        assert_eq!(s.w.find::<Object>(info.m_objectID.0 as u32), Some(s.all(1, "Shack")[0]), "{order:?}")
    }
}

/// Computers think otherwise when more than eight have begun, and then until the end. With eight, and by the rules Original, they are the original's.
#[test]
fn nine_are_many_players() {
    for order in GAMES {
        assert!(!among(order, 8).w.ask(isManyPlayers), "{order:?}");
        let mut s = among(order, 9);
        assert_eq!(s.w.ask(isManyPlayers), order.0 != Order::Exact, "{order:?}");
        for player in 3..=9 {
            let player = s.w.the::<PlayerList>().getNthPlayer(player);
            s.w[player].m_isPlayerDead = true
        }
        assert_eq!(s.w.ask(isManyPlayers), order.0 != Order::Exact, "{order:?}: whoever has lost has played")
    }
}

/// What a player has is known without going over all of it, while he builds and trains, loses somebody, and something of his goes over to another one.
#[test]
fn what_he_has_is_known() {
    for order in GAMES {
        let mut s = among(order, 9);
        let (me, soldiers) = (s.me, (0..6).map(|i| s.put("Soldier", 1, 1200.0, 20.0 * i as Real)).collect::<Vec<_>>());
        let squad = s.team("Squad", "Soldier", 4, 2);
        let check = |s: &mut Skirmish, when: &str| {
            s.w.now_nobody(|w| {
                for player in w.the::<PlayerList>().m_players.clone() {
                    let found = Belongings::of(rules(w), Player::objects(w, player).map(|it| (it, &w[it])));
                    let known = belongings(w, player);
                    assert!(known.is_none_or(|known| known.isSame(&found)), "{order:?}, {when}: {known:?} and not {found:?}");
                    Player::countKinds(w, player);
                    assert!(belongings(w, player).unwrap().isSame(&found))
                }
            })
        };
        let live = |s: &mut Skirmish| {
            s.w.now_nobody(|w| {
                let soldier = w[soldiers[0]].m_template;
                belongings(w, me).map_or(0, |his| his.kinds.iter().filter(|kind| kind.template == soldier).map(|kind| kind.live).sum::<i32>())
            })
        };
        check(&mut s, "at the beginning");
        assert_eq!(live(&mut s), 6);
        s.w.now(soldiers[0], |w| Object_kill(w, soldiers[0]));
        check(&mut s, "one has died");
        assert_eq!(live(&mut s), 5);
        let (center, other) = (s.all(1, "Center")[0], s.w[s.w.the::<PlayerList>().getNthPlayer(2)].m_defaultTeam);
        s.w.now(center, |w| Object_setTeam(w, center, other));
        check(&mut s, "his center is somebody else's");
        s.w.now(center, |w| Object_setTeam(w, center, w[me].m_defaultTeam));
        s.w.now(soldiers[1], |w| TheGameLogic_destroyObject(w, soldiers[1]));
        s.wants("Barracks");
        for step in 0..60 * s.w.steps() {
            logic::update(&mut s.w);
            check(&mut s, &format!("step {step}"))
        }
        assert!(s.count("Barracks") > 0 && s.w[squad].m_teamInstances.iter().any(|team| !s.w[*team].m_members.is_empty()), "{order:?}: {}", s.says())
    }
}

/// In most steps a computer finds nothing to do, and has no turn then. Nobody can tell: in each step all is as in the same game in which it has each of its turns, its clocks, its plans and its random numbers too.
#[test]
fn nobody_can_tell_which_turns_a_computer_leaves_out() {
    for (players, level) in [
        (1, GameDifficulty::DIFFICULTY_NORMAL),
        (9, GameDifficulty::DIFFICULTY_HARD),
        (40, GameDifficulty::DIFFICULTY_HARD),
        (9, GameDifficulty::DIFFICULTY_BRUTAL),
    ] {
        let [mut fewer, mut all] = [false, true].map(|isThorough| {
            let mut s = among((FAST, 60), players);
            s.w.isThorough = isThorough;
            (0..=players).for_each(|player| {
                let player = s.w.the::<PlayerList>().getNthPlayer(player);
                s.w[player].m_isSkirmishAI = true
            });
            let (me, ai) = (s.me, s.w[s.me].m_ai.unwrap());
            s.w[ai].m_difficulty = level;
            s.w[me].m_money.m_money = 20000;
            s.put("Warehouse", 0, 1000.0, -300.0);
            s
        });
        let (mut quiet, steps) = (0, 90 * fewer.w.steps());
        for step in 0..steps {
            for s in [&mut fewer, &mut all] {
                match step {
                    300 => s.wants("Plant"),
                    1500 => s.wants("Barracks"),
                    _ => (),
                }
                logic::update(&mut s.w)
            }
            let ofHis = |s: &Skirmish| {
                let ai = &s.w[s.w[s.me].m_ai.unwrap()];
                let clocks = [ai.m_buildDelay, ai.m_structureTimer, ai.m_teamDelay, ai.m_teamTimer, ai.m_bridgeTimer];
                (clocks, ai.m_readyToBuildStructure, ai.m_readyToBuildTeam, ai.m_teamBuildQueue.len(), ai.m_teamReadyQueue.len(), ai.m_skillsetSelector)
            };
            assert_eq!(ofHis(&fewer), ofHis(&all), "{players} players, {level:?}, step {step}");
            assert!(
                logic::seen(&mut fewer.w) == logic::seen(&mut all.w),
                "{players} players, {level:?}, step {step}: {}\n\nand with each turn: {}",
                fewer.says(),
                all.says()
            );
            let me = fewer.me;
            quiet += fewer.w.ask(|w| Player_isQuiet(w, me)) as i32
        }
        println!("{players} players, {level:?}: {quiet} quiet steps of {steps}");
        assert!(fewer.count("Barracks") > 0 && quiet * 3 > steps as i32, "{players} players, {level:?}, {quiet} quiet steps of {steps}: {}", fewer.says())
    }
}

/// Among many soldiers gather at home until there is an army, and then it sets out as a whole, but for those who stay with the base. Who comes later waits for the next one. Among few nobody goes but by a script.
#[test]
fn among_many_an_army_sets_out_together() {
    for (players, areSaid) in [(8, false), (9, false), (9, true)] {
        let mut s = among((FAST, 60), players);
        // Where scripts have said of a team what others think of it a search takes in everybody, his own soldiers too: they are no danger to his base.
        if areSaid {
            let (me, team) = (s.me, s.w[s.w.the::<PlayerList>().getNthPlayer(3)].m_defaultTeam.unwrap());
            s.w.now(me, |w| Player::setTeamRelationship(w, me, team, Relationship::ENEMIES));
        }
        s.put("Center", 2, -1000.0, 0.0);
        let recruit = |s: &mut Skirmish, many: usize| -> Vec<Obj> {
            (0..many).map(|i| s.put("Soldier", 1, 1100.0 + 12.0 * (i % 6) as Real, 150.0 + 12.0 * (i / 6) as Real)).collect()
        };
        let play = |s: &mut Skirmish, seconds: u32| (0..seconds * 60).for_each(|_| logic::update(&mut s.w));
        let gone = |s: &Skirmish, all: &[Obj]| all.iter().filter(|obj| s.w[**obj].getPosition().x < 900.0).count();
        let first = recruit(&mut s, 5);
        play(&mut s, 20);
        assert_eq!(gone(&s, &first), 0, "five are no army");
        let more = recruit(&mut s, 20);
        play(&mut s, 25);
        let all: Vec<Obj> = first.into_iter().chain(more).collect();
        if players == 8 {
            assert_eq!(gone(&s, &all), 0, "few players");
            continue;
        }
        assert!((18..25).contains(&gone(&s, &all)), "{} of 25 are on their way", gone(&s, &all));
        let late = recruit(&mut s, 5);
        play(&mut s, 20);
        assert_eq!(gone(&s, &late), 0, "the next army has to gather first")
    }
}

/// A computer that holds the place of somebody whose line has broken leaves his soldiers where he has put them, also among many: he is mostly back before it begins. And then they do not all march off at once.
#[test]
fn whoever_is_back_at_once_finds_his_army_where_it_was() {
    for players in [8, 9] {
        let mut s = among((FAST, 60), players);
        let me = s.me;
        let his: Vec<Obj> = (0..20).map(|i| s.put("Soldier", 1, 1100.0 + 12.0 * (i % 6) as Real, 150.0 + 12.0 * (i / 6) as Real)).collect();
        let away: Vec<Obj> = (0..4).map(|i| s.put("Soldier", 1, 1000.0 + 12.0 * i as Real, 2000.0)).collect();
        s.put("Center", 2, -1000.0, 0.0);
        for i in 0..25 {
            s.put("Soldier", 2, -1100.0 - 12.0 * (i % 6) as Real, 150.0 + 12.0 * (i / 6) as Real);
        }
        // Until now a person has played here, for some minutes.
        let old = s.w[me].m_ai.take().unwrap();
        s.w.now(me, |w| w.give_back(old));
        s.w[me].m_playerType = PlayerType::PLAYER_HUMAN;
        (0..240 * 60).for_each(|_| logic::update(&mut s.w));
        let places = |s: &Skirmish| his.iter().chain(&away).map(|obj| *s.w[*obj].getPosition()).collect::<Vec<_>>();
        let before = places(&s);
        s.w.now(me, |w| StandInPlayer::install(w, me, GameDifficulty::DIFFICULTY_HARD));
        (0..14 * 60).for_each(|_| logic::update(&mut s.w));
        assert_eq!(places(&s), before, "{players} players: somebody has been sent off");
        (0..30 * 60).for_each(|_| logic::update(&mut s.w));
        let out = his.iter().filter(|obj| s.w[**obj].getPosition().x < 900.0).count();
        assert_eq!(out, 0, "{players} players: an army that is no stronger than the other one has set out at once")
    }
}

/// Among many it turns on whoever goes on striking it, though another one is a little nearer. Among few it stays with the first.
#[test]
fn among_many_it_turns_on_who_strikes_it() {
    for players in [8, 9] {
        let mut s = among((FAST, 60), players);
        let (near, far) = (s.w.the::<PlayerList>().getNthPlayer(2), s.w.the::<PlayerList>().getNthPlayer(3));
        s.put("Center", 2, 0.0, 1000.0);
        s.put("Center", 3, 0.0, -1100.0);
        // Who has nobody is crippled for the original.
        s.put("Soldier", 2, 0.0, 1100.0);
        let striker = s.put("Soldier", 3, 0.0, -1200.0);
        let me = s.me;
        let mine: Vec<Obj> = (0..12).map(|i| s.put("Soldier", 1, 1100.0 + 20.0 * i as Real, 150.0)).collect();
        let play = |s: &mut Skirmish, strikes: bool| {
            for step in 0..20 * 60 {
                for &victim in mine.iter().filter(|_| strikes && step % 60 == 0) {
                    let id = s.w.number(striker);
                    s.w.now(striker, |w| {
                        let mut blow = DamageInfo::default();
                        (blow.in_.m_sourceID, blow.in_.m_amount) = (ObjectID(id as i32), 1.0);
                        Object_attemptDamage(w, victim, &mut blow)
                    })
                }
                logic::update(&mut s.w)
            }
            s.w.now(me, |w| Player::getCurrentEnemy(w, me))
        };
        assert_eq!(play(&mut s, false), Some(near));
        assert_eq!(play(&mut s, true), Some(if players == 9 { far } else { near }), "{players} players")
    }
}

/// A dozer of the computer begins a building wherever the computer wants it. Its worker asks whether there is room, as in the original.
#[test]
fn a_computers_worker_needs_room() {
    for order in [Order::Exact, FAST] {
        let mut it = skirmish((order, 30));
        for (who, begins) in [("Worker", false), ("Dozer", true)] {
            let (builder, plant, next) = (it.put(who, 1, 900.0, 200.0), it.template("Plant"), it.w.nextObjectID());
            it.w.now(builder, |w| BuildAssistant_buildObjectNow(w, builder, plant, &at(1000.0, 0.0), 0.0));
            assert_eq!(it.w.find::<Object>(next).is_some(), begins, "{order:?}: {who}")
        }
    }
}

/// What its scripts want is done, and there is money. Among nine it goes on: a second barracks when the first one is at work, a supply centre where there are supplies, more than one team of a kind. Each is paid for. Among eight, and by
/// the rules Original, it lets the money lie, as in the original.
#[test]
fn among_many_it_grows() {
    for order in GAMES {
        for count in [8, 9] {
            let grows = count == 9 && order.0 == FAST;
            let mut s = among(order, count);
            s.put("Warehouse", 0, 1000.0, -900.0);
            let (me, ai) = (s.me, s.w[s.me].m_ai.unwrap());
            s.w[ai].m_difficulty = GameDifficulty::DIFFICULTY_HARD;
            s.w[me].m_money.m_money = 60000;
            let squad = s.team("Squad", "Soldier", 12, 1);
            s.w[squad].m_teamTemplate.m_productionCondition = "always".into();
            s.w[squad].m_productionScript = None;
            s.until(40 * SECOND, |s| s.count("Plant") == 1);
            s.wants("Barracks");
            s.until(60 * SECOND, |s| s.count("Barracks") == 1);
            (0..180 * s.w.steps()).for_each(|_| logic::update(&mut s.w));
            let has = (s.count("Barracks") > 1, s.count("Depot") > 0, s.w[squad].m_teamInstances.len() > 1);
            assert_eq!(has, (grows, grows, grows), "{order:?}, {count}: {}", s.says());
            let things: i32 = s.w.ask(|w| Player::objects(w, me).map(|it| i32::from(Object::getTemplate(w, it).m_buildCost)).sum());
            // What it began with, the truck that comes with a depot, and what trucks have fetched
            let (has, box_) = (s.w[me].m_money.countMoney() as i32 + things, s.w.rules::<Rules>().TheGlobalData.m_baseValuePerSupplyBox);
            let most = 60000 + 2000 + 1000 + 600 * s.count("Depot") as i32 + 40 * box_;
            assert!(has <= most, "{order:?}, {count}: nothing comes from nowhere: {has} of {most}")
        }
    }
}

/// The scripts of the original sell all that a computer has when it is down to 2,000 dollars without a finished supply center. Among many up to one in three of the Air Force General's were out so in their second minute: barracks and dozers had
/// been bought before the center stood. With more money than a small war begins with nobody has to wait.
#[test]
fn among_many_the_first_supply_center_comes_before_all_else() {
    for (money, waits) in [(10000, true), (60000, false)] {
        let mut s = among((FAST, 60), 9);
        let (me, ai) = (s.me, s.w[s.me].m_ai.unwrap());
        s.w[ai].m_difficulty = GameDifficulty::DIFFICULTY_HARD;
        s.w[me].m_money.m_money = money;
        s.until(40 * SECOND, |s| s.count("Plant") == 1);
        s.wants("Barracks");
        s.until(60 * SECOND, |s| s.count("Barracks") == 1);
        (0..30 * 60).for_each(|_| logic::update(&mut s.w));
        let bought = |s: &mut Skirmish| s.w.ask(|w| Player::objects(w, me).filter(|it| !Object::isKindOf(w, *it, KindOfType::KINDOF_COMMANDCENTER)).count());
        // The dozer that it began with, two plants of its list, and the barracks
        assert_eq!(bought(&mut s) <= 4, waits, "${money}: {}", s.says());
        s.put("Depot", 1, 1000.0, -600.0);
        let before = bought(&mut s);
        (0..60 * 60).for_each(|_| logic::update(&mut s.w));
        assert!(bought(&mut s) > before, "${money}, when it stands: {}", s.says())
    }
}

/// Whoever has money and no factory builds that, before he takes more land that nobody could defend. And where next to nothing is left to fetch he builds no supply centre at all.
#[test]
fn among_many_a_factory_comes_before_land() {
    for (boxes, depots) in [(40, 1), (10, 0)] {
        let mut s = among((FAST, 60), 9);
        for x in [0.0, 1000.0, 2000.0] {
            let warehouse = s.put("Warehouse", 0, x, -900.0);
            s.w.now_nobody(|w| {
                let dock = economy::SupplyWarehouseDockUpdate::of(w, warehouse).unwrap();
                w[dock].m_boxesStored = boxes
            })
        }
        let (me, ai) = (s.me, s.w[s.me].m_ai.unwrap());
        s.w[ai].m_difficulty = GameDifficulty::DIFFICULTY_HARD;
        s.w[me].m_money.m_money = 60000;
        s.until(120 * SECOND, |s| s.count("Barracks") > 0);
        assert_eq!(s.count("Depot"), 0, "{}", s.says());
        (0..180 * s.w.steps()).for_each(|_| logic::update(&mut s.w));
        assert_eq!(s.count("Depot").min(1), depots, "{boxes} boxes: {}", s.says())
    }
}

/// Among many everybody who is not too far away turns on a giant, though others are nearer. Among few the nearest is the enemy, whoever grows.
#[test]
fn among_many_all_turn_on_a_giant() {
    for players in [8, 9] {
        let mut s = among((FAST, 60), players);
        let (near, giant) = (s.w.the::<PlayerList>().getNthPlayer(2), s.w.the::<PlayerList>().getNthPlayer(3));
        s.put("Center", 2, 0.0, 1000.0);
        s.put("Soldier", 2, 0.0, 1100.0);
        for i in 0..12 {
            s.put("Center", 3, -1000.0 - 60.0 * (i % 4) as Real, -1000.0 - 60.0 * (i / 4) as Real);
        }
        s.put("Soldier", 3, -900.0, -900.0);
        (0..12 * 60).for_each(|_| logic::update(&mut s.w));
        let me = s.me;
        assert_eq!(s.w.now(me, |w| Player::getCurrentEnemy(w, me)), Some(if players == 9 { giant } else { near }), "{players} players")
    }
}

/// Supplies beside the base of a third player are his: among many a computer passes over them and over those where enemies stand, and looks at the next ones. Among few it takes the nearest, as in the original, and waits for ever if nobody
/// can build there.
#[test]
fn among_many_it_looks_for_supplies_that_are_nobodys() {
    for order in GAMES {
        for count in [8, 9] {
            let mut s = among(order, count);
            s.put("Center", 2, 0.0, 0.0);
            s.put("Center", 3, 1000.0, -1500.0);
            let (his, free) = (s.put("Warehouse", 0, 1000.0, -900.0), s.put("Warehouse", 0, 2400.0, 0.0));
            let ai = s.w[s.me].m_ai.unwrap();
            let find = |s: &mut Skirmish| s.w.now(s.me, |w| AIPlayer::findSupplyCenter(w, ai, 4000));
            let isMany = count == 9 && order.0 == FAST;
            assert_eq!(find(&mut s), Some(if isMany { free } else { his }), "{order:?}, {count}");
            s.put("Soldier", 2, 2400.0, 60.0);
            logic::update(&mut s.w);
            assert_eq!(find(&mut s), if isMany { None } else { Some(his) }, "{order:?}, {count}: an enemy stands there")
        }
    }
}

/// Whoever has more money than he needs makes a squad that his scripts do not ask for, as long as a barracks does nothing. Among eight, and who is poor, makes none.
#[test]
fn among_many_money_becomes_an_army() {
    for (count, money, grows) in [(9, 60000, true), (9, 6000, false), (8, 60000, false)] {
        let mut s = among((FAST, 60), count);
        let (me, ai) = (s.me, s.w[s.me].m_ai.unwrap());
        s.w[ai].m_difficulty = GameDifficulty::DIFFICULTY_HARD;
        s.until(40 * SECOND, |s| s.count("Plant") == 1);
        s.wants("Barracks");
        s.until(60 * SECOND, |s| s.count("Barracks") == 1);
        let squad = s.team("Squad", "Soldier", 2, 9);
        s.w[squad].m_teamTemplate.m_productionCondition = "never".into();
        s.w[me].m_money.m_money = money;
        (0..60 * s.w.steps()).for_each(|_| logic::update(&mut s.w));
        assert_eq!(s.count("Soldier") > 0, grows, "{count} players, {money}")
    }
}

/// Where nobody was beaten for hours the money of the strongest made armies of thousands, until no machine could play them any more. On a full map it trains what its scripts want and no more.
#[test]
fn among_many_money_makes_no_army_larger_on_a_full_map() {
    for (others, grows) in [(1000, true), (6100, false)] {
        let mut s = among((FAST, 30), 9);
        let (me, ai) = (s.me, s.w[s.me].m_ai.unwrap());
        s.w[ai].m_difficulty = GameDifficulty::DIFFICULTY_HARD;
        s.until(40 * SECOND, |s| s.count("Plant") == 1);
        s.wants("Barracks");
        s.until(60 * SECOND, |s| s.count("Barracks") == 1);
        let squad = s.team("Squad", "Soldier", 2, 9);
        s.w[squad].m_teamTemplate.m_productionCondition = "never".into();
        for i in 0..others {
            s.put("Soldier", 2, -1400.0 + 12.0 * (i % 90) as Real, -1400.0 + 12.0 * (i / 90) as Real);
        }
        s.w[me].m_money.m_money = 60000;
        let hasGrown = (0..20 * s.w.steps()).any(|_| {
            logic::update(&mut s.w);
            s.w[ai].m_teamBuildQueue.iter().any(|queued| queued.m_team.is_some_and(|team| s.w[team].m_proto == squad))
        });
        assert_eq!(hasGrown, grows, "{others} of somebody else")
    }
}

/// One with 800,000 dollars asked each of his factories for each unit of each team, again for each new team, and the match stood still for a second.
#[test]
fn among_many_a_decision_asks_once_for_each_unit() {
    let asks = [1, 40].map(|kinds| {
        let mut s = among((FAST, 30), 9);
        let (me, ai) = (s.me, s.w[s.me].m_ai.unwrap());
        s.w[ai].m_difficulty = GameDifficulty::DIFFICULTY_HARD;
        s.until(40 * SECOND, |s| s.count("Plant") == 1);
        s.wants("Barracks");
        s.until(60 * SECOND, |s| s.count("Barracks") == 1);
        for i in 0..kinds {
            s.team(&format!("Squad{i}"), "Soldier", 2, 9);
        }
        s.w[me].m_money.m_money = 800_000;
        s.w.watch_it(true);
        (0..30 * s.w.steps()).for_each(|_| logic::update(&mut s.w));
        s.w.watch.as_ref().unwrap().sites.get("factoryFor").map_or(0, |it| it.count)
    });
    assert!(asks[0] > 0 && asks[1] < 3 * asks[0], "{asks:?} for 1 kind of team and for 40")
}

/// Two who are strong besieged each other for half an hour: each new army went for somebody else, or waited at home because enough were out. Now those who are out and too weak get help first.
#[test]
fn among_many_help_goes_where_an_army_is_too_weak() {
    for guards in [0, 25] {
        let mut s = among((FAST, 60), 9);
        s.put("Center", 2, -1000.0, 0.0);
        let put = |s: &mut Skirmish, player: u8, x: Real| {
            for i in 0..25 {
                s.put("Soldier", player, x + 12.0 * (i % 6) as Real, 150.0 + 12.0 * (i / 6) as Real);
            }
        };
        let play = |s: &mut Skirmish, seconds: u32| (0..seconds * 60).for_each(|_| logic::update(&mut s.w));
        put(&mut s, 1, 1100.0);
        play(&mut s, 15);
        if guards > 0 {
            put(&mut s, 2, -1100.0)
        }
        put(&mut s, 1, 1100.0);
        play(&mut s, 15);
        let ai = s.w.down::<AIPlayer, AISkirmishPlayer>(s.w[s.me].m_ai.unwrap()).unwrap();
        let whom: Vec<u8> = s.w[ai].m_war.m_armies.iter().map(|army| army.m_whom).collect();
        assert_eq!(whom, if guards > 0 { vec![2, 2] } else { vec![2] }, "{guards} guards")
    }
}

/// Its scripts send each team of planes once. What they had forgotten stood at home for the rest of the war, in the end half of all that somebody had.
#[test]
fn among_many_idle_planes_fly() {
    for (players, many, fly) in [(9, 12, true), (9, 8, false), (8, 12, false)] {
        let mut s = among((FAST, 60), players);
        s.put("Center", 2, -1000.0, 0.0);
        let planes: Vec<Obj> = (0..many).map(|i| s.put("Plane", 1, 1100.0 + 15.0 * i as Real, 200.0)).collect();
        (0..15 * 60).for_each(|_| logic::update(&mut s.w));
        let gone = planes.iter().filter(|obj| s.w[**obj].getPosition().x < 1000.0).count();
        assert_eq!(gone > 0, fly, "{players} players, {many} planes: {gone} are on their way")
    }
}

/// What pays is known by its modules, in dollars a minute, and not by its name: a market by what it puts down, a zone by what lies in the crates that are brought, a house by who sits in it.
#[test]
fn what_pays_is_known_by_its_modules() {
    for order in GAMES {
        let mut s = among(order, 2);
        let worth = |s: &mut Skirmish, it: Obj| s.w.ask(|w| worthOf(w, it));
        for (name, dollars) in [("Market", 600.0), ("Zone", 750.0), ("Clicker", 150.0), ("House", 0.0), ("Barracks", 0.0), ("Warehouse", 0.0), ("Soldier", 0.0)]
        {
            let it = s.put(name, 1, 1000.0, -300.0);
            assert_eq!(worth(&mut s, it), dollars, "{order:?}: {name}")
        }
        let (house, clicker) = (s.put("House", 1, 1000.0, -600.0), s.put("Clicker", 1, 1000.0, -560.0));
        s.w.now(clicker, |w| ContainModuleInterface::addToContain(w, w[house].m_contain.unwrap(), clicker));
        assert_eq!(worth(&mut s, house), 150.0, "{order:?}: he sits in it")
    }
}

/// Whoever has one building left somewhere, and nobody knows where, is found: squads go through the map, those pieces first that nobody has seen for longest. A computer does not look through the fog.
#[test]
fn among_many_squads_search_the_map() {
    for players in [8, 9] {
        let mut s = inTheDark((FAST, 30), players, [&[], &[]]);
        let (me, last) = (s.me, s.put("Plant", 2, -700.0, 500.0));
        let soldiers: Vec<Obj> = (0..30).map(|i| s.put("Soldier", 1, 1100.0 + 12.0 * i as Real, 150.0)).collect();
        let isFound = |s: &mut Skirmish| s.w.ask(|w| knows(w, me, last));
        assert!(!isFound(&mut s));
        let found = (0..700).find(|_| {
            (0..s.w.steps()).for_each(|_| logic::update(&mut s.w));
            isFound(&mut s)
        });
        assert_eq!(found.is_some(), players == 9, "{players} players: after {found:?} s");
        if players == 9 {
            let ways: std::collections::BTreeSet<i32> = soldiers.iter().map(|obj| (s.w[*obj].getPosition().y / 400.0) as i32).collect();
            assert!(ways.len() > 1, "all of them go the same way")
        }
    }
}

/// Among many it goes on building what makes money without supplies, for as long as one more pays for itself before it is likely to fall: each apart from the others, and with a gun in reach that hits planes. Among few, and by the rules
/// Original, it builds none that its scripts do not want. And where everything falls it builds none either.
#[test]
fn among_many_it_earns_without_supplies() {
    for (order, count, falls) in [(GAMES[0], 9, 0.0), (GAMES[2], 8, 0.0), (GAMES[1], 9, 0.0), (GAMES[2], 9, 0.0), (GAMES[2], 9, 1000.0)] {
        let mut s = amongWith(order, count, [&["Market", "Flak"], &[]]);
        let (me, ai) = (s.me, s.w[s.me].m_ai.unwrap());
        s.w[ai].m_difficulty = GameDifficulty::DIFFICULTY_HARD;
        s.until(40 * SECOND, |s| s.count("Plant") == 1);
        s.wants("Barracks");
        s.until(60 * SECOND, |s| s.count("Barracks") == 1);
        s.w[me].m_money.m_money = 8000;
        for _ in 0..12 * 60 {
            s.w[ai].m_income.m_fell += falls;
            (0..s.w.steps()).for_each(|_| logic::update(&mut s.w))
        }
        let markets: Vec<Coord3D> = s.all(1, "Market").into_iter().map(|it| *s.w[it].getPosition()).collect();
        let grows = count == 9 && order.0 == FAST && falls == 0.0;
        assert_eq!(markets.len() > 4, grows, "{order:?}, {count}, {falls}: {} markets: {}", markets.len(), s.says());
        assert!(grows || markets.is_empty(), "{order:?}, {count}, {falls}");
        let guns: Vec<Coord3D> = s.all(1, "Flak").into_iter().map(|it| *s.w[it].getPosition()).collect();
        let bare = markets.iter().filter(|market| !guns.iter().any(|gun| (**market - *gun).length() < 250.0)).count();
        assert!(bare <= 2, "{order:?}: {bare} of {} without a gun", markets.len());
        let close = |at: &Coord3D| markets.iter().filter(|other| (**other - *at).length() < 150.0).count() - 1;
        let crowded = markets.iter().filter(|at| close(at) > 1).count();
        assert!(crowded * 3 <= markets.len(), "{order:?}: {crowded} of {} stand where one bomb takes three", markets.len())
    }
}

/// Hundreds of hackers in line once kept a barracks from training soldiers. Now they have one for themselves, each pays for himself, and they sit together by nine, or in a house, and work.
#[test]
fn among_many_hackers_have_a_barracks_of_their_own() {
    for order in [GAMES[1], GAMES[2]] {
        let mut s = amongWith(order, 9, [&["House"], &["Clicker"]]);
        let (me, ai) = (s.me, s.w[s.me].m_ai.unwrap());
        s.w[ai].m_difficulty = GameDifficulty::DIFFICULTY_HARD;
        s.until(40 * SECOND, |s| s.count("Plant") == 1);
        s.wants("Barracks");
        s.until(60 * SECOND, |s| s.count("Barracks") == 1);
        s.w[me].m_money.m_money = 20000;
        let squad = s.team("Squad", "Soldier", 2, 20);
        s.w[squad].m_teamTemplate.m_productionCondition = "always".into();
        s.w[squad].m_productionScript = None;
        for _ in 0..10 * 60 {
            s.w[me].m_money.m_money = s.w[me].m_money.m_money.max(5000);
            (0..s.w.steps()).for_each(|_| logic::update(&mut s.w));
            let schools = s.w[ai].m_income.m_schools.clone();
            let hasSettled = !schools.is_empty() && s.w.frame > 5 * 60 * s.w.steps();
            for barracks in s.all(1, "Barracks").into_iter().filter(|_| hasSettled) {
                let (isSchool, what) = s.w.ask(|w| {
                    let production = economy::ProductionUpdate::of(w, barracks).unwrap();
                    (schools.contains(&w.getID(barracks)), w[production].m_productionQueue.first().map(|entry| entry.m_objectToProduce))
                });
                assert!(what.is_none_or(|what| (what == s.template("Clicker")) == isSchool), "{order:?}: the wrong one is trained")
            }
        }
        let (clickers, soldiers) = (s.all(1, "Clicker"), s.count("Soldier"));
        assert!(clickers.len() > 12 && soldiers > 12, "{order:?}: {} hackers, {soldiers} soldiers: {}", clickers.len(), s.says());
        let isAtWork = |it: &&Obj| s.w.down::<_, powers::HackInternetAIUpdate>(s.w[**it].m_ai.unwrap()).is_some_and(|ai| s.w[ai].isHackingPackingOrUnpacking());
        let work = clickers.iter().filter(isAtWork).count();
        assert!(work * 10 >= clickers.len() * 8, "{order:?}: {work} of {} work, the others are on their way", clickers.len());
        assert!(s.w[ai].m_income.m_camps.iter().all(|camp| camp.m_hackers.len() <= 9), "{order:?}")
    }
}

/// What the map has and what pays is taken by a soldier who can do that, if it lies nearer to this base than to others, and taken back. Nobody is sent where enemies stand.
#[test]
fn among_many_it_takes_what_pays() {
    for (count, guards) in [(8, 0), (9, 0), (9, 2)] {
        let mut s = among((FAST, 60), count);
        let (near, far) = (s.put("Well", 0, 1000.0, -700.0), s.put("Well", 0, -900.0, 0.0));
        s.put("Center", 2, -1000.0, 0.0);
        for i in 0..guards {
            s.put("Soldier", 2, 1000.0 + 20.0 * i as Real, -760.0);
        }
        for i in 0..3 {
            s.put("Taker", 1, 1100.0 + 20.0 * i as Real, 100.0);
        }
        let owner = |s: &mut Skirmish, it: Obj| s.w.ask(|w| Object::getControllingPlayer(w, it).map(|player| w[player].m_playerIndex));
        let play = |s: &mut Skirmish| (0..120 * 60).for_each(|_| logic::update(&mut s.w));
        play(&mut s);
        let takes = count == 9 && guards == 0;
        assert_eq!((owner(&mut s, near) == Some(1), owner(&mut s, far) == Some(1)), (takes, false), "{count} players, {guards} guards: {}", s.says());
        if takes {
            let team = s.w[s.w.the::<PlayerList>().getNthPlayer(2)].m_defaultTeam;
            s.w.now_nobody(|w| Object_setTeam(w, near, team));
            play(&mut s);
            assert_eq!(owner(&mut s, near), Some(1), "it is taken back")
        }
    }
}

/// A match begins with a map that everybody knows, and only the fog lies on it. That is not to have been there: an army goes to where somebody has begun, and only when nothing is there do squads look for him.
#[test]
fn among_many_an_army_goes_to_where_somebody_has_begun() {
    let mut s = inTheDark((FAST, 30), 9, [&[], &[]]);
    let me = s.me;
    let m_location = at(-1500.0, 0.0);
    let start = ground::Waypoint {
        m_id: 1,
        m_name: "Player_1_Start".into(),
        m_location,
        m_links: Vec::new(),
        m_pathLabels: Default::default(),
        m_biDirectional: false,
    };
    s.w.the_mut::<ground::TerrainLogic>().m_waypoints.0.push(start);
    // The first look around comes after these two seconds.
    s.w.now_nobody(|w| PartitionManager_doShroudReveal(w, &m_location, 300.0, 1 << 1));
    (0..30).for_each(|_| logic::update(&mut s.w));
    s.w.now_nobody(|w| PartitionManager_undoShroudReveal(w, &m_location, 300.0, 1 << 1));
    (0..30).for_each(|_| logic::update(&mut s.w));
    s.put("Plant", 2, 3000.0, 3000.0);
    for i in 0..30 {
        s.put("Soldier", 1, 1100.0 + 12.0 * (i % 6) as Real, 150.0 + 12.0 * (i / 6) as Real);
    }
    let war = |s: &mut Skirmish| {
        s.w.ask(|w| {
            let war = &w[skirmishAI(w, me).unwrap()].m_war;
            (war.m_armies.iter().map(|army| army.m_goal.x).collect::<Vec<_>>(), war.m_search.len())
        })
    };
    (0..20 * 30).for_each(|_| logic::update(&mut s.w));
    assert_eq!(war(&mut s), (vec![-1500.0], 0));
    (0..100 * 30).for_each(|_| logic::update(&mut s.w));
    let (armies, squads) = war(&mut s);
    assert!(armies.is_empty() && squads > 1, "{armies:?}, {squads}")
}

/// Of what comes next only the first is ever tried. One for which there is no room once kept a computer with 60,000 dollars from building anything else for a quarter of an hour.
#[test]
fn among_many_a_place_where_nobody_can_build_holds_up_nothing() {
    for count in [8, 9] {
        let mut s = amongWith((FAST, 60), count, [&["Market"], &[]]);
        let (me, ai) = (s.me, s.w[s.me].m_ai.unwrap());
        s.w[ai].m_difficulty = GameDifficulty::DIFFICULTY_HARD;
        s.until(40 * SECOND, |s| s.count("Plant") == 1);
        s.wants("Barracks");
        s.until(60 * SECOND, |s| s.count("Barracks") == 1);
        // An enemy's building stands there for ever, and nothing of his that could shoot.
        s.put("Shack", 2, 1000.0, -400.0);
        s.w[me].m_money.m_money = 20000;
        let (name, at) = (AsciiString::from("Barracks"), at(1000.0, -400.0));
        s.w.now(me, |w| AIPlayer::addToPriorityBuildList(w, ai, &name, &at, 0.0));
        let isNext = |s: &Skirmish| s.w[me].m_pBuildList.iter().any(|info| info.m_location == at && info.m_priorityBuild);
        assert!(isNext(&s));
        (0..4 * 60 * s.w.steps()).for_each(|_| logic::update(&mut s.w));
        assert_eq!(isNext(&s), count == 8, "{count} players: {}", s.says());
        // In a war of three hours 7,300 such places stood in the list of one, and each was looked at every two seconds.
        assert_eq!(s.w[me].m_pBuildList.iter().any(|info| info.m_location == at), count == 8, "{count} players")
    }
}

/// A supply centre that enemies hold needs a guard, and there is no safe place for one. That once ended each decision, and a computer with 400,000 dollars never built a superweapon.
#[test]
fn among_many_what_has_no_room_holds_up_nothing() {
    let mut s = amongWith((FAST, 60), 9, [&["Silo"], &[]]);
    let (me, ai) = (s.me, s.w[s.me].m_ai.unwrap());
    s.w[ai].m_difficulty = GameDifficulty::DIFFICULTY_HARD;
    s.put("Warehouse", 0, 1000.0, -900.0);
    s.put("Depot", 1, 1000.0, -800.0);
    for (x, y) in [(1.0, 0.0), (0.7, 0.7), (0.0, 1.0), (-0.7, 0.7), (-1.0, 0.0), (-0.7, -0.7), (0.0, -1.0), (0.7, -0.7)] {
        s.put("Soldier", 2, 1000.0 + 250.0 * x, -800.0 + 250.0 * y);
    }
    s.until(40 * SECOND, |s| s.count("Plant") == 1);
    s.wants("Barracks");
    s.until(60 * SECOND, |s| s.count("Barracks") == 1);
    s.w[me].m_money.m_money = 9000;
    s.until(180 * SECOND, |s| s.count("Silo") > 0);
}

/// The first gatherer comes with the supply centre. When he was there before the order that waits for him, it waited for ever, and no other one was ordered.
#[test]
fn among_many_an_order_for_who_has_come_is_forgotten() {
    for count in [8, 9] {
        let mut s = among((FAST, 60), count);
        let (me, ai) = (s.me, s.w[s.me].m_ai.unwrap());
        s.w[ai].m_difficulty = GameDifficulty::DIFFICULTY_HARD;
        s.put("Warehouse", 0, 1000.0, -900.0);
        s.until(40 * SECOND, |s| s.count("Plant") == 1);
        let depot = s.put("Depot", 1, 1000.0, -800.0);
        let truck = s.template("Truck");
        s.until(10 * SECOND, |s| s.count("Truck") == 1);
        s.w.now(me, |w| {
            let (place, id) = (*w[depot].getPosition(), w.getID(depot));
            AIPlayer::addToPriorityBuildList(w, ai, &"Depot".into(), &place, 0.0);
            let player = w[ai].m_player;
            let info = &mut w[player].m_pBuildList[0];
            (info.m_objectID, info.m_isSupplyBuilding, info.m_desiredGatherers) = (id, true, 4);
            AIPlayer::queueOne(w, ai, WorkOrder { m_thing: truck, m_required: true, m_isResourceGatherer: true, m_factoryID: id, ..Default::default() })
        });
        let before = s.count("Truck");
        (0..90 * s.w.steps()).for_each(|_| logic::update(&mut s.w));
        assert_eq!(s.count("Truck") > before + 1, count == 9, "{count} players, {} trucks: {}", s.count("Truck"), s.says())
    }
}

/// Factories without work, docks and drop zones doze, and nobody can tell: in each step all is as in the same game in which everybody has each of his turns.
#[test]
fn nobody_can_tell_who_of_its_base_dozes() {
    for steps in [30, 60] {
        let [mut asleep, mut awake] = [false, true].map(|isThorough| {
            let mut it = skirmish((FAST, steps));
            it.w.isThorough = isThorough;
            it.w.watch_it(true);
            let me = it.me;
            it.w[me].m_money.m_money = 50000;
            it.put("Warehouse", 0, 1000.0, -300.0);
            it.put("Zone", 1, 700.0, 300.0);
            it
        });
        for step in 0..240 * steps {
            for it in [&mut asleep, &mut awake] {
                match step / steps {
                    5 if step % steps == 0 => it.wants("Plant"),
                    25 if step % steps == 0 => it.wants("Barracks"),
                    60 if step % steps == 0 => {
                        let me = it.me;
                        it.w.now(me, |w| Player::buildBySupplies(w, me, 1000, &"Depot".into()))
                    }
                    _ => (),
                }
                logic::update(&mut it.w)
            }
            assert!(
                logic::seen(&mut asleep.w) == logic::seen(&mut awake.w),
                "{steps} steps a second, step {step}: {}\n\nand where nobody dozes: {}",
                asleep.says(),
                awake.says()
            )
        }
        for name in ["Barracks", "Depot", "Zone"] {
            assert!(!asleep.all(1, name).is_empty(), "no {name}: {}", asleep.says())
        }
        for module in ["ProductionUpdate", "OCLUpdate", "SupplyCenterDockUpdate"] {
            let [fewer, all] = [&asleep, &awake].map(|it| it.w.watch.as_ref().unwrap().turns.get(module).map_or(0, |it| it.count));
            println!("{module}: {fewer} turns of {all}");
            assert!(all > 0 && fewer * 2 < all, "{module}: {fewer} turns of {all}")
        }
    }
}

/// Who has lost the building that makes his dozers puts up another one while he still has a dozer. Two of ten large wars had a computer that had not, and that could build nothing any more for the rest of it, with half a million in hand.
#[test]
fn among_many_who_makes_dozers_is_built_again() {
    for count in [8, 9] {
        let mut s = amongWith((FAST, 60), count, [&["Center"], &[]]);
        let (me, ai) = (s.me, s.w[s.me].m_ai.unwrap());
        s.w[ai].m_difficulty = GameDifficulty::DIFFICULTY_HARD;
        s.until(40 * SECOND, |s| s.count("Plant") == 1);
        s.wants("Barracks");
        s.until(60 * SECOND, |s| s.count("Barracks") == 1);
        for center in s.all(1, "Center") {
            s.w.now_nobody(|w| TheGameLogic_destroyObject(w, center))
        }
        s.w[me].m_money.m_money = 20000;
        (0..120 * s.w.steps()).for_each(|_| logic::update(&mut s.w));
        assert_eq!(s.count("Center") > 0, count == 9, "{count} players: {}", s.says())
    }
}

/// Brutal has its base as soon with few steps a second as with many. In macro mode it has its first turn in the first step of all, and a dozer who was told something in that step never did it: he stood there, had his task, and nobody else took it.
#[test]
fn brutal_builds_its_base_at_every_number_of_steps() {
    let built = [60, 30, 15, 5].map(|steps| {
        let mut s = skirmish((FAST, steps));
        // As a game begins
        s.w.frame = 0;
        let ai = s.w[s.me].m_ai.unwrap();
        s.w[ai].m_difficulty = GameDifficulty::DIFFICULTY_BRUTAL;
        (0..120 * steps).for_each(|_| logic::update(&mut s.w));
        ["Plant", "Barracks", "Depot"].map(|name| s.count(name))
    });
    assert!(built[0][0] > 0 && built.iter().all(|it| *it == built[0]), "with 60, 30, 15 and 5 steps: {built:?}")
}
/// Among many each neighbour goes for the weakest of his, and Hard has guns in its first minute. Brutal had none before the sixth: nearly all of them fell between minute 6 and 12.
#[test]
fn among_many_brutal_has_guns_early() {
    for count in [8, 9] {
        let mut s = among((FAST, 30), count);
        let (me, ai) = (s.me, s.w[s.me].m_ai.unwrap());
        s.w[ai].m_difficulty = GameDifficulty::DIFFICULTY_BRUTAL;
        s.w[me].m_money.m_money = 20000;
        (0..150 * 30).for_each(|_| logic::update(&mut s.w));
        let guns = s.count("Flak") + s.count("Tower");
        assert_eq!(guns >= 2, count == 9, "{count} players, {guns} guns: {}", s.says())
    }
}
/// Among many Brutal buys what earns without supplies, and first what has to stand before it: once, and not again and again while it is being built.
#[test]
fn among_many_brutal_buys_what_earns_and_what_it_needs() {
    let mut s = amongWith((FAST, 30), 9, [&["Zone"], &[]]);
    let (me, ai) = (s.me, s.w[s.me].m_ai.unwrap());
    s.w[ai].m_difficulty = GameDifficulty::DIFFICULTY_BRUTAL;
    for _ in 0..450 {
        s.w[me].m_money.m_money = 9000;
        (0..30).for_each(|_| logic::update(&mut s.w))
    }
    assert!(s.count("Zone") >= 2 && s.count("Shack") == 1, "{} zones, {} shacks: {}", s.count("Zone"), s.count("Shack"), s.says())
}
/// The houses out of which soldiers shoot stood empty: nobody was trained for them, and the first one that was full was taken for one with room, so that nobody ever went into the next.
#[test]
fn among_many_brutal_has_somebody_in_each_of_its_houses() {
    let mut s = amongWith((FAST, 30), 9, [&[], &["Marksman", "Plane"]]);
    let (me, ai) = (s.me, s.w[s.me].m_ai.unwrap());
    s.w[ai].m_difficulty = GameDifficulty::DIFFICULTY_BRUTAL;
    for (name, x, y) in [("Plant", 1100.0, 100.0), ("Barracks", 1100.0, 200.0), ("Nest", 900.0, 100.0), ("Nest", 900.0, 0.0), ("Nest", 900.0, -100.0)] {
        s.put(name, 1, x, y);
    }
    for _ in 0..200 {
        s.w[me].m_money.m_money = 3000;
        (0..30).for_each(|_| logic::update(&mut s.w))
    }
    let nests = s.all(1, "Nest");
    let inside: Vec<u32> = s.w.ask(|w| nests.iter().map(|it| ContainModuleInterface::getContainCount(w, w[*it].m_contain.unwrap())).collect());
    assert_eq!(inside, [2, 2, 2], "{}", s.says())
}
/// Who has lost the building that makes those who build, and has one of them left, puts it up again before all else, also when it is poor: later it never could.
#[test]
fn among_many_brutal_builds_first_what_makes_those_who_build() {
    let mut s = amongWith((FAST, 30), 9, [&["Center"], &[]]);
    let (me, ai) = (s.me, s.w[s.me].m_ai.unwrap());
    s.w[ai].m_difficulty = GameDifficulty::DIFFICULTY_BRUTAL;
    (0..90 * 30).for_each(|_| logic::update(&mut s.w));
    for center in s.all(1, "Center") {
        s.w.now_nobody(|w| TheGameLogic_destroyObject(w, center))
    }
    s.w[me].m_money.m_money = 2100;
    (0..60 * 30).for_each(|_| logic::update(&mut s.w));
    assert!(s.count("Center") > 0, "{}", s.says())
}
/// After a time the other levels set out whatever he has. Brutal has no money from nowhere that makes good what falls then, and waits until it is the stronger one.
#[test]
fn among_many_brutal_does_not_set_out_by_the_clock() {
    for (level, goes) in [(GameDifficulty::DIFFICULTY_HARD, true), (GameDifficulty::DIFFICULTY_BRUTAL, false)] {
        let mut s = among((FAST, 30), 9);
        let (me, ai) = (s.me, s.w[s.me].m_ai.unwrap());
        s.w[ai].m_difficulty = level;
        s.put("Center", 2, -1000.0, 0.0);
        for i in 0..30 {
            s.put("Soldier", 2, -1100.0 - 12.0 * (i % 6) as Real, 150.0 + 12.0 * (i / 6) as Real);
        }
        let mine: Vec<Obj> = (0..25).map(|i| s.put("Soldier", 1, 1100.0 + 12.0 * (i % 6) as Real, 150.0 + 12.0 * (i / 6) as Real)).collect();
        for _ in 0..330 {
            s.w[me].m_money.m_money = 0;
            (0..30).for_each(|_| logic::update(&mut s.w))
        }
        // They have no weapons, so all of them live.
        let gone = mine.iter().filter(|obj| s.w[**obj].getPosition().x < 900.0).count();
        assert_eq!(gone > 12, goes, "{level:?}: {gone} of 25 have gone")
    }
}
/// Where soldiers are trained all the time the barracks always has work, and whoever could take a well was trained only in one without: once its first ones had fallen Brutal took no well any more.
#[test]
fn brutal_trains_somebody_for_a_well_while_its_barracks_has_work() {
    let mut s = amongWith((FAST, 30), 2, [&[], &["Plane", "Taker"]]);
    let (me, ai) = (s.me, s.w[s.me].m_ai.unwrap());
    s.w[ai].m_difficulty = GameDifficulty::DIFFICULTY_BRUTAL;
    s.put("Well", 0, 1000.0, -700.0);
    for (name, y) in [("Plant", 100.0), ("Plant", -100.0), ("Barracks", 200.0), ("Depot", -200.0)] {
        s.put(name, 1, 1100.0, y);
    }
    s.put("Truck", 1, 1150.0, 0.0);
    let play = |s: &mut Skirmish, seconds: i32| {
        for _ in 0..seconds {
            s.w[me].m_money.m_money = 20000;
            (0..30).for_each(|_| logic::update(&mut s.w))
        }
    };
    play(&mut s, 120);
    assert!(s.count("Plane") > 1, "it trains soldiers all the time: {}", s.says());
    for taker in s.all(1, "Taker") {
        s.w.now_nobody(|w| TheGameLogic_destroyObject(w, taker))
    }
    play(&mut s, 30);
    assert!(s.count("Taker") > 0, "{}", s.says())
}
