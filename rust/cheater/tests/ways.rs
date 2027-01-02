//! Ways around the pro rules (docs/pro-rules.md), each tried by an order that somebody has written himself, in a world whose things are made up here. Each test first does it without the rules, so that it is known to be a way.

#![allow(clippy::unwrap_used)]

#[path = "../../logic/tests/field/mod.rs"]
mod field;

use economy::ProductionUpdate;
use enums::*;
use field::*;
use math::basetype::Coord3D;
use object::*;
use orders::{Argument, Message};
use players::*;
use world::{Idx, Order};

type Type = GameMessage_Type;

/// A structure, a unit, a power with what one sees of it, a button
fn house(name: &str, kinds: &str, modules: &str) -> String {
    thing(name, &format!("STRUCTURE IMMOBILE SELECTABLE {kinds}"), 20, modules)
}
fn thing(name: &str, kinds: &str, size: u32, modules: &str) -> String {
    format!(
        "Object {name}\n Side = Any\n KindOf = {kinds}\n BuildCost = 100\n BuildTime = 1\n TransportSlotCount = 1\n CommandSet = Any\n VisionRange = 300\n ShroudClearingRange = 300\n Geometry = CYLINDER\n GeometryMajorRadius = {size}\n GeometryHeight = 10\n
         Body = ActiveBody Tag_Body\n MaxHealth = 100\n InitialHealth = 100\n End\n{modules}End\n"
    )
}
fn power(name: &str, kind: &str) -> String {
    format!("SpecialPower {name}\n Enum = {kind}\n ReloadTime = 100\nEnd\n")
}
fn fires(power: &str) -> String {
    format!("Behavior = OCLSpecialPower Tag_Power\n SpecialPowerTemplate = {power}\n OCL = Crater\n CreateLocation = CREATE_AT_LOCATION\n End\n")
}
const MOVES: &str = "Behavior = PhysicsBehavior Tag_Physics\n Mass = 5\n End\n";
/// Behind the module that drives it
const WALKS: &str = "Locomotor = SET_NORMAL Legs\n";
const MAKES: &str = "Behavior = ProductionUpdate Tag_Makes\n End\n Behavior = QueueProductionExitUpdate Tag_Exit\n UnitCreatePoint = X:0 Y:0 Z:0\n NaturalRallyPoint = X:60 Y:0 Z:0\n End\n";
const HOLDS: &str = "Behavior = TransportContain Tag_Holds\n Slots = 5\n AllowInsideKindOf = INFANTRY\n PassengersAllowedToFire = Yes\n End\n";
const UNITS: [&str; 9] = ["Aurora", "Jet", "Chopper", "AmericaVehicleHumvee", "Bus", "Nuker", "Hacker", "Bomber", "Man"];
const HOUSES: [&str; 7] = ["Cannon", "Silo", "Rockets", "Market", "Zone", "House", "Tower"];

