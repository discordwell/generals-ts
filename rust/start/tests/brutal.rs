//! The fourth level of computer players is stronger because it plays better, and not because it may more: it knows of an enemy what one of its own has seen, and it has no money but what it earns.

use computer::AISkirmishPlayerKnows as _;
use enums::*;
use files::FileSystem;
use math::basetype::Coord3D;
use object::*;
use players::*;
use start::{GameInfo, startNewGame};
use std::sync::Arc;
use teams::PlayerTeams as _;
use threads::Threads;
use world::{Idx, Order, World};

mod written;
use written::*;

/// A computer of this level in the first place, and an easy one in the second, 400 away
fn begin(level: &str) -> (World, [Idx<Player>; 2]) {
    beginAt(level, 30)
}
fn beginAt(level: &str, steps: u32) -> (World, [Idx<Player>; 2]) {
    let (w, all) = beginOf(&format!("C{level},-1,-1,0,-1:CE,-1,-1,1,-1:X:X:X:X:X:X"), steps);
    (w, [all[0], all[1]])
}
/// Whoever plays on these slots, in their order
fn beginOf(slots: &str, steps: u32) -> (World, Vec<Idx<Player>>) {
    beginWith("", slots, steps)
}
/// The same, with more things in the rules
fn beginWith(more: &str, slots: &str, steps: u32) -> (World, Vec<Idx<Player>>) {
    let mut files = FileSystem::default();
    files.mount(b"Maps\\field", Arc::new(OneFile("field.map", map(true))));
    let mut rules = Rules::default();
    rules.TheGlobalData.m_partitionCellSize = 40.0;
    INI::new(format!("{THINGS}{more}").as_bytes(), b"test", INILoadType::INI_LOAD_OVERWRITE, None).load(&mut rules, theTypeTable).unwrap();
    rules.resolveAllNames();
    let line = format!("US=1;O=N;M=07maps/field;MC=0;MS=0;SD=5;C=100;SR=0;SC=5000;S={slots}:;");
    let mut game = GameInfo::parse(&line, &rules).expect("a line of settings");
    let (w, _) = startNewGame(rules, &files, &mut game, Order::Fast(1), steps, Arc::new(Threads::new(1))).unwrap();
    let at = |place: i32| {
        let is = |player: &&Idx<Player>| w[**player].m_isPlayableSide && w[**player].m_mpStartIndex == place;
        *w.the::<PlayerList>().m_players.iter().find(is).expect("somebody at this place")
    };
    let all = game.m_slot.iter().filter(|slot| slot.isOccupied()).map(|slot| at(slot.m_startPos)).collect();
    (w, all)
}
fn knows(w: &World, player: Idx<Player>) -> Vec<Sighting> {
    let ai = w[player].m_ai.and_then(|ai| w.down::<AIPlayer, AISkirmishPlayer>(ai)).expect("a computer");
    w[ai].m_brutal.m_known.clone()
}
fn seconds(w: &mut World, many: u32) {
    for _ in 0..30 * many {
        logic::update(w)
    }
}

