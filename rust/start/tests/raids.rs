//! What a computer player of the level Brutal takes from an enemy where he leaves it open: with a party of quick ones, and with one who works unseen. Both stand behind switches (rust/computer/src/ways.rs).

use enums::*;
use files::FileSystem;
use math::basetype::Coord3D;
use object::*;
use start::{GameInfo, startNewGame};
use std::sync::{Arc, Once};
use threads::Threads;
use world::{Idx, Order, World};

mod written;
use written::*;

const GAME: &str = "
SpecialPower Charges
  Enum = SPECIAL_TIMED_CHARGES
  ReloadTime = 0
End
Locomotor Walks
  Surfaces = GROUND
  Speed = 30
  TurnRate = 360
  Acceleration = 100
  Braking = 100
  Appearance = TWO_LEGS
End
Locomotor Drives
  Surfaces = GROUND
  Speed = 60
  TurnRate = 360
  Acceleration = 300
  Braking = 300
  Appearance = TREADS
  StickToGround = Yes
End
Weapon Blast
  PrimaryDamage = 500
  PrimaryDamageRadius = 30
  DamageType = EXPLOSION
  RadiusDamageAffects = SELF ALLIES ENEMIES NEUTRALS
  AttackRange = 100
  WeaponSpeed = 999999
End
Weapon Gun
  PrimaryDamage = 20
  AttackRange = 120
  DamageType = ARMOR_PIERCING
  WeaponSpeed = 999999
  DelayBetweenShots = 500
End
Object Charge
  KindOf = IMMOBILE
  Geometry = CYLINDER
  GeometryMajorRadius = 5
  GeometryHeight = 5
  Body = ActiveBody ModuleTag_00
    MaxHealth = 1
    InitialHealth = 1
  End
  Behavior = StickyBombUpdate ModuleTag_01
  End
  Behavior = LifetimeUpdate ModuleTag_02
    MinLifetime = 6000
    MaxLifetime = 6000
  End
  Behavior = SlowDeathBehavior ModuleTag_03
    DestructionDelay = 1
    Weapon = FINAL Blast
  End
End
Object Sneak
  KindOf = INFANTRY SELECTABLE CAN_ATTACK
  BuildCost = 1500
  VisionRange = 150
  ShroudClearingRange = 150
  Geometry = CYLINDER
  GeometryMajorRadius = 5
  GeometryHeight = 10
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
  Behavior = StealthUpdate ModuleTag_04
    StealthDelay = 1000
    InnateStealth = Yes
  End
  Behavior = SpecialAbility ModuleTag_05
    SpecialPowerTemplate = Charges
    UpdateModuleStartsAttack = Yes
  End
  Behavior = SpecialAbilityUpdate ModuleTag_06
    SpecialPowerTemplate = Charges
    StartAbilityRange = 0
    UnpackTime = 1000
    SpecialObject = Charge
    MaxSpecialObjects = 10
    SpecialObjectsPersistent = Yes
    SpecialObjectsPersistWhenOwnerDies = Yes
    UniqueSpecialObjectTargets = Yes
  End
End
Object Lookout
  KindOf = STRUCTURE IMMOBILE FS_BASE_DEFENSE
  BuildCost = 1000
  VisionRange = 200
  Geometry = CYLINDER
  GeometryMajorRadius = 15
  GeometryHeight = 10
  Body = ActiveBody ModuleTag_01
    MaxHealth = 1000
    InitialHealth = 1000
  End
  Behavior = StealthDetectorUpdate ModuleTag_02
    DetectionRate = 500
    DetectionRange = 200
  End
End
Object PowerHouse
  KindOf = STRUCTURE IMMOBILE FS_POWER
  BuildCost = 1000
  Geometry = CYLINDER
  GeometryMajorRadius = 20
  GeometryHeight = 20
  Body = ActiveBody ModuleTag_01
    MaxHealth = 400
    InitialHealth = 400
  End
  Behavior = DestroyDie ModuleTag_02
  End
End
Object Car
  KindOf = VEHICLE SELECTABLE CAN_ATTACK
  BuildCost = 800
  VisionRange = 200
  ShroudClearingRange = 200
  Geometry = CYLINDER
  GeometryMajorRadius = 10
  GeometryHeight = 10
  WeaponSet
    Conditions = None
    Weapon = PRIMARY Gun
  End
  Body = ActiveBody ModuleTag_01
    MaxHealth = 300
    InitialHealth = 300
  End
  Behavior = AIUpdateInterface ModuleTag_02
  End
  Locomotor = SET_NORMAL Drives
  Behavior = PhysicsBehavior ModuleTag_03
    Mass = 50
  End
End
";