fn things() -> String {
    let mut all = String::from(
        "Locomotor Legs\n Surfaces = GROUND\n Speed = 30\n TurnRate = 720\n Acceleration = 600\n Braking = 600\n Appearance = TWO_LEGS\n StickToGround = Yes\nEnd
        Weapon Gun\n PrimaryDamage = 1\n AttackRange = 200\n AcceptableAimDelta = 180\n DelayBetweenShots = 100\nEnd
        Science Bombing\n SciencePurchasePointCost = 1\n IsGrantable = Yes\nEnd
        Rank 1\n SkillPointsNeeded = 0\n SciencePurchasePointsGranted = 5\nEnd\nRank 2\n SkillPointsNeeded = 10\nEnd\nRank 3\n SkillPointsNeeded = 20\nEnd
        ObjectCreationList Crater\n CreateObject\n ObjectNames = Crater\n Disposition = LIKE_EXISTING\n End\nEnd
        ObjectCreationList Shoot\n Attack\n NumberOfShots = 9\n WeaponSlot = PRIMARY\n End\nEnd
        ObjectCreationList Hackers\n DeliverPayload\n Transport = Plane\n Payload = Hacker 2\n DropDelay = 100\n MaxAttempts = 4\n DeliveryDistance = 100\n End\nEnd\n",
    );
    for upgrade in UPGRADES.map(|(name, _)| name).iter().chain(&["Real"]) {
        let kind = if *upgrade == "Real" { "OBJECT" } else { "PLAYER" };
        all += &format!("Upgrade {upgrade}\n Type = {kind}\n BuildCost = 100\n BuildTime = 1\nEnd\n")
    }
    for (name, kind) in [
        ("Beam", "SPECIAL_PARTICLE_UPLINK_CANNON"),
        ("Missile", "SPECIAL_NEUTRON_MISSILE"),
        ("Storm", "SPECIAL_SCUD_STORM"),
        ("Capture", "SPECIAL_INFANTRY_CAPTURE_BUILDING"),
    ] {
        all += &power(name, kind)
    }
    all += "SpecialPower Bombs\n Enum = AIRF_SPECIAL_CARPET_BOMB\n RequiredScience = Bombing\nEnd\n";
    all += &thing("Crater", "IMMOBILE", 1, "");
    all += &thing("Plane", "VEHICLE AIRCRAFT TRANSPORT", 10, &format!("{HOLDS}{MOVES}Behavior = DeliverPayloadAIUpdate Tag_AI\n End\n{WALKS}"));

    all += &house("Cannon", "", &fires("Beam"));
    all += &house("Silo", "", &fires("Missile"));
    let guns = "WeaponSet\n Conditions = None\n Weapon = PRIMARY Gun\n End\n Behavior = AIUpdateInterface Tag_AI\n End\n";
    all += &house("Rockets", "CAN_ATTACK", &format!("{guns}{}", fires("Storm").replace("OCL = Crater", "OCL = Shoot")));
    let hole = "Behavior = RebuildHoleExposeDie Tag_Hole\n HoleName = Hole\n HoleMaxHealth = 50\n TransferAttackers = No\n End\n Behavior = DestroyDie Tag_Die\n End\n";
    let money = "Behavior = AutoDepositUpdate Tag_Money\n DepositTiming = 60000\n DepositAmount = 1\n End\n ";
    all += &house("Market", "FS_TECHNOLOGY", &format!("{money}{hole}"));
    all += &house("Tower", "FS_BASE_DEFENSE", hole);
    all += &house("Zone", "FS_TECHNOLOGY", "Behavior = OCLUpdate Tag_Drop\n OCL = Crater\n MinDelay = 60000\n MaxDelay = 60000\n End\n");
    let better = "Behavior = MaxHealthUpgrade Tag_Better\n TriggeredBy = Demo_Upgrade_SuicideBomb\n AddMaxHealth = 1\n End\n";
    all += &house("House", "FS_FACTORY", MAKES);
    all += &house("Academy", "", &format!("{MAKES}{better}")).replace("CommandSet = Any", "CommandSet = Better");
    all += &house("Fake", "", &format!("{MAKES}Behavior = ReplaceObjectUpgrade Tag_Real\n ReplaceObject = Market\n TriggeredBy = Real\n End\n"));
    all += &house("Hole", "REBUILD_HOLE", "Behavior = RebuildHoleBehavior Tag_Hole\n WorkerObjectName = Man\n WorkerRespawnDelay = 600000\n End\n");

    let soldier = format!("{MOVES}Behavior = AIUpdateInterface Tag_AI\n End\n{WALKS} WeaponSet\n Conditions = None\n Weapon = PRIMARY Gun\n End\n");
    all += &thing("Aurora", "VEHICLE AIRCRAFT", 10, "Behavior = JetAIUpdate Tag_AI\n AttackLocomotorType = SET_SUPERSONIC\n End\n");
    all += &thing("Jet", "VEHICLE AIRCRAFT", 10, "Behavior = JetAIUpdate Tag_AI\n End\n");
    all += &thing("Chopper", "VEHICLE AIRCRAFT HARVESTER", 10, &format!("{HOLDS}Behavior = ChinookAIUpdate Tag_AI\n MaxBoxes = 1\n End\n"));
    all += &thing("AmericaVehicleHumvee", "VEHICLE", 10, &soldier);
    all += &thing("Bus", "VEHICLE", 10, &format!("{HOLDS}{soldier}")).replace("Body = ActiveBody", "Body = UndeadBody");
    all += &thing("Nuker", "VEHICLE", 10, &format!("{MOVES}Behavior = DeployStyleAIUpdate Tag_AI\n End\n{WALKS}"));
    all += &thing("Hacker", "INFANTRY", 3, &format!("{MOVES}Behavior = HackInternetAIUpdate Tag_AI\n End\n{WALKS}"));
    all += &thing("Bomber", "INFANTRY", 3, &format!("{soldier}Behavior = ConvertToCarBombCrateCollide Tag_Bomb\n End\n"));
    all += &thing(
        "Man",
        "INFANTRY CAN_ATTACK SELECTABLE",
        3,
        &format!("{soldier}{}", "Behavior = SpecialAbility Tag_Power\n SpecialPowerTemplate = Capture\n End\n"),
    );
    all += &thing(
        "Dozer",
        "VEHICLE DOZER SELECTABLE",
        5,
        &format!("{MOVES}Behavior = DozerAIUpdate Tag_AI\n RepairHealthPercentPerSecond = 2%\n BoredTime = 5000\n BoredRange = 150\n End\n{WALKS}"),
    );
    let open = "Behavior = OpenContain Tag_Holds\n ContainMax = 5\n AllowInsideKindOf = INFANTRY\n AllowEnemiesInside = Yes\n AllowNeutralInside = Yes\n End\n";
    all += &house("Shelter", "", open);
    all += &thing("Shell", "VEHICLE", 3, "Behavior = NeutronBlastBehavior Tag_Blast\n BlastRadius = 100\n End\n");
    all += &thing("Crate", "CRATE", 3, "Behavior = UnitCrateCollide Tag_Crate\n UnitCount = 1\n UnitName = Hacker\n End\n");

    let mut set = String::from("CommandSet Any\n");
    let mut add = |lines: String| {
        let at = set.matches(" = B").count() + 1;
        set += &format!(" {at} = B{at}\n");
        all += &format!("CommandButton B{at}\n {lines}\nEnd\n")
    };
    // A set has room for eighteen. Who has one offers all that another test does not ask for.
    for (command, name) in HOUSES.map(|it| ("DOZER_CONSTRUCT", it)).into_iter().chain(UNITS.map(|it| ("UNIT_BUILD", it))) {
        add(format!("Command = {command}\n Object = {name}"))
    }
    add("Command = OBJECT_UPGRADE\n Upgrade = Real".into());
    all += &set;
    all += "End\nCommandSet Better\n";
    let named = UPGRADES.iter().enumerate();
    all += &named.clone().map(|(at, _)| format!(" {} = U{at}\n", at + 1)).collect::<String>();
    all += "End\n";
    // The buttons have to be there before the set that names them.
    let (before, behind) = all.split_at(all.find("CommandSet Any").unwrap());
    let upgrades: String = named.map(|(at, (name, _))| format!("CommandButton U{at}\n Command = PLAYER_UPGRADE\n Upgrade = {name}\nEnd\n")).collect();
    format!("{before}{upgrades}{behind}")
}