#[test]
fn brutal_knows_whom_one_of_its_own_has_seen_and_where() {
    let (mut w, [brutal, other]) = begin("B");
    seconds(&mut w, 3);
    assert!(knows(&w, brutal).is_empty(), "it has seen nobody, and knows somebody");
    let (home, his) = w.now(brutal, |w| {
        let isHouse = |it: &Obj| Object::isKindOf(w, *it, KindOfType::KINDOF_STRUCTURE);
        let home = Player::objects(w, brutal).find(isHouse).map(|it| *w[it].getPosition()).expect("its house");
        (home, Player::objects(w, other).find(|it| !isHouse(it)).expect("his dozer"))
    });
    let id = w.now(other, |w| w.getID(his));
    let near = Coord3D { x: home.x + 80.0, ..home };
    w.now(other, |w| setPosition(&mut w.be(his), &near));
    seconds(&mut w, 2);
    let seen = knows(&w, brutal).into_iter().find(|it| it.m_id == id).expect("he stands before its house");
    assert!((seen.m_pos.x - near.x).abs() < 1.0);
    // Where nobody of its own looks he may go as he likes.
    let away = Coord3D { x: home.x + 1500.0, ..home };
    w.now(other, |w| setPosition(&mut w.be(his), &away));
    seconds(&mut w, 2);
    assert!(!knows(&w, brutal).iter().any(|it| (it.m_pos.x - away.x).abs() < 100.0), "it knows where he has gone");
}
#[test]
fn brutal_has_no_money_from_nowhere() {
    let (mut w, [brutal, _]) = begin("B");
    let mut before = w[brutal].m_money.countMoney();
    for second in 0..90 {
        seconds(&mut w, 1);
        let now = w[brutal].m_money.countMoney();
        assert!(now <= before, "nobody of its own has earned anything, and it has {} more in second {second}", now - before);
        before = now
    }
}
/// A pile that somebody else has emptied, and a tower that somebody else has taken, look as before to whoever does not see them.
#[test]
fn brutal_does_not_know_what_has_changed_in_the_dark() {
    let (mut w, [brutal, other]) = begin("B");
    seconds(&mut w, 2);
    let ai = w[brutal].m_ai.and_then(|ai| w.down::<AIPlayer, AISkirmishPlayer>(ai)).expect("a computer");
    let rules = w.rules::<Rules>();
    let tower = rules.TheThingFactory.find(rules.TheNameKeyGenerator.findKey(b"Tower").unwrap());
    let (nobody, his) = (w.the::<PlayerList>().m_players[0], w[other].m_defaultTeam);
    let team = w[nobody].m_defaultTeam;
    let home = w.now(brutal, |w| Player::objects(w, brutal).next().map(|it| *w[it].getPosition()).expect("its house"));
    let put = |w: &mut World, x: f32| {
        w.now_nobody(|w| {
            let it = TheThingFactory_newObject(w, tower, team);
            setPosition(&mut w.be(it), &Coord3D { x: home.x + x, ..home });
            it
        })
    };
    let (near, far) = (put(&mut w, 60.0), put(&mut w, 1500.0));
    seconds(&mut w, 2);
    let seems = |w: &mut World, it: Obj| w.now(brutal, |w| AISkirmishPlayer::seemsNobodys(w, ai, it));
    assert!(seems(&mut w, near) && seems(&mut w, far));
    for it in [near, far] {
        w.now(it, |w| Object::setTeam(w, it, his))
    }
    seconds(&mut w, 2);
    assert!(!seems(&mut w, near), "it stands before its house");
    assert!(seems(&mut w, far), "it knows who has taken what none of its own sees")
}
/// Scripts may say of a team what somebody thinks of it, and then a search for enemies has to ask everybody, himself too. It ended the program here, and would have taken its own for enemies.
#[test]
fn brutal_takes_for_an_enemy_who_is_one_also_where_scripts_say_it_of_teams() {
    let (mut w, [brutal, other]) = begin("B");
    seconds(&mut w, 1);
    let home = w.now(brutal, |w| Player::objects(w, brutal).next().map(|it| *w[it].getPosition()).expect("its house"));
    let (id, his) = w.now(other, |w| {
        let it = Player::objects(w, other).find(|it| !Object::isKindOf(w, *it, KindOfType::KINDOF_STRUCTURE)).expect("his dozer");
        setPosition(&mut w.be(it), &Coord3D { x: home.x + 80.0, ..home });
        (w.getID(it), w[it].m_team.expect("his team"))
    });
    for (says, isKnown) in [(Relationship::ENEMIES, true), (Relationship::NEUTRAL, false)] {
        w.now(brutal, |w| Player::setTeamRelationship(w, brutal, his, says));
        seconds(&mut w, 2);
        let all = knows(&w, brutal);
        assert_eq!(all.iter().any(|it| it.m_id == id), isKnown, "his dozer stands before its house, and its team is {says:?}");
        assert!(all.iter().all(|it| it.m_player == w[other].m_playerIndex), "it takes its own for enemies")
    }
}
/// Its hands are no faster than the rules allow: it thinks, and gives all its orders, in one step of a second, with 30 steps and with 60.
#[test]
fn brutal_gives_its_orders_once_a_second() {
    for steps in [30, 60] {
        let (mut w, [brutal, other]) = beginAt("B", steps);
        logic::update(&mut w);
        let home = w.now(brutal, |w| Player::objects(w, brutal).next().map(|it| *w[it].getPosition()).expect("its house"));
        w.now(other, |w| {
            let his = Player::objects(w, other).find(|it| !Object::isKindOf(w, *it, KindOfType::KINDOF_STRUCTURE)).expect("his dozer");
            setPosition(&mut w.be(his), &Coord3D { x: home.x + 80.0, ..home })
        });
        // Each turn begins by writing down when it has seen whom.
        let mut turns = Vec::new();
        for _ in 0..5 * steps {
            logic::update(&mut w);
            if let Some(last) = knows(&w, brutal).iter().map(|it| it.m_frame).max().filter(|at| turns.last() != Some(at)) {
                turns.push(last)
            }
        }
        assert!(turns.len() >= 4, "it has had {} turns in five seconds", turns.len());
        assert!(turns.windows(2).all(|two| two[1] - two[0] == steps), "turns in {turns:?}, with {steps} steps a second")
    }
}
/// Somebody who has lost his base and builds somewhere else was never found: its soldiers stood where he had begun.
#[test]
fn brutal_looks_through_the_whole_map_for_who_is_left() {
    let (mut w, [brutal, _]) = begin("B");
    seconds(&mut w, 2);
    let ai = w[brutal].m_ai.and_then(|ai| w.down::<AIPlayer, AISkirmishPlayer>(ai)).expect("a computer");
    assert!(w[ai].m_brutal.m_unsearched.is_empty(), "there are places where he may have begun that it has not seen");
    w[ai].m_brutal.m_unseenPlaces.clear();
    seconds(&mut w, 2);
    let home = w.now(brutal, |w| Player::objects(w, brutal).next().map(|it| *w[it].getPosition()).expect("its house"));
    let pieces = &w[ai].m_brutal.m_unsearched;
    let isNear = |x: f32, y: f32, at: &Coord3D| (at.x - x).abs() <= 150.0 && (at.y - y).abs() <= 150.0;
    for (x, y) in (0..ROW * ROW).map(placeOf).filter(|(x, y)| (x - home.x).abs() > 300.0 || (y - home.y).abs() > 300.0) {
        assert!(pieces.iter().any(|at| isNear(x, y, at)), "nobody would look at {x} {y}")
    }
}
/// In macro mode players have a turn once a second. Whose was to come between two of them had none at all.
#[test]
fn in_macro_mode_brutal_plays_at_every_place() {
    let line: Vec<String> = (0..12).map(|i| format!("CB,-1,-1,{i},-1")).collect();
    for steps in [5, 10, 30] {
        let (mut w, players) = beginOf(&line.join(":"), steps);
        for _ in 0..3 * steps {
            logic::update(&mut w)
        }
        for player in players {
            let ai = w[player].m_ai.and_then(|ai| w.down::<AIPlayer, AISkirmishPlayer>(ai)).expect("a computer");
            assert!(w[ai].m_brutal.m_hasBegun, "{steps} steps: number {} has not had a turn in three seconds", w[player].m_playerIndex)
        }
    }
}

