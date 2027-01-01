//! What a game has of the repairs by the number that it says (docs/repairs.md), with things that are made up here. With the game's own files judge/faults/both.ts plays the same in both engines.

#![allow(clippy::unwrap_used)]

use damage::*;
use enums::*;
use math::basetype::{Coord3D, Region3D};
use object::*;
use players::*;
use std::sync::Arc;
use threads::Threads;
use weapons::handleProjectileDetonation;
use world::{Order, World};

const THINGS: &str = "
GameData
  HealthBonus_Veteran = 125%
  HealthBonus_Elite = 150%
  HealthBonus_Heroic = 200%
End
Upgrade Armor
  Type = PLAYER
End
Object Flames
  KindOf = IMMOBILE NO_COLLIDE
  Geometry = CYLINDER
  GeometryMajorRadius = 1
  GeometryHeight = 1
End
Object Drone
  KindOf = VEHICLE
  Behavior = AIUpdateInterface Tag_1
  End
End
ObjectCreationList Fire
  CreateObject
    ObjectNames = Flames
  End
End
ObjectCreationList Helper
  CreateObject
    ObjectNames = Drone
  End
End
Object Shell
  KindOf = PROJECTILE
  Geometry = SPHERE
  GeometryMajorRadius = 3
End
Weapon Rocket
  PrimaryDamage = 40
  SecondaryDamage = 8
  SecondaryDamageRadius = 15
  RadiusDamageAffects = ALLIES ENEMIES NEUTRALS
  ProjectileObject = Shell
End
Weapon Spray
  SecondaryDamage = 8
  SecondaryDamageRadius = 15
  RadiusDamageAffects = ALLIES ENEMIES NEUTRALS
  ProjectileObject = Shell
End
Weapon Gun
  PrimaryDamage = 10
End
Weapon GunAgainstAircraft
  PrimaryDamage = 5
  AntiGround = No
  AntiAirborneVehicle = Yes
End
Weapon Jam
  DamageType = SUBDUAL_VEHICLE
  PrimaryDamage = 10
End
Weapon FirstField
  PrimaryDamage = 70
  FireOCL = Fire
End
Weapon LastField
  FireOCL = Fire
End
Weapon Blast
  PrimaryDamage = 300
End
Object Tower
  KindOf = STRUCTURE IMMOBILE
  Body = ActiveBody Tag_1
    MaxHealth = 1000
    InitialHealth = 1000
  End
  Geometry = CYLINDER
  GeometryMajorRadius = 20
  GeometryHeight = 24
End
Object Giant
  KindOf = INFANTRY
  Body = ActiveBody Tag_1
    MaxHealth = 1000
    InitialHealth = 1000
  End
  Geometry = CYLINDER
  GeometryMajorRadius = 20
  GeometryHeight = 24
End
Object Tank
  KindOf = VEHICLE SELECTABLE
  IsTrainable = Yes
  ExperienceValue = 50 50 50 50
  ExperienceRequired = 0 40 400 4000
  Body = ActiveBody Tag_1
    MaxHealth = 400
    InitialHealth = 400
  End
  Behavior = AIUpdateInterface Tag_2
  End
  Behavior = MaxHealthUpgrade Tag_3
    TriggeredBy = Armor
    AddMaxHealth = 80
    ChangeType = ADD_CURRENT_HEALTH_TOO
  End
End
Object Veteran
  KindOf = VEHICLE SELECTABLE
  IsTrainable = Yes
  ExperienceRequired = 0 40 400 4000
  Body = ActiveBody Tag_1
    MaxHealth = 400
    InitialHealth = 400
  End
  Behavior = VeterancyGainCreate Tag_2
    StartingLevel = ELITE
  End
  Behavior = MaxHealthUpgrade Tag_3
    TriggeredBy = Armor
    AddMaxHealth = 80
    ChangeType = ADD_CURRENT_HEALTH_TOO
  End
End
Object CarriedGun
  KindOf = PORTABLE_STRUCTURE
  WeaponSet
    Weapon = PRIMARY Gun
    Weapon = SECONDARY GunAgainstAircraft
  End
  Behavior = AIUpdateInterface Tag_1
    Turret
      ControlledWeaponSlots = PRIMARY
    End
  End