/// A game with these rules, in which both have money
fn game(how: (Order, u32, usize), pro: &str) -> Field {
    let mut f = field(how, &things());
    orders::fill();
    let rules = ProRules::read(pro, f.w.rules::<Rules>()).unwrap();
    enforceProRules(&mut f.w, rules);
    for player in [1, 2] {
        let it = f.w.the::<PlayerList>().getNthPlayer(player);
        f.w[it].m_money.m_money = 100_000;
        f.w[it].m_isPlayableSide = true;
        f.w.the_mut::<PlayerList>().setPlayerRelationship(player, 3 - player, Relationship::ENEMIES);
        f.w.now_nobody(|w| {
            Player::resetRank(w, it);
            PartitionManager_revealMapForPlayerPermanently(w, player)
        })
    }
    f
}
fn word(it: u32) -> Argument {
    Argument([it, 0, 0, 0])
}
fn place(x: Real, y: Real) -> Argument {
    Argument([x.to_bits(), y.to_bits(), 0, 0])
}
fn order(f: &mut Field, player: u8, chosen: &[Obj], kind: Type, arguments: &[Argument]) {
    let ids = std::iter::once(word(1)).chain(chosen.iter().map(|it| word(f.w.number(*it)))).collect();
    orders::dispatch(&mut f.w, &Message { kind: Type::MSG_CREATE_SELECTED_GROUP, player, arguments: ids });
    orders::dispatch(&mut f.w, &Message { kind, player, arguments: arguments.to_vec() })
}
fn template(f: &Field, name: &str) -> ThingTemplateRef {
    let rules = f.w.rules::<Rules>();
    rules.TheThingFactory.find(rules.TheNameKeyGenerator.findKey(name.as_bytes()).unwrap())
}
fn count(f: &Field, name: &str) -> usize {
    let thing = template(f, name);
    f.w.all::<Object>().filter(|it| f.w[*it].m_template == thing && !f.w[*it].isEffectivelyDead()).count()
}
fn playerOf(f: &Field, player: u8) -> Idx<Player> {
    f.w.the::<PlayerList>().getNthPlayer(player)
}
fn give(f: &mut Field, it: Obj, player: u8) {
    let team = f.w[playerOf(f, player)].m_defaultTeam;
    f.w.now(it, |w| Object_setTeam(w, it, team))
}
/// He lets it strike beside it, chosen with the mouse or named as a shortcut does it: how many craters there are of it.
fn strikes(f: &mut Field, player: u8, it: Obj, power: &str, isShortcut: bool) -> bool {
    let rules = f.w.rules::<Rules>();
    let id = rules.specialPower(rules.TheSpecialPowerStore.find(rules.TheNameKeyGenerator.findKey(power.as_bytes()).unwrap())).m_id;
    let before = count(f, "Crater");
    (0..200).for_each(|_| logic::update(&mut f.w));
    let (chosen, named): (&[Obj], u32) = if isShortcut { (&[], f.w.number(it)) } else { (&[it], 0) };
    order(f, player, chosen, Type::MSG_DO_SPECIAL_POWER_AT_LOCATION, &[word(id), place(900.0, 900.0), word(0), word(0), word(0), word(named)]);
    logic::update(&mut f.w);
    count(f, "Crater") > before
}