struct Field {
    w: World,
    brutal: Idx<Player>,
    other: Idx<Player>,
    ai: Idx<AISkirmishPlayer>,
    home: Coord3D,
}
impl Field {
    /// Brutal in one corner, and in another one an easy computer that has nothing but its house
    fn new() -> Field {
        static WAYS: Once = Once::new();
        WAYS.call_once(|| computer::tryWays("UNSEEN:1,RAIDS:2,RAIDS_FROM:0").unwrap());
        let mut files = FileSystem::default();
        files.mount(b"Maps\\field", Arc::new(OneFile("field.map", map(true))));
        let mut rules = Rules::default();
        rules.TheGlobalData.m_partitionCellSize = 40.0;
        INI::new(format!("{THINGS}{GAME}").as_bytes(), b"test", INILoadType::INI_LOAD_OVERWRITE, None).load(&mut rules, theTypeTable).unwrap();
        rules.resolveAllNames();
        let mut game = GameInfo::parse("US=1;O=N;M=07maps/field;MC=0;MS=0;SD=5;C=100;SR=0;SC=0;S=CB,-1,-1,0,-1:CE,-1,-1,7,-1:X:X:X:X:X:X:;", &rules)
            .expect("a line of settings");
        let (mut w, _) = startNewGame(rules, &files, &mut game, Order::Fast(1), 30, Arc::new(Threads::new(1))).unwrap();
        let at = |place: i32| *w.the::<PlayerList>().m_players.iter().find(|it| w[**it].m_isPlayableSide && w[**it].m_mpStartIndex == place).expect("somebody");
        let (brutal, other) = (at(0), at(7));
        let ai = w[brutal].m_ai.and_then(|ai| w.down::<AIPlayer, AISkirmishPlayer>(ai)).expect("a computer");
        logic::update(&mut w);
        let home = w.now(brutal, |w| Player::objects(w, brutal).next().map(|it| *w[it].getPosition()).expect("its house"));
        Field { w, brutal, other, ai, home }
    }
    /// At so much from its house
    fn put(&mut self, whose: Idx<Player>, name: &[u8], x: f32, y: f32) -> Obj {
        let home = self.home;
        self.w.now(whose, |w| {
            let kind = w.rules::<Rules>().TheThingFactory.iter().find(|(_, it)| *it.m_nameString == *name).map(|it| it.0).expect("a kind");
            let team = w[whose].m_defaultTeam;
            let it = TheThingFactory_newObject(w, kind, team);
            setPosition(&mut w.be(it), &Coord3D { x: home.x + x, y: home.y + y, ..home });
            it
        })
    }
    /// A gun of its own, which stays at home whoever goes out
    fn putGun(&mut self) {
        self.put(self.brutal, b"Lookout", -80.0, 0.0);
    }
    /// It has seen this some time ago.
    fn tell(&mut self, it: Obj) {
        let (ai, other) = (self.ai, self.other);
        self.w.now(other, |w| {
            let known = Sighting {
                m_id: w.getID(it),
                m_thing: w[it].m_template,
                m_player: w[other].m_playerIndex,
                m_pos: *w[it].getPosition(),
                m_frame: w.getFrame(),
                m_health: 1.0,
                ..Default::default()
            };
            w[ai].m_brutal.m_known.push(known);
            w[ai].m_brutal.m_known.sort_by_key(|it| it.m_id)
        })
    }
    fn isThere(&self, it: Obj) -> bool {
        self.w.isThere(it) && !self.w[it].isEffectivelyDead()
    }
    fn far(&self, it: Obj, x: f32, y: f32) -> f32 {
        let at = self.w[it].getPosition();
        let (x, y) = (at.x - self.home.x - x, at.y - self.home.y - y);
        (x * x + y * y).sqrt()
    }
}

