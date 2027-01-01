//! Who has won a match is known when it is decided, and is still right when the winner has gone home too.

#![cfg(not(target_family = "wasm"))]

#[allow(dead_code)]
#[path = "../../logic/tests/field/mod.rs"]
mod field;
use field::*;
use line::Decided;
use object::*;
use players::VictoryConditions;

const THINGS: &str = "
Object House
  KindOf = STRUCTURE
  Geometry = BOX
  GeometryMajorRadius = 12
  GeometryMinorRadius = 8
  GeometryHeight = 10
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
    InitialHealth = 100
  End
End
";

#[test]
fn whoever_has_won_is_still_the_winner_when_he_has_gone_home_too() {
    for game in GAMES {
        let mut f = field(game, THINGS);
        f.w.the_mut::<VictoryConditions>().m_players = Players::of(1) | Players::of(2);
        let houses = [f.put(b"House", 1, 300.0, 300.0), f.put(b"House", 2, 900.0, 900.0)];
        let mut decided = Decided::default();
        let mut play = |f: &mut Field| {
            for _ in 0..f.steps {
                logic::update(&mut f.w);
                decided.look(&f.w, |slot| (slot < 2).then_some(slot + 1))
            }
            decided.winners().to_vec()
        };
        assert!(play(&mut f).is_empty());
        for house in [houses[1], houses[0]] {
            f.w.now_nobody(|w| TheGameLogic_destroyObject(w, house));
            assert_eq!(play(&mut f), [0])
        }
    }
}