#[test]
fn nobody_fires_a_superweapon_wherever_he_has_it_from() {
    for how in GAMES {
        for (building, power) in [("Cannon", "Beam"), ("Silo", "Missile")] {
            for (pro, holds) in [("", true), ("noSuperweapons", false), ("noSuperweapons,silos2", false)] {
                let mut f = game(how, pro);
                for player in [1, 2] {
                    let he = playerOf(&f, player);
                    f.w[he].m_baseSide = "China".into();
                }
                let it = f.put(building.as_bytes(), 1, 300.0, 300.0);
                assert_eq!(strikes(&mut f, 1, it, power, false), holds, "{building}, {pro}: chosen");
                assert_eq!(strikes(&mut f, 1, it, power, true), holds, "{building}, {pro}: by a shortcut");
                give(&mut f, it, 2);
                assert_eq!(strikes(&mut f, 2, it, power, false), holds, "{building}, {pro}: captured")
            }
        }
    }
}
/// The general who may have one fires one, also when he has captured another, and the other one when the first is gone.
#[test]
fn one_cannon_fires_and_no_second_one() {
    let mut f = game(GAMES[1], "noSuperweapons,oneCannon");
    let he = playerOf(&f, 1);
    f.w[he].m_side = "AmericaSuperWeaponGeneral".into();
    let (first, second) = (f.put(b"Cannon", 1, 300.0, 300.0), f.put(b"Cannon", 2, 300.0, 600.0));
    assert!(strikes(&mut f, 1, first, "Beam", false) && !strikes(&mut f, 2, second, "Beam", false));
    give(&mut f, second, 1);
    assert!(!strikes(&mut f, 1, second, "Beam", true) && strikes(&mut f, 1, first, "Beam", true));
    f.w.now(first, |w| Object_kill(w, first));
    assert!(strikes(&mut f, 1, second, "Beam", false))
}
/// The rockets of a storm are a weapon like any other. Whoever is ordered to attack with them has not asked for the power.
#[test]
fn nobody_shoots_with_the_rockets_either() {
    for how in GAMES {
        let isOriginal = how.0 == Order::Exact;
        for (pro, holds) in [("", isOriginal), ("noSuperweapons", false)] {
            let mut f = game(how, pro);
            let (storm, victim) = (f.put(b"Rockets", 1, 300.0, 300.0), f.put(b"House", 2, 400.0, 300.0));
            let id = word(f.w.number(victim));
            order(&mut f, 1, &[storm], Type::MSG_DO_FORCE_ATTACK_OBJECT, &[id]);
            (0..200).for_each(|_| logic::update(&mut f.w));
            let health = f.w.ask(|w| w[Object::getActiveBody(w, victim).unwrap()].m_currentHealth);
            assert_eq!(health < 100.0, holds, "{how:?} {pro}: {health}")
        }
    }
}

