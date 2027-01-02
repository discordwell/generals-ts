//! Two who play a mission together, each with an army of his own (docs/own-armies.md): what belongs to one carries and shelters the other's people like his own, and their tunnels are one net.

#![allow(clippy::unwrap_used)]

#[path = "../../logic/tests/field/mod.rs"]
#[allow(dead_code)]
mod field;

use enums::*;
use field::*;
use math::basetype::Coord3D;
use object::*;
use orders::*;
use scripts::{Begin, ScriptEngine};
use world::W;

const THINGS: &str = "
GameData
  MaxTunnelCapacity = 1
End
Locomotor Feet
  Surfaces = GROUND
  Speed = 40
  Acceleration = 100
  Braking = 100
  TurnRate = 500
  Appearance = TWO_LEGS
  ZAxisBehavior = NO_Z_MOTIVE_FORCE
  StickToGround = Yes
End
Object Man
  KindOf = INFANTRY SELECTABLE
  VisionRange = 1000
  ShroudClearingRange = 1000
  TransportSlotCount = 1
  Geometry = CYLINDER
  GeometryMajorRadius = 3
  GeometryHeight = 8
  GeometryIsSmall = Yes
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = PhysicsBehavior ModuleTag_02
    Mass = 5
  End
  Behavior = AIUpdateInterface ModuleTag_03
  End
  Locomotor = SET_NORMAL Feet
End
Object Truck
  KindOf = VEHICLE TRANSPORT SELECTABLE
  Geometry = BOX
  GeometryMajorRadius = 12
  GeometryMinorRadius = 8
  GeometryHeight = 10
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = PhysicsBehavior ModuleTag_02
    Mass = 50
  End
  Behavior = TransportContain ModuleTag_03
    Slots = 2
    AllowInsideKindOf = INFANTRY
    ExitDelay = 200
  End
  Behavior = AIUpdateInterface ModuleTag_04
  End
  Locomotor = SET_NORMAL Feet
End
Object Tunnel
  KindOf = STRUCTURE IMMOBILE SELECTABLE FS_BASE_DEFENSE
  Geometry = CYLINDER
  GeometryMajorRadius = 15
  GeometryHeight = 10
  Body = StructureBody ModuleTag_01
    MaxHealth = 500
    InitialHealth = 500
  End
  Behavior = TunnelContain ModuleTag_02
    TimeForFullHeal = 2000
  End
End
Object Palace
  KindOf = STRUCTURE IMMOBILE SELECTABLE FS_BASE_DEFENSE
  Geometry = CYLINDER
  GeometryMajorRadius = 15
  GeometryHeight = 10
  Body = StructureBody ModuleTag_01
    MaxHealth = 500
    InitialHealth = 500
  End
  Behavior = GarrisonContain ModuleTag_02
    ContainMax = 5
    AllowInsideKindOf = INFANTRY
    AllowAlliesInside = Yes
  End
End
";

fn begin(game: (world::Order, u32, usize), party: &[u8]) -> Field {
    orders::fill();
    let mut f = field(game, THINGS);
    f.w.put(ScriptEngine::new(Begin { party: party.to_vec(), ..Default::default() }));
    for player in [0, 1] {
        let player = f.w.the::<PlayerList>().getNthPlayer(player);
        f.w[player].m_playerType = PlayerType::PLAYER_HUMAN
    }
    f
}
fn gives(f: &mut Field, player: u8, who: &[Obj], kind: GameMessage_Type, arguments: &[Argument]) {
    let word = |number: u32| Argument([number, 0, 0, 0]);
    let chosen = std::iter::once(word(1)).chain(who.iter().map(|it| word(f.w.number(*it)))).collect();
    dispatch(&mut f.w, &Message { kind: GameMessage_Type::MSG_CREATE_SELECTED_GROUP, player, arguments: chosen });
    dispatch(&mut f.w, &Message { kind, player, arguments: arguments.to_vec() })
}
fn goesInto(f: &mut Field, player: u8, who: Obj, what: Obj) {
    let number = |it| Argument([it, 0, 0, 0]);
    let into = [number(0), number(f.w.number(what))];
    gives(f, player, &[who], GameMessage_Type::MSG_ENTER, &into)
}
fn inside(w: &W, what: Obj) -> u32 {
    ContainModuleInterface::getContainCount(w, w[what].m_contain.unwrap())
}
fn runs(f: &mut Field, seconds: i32) {
    (0..seconds * f.steps).for_each(|_| logic::update(&mut f.w))
}
fn at(f: &Field, who: Obj) -> Coord3D {
    *f.w[who].getPosition()
}

#[test]
fn what_goes_into_a_tunnel_of_one_comes_out_of_one_of_the_other() {
    for game in GAMES {
        let mut f = begin(game, &[0, 1]);
        let (mine, his) = (f.put(b"Tunnel", 0, 900.0, 300.0), f.put(b"Tunnel", 1, 300.0, 300.0));
        let (man, other) = (f.put(b"Man", 0, 340.0, 300.0), f.put(b"Man", 1, 340.0, 320.0));
        runs(&mut f, 1);
        goesInto(&mut f, 0, man, his);
        goesInto(&mut f, 1, other, his);
        f.until(10, "both are in, though the net of one alone has one place", |w| inside(w, his) == 2);
        assert_eq!(f.w.ask(|w| inside(w, mine)), 2, "{game:?}: it is one net");
        // The second one gives his tunnel away, as somebody does who leaves for good: nobody is buried.
        let team = f.w[f.w.the::<PlayerList>().getNthPlayer(0)].m_defaultTeam;
        f.w.now(his, |w| Object_setTeam(w, his, team));
        assert_eq!(f.w.ask(|w| inside(w, mine)), 2, "{game:?}");
        // Whoever has no tunnel there any more opens that of the other.
        gives(&mut f, 1, &[mine], GameMessage_Type::MSG_EVACUATE, &[]);
        f.until(10, "both are out", |w| inside(w, his) == 0);
        runs(&mut f, 2);
        for who in [man, other] {
            assert!((at(&f, who).x - 900.0).abs() < 80.0, "{game:?}: {:?}", at(&f, who))
        }
    }
}