/// One after the other, those that he can get at, and round whoever would find him. The one that is guarded so stands.
#[test]
fn one_who_works_unseen_takes_the_open_houses_and_goes_round_who_would_find_him() {
    let mut f = Field::new();
    let (brutal, other) = (f.brutal, f.other);
    let sneak = f.put(brutal, b"Sneak", 60.0, 60.0);
    let open = [(0.0, 1100.0), (300.0, 1200.0)].map(|(x, y)| f.put(other, b"PowerHouse", x, y));
    let guarded = f.put(other, b"PowerHouse", 1000.0, 1100.0);
    // One stands on the straight way to the first, and one beside the third.
    let lookouts = [(0.0, 600.0), (1060.0, 1100.0)];
    for it in lookouts.map(|(x, y)| f.put(other, b"Lookout", x, y)).into_iter().chain(open).chain([guarded]) {
        f.tell(it)
    }
    for second in 0..150 {
        (0..30).for_each(|_| logic::update(&mut f.w));
        assert!(f.isThere(sneak), "he has fallen in second {second}");
        for (x, y) in lookouts {
            assert!(f.far(sneak, x, y) > 200.0, "in second {second} he can be found, {} from a lookout", f.far(sneak, x, y))
        }
    }
    assert!(open.iter().all(|it| !f.isThere(*it)), "an open house still stands");
    assert!(f.isThere(guarded), "he has been at the house that is guarded")
}
/// Of this one it did not know when he set out: he goes round him all the same.
#[test]
fn one_who_works_unseen_goes_round_a_lookout_of_whom_it_learns_while_he_is_on_his_way() {
    let mut f = Field::new();
    let (brutal, other) = (f.brutal, f.other);
    let sneak = f.put(brutal, b"Sneak", 60.0, 60.0);
    let house = f.put(other, b"PowerHouse", 0.0, 1100.0);
    f.tell(house);
    let lookout = f.put(other, b"Lookout", 0.0, 700.0);
    for second in 0..120 {
        if second == 5 {
            f.tell(lookout)
        }
        (0..30).for_each(|_| logic::update(&mut f.w));
        assert!(f.isThere(sneak) && f.far(sneak, 0.0, 700.0) > 200.0, "in second {second} he can be found")
    }
    assert!(!f.isThere(house), "the open house still stands")
}
/// Two parties at a time are there to be in two places.
#[test]
fn a_second_raid_goes_somewhere_else_than_the_first() {
    let mut f = Field::new();
    let (brutal, other) = (f.brutal, f.other);
    f.putGun();
    for i in 0..5 {
        f.put(brutal, b"Car", 90.0, 40.0 * i as f32);
    }
    for (x, y) in [(0.0, 1200.0), (60.0, 1260.0), (1200.0, 0.0)] {
        let house = f.put(other, b"PowerHouse", x, y);
        f.tell(house)
    }
    let mut wereTwo = false;
    for second in 0..60 {
        (0..30).for_each(|_| logic::update(&mut f.w));
        let out = f.w[f.ai].m_brutal.m_troops.iter().filter(|troop| troop.m_duty == Duty::Raid && !troop.m_isComingHome);
        let goals: Vec<Coord3D> = out.map(|troop| troop.m_goal).collect();
        if let [one, two] = goals[..] {
            wereTwo = true;
            let (x, y) = (one.x - two.x, one.y - two.y);
            assert!((x * x + y * y).sqrt() > 300.0, "in second {second} both go to the same place")
        }
    }
    assert!(wereTwo, "there never were two of them")
}
/// The same party: where nobody stands it breaks the house and comes home, and where many stand of whom nobody knew it comes home and the house stands.
#[test]
fn a_raid_takes_what_stands_open_and_turns_round_when_it_finds_more_than_was_known() {
    for guards in [0, 12] {
        let mut f = Field::new();
        let (brutal, other) = (f.brutal, f.other);
        f.putGun();
        // The third goes to look around.
        let cars = [0.0, 40.0, 80.0].map(|y| f.put(brutal, b"Car", 90.0, y));
        let house = f.put(other, b"PowerHouse", 0.0, 1200.0);
        f.tell(house);
        for i in 0..guards {
            f.put(other, b"Car", 40.0 * (i % 6) as f32 - 100.0, 1260.0 + 40.0 * (i / 6) as f32);
        }
        let mut nearest = f32::MAX;
        for _ in 0..90 {
            (0..30).for_each(|_| logic::update(&mut f.w));
            nearest = cars.iter().filter(|it| f.isThere(**it)).map(|it| f.far(*it, 0.0, 1200.0)).fold(nearest, |least, it| if it < least { it } else { least });
        }
        assert!(nearest < 500.0, "{guards} guards: they never went there, {nearest}");
        assert_eq!(f.isThere(house), guards > 0, "{guards} guards");
        let atHome = cars.iter().filter(|it| f.isThere(**it) && f.far(**it, 0.0, 0.0) < 600.0).count();
        assert!(atHome >= 2, "{guards} guards: {atHome} of those who went are at home again")
    }
}
/// These three are all that it has.
#[test]
fn the_last_ones_from_home_go_on_no_raid() {
    let mut f = Field::new();
    let (brutal, other) = (f.brutal, f.other);
    for y in [0.0, 40.0, 80.0] {
        f.put(brutal, b"Car", 90.0, y);
    }
    let house = f.put(other, b"PowerHouse", 0.0, 1200.0);
    f.tell(house);
    for second in 0..60 {
        (0..30).for_each(|_| logic::update(&mut f.w));
        let isOut = f.w[f.ai].m_brutal.m_troops.iter().any(|troop| troop.m_duty == Duty::Raid);
        assert!(!isOut, "in second {second} a raid is out, and nobody is at home")
    }
}