End
Object DrivenGun
  KindOf = VEHICLE
  WeaponSet
    Weapon = PRIMARY Gun
    Weapon = SECONDARY GunAgainstAircraft
  End
  Behavior = AIUpdateInterface Tag_1
    Turret
      ControlledWeaponSlots = PRIMARY
    End
  End
End
Object Bomber
  KindOf = INFANTRY
  Behavior = FireWeaponWhenDeadBehavior Tag_1
    DeathWeapon = Blast
  End
  Behavior = FireWeaponWhenDeadBehavior Tag_2
    DeathWeapon = FirstField
  End
  Behavior = FireWeaponWhenDeadBehavior Tag_3
    DeathWeapon = LastField
  End
End
Object Jammer
  KindOf = VEHICLE
  WeaponSet
    Weapon = PRIMARY Jam
  End
  Behavior = AIUpdateInterface Tag_1
    AutoAcquireEnemiesWhenIdle = Yes
  End
End
Object JammerByOrder
  KindOf = VEHICLE
  WeaponSet
    Weapon = PRIMARY Jam
  End
  Behavior = AIUpdateInterface Tag_1
    AutoAcquireEnemiesWhenIdle = No
  End
End
Locomotor Legs
  Surfaces = GROUND
  Speed = 40
  Acceleration = 300
  Braking = 300
  Appearance = TWO_LEGS
End
Object Soldier
  KindOf = INFANTRY SELECTABLE
  Behavior = AIUpdateInterface Tag_1
  End
  Locomotor = SET_NORMAL Legs
  Behavior = PhysicsBehavior Tag_2
    Mass = 5
  End
End
Object Saboteur
  ButtonImage = Mask
  KindOf = INFANTRY
  Behavior = SabotagePowerPlantCrateCollide Tag_1
  End
End
Object AbleSaboteur
  ButtonImage = Mask
  KindOf = INFANTRY
  Behavior = SabotagePowerPlantCrateCollide Tag_1
  End
  Behavior = SabotageInternetCenterCrateCollide Tag_2
  End
End
Object OtherSaboteur
  ButtonImage = Hood
  KindOf = INFANTRY
  Behavior = SabotagePowerPlantCrateCollide Tag_1
  End
End
";

fn rules(repairs: i32) -> Rules {
    let mut rules = Rules::default();
    let mut text = THINGS.as_bytes().to_vec();
    INI::ready(&mut text);
    INI::new(&text, b"test", INILoadType::INI_LOAD_OVERWRITE, None).load(&mut rules, theTypeTable).unwrap();
    rules.resolveAllNames();
    WeaponStore::postProcessLoad(&mut rules);
    ObjectCreationListStore::postProcessLoad(&mut rules);
    rules.repairFiles(repairs);
    rules
}
fn thing<'a>(rules: &'a Rules, name: &str) -> &'a ThingTemplate {
    &rules.TheThingFactory[rules.TheThingFactory.find(rules.TheNameKeyGenerator.findKey(name.as_bytes()).unwrap())]
}

#[test]
fn the_files_are_repaired_by_the_number() {
    let has = |repairs: i32| {
        let mut rules = rules(repairs);
        let guns = |name: &str| thing(&rules, name).m_weaponTemplateSets[0].m_template.iter().filter(|weapon| weapon.is_some()).count();
        let seeks = |name: &str| {
            let ai = thing(&rules, name).friend_getAIModuleInfo(&rules).unwrap();
            rules.moduleDatas.get::<AIUpdateModuleData>(ai).m_autoAcquireEnemiesWhenIdle & AutoAcquireStates::AAS_Idle_No.0 as u32 == 0
        };
        let skills = |name: &str| thing(&rules, name).m_behaviorModuleInfo.len();
        let all = (
            [guns("CarriedGun"), guns("DrivenGun")],
            [seeks("Jammer"), seeks("JammerByOrder"), seeks("DrivenGun")],
            [skills("Saboteur"), skills("AbleSaboteur"), skills("OtherSaboteur")],
        );
        let harm = ["FirstField", "LastField", "Blast"].map(|name| {
            let weapon = rules.findWeaponTemplate(name.as_bytes());
            rules.TheWeaponStore[weapon].m_primaryDamage
        });
        (all, harm)
    };
    assert_eq!(has(0), (([2, 2], [true, false, true], [1, 2, 1]), [70.0, 0.0, 300.0]));
    assert_eq!(has(3), has(0), "a game of number 3 goes on as it was");
    assert_eq!(has(4), (([1, 2], [false, false, true], [2, 2, 1]), [0.0, 0.0, 300.0]));
}