/// A man with rockets who can lock on to vehicles: then he reaches twice as far.
const ROCKETMAN: &str = "
SpecialPower Locks
  Enum = SPECIAL_MISSILE_DEFENDER_LASER_GUIDED_MISSILES
  ReloadTime = 0
End
Locomotor Walks
  Surfaces = GROUND
  Speed = 20
  TurnRate = 360
  Acceleration = 100
  Braking = 100
  Appearance = TWO_LEGS
End
Weapon Rocket
  PrimaryDamage = 1
  AttackRange = 90
  DamageType = EXPLOSION
  WeaponSpeed = 999999
  DelayBetweenShots = 1000
End
Weapon LockedRocket
  PrimaryDamage = 1
  AttackRange = 300
  DamageType = EXPLOSION
  WeaponSpeed = 999999
  DelayBetweenShots = 500
End
Object Rocketman
  KindOf = INFANTRY SELECTABLE CAN_ATTACK
  BuildCost = 300
  VisionRange = 400
  ShroudClearingRange = 400
  Geometry = CYLINDER
  GeometryMajorRadius = 5
  GeometryHeight = 10
  WeaponSet
    Conditions = None
    Weapon = PRIMARY Rocket
    Weapon = SECONDARY LockedRocket
  End
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = AIUpdateInterface ModuleTag_02
  End
  Locomotor = SET_NORMAL Walks
  Behavior = PhysicsBehavior ModuleTag_03
    Mass = 5
  End
  Behavior = SpecialAbility ModuleTag_04
    SpecialPowerTemplate = Locks
    UpdateModuleStartsAttack = Yes
  End
  Behavior = SpecialAbilityUpdate ModuleTag_05
    SpecialPowerTemplate = Locks
    StartAbilityRange = 200
    AbilityAbortRange = 250
    PreparationTime = 1000
    PersistentPrepTime = 500
  End