/// From a dozer or a factory that offers everything, the second one in the same moment as the first
#[test]
fn nobody_builds_what_is_forbidden_or_one_too_many() {
    let limits =
        [("Chopper", "combatChinooks1"), ("AmericaVehicleHumvee", "humvees1"), ("Bus", "battleBuses1"), ("Nuker", "nukeCannons1"), ("Hacker", "hackers1")];
    let limits = [&limits[..], &[("Hacker", "units1"), ("Nuker", "units1"), ("Chopper", "units1")]].concat();
    let bans = [("Aurora", "noAuroras"), ("Aurora", "noAircraft"), ("Jet", "noAircraft"), ("Chopper", "noAircraft")];
    for how in GAMES {
        let tried = limits.iter().map(|it| (it, 1)).chain(bans.iter().map(|it| (it, 0)));
        for ((thing, rule), most) in tried {
            for (pro, most) in [("", 2), (*rule, most)] {
                let mut f = game(how, pro);
                let factory = f.put(b"House", 1, 300.0, 300.0);
                let id = f.w.rules::<Rules>().thing(template(&f, thing)).m_templateID as u32;
                for number in [7, 8] {
                    order(&mut f, 1, &[factory], Type::MSG_QUEUE_UNIT_CREATE, &[word(id), word(number)])
                }
                let ordered = f.w.ask(|w| w[ProductionUpdate::of(w, factory).unwrap()].m_productionQueue.len());
                assert_eq!(ordered, most, "{thing}, {pro}, {how:?}")
            }
        }
        let limits = [("Market", "blackMarkets1"), ("Zone", "dropZones1")].map(|it| (it, 1));
        for ((thing, rule), most) in
            [("Cannon", "noSuperweapons"), ("Silo", "noSuperweapons"), ("Rockets", "noSuperweapons")].map(|it| (it, 0)).into_iter().chain(limits)
        {
            for (pro, most) in [("", 2), (rule, most)] {
                let mut f = game(how, pro);
                let dozers = [f.put(b"Dozer", 1, 300.0, 300.0), f.put(b"Dozer", 1, 300.0, 600.0)];
                let id = f.w.rules::<Rules>().thing(template(&f, thing)).m_templateID as u32;
                for (dozer, y) in dozers.into_iter().zip([300.0, 600.0]) {
                    order(&mut f, 1, &[dozer], Type::MSG_DOZER_CONSTRUCT, &[word(id), place(400.0, y), word(0)])
                }
                assert_eq!(count(&f, thing), most, "{thing}, {pro}, {how:?}")
            }
        }
    }
}
/// A fake one may be made real only if he may have another real one, and it counts from the order on.
#[test]
fn a_fake_building_becomes_real_only_within_the_limit() {
    for (pro, most) in [("", 2), ("blackMarkets1", 1)] {
        let mut f = game(GAMES[1], pro);
        let fakes = [f.put(b"Fake", 1, 300.0, 300.0), f.put(b"Fake", 1, 300.0, 600.0)];
        let key = f.w.rules::<Rules>().TheNameKeyGenerator.findKey(b"Real").unwrap();
        for fake in fakes {
            let id = word(f.w.number(fake));
            order(&mut f, 1, &[fake], Type::MSG_QUEUE_UPGRADE, &[id, word(key.0 as u32)])
        }
        // As the scripts of a map press a button
        for fake in fakes {
            f.w.now(fake, |w| {
                let (factory, upgrade) = (ProductionUpdate::of(w, fake).unwrap(), rules(w).findUpgradeByKey(key));
                ProductionUpdate::queueUpgrade(w, factory, upgrade)
            });
        }
        (0..90).for_each(|_| logic::update(&mut f.w));
        assert_eq!((count(&f, "Market"), count(&f, "Fake")), (most, 2 - most), "{pro}")
    }
}
/// The building that rises again from a hole is his already.
#[test]
fn a_hole_counts() {
    for (pro, most) in [("", 1), ("blackMarkets1", 0)] {
        let mut f = game(GAMES[1], pro);
        let (market, dozer) = (f.put(b"Market", 1, 300.0, 300.0), f.put(b"Dozer", 1, 300.0, 600.0));
        f.w.now(market, |w| Object_kill(w, market));
        logic::update(&mut f.w);
        assert_eq!((count(&f, "Market"), count(&f, "Hole")), (0, 1));
        let id = f.w.rules::<Rules>().thing(template(&f, "Market")).m_templateID as u32;
        order(&mut f, 1, &[dozer], Type::MSG_DOZER_CONSTRUCT, &[word(id), place(400.0, 600.0), word(0)]);
        assert_eq!(count(&f, "Market"), most, "{pro}")
    }
}
/// A place of the map that says by its name how many defences each player may have there
#[test]
fn a_place_is_full() {
    use math::basetype::{ICoord2D, ICoord3D, IRegion2D};
    let (lo, hi) = (ICoord2D { x: 200, y: 200 }, ICoord2D { x: 800, y: 500 });
    let m_points = [(lo.x, lo.y), (hi.x, lo.y), (hi.x, hi.y), (lo.x, hi.y)].map(|(x, y)| ICoord3D { x, y, z: 0 }).to_vec();
    let area =
        |name: &str| ground::PolygonTrigger { m_triggerName: name.into(), m_points: m_points.clone(), m_bounds: IRegion2D { lo, hi }, ..Default::default() };
    let build = |f: &mut Field, player: u8, thing: &str, x: Real, y: Real| {
        let (dozer, before) = (f.put(b"Dozer", player.into(), x, y + 60.0), count(f, thing));
        let id = f.w.rules::<Rules>().thing(template(f, thing)).m_templateID as u32;
        order(f, player, &[dozer], Type::MSG_DOZER_CONSTRUCT, &[word(id), place(x, y), word(0)]);
        count(f, thing) > before
    };
    for how in GAMES {
        for (pro, name, most) in [
            ("", "Limit 2 defences: Middle", 4),
            ("placedDefences", "Middle", 4),
            ("placedDefences", "Limit 2 defences: Middle", 2),
            ("placedDefences", "Limit 0 defences", 0),
            ("placedDefences", "Limit 1 buildings: Middle", 1),
        ] {
            let mut f = game(how, pro);
            f.w.the_mut::<ground::TerrainLogic>().setTriggers(vec![area(name)]);
            // All in the same moment
            let built = [300.0, 400.0, 500.0, 600.0].map(|x| build(&mut f, 1, "Tower", x, 300.0)).iter().filter(|it| **it).count();
            assert_eq!(built, most, "{pro}, {name}, {how:?}");
            let isFull = most < 4;
            assert_eq!(build(&mut f, 1, "House", 700.0, 300.0), !(isFull && name.contains("buildings")), "{name}: something else");
            assert!(build(&mut f, 1, "Tower", 300.0, 600.0), "{name}: beside it");
            assert_eq!(build(&mut f, 2, "Tower", 300.0, 400.0), most > 0, "{name}: somebody else");
            let Some(first) = f.w.all::<Object>().find(|it| f.w[*it].m_template == template(&f, "Tower")).filter(|_| isFull && most > 0) else { continue };
            let dozer = f.put(b"Dozer", 1, 700.0, 460.0);
            let code = |f: &mut Field| {
                let (tower, at) = (template(f, "Tower"), Coord3D { x: 700.0, y: 400.0, z: 0.0 });
                f.w.ask(|w| economy::BuildAssistant::isLocationLegalToBuild(w, &at, tower, 0.0, 0, Some(dozer), None))
            };
            assert_eq!(code(&mut f), LegalBuildCode::LBC_PLACE_IS_FULL);
            // It falls, and rises again out of its hole.
            f.w.now(first, |w| {
                w[first].setStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION, false);
                Object_kill(w, first)
            });
            logic::update(&mut f.w);
            assert_eq!((count(&f, "Hole"), code(&mut f)), (1, LegalBuildCode::LBC_PLACE_IS_FULL), "{name}: its hole");
            let hole = f.w.all::<Object>().find(|it| f.w[*it].m_template == template(&f, "Hole")).unwrap();
            f.w.now(hole, |w| Object_kill(w, hole));
            assert_eq!(code(&mut f), LegalBuildCode::LBC_OK, "{name}: and nothing is left of it")
        }
    }
}
/// What comes without being built: out of a crate, or out of a plane that somebody's building calls
#[test]
fn nothing_too_many_is_found_or_dropped() {
    for (pro, there, more) in [("", 1, true), ("hackers1", 0, true), ("hackers1", 1, false)] {
        let mut f = game(GAMES[1], pro);
        (0..there).for_each(|_| _ = f.put(b"Hacker", 1, 100.0, 100.0));
        let (crate_, man) = (f.put(b"Crate", 0, 300.0, 300.0), f.put(b"Man", 1, 340.0, 300.0));
        order(&mut f, 1, &[man], Type::MSG_DO_MOVETO, &[place(300.0, 300.0)]);
        (0..90).for_each(|_| logic::update(&mut f.w));
        assert_eq!(count(&f, "Hacker") > there, more, "{pro}: out of a crate");
        assert_eq!(f.w.isThere(crate_) && !f.w[crate_].isEffectivelyDead(), !more, "{pro}: it stays for somebody else");

        let mut f = game(GAMES[1], pro);
        (0..there).for_each(|_| _ = f.put(b"Hacker", 1, 100.0, 100.0));
        let house = f.put(b"House", 1, 500.0, 500.0);
        let rules = f.w.rules::<Rules>();
        let list = rules.TheObjectCreationListStore.find(rules.TheNameKeyGenerator.findKey(b"Hackers").unwrap());
        let at = |x| Coord3D { x, y: 500.0, z: 0.0 };
        f.w.now(house, |w| _ = damage::createAtPosition(w, list, Some(house), &at(0.0), Some(at(500.0)), 0.0, 0));
        assert_eq!(count(&f, "Plane"), more as usize, "{pro}: out of a plane");
    }
}
#[test]
fn nobody_buys_a_forbidden_upgrade_or_an_early_science() {
    for (name, rule) in UPGRADES {
        for (pro, holds) in [(String::new(), true), (format!("{rule:?}"), false)] {
            let mut f = game(GAMES[1], &pro);
            let house = f.put(b"Academy", 1, 300.0, 300.0);
            let key = f.w.rules::<Rules>().TheNameKeyGenerator.findKey(name.as_bytes()).unwrap();
            let id = word(f.w.number(house));
            order(&mut f, 1, &[house], Type::MSG_QUEUE_UPGRADE, &[id, word(key.0 as u32)]);
            let ordered = f.w.ask(|w| w[ProductionUpdate::of(w, house).unwrap()].m_productionQueue.len());
            assert_eq!(ordered == 1, holds, "{name}, {pro}")
        }
    }
    for (pro, rank, holds) in [("", 1, true), ("carpetBombing3", 2, false), ("carpetBombing3", 3, true)] {
        let mut f = game(GAMES[1], pro);
        let he = playerOf(&f, 1);
        f.w.now(he, |w| _ = Player::setRankLevel(w, he, rank));
        let science = f.w.rules::<Rules>().TheSpecialPowerStore.iter().find(|(_, it)| it.m_name == *"Bombs").unwrap().1.m_requiredScience;
        order(&mut f, 1, &[], Type::MSG_PURCHASE_SCIENCE, &[word(science.0 as u32)]);
        assert_eq!(f.w[he].hasScience(science), holds, "{pro}, rank {rank}")
    }
}