fn world(repairs: i32) -> World {
    let mut w = logic::begin(Order::Fast(1), 7, Arc::new(rules(repairs).finish(60)), 3, Arc::new(Threads::new(1)));
    let corner = |x: Real, z: Real| Coord3D { x, y: x, z };
    logic::newMap(&mut w, ground::TerrainLogic::field(Region3D { lo: corner(-400.0, 0.0), hi: corner(400.0, 1.0) }));
    w
}
fn put(w: &mut World, name: &str, player: u8, x: Real) -> Obj {
    let rules = w.rules::<Rules>();
    let template = rules.TheThingFactory.find(rules.TheNameKeyGenerator.findKey(name.as_bytes()).unwrap());
    let team = w[w.the::<PlayerList>().getNthPlayer(player)].m_defaultTeam;
    w.now_nobody(|w| {
        let it = TheThingFactory_newObject(w, template, team);
        setPosition(&mut w.be(it), &Coord3D { x, y: 0.0, z: 0.0 });
        it
    })
}
fn body(w: &World, it: Obj) -> &ActiveBody {
    &w[w.down::<_, ActiveBody>(w[it].m_body.unwrap()).unwrap()]
}

#[test]
fn a_shell_wider_than_its_full_damage_hits_a_building_that_it_touches() {
    let harmTo = |victim: &str, repairs: i32, name: &str, x: Real| {
        let mut w = world(repairs);
        let (tower, shell) = (put(&mut w, victim, 2, 0.0), put(&mut w, "Shell", 1, x));
        logic::settle(&mut w);
        let weapon = w.rules::<Rules>().TheWeaponStore.find(w.rules::<Rules>().TheNameKeyGenerator.findKey(name.as_bytes()).unwrap());
        w.now(shell, |w| handleProjectileDetonation(w, weapon, shell, &Coord3D { x, y: 0.0, z: 0.0 }, 0, true));
        1000.0 - body(&w, tower).m_currentHealth
    };
    let harm = |repairs: i32, name: &str, x: Real| harmTo("Tower", repairs, name, x);
    // At the foot of a round tower, where the ball around it does not reach
    assert_eq!([0, 3, 4].map(|repairs| harm(repairs, "Rocket", 22.0)), [8.0, 8.0, 40.0]);
    assert_eq!([3, 4].map(|repairs| harm(repairs, "Rocket", 25.0)), [8.0, 8.0], "it only flies past");
    assert_eq!([3, 4].map(|repairs| harm(repairs, "Spray", 22.0)), [8.0, 8.0], "what does less in the middle does not do less");
    assert_eq!([3, 4].map(|repairs| harmTo("Giant", repairs, "Rocket", 22.0)), [8.0, 8.0], "a soldier it may miss by a little");
}

#[test]
fn armor_and_rank_give_the_same_health_in_any_order() {
    let health = |repairs: i32, steps: &[&str]| {
        let mut w = world(repairs);
        let mut it = None;
        for step in steps {
            match *step {
                "armor" => {
                    let player = w.the::<PlayerList>().getNthPlayer(1);
                    let armor = w.rules::<Rules>().TheUpgradeCenter.iter().next().unwrap().0;
                    w.now(player, |w| Player::addUpgrade(w, player, armor, UpgradeStatusType::UPGRADE_STATUS_COMPLETE))
                }
                "rank" => w.now(it.unwrap(), |w| ExperienceTracker::setVeterancyLevel(w, it.unwrap(), VeterancyLevel::LEVEL_ELITE)),
                name => it = Some(put(&mut w, name, 1, 0.0)),
            }
        }
        let body = body(&w, it.unwrap());
        assert_eq!(body.m_currentHealth, body.m_maxHealth);
        body.m_maxHealth.round()
    };
    let orders: [&[&str]; 5] =
        [&["Tank", "armor", "rank"], &["armor", "Tank", "rank"], &["Tank", "rank", "armor"], &["armor", "Veteran"], &["Veteran", "armor"]];
    assert_eq!(orders.map(|steps| health(3, steps)), [720.0, 720.0, 680.0, 720.0, 680.0]);
    assert_eq!(orders.map(|steps| health(4, steps)), [720.0; 5]);
}