End
Object Tank
  KindOf = VEHICLE SELECTABLE CAN_ATTACK
  BuildCost = 600
  Geometry = CYLINDER
  GeometryMajorRadius = 10
  GeometryHeight = 10
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
    InitialHealth = 100
  End
End
";
/// Left alone such a man never locks on to anybody: somebody has to press the button for him.
#[test]
fn brutal_has_its_rocketmen_lock_on_to_vehicles() {
    let (mut w, all) = beginWith(ROCKETMAN, "CB,-1,-1,0,-1:CE,-1,-1,1,-1:X:X:X:X:X:X", 30);
    let [brutal, other] = [all[0], all[1]];
    seconds(&mut w, 1);
    let home = w.now(brutal, |w| Player::objects(w, brutal).next().map(|it| *w[it].getPosition()).expect("its house"));
    let put = |w: &mut World, whose: Idx<Player>, name: &[u8], x: f32, aside: f32| {
        w.now(whose, |w| {
            let kind = w.rules::<Rules>().TheThingFactory.iter().find(|(_, it)| *it.m_nameString == *name).map(|it| it.0).expect("a kind");
            let team = w[whose].m_defaultTeam;
            let it = TheThingFactory_newObject(w, kind, team);
            setPosition(&mut w.be(it), &Coord3D { x, y: home.y + aside, ..home });
            it
        })
    };
    // One of the two goes to look around.
    let men = [0.0, 30.0].map(|aside| put(&mut w, brutal, b"Rocketman", home.x + 60.0, aside));
    let tank = put(&mut w, other, b"Tank", home.x + 240.0, 0.0);
    seconds(&mut w, 4);
    let (far, health) = w.now(brutal, |w| {
        let body = Object::getActiveBody(w, tank).expect("a body");
        let far = men.map(|man| w[tank].getPosition().x - w[man].getPosition().x);
        (far, w[body].m_currentHealth)
    });
    assert!(health < 100.0, "nobody has shot at the tank");
    assert!(far.into_iter().any(|far| far > 150.0), "they went as near as they have to without the lock: {far:?}");
}

/// Who was called home while he shot at somebody turned round after twenty seconds and went on shooting: nobody of its soldiers ever came home out of a fight.
#[test]
fn whom_brutal_calls_home_out_of_a_fight_comes_home_and_stays_there() {
    // Not yet what it does in a match: it has to be played with China and the GLA first.
    computer::tryWays("LEAVES:1").unwrap();
    let (mut w, all) = beginWith(ROCKETMAN, "CB,-1,-1,0,-1:CE,-1,-1,1,-1:X:X:X:X:X:X", 30);
    let [brutal, other] = [all[0], all[1]];
    seconds(&mut w, 1);
    let home = w.now(brutal, |w| Player::objects(w, brutal).next().map(|it| *w[it].getPosition()).expect("its house"));
    let place = Coord3D { x: home.x, y: home.y + 1100.0, ..home };
    let put = |w: &mut World, whose: Idx<Player>, name: &[u8], x: f32, y: f32| {
        w.now(whose, |w| {
            let kind = w.rules::<Rules>().TheThingFactory.iter().find(|(_, it)| *it.m_nameString == *name).map(|it| it.0).expect("a kind");
            let team = w[whose].m_defaultTeam;
            let it = TheThingFactory_newObject(w, kind, team);
            setPosition(&mut w.be(it), &Coord3D { x: place.x + x, y: place.y + y, ..place });
            it
        })
    };
    let men: Vec<Obj> = (0..4).map(|i| put(&mut w, brutal, b"Rocketman", i as f32 * 20.0, 0.0)).collect();
    // So many that nobody in his senses stays
    for i in 0..40 {
        put(&mut w, other, b"Tank", (i % 10) as f32 * 30.0, 60.0 + (i / 10) as f32 * 30.0);
    }
    let ai = w[brutal].m_ai.and_then(|ai| w.down::<AIPlayer, AISkirmishPlayer>(ai)).expect("a computer");
    w.now(brutal, |w| {
        let m_soldiers = men.iter().map(|it| w.getID(*it)).collect();
        AIGroup_groupAttackMoveToPosition(w, &men, &Coord3D { y: place.y + 60.0, ..place }, i32::MAX, CommandSourceType::CMD_FROM_AI);
        w[ai].m_brutal.m_troops.push(Troop { m_soldiers, m_goal: place, ..Default::default() })
    });
    let far = |w: &mut World| {
        w.now(brutal, |w| {
            let far = |it: &Obj| {
                let at = w[*it].getPosition();
                ((at.x - home.x) * (at.x - home.x) + (at.y - home.y) * (at.y - home.y)).sqrt()
            };
            men.iter().map(far).collect::<Vec<f32>>()
        })
    };
    // 1,100 to go at 20 a second. One of them may be sent to look around as soon as he is at home.
    for after in [58, 30] {
        seconds(&mut w, after);
        let far = far(&mut w);
        assert!(far.iter().filter(|far| **far < 500.0).count() >= 3, "they are not at home: {far:?}");
    }
}