/// As long as it holds no order does anything to the other, and afterwards the same order does.
#[test]
fn nobody_is_harmed_in_a_truce() {
    for how in GAMES {
        let mut f = game(how, "truce1");
        let (man, victim) = (f.put(b"Man", 1, 300.0, 300.0), f.put(b"Man", 2, 400.0, 300.0));
        let health = |f: &mut Field| f.w.ask(|w| w[Object::getActiveBody(w, victim).unwrap()].m_currentHealth);
        let id = word(f.w.number(victim));
        for (kind, arguments) in [
            (Type::MSG_DO_ATTACK_OBJECT, vec![id]),
            (Type::MSG_DO_FORCE_ATTACK_OBJECT, vec![id]),
            (Type::MSG_DO_FORCE_ATTACK_GROUND, vec![place(400.0, 300.0)]),
        ] {
            order(&mut f, 1, &[man], kind, &arguments);
            (0..5 * f.steps).for_each(|_| logic::update(&mut f.w));
            assert_eq!(health(&mut f), 100.0, "{how:?}: {kind:?}")
        }
        order(&mut f, 1, &[man], Type::MSG_DO_STOP, &[]);
        let end = 60 * f.steps as u32;
        f.until(61, "the truce is over", |w| w.getFrame() >= end);
        order(&mut f, 1, &[man], Type::MSG_DO_ATTACK_OBJECT, &[id]);
        (0..5 * f.steps).for_each(|_| logic::update(&mut f.w));
        assert!(health(&mut f) < 100.0, "{how:?}: it is over")
    }
}
/// What kills without damage, and who gets into something that is not his
#[test]
fn nobody_is_killed_or_visited_in_a_truce() {
    for (pro, holds) in [("", true), ("truce1", false)] {
        for how in GAMES {
            let mut f = game(how, pro);
            let (shell, man) = (f.put(b"Shell", 1, 300.0, 300.0), f.put(b"Man", 1, 900.0, 900.0));
            let (victim, shelter) = (f.put(b"Man", 2, 330.0, 300.0), f.put(b"Shelter", 2, 600.0, 600.0));
            let isLetIn = |f: &mut Field, who: Obj| f.w.ask(|w| ContainModuleInterface::isValidContainerFor(w, w[shelter].m_contain.unwrap(), who, true));
            assert!(isLetIn(&mut f, victim), "his own man");
            assert_eq!(isLetIn(&mut f, man), holds, "{how:?}, {pro}");
            logic::update(&mut f.w);
            f.w.now(shell, |w| Object_kill(w, shell));
            assert_eq!(!f.w.isThere(victim) || f.w[victim].isEffectivelyDead(), holds, "{how:?}, {pro}")
        }
    }
}
