//! A house that hides is no house that has gone: a computer of the fourth level stood with hundreds of soldiers among houses that it did not see, and the battle did not end.

use computer::AISkirmishPlayerFinds as _;
use enums::*;
use files::FileSystem;
use math::basetype::Coord3D;
use object::*;
use start::{GameInfo, startNewGame};
use std::sync::Arc;
use threads::Threads;
use world::{Idx, Order, World};

mod written;
use written::*;

/// It hides four seconds after it was built, whoever looks on. And a car that finds what hides
const NEST: &str = "
Object Nest
  KindOf = STRUCTURE IMMOBILE
  Geometry = CYLINDER
  GeometryMajorRadius = 15
  GeometryHeight = 10
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = StealthUpdate ModuleTag_02
    StealthDelay = 4000
    InnateStealth = Yes
  End
  Behavior = DestroyDie ModuleTag_03
  End
End
Object Ear
  KindOf = VEHICLE SELECTABLE
  VisionRange = 100
  Behavior = StealthDetectorUpdate ModuleTag_01
    DetectionRate = 500
    DetectionRange = 200
  End
  Behavior = AIUpdateInterface ModuleTag_02
  End
End
";

fn seconds(w: &mut World, many: u32) {
    for _ in 0..30 * many {
        logic::update(w)
    }
}

#[test]
fn a_house_that_has_hidden_is_known_until_it_is_seen_to_fall() {
    computer::tryWays("FINDERS:3").unwrap();
    let mut files = FileSystem::default();
    files.mount(b"Maps\\field", Arc::new(OneFile("field.map", map(true))));
    let mut rules = Rules::default();
    rules.TheGlobalData.m_partitionCellSize = 40.0;
    INI::new(format!("{THINGS}{NEST}").as_bytes(), b"test", INILoadType::INI_LOAD_OVERWRITE, None).load(&mut rules, theTypeTable).unwrap();
    rules.resolveAllNames();
    let line = "US=1;O=N;M=07maps/field;MC=0;MS=0;SD=5;C=100;SR=0;SC=5000;S=CB,-1,-1,0,-1:CE,-1,-1,1,-1:X:X:X:X:X:X:;";
    let mut game = GameInfo::parse(line, &rules).expect("a line of settings");
    let (mut w, _) = startNewGame(rules, &files, &mut game, Order::Fast(1), 30, Arc::new(Threads::new(1))).unwrap();
    let at = |place: i32| *w.the::<PlayerList>().m_players.iter().find(|it| w[**it].m_isPlayableSide && w[**it].m_mpStartIndex == place).expect("somebody");
    let [brutal, other] = [at(0), at(1)];
    seconds(&mut w, 1);
    let home = w.now(brutal, |w| Player::objects(w, brutal).next().map(|it| *w[it].getPosition()).expect("its house"));
    let put = |w: &mut World, whose: Idx<Player>, name: &[u8], x: f32| {
        w.now(whose, |w| {
            let kind = w.rules::<Rules>().TheThingFactory.iter().find(|(_, it)| *it.m_nameString == *name).map(|it| it.0).expect("a kind");
            let team = w[whose].m_defaultTeam;
            let it = TheThingFactory_newObject(w, kind, team);
            setPosition(&mut w.be(it), &Coord3D { x: home.x + x, ..home });
            it
        })
    };
    // Both where the house of the computer sees them
    let nests = [90.0, -90.0].map(|x| put(&mut w, other, b"Nest", x));
    let ai = w[brutal].m_ai.and_then(|ai| w.down::<AIPlayer, AISkirmishPlayer>(ai)).expect("a computer");
    let ids = w.now(other, |w| nests.map(|it| w.getID(it)));
    let knows = |w: &World| ids.map(|id| w[ai].m_brutal.m_known.iter().any(|it| it.m_id == id));
    let hides = |w: &mut World| w.now(other, |w| w[nests[0]].testStatus(ObjectStatusTypes::OBJECT_STATUS_STEALTHED));
    seconds(&mut w, 2);
    assert!(!hides(&mut w) && knows(&w) == [true, true], "they stand in sight");
    seconds(&mut w, 8);
    assert!(hides(&mut w));
    assert_eq!(knows(&w), [true, true], "they hide, and have not gone");
    // Nobody has to tell it that this one is no more: it sees it fall.
    w.now(other, |w| TheGameLogic_destroyObject(w, nests[1]));
    seconds(&mut w, 2);
    assert_eq!(knows(&w), [true, false]);
    // Who finds what hides is told apart from who does not, and then it is a house like any other.
    let ear = put(&mut w, brutal, b"Ear", 0.0);
    seconds(&mut w, 3);
    w.now(brutal, |w| {
        assert_eq!(AISkirmishPlayer::finders(w, ai), [ear]);
        assert!(w[nests[0]].testStatus(ObjectStatusTypes::OBJECT_STATUS_DETECTED));
        assert_eq!(w[ai].m_brutal.m_known.iter().find(|it| it.m_id == ids[0]).map(|it| it.m_watched), Some(0))
    })
}