/// Two tanks that differ in nothing but that one can also blow himself up
const TANKS: &str = "
Weapon Cannon
  PrimaryDamage = 20
  AttackRange = 150
  DamageType = ARMOR_PIERCING
  WeaponSpeed = 999999
  DelayBetweenShots = 1000
End
Weapon Blast
  PrimaryDamage = 200
  PrimaryDamageRadius = 20
  AttackRange = 1
  DamageType = EXPLOSION
  WeaponSpeed = 999999
  DelayBetweenShots = 1000
  DamageDealtAtSelfPosition = Yes
End
Object Plain
  KindOf = VEHICLE SELECTABLE CAN_ATTACK
  BuildCost = 600
  WeaponSet
    Conditions = None
    Weapon = PRIMARY Cannon
  End
  Body = ActiveBody ModuleTag_01
    MaxHealth = 300
    InitialHealth = 300
  End
End
Object Loaded
  KindOf = VEHICLE SELECTABLE CAN_ATTACK
  BuildCost = 600
  WeaponSet
    Conditions = None
    Weapon = PRIMARY Cannon
    Weapon = TERTIARY Blast
  End
  Body = ActiveBody ModuleTag_01
    MaxHealth = 300
    InitialHealth = 300
  End
End
Object Bomb
  KindOf = VEHICLE SELECTABLE CAN_ATTACK
  BuildCost = 600
  WeaponSet
    Conditions = None
    Weapon = PRIMARY Blast
  End
  Body = ActiveBody ModuleTag_01
    MaxHealth = 300
    InitialHealth = 300
  End
End
";
/// It took each of them for a bomb that does nothing else, worth next to nothing against anybody, and a whole army was trained without a look at the enemy.
#[test]
fn for_brutal_a_tank_that_can_also_blow_himself_up_is_a_tank() {
    let (mut w, all) = beginWith(TANKS, "CB,-1,-1,0,-1:CE,-1,-1,1,-1:X:X:X:X:X:X", 30);
    let worth = w.now(all[0], |w| {
        let kind = |name: &[u8]| w.rules::<Rules>().TheThingFactory.iter().find(|(_, it)| *it.m_nameString == *name).map(|it| it.0).expect("a kind");
        [b"Plain".as_slice(), b"Loaded", b"Bomb"].map(|name| computer::exchangeOf(w, kind(name), kind(b"Plain")))
    });
    assert!((worth[0] - 1.0).abs() < 0.01, "against his like a tank is even: {worth:?}");
    assert_eq!(worth[1], worth[0], "the one who can blow himself up shoots just as well");
    assert!(worth[2] < 0.5, "a bomb alone is another thing: {worth:?}");
}

/// A well that pays whoever takes it, and a man who can: it takes him twenty seconds.
const WELL: &str = "
SpecialPower Take
  Enum = SPECIAL_INFANTRY_CAPTURE_BUILDING
  ReloadTime = 1000
End
Upgrade Flags
  BuildTime = 1
  BuildCost = 100
End
Locomotor Walks
  Surfaces = GROUND
  Speed = 20
  TurnRate = 360
  Acceleration = 100
  Braking = 100
  Appearance = TWO_LEGS
End
Weapon Rifle
  PrimaryDamage = 1
  AttackRange = 100
  DamageType = SMALL_ARMS
  WeaponSpeed = 999999
  DelayBetweenShots = 1000