#[test]
fn who_leaves_something_behind_learns_from_what_it_kills() {
    let rank = |repairs: i32, list: &[u8]| {
        let mut w = world(repairs);
        w.the_mut::<PlayerList>().setPlayerRelationship(1, 2, Relationship::ENEMIES);
        let (maker, victim) = (put(&mut w, "Tank", 1, 0.0), put(&mut w, "Tank", 2, 50.0));
        for player in [1, 2] {
            let player = w.the::<PlayerList>().getNthPlayer(player);
            w[player].m_isPlayableSide = true
        }
        let list = w.rules::<Rules>().TheObjectCreationListStore.find(w.rules::<Rules>().TheNameKeyGenerator.findKey(list).unwrap());
        w.now(maker, |w| {
            let left = createForObject(w, list, maker, None, 0).unwrap();
            Object::scoreTheKill(w, left, victim)
        });
        w[maker].m_experienceTracker.m_currentLevel
    };
    assert_eq!([0, 3, 4].map(|repairs| rank(repairs, b"Fire")), [VeterancyLevel::LEVEL_REGULAR, VeterancyLevel::LEVEL_REGULAR, VeterancyLevel::LEVEL_VETERAN]);
    assert_eq!(rank(4, b"Helper"), VeterancyLevel::LEVEL_REGULAR, "a drone is somebody of his own");
}

/// Who shall take a tech building goes to the nearest one in the area that the script names. Where there was none he was sent to nobody, which is the corner of the map; since number 5 he waits for what the script says next.
#[test]
fn nobody_is_sent_to_the_corner_of_the_map() {
    use math::basetype::{ICoord2D, ICoord3D, IRegion2D};
    use scripts::*;
    let name = |kind: Parameter_ParameterType, name: &str| Parameter { m_string: name.into(), ..Parameter::new(kind, 0) };
    let isSent = |repairs: i32, isThere: bool| {
        let mut w = world(repairs);
        let soldier = put(&mut w, "Soldier", 1, 100.0);
        if isThere {
            put(&mut w, "Tower", 2, 250.0);
        }
        let corner = |x: i32| ICoord3D { x, y: x, z: 0 };
        let points = vec![corner(-300), ICoord3D { x: 300, y: -300, z: 0 }, corner(300), ICoord3D { x: -300, y: 300, z: 0 }];
        let (lo, hi) = (ICoord2D { x: -300, y: -300 }, ICoord2D { x: 300, y: 300 });
        let area = ground::PolygonTrigger { m_triggerName: "CombatZone".into(), m_points: points, m_bounds: IRegion2D { lo, hi }, ..Default::default() };
        w.the_mut::<ground::TerrainLogic>().setTriggers(vec![area]);
        use Parameter_ParameterType as P;
        use ScriptAction_ScriptActionType as A;
        let actions = [
            (A::OBJECTLIST_ADDOBJECTTYPE, vec![name(P::OBJECT_TYPE_LIST, "Tech Buildings"), name(P::OBJECT_TYPE, "Tower")]),
            (
                A::TEAM_MOVE_TOWARDS_NEAREST_OBJECT_TYPE,
                vec![name(P::TEAM, THIS_TEAM), name(P::OBJECT_TYPE, "Tech Buildings"), name(P::TRIGGER_AREA, "CombatZone")],
            ),
        ];
        let m_action = actions.into_iter().map(|(m_actionType, m_parms)| ScriptAction { m_actionType, m_parms }).collect();
        let list = ScriptList {
            m_firstScript: vec![Script { m_scriptName: "take".into(), m_isSubroutine: true, m_action, ..Default::default() }],
            ..Default::default()
        };
        logic::update(&mut w); // From then on he can be found.
        w.put(ScriptEngine::new(Begin { lists: vec![None, Some(list)], playerNames: vec!["".into(), "one".into()], ..Default::default() }));
        let team = w[soldier].m_team;
        w.now_nobody(|w| ScriptEngine::executeActionsOf(w, &"take".into(), team));
        w[w[soldier].m_ai.unwrap()].getCurrentStateID() == AIStateType::AI_MOVE_TO.0 as u32
    };
    assert_eq!([0, 4, 5].map(|repairs| isSent(repairs, false)), [true, true, false]);
    assert_eq!([0, 4, 5].map(|repairs| isSent(repairs, true)), [true, true, true])
}