#[test]
fn one_rides_in_the_truck_of_the_other_beside_his_people_and_stays_his_own() {
    for game in GAMES {
        let mut f = begin(game, &[0, 1]);
        let truck = f.put(b"Truck", 1, 300.0, 300.0);
        let (man, other) = (f.put(b"Man", 0, 340.0, 300.0), f.put(b"Man", 1, 260.0, 300.0));
        runs(&mut f, 1);
        goesInto(&mut f, 1, other, truck);
        f.until(10, "his own is in", |w| inside(w, truck) == 1);
        goesInto(&mut f, 0, man, truck);
        f.until(10, "both are in", |w| inside(w, truck) == 2);
        assert_eq!(f.w.ask(|w| [man, other, truck].map(|it| Object::getPlayerIndex(w, it))), [Some(0), Some(1), Some(1)], "{game:?}");
        // The truck is not his to open: that is for tunnels.
        gives(&mut f, 0, &[truck], GameMessage_Type::MSG_EVACUATE, &[]);
        runs(&mut f, 2);
        assert_eq!(f.w.ask(|w| inside(w, truck)), 2, "{game:?}");
        // Given to the other it goes with both who are in it. By the original's rules they would all get out.
        let team = f.w[f.w.the::<PlayerList>().getNthPlayer(0)].m_defaultTeam;
        f.w.now(truck, |w| Object_setTeam(w, truck, team));
        runs(&mut f, 2);
        assert_eq!(f.w.ask(|w| inside(w, truck)), 2, "{game:?}");
        gives(&mut f, 0, &[truck], GameMessage_Type::MSG_EVACUATE, &[]);
        f.until(10, "both are out", |w| inside(w, truck) == 0)
    }
}

#[test]
fn who_plays_no_mission_together_is_let_in_nowhere() {
    for game in GAMES {
        let mut f = begin(game, &[]);
        let (tunnel, truck) = (f.put(b"Tunnel", 1, 300.0, 300.0), f.put(b"Truck", 1, 300.0, 600.0));
        let men = [(300.0, tunnel), (600.0, truck)].map(|(y, what)| (f.put(b"Man", 0, 340.0, y), what));
        runs(&mut f, 1);
        for (man, what) in men {
            goesInto(&mut f, 0, man, what)
        }
        runs(&mut f, 10);
        assert_eq!(f.w.ask(|w| [tunnel, truck].map(|it| inside(w, it))), [0, 0], "{game:?}");
        // And nobody empties the tunnel of another one.
        let his = f.put(b"Man", 1, 260.0, 300.0);
        runs(&mut f, 1);
        goesInto(&mut f, 1, his, tunnel);
        f.until(10, "his own is in", |w| inside(w, tunnel) == 1);
        gives(&mut f, 0, &[tunnel], GameMessage_Type::MSG_EVACUATE, &[]);
        runs(&mut f, 2);
        assert_eq!(f.w.ask(|w| inside(w, tunnel)), 1, "{game:?}")
    }
}

/// Whose a house is follows from who sits in it. That is for houses of the map: what one has built stays his, also while only the friend's people are in it.
#[test]
fn a_palace_stays_his_who_has_built_it_whoever_sits_in_it() {
    for game in GAMES {
        let mut f = begin(game, &[0, 1]);
        let palace = f.put(b"Palace", 1, 300.0, 300.0);
        let (man, other) = (f.put(b"Man", 0, 340.0, 300.0), f.put(b"Man", 1, 260.0, 300.0));
        runs(&mut f, 1);
        goesInto(&mut f, 0, man, palace);
        f.until(10, "the friend's man is in", |w| inside(w, palace) == 1);
        assert_eq!(f.w.ask(|w| Object::getPlayerIndex(w, palace)), Some(1), "{game:?}");
        goesInto(&mut f, 1, other, palace);
        f.until(10, "his own is in too", |w| inside(w, palace) == 2);
        gives(&mut f, 1, &[palace], GameMessage_Type::MSG_EVACUATE, &[]);
        f.until(10, "both are out", |w| inside(w, palace) == 0);
        assert_eq!(f.w.ask(|w| [man, other, palace].map(|it| Object::getPlayerIndex(w, it))), [Some(0), Some(1), Some(1)], "{game:?}")
    }
}

/// Whoever leaves for good leaves his palace to the friend, and when its people come out it is not his again.
#[test]
fn a_palace_with_people_in_it_stays_with_the_heir_when_they_come_out() {
    for game in GAMES {
        let mut f = begin(game, &[0, 1]);
        let (palace, man) = (f.put(b"Palace", 1, 300.0, 300.0), f.put(b"Man", 1, 340.0, 300.0));
        runs(&mut f, 1);
        goesInto(&mut f, 1, man, palace);
        f.until(10, "he is in", |w| inside(w, palace) == 1);
        f.w.now_nobody(|w| scripts::leaveTo(w, 0, 1));
        gives(&mut f, 0, &[palace], GameMessage_Type::MSG_EVACUATE, &[]);
        f.until(10, "he is out", |w| inside(w, palace) == 0);
        assert_eq!(f.w.ask(|w| [man, palace].map(|it| Object::getPlayerIndex(w, it))), [Some(0), Some(0)], "{game:?}")
    }
}