End
Object Taker
  KindOf = INFANTRY SELECTABLE CAN_ATTACK
  BuildCost = 200
  VisionRange = 200
  ShroudClearingRange = 200
  Geometry = CYLINDER
  GeometryMajorRadius = 5
  GeometryHeight = 10
  WeaponSet
    Conditions = None
    Weapon = PRIMARY Rifle
  End
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = AIUpdateInterface ModuleTag_02
  End
  Locomotor = SET_NORMAL Walks
  Behavior = PhysicsBehavior ModuleTag_03
    Mass = 5
  End
  Behavior = SpecialAbility ModuleTag_04
    SpecialPowerTemplate = Take
  End
  Behavior = SpecialAbilityUpdate ModuleTag_05
    SpecialPowerTemplate = Take
    StartAbilityRange = 5
    PreparationTime = 20000
  End
  Behavior = UnpauseSpecialPowerUpgrade ModuleTag_06
    SpecialPowerTemplate = Take
    TriggeredBy = Flags
  End
End
Object Well
  KindOf = STRUCTURE IMMOBILE TECH_BUILDING CAPTURABLE
  Geometry = CYLINDER
  GeometryMajorRadius = 20
  GeometryHeight = 20
  Body = ActiveBody ModuleTag_01
    MaxHealth = 1000
    InitialHealth = 1000
  End
  Behavior = AutoDepositUpdate ModuleTag_02
    DepositTiming = 12000
    DepositAmount = 200
  End
End
";
/// They set out when their general had learned how, a minute late, and the order to go there lasted twenty seconds: then they went back to what they had been at. And the same one was often sent to look around.
#[test]
fn brutal_has_somebody_beside_each_well_when_its_soldiers_learn_to_take_it() {
    let (mut w, all) = beginWith(WELL, "CB,-1,-1,0,-1:CE,-1,-1,1,-1:X:X:X:X:X:X", 30);
    let brutal = all[0];
    seconds(&mut w, 1);
    let home = w.now(brutal, |w| Player::objects(w, brutal).next().map(|it| *w[it].getPosition()).expect("its house"));
    let nobody = w.the::<PlayerList>().m_players[0];
    let put = |w: &mut World, whose: Idx<Player>, name: &[u8], x: f32, y: f32| {
        w.now(whose, |w| {
            let kind = w.rules::<Rules>().TheThingFactory.iter().find(|(_, it)| *it.m_nameString == *name).map(|it| it.0).expect("a kind");
            let team = w[whose].m_defaultTeam;
            let it = TheThingFactory_newObject(w, kind, team);
            setPosition(&mut w.be(it), &Coord3D { x: home.x + x, y: home.y + y, ..home });
            it
        })
    };
    // Farther than somebody comes in twenty seconds
    let wells = [0.0, 700.0].map(|x| put(&mut w, nobody, b"Well", x, 900.0));
    let men = [0.0, 30.0, 60.0].map(|x| put(&mut w, brutal, b"Taker", x, 100.0));
    seconds(&mut w, 70);
    let near = w.now(brutal, |w| {
        wells.map(|well| {
            let at = *w[well].getPosition();
            men.iter().any(|man| {
                let it = w[*man].getPosition();
                (it.x - at.x).abs() < 100.0 && (it.y - at.y).abs() < 100.0
            })
        })
    });
    assert_eq!(near, [true, true], "nobody waits there");
    let ai = w[brutal].m_ai.and_then(|ai| w.down::<AIPlayer, AISkirmishPlayer>(ai)).expect("a computer");
    let flags = w.now(brutal, |w| findUpgrade(w, b"Flags").expect("what they have to have learned").0);
    // The house falls in which it is being learned: it is asked for once more.
    w.now(brutal, |w| Player::addUpgrade(w, brutal, flags, UpgradeStatusType::UPGRADE_STATUS_IN_PRODUCTION));
    seconds(&mut w, 2);
    w.now(brutal, |w| Player::removeUpgrade(w, brutal, flags));
    seconds(&mut w, 2);
    assert_eq!(w[ai].m_brutal.m_learns[..], *b"Flags", "it waits for what nobody learns any more");
    w.now(brutal, |w| Player::addUpgrade(w, brutal, flags, UpgradeStatusType::UPGRADE_STATUS_COMPLETE));
    seconds(&mut w, 30);
    let whose = w.now(brutal, |w| wells.map(|well| Object::getControllingPlayer(w, well)));
    assert_eq!(whose, [Some(brutal); 2], "it takes them twenty seconds")
}


/// A house for two, out of which one shoots
const POST: &str = "
Object Post
  KindOf = STRUCTURE IMMOBILE SELECTABLE FS_BASE_DEFENSE
  Geometry = CYLINDER
  GeometryMajorRadius = 15
  GeometryHeight = 20
  Body = ActiveBody ModuleTag_01
    MaxHealth = 1000
    InitialHealth = 1000
  End
  Behavior = GarrisonContain ModuleTag_02
    ContainMax = 2
    AllowInsideKindOf = INFANTRY
    EnterSound = NoSound
    ImmuneToClearBuildingAttacks = Yes
  End
End
";
/// The first one that had less than five inside got every man. With room for two it never has five: all others stood empty for as long as one played.
#[test]
fn brutal_fills_every_house_out_of_which_one_shoots() {
    let man = ROCKETMAN.replace("AttackRange = 90", "AttackRange = 150").replace("  BuildCost = 300", "  TransportSlotCount = 1\n  BuildCost = 300");
    let (mut w, all) = beginWith(&format!("{man}{POST}"), "CB,-1,-1,0,-1:CE,-1,-1,1,-1:X:X:X:X:X:X", 30);
    let brutal = all[0];
    seconds(&mut w, 1);
    let posts = w.now(brutal, |w| {
        let home = Player::objects(w, brutal).next().map(|it| *w[it].getPosition()).expect("its house");
        let team = w[brutal].m_defaultTeam;
        let mut put = |name: &[u8], x: f32, y: f32| {
            let kind = w.rules::<Rules>().TheThingFactory.iter().find(|(_, it)| *it.m_nameString == *name).map(|it| it.0).expect("a kind");
            let it = TheThingFactory_newObject(w, kind, team);
            setPosition(&mut w.be(it), &Coord3D { x: home.x + x, y: home.y + y, ..home });
            it
        };
        // Where its soldiers wait
        let posts = [-160.0, -110.0, -60.0].map(|x| put(b"Post", x, -100.0));
        (0..8).for_each(|i| {
            put(b"Rocketman", -170.0 + 20.0 * i as f32, -140.0);
        });
        posts
    });
    seconds(&mut w, 40);
    let inside = w.now(brutal, |w| posts.map(|it| w[it].m_contain.map_or(0, |contain| ContainModuleInterface::getContainCount(w, contain))));
    assert_eq!(inside, [2; 3])
}

/// Two powers that the rules let anybody learn. Only the second one stands in the menu of its general, and a third thing there is of little use.
const MENU: &str = "
Science Sides
  SciencePurchasePointCost = 0
End
Science OfAnother
  PrerequisiteSciences = None
  SciencePurchasePointCost = 1
End
Science OfIts
  PrerequisiteSciences = None
  SciencePurchasePointCost = 1
End
SpecialPower BombOfAnother
  Enum = SPECIAL_DAISY_CUTTER
  RequiredScience = OfAnother
End
SpecialPower BombOfIts
  Enum = SPECIAL_CARPET_BOMB
  RequiredScience = OfIts
End
CommandButton LearnIts
  Command = PURCHASE_SCIENCE
  Science = OfIts
End
CommandSet Learns
  1 = LearnIts
End
PlayerTemplate FactionRed
  Side = Red
  PlayableSide = Yes
  StartingBuilding = House
  StartingUnit0 = Dozer
  PurchaseScienceCommandSetRank1 = Learns
End
";
/// It learned whatever the rules let it learn, the dearest first: three of its eight points went to powers that only another general has.
#[test]
fn brutal_learns_what_stands_in_the_menu_of_its_general() {
    let (mut w, all) = beginWith(MENU, "CB,-1,-1,0,-1:CE,-1,-1,1,-1:X:X:X:X:X:X", 30);
    let brutal = all[0];
    w[brutal].m_sciencePurchasePoints = 1;
    seconds(&mut w, 3);
    let has = |name: &[u8]| {
        let rules = w.rules::<Rules>();
        let key = rules.TheNameKeyGenerator.findKey(name).expect("its name");
        rules.TheScienceStore.iter().filter(|(_, info)| text::NameKeyType::from(info.m_science.0) == key).any(|(_, info)| w[brutal].hasScience(info.m_science))
    };
    assert_eq!((has(b"OfIts"), has(b"OfAnother")), (true, false))
}
