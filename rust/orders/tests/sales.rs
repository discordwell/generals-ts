//! What can be sold is what the window has a button for, and what makes something every so often has its button in the window of the timer and not in a command set: nobody could sell a supply drop zone.

#![allow(clippy::unwrap_used)]

#[path = "../../logic/tests/field/mod.rs"]
#[allow(dead_code)]
mod field;

use enums::*;
use field::*;
use orders::*;

const THINGS: &str = "
Object Zone
  KindOf = STRUCTURE IMMOBILE SELECTABLE
  Body = ActiveBody ModuleTag_01
    MaxHealth = 1000
    InitialHealth = 1000
  End
  Behavior = OCLUpdate ModuleTag_02
    MinDelay = 100000
    MaxDelay = 100000
  End
End
Object Derrick
  KindOf = STRUCTURE IMMOBILE SELECTABLE TECH_BUILDING
  Body = ActiveBody ModuleTag_01
    MaxHealth = 1000
    InitialHealth = 1000
  End
  Behavior = OCLUpdate ModuleTag_02
    MinDelay = 100000
    MaxDelay = 100000
  End
End
Object Ruin
  KindOf = STRUCTURE IMMOBILE SELECTABLE
  Body = ActiveBody ModuleTag_01
    MaxHealth = 1000
    InitialHealth = 1000
  End
End
";

#[test]
fn what_has_a_timer_can_be_sold_and_what_has_no_button_cannot() {
    let mut field = field((FAST, 60, 1), THINGS);
    let isSold = [b"Zone" as &[u8], b"Derrick", b"Ruin"].map(|name| {
        let it = field.put(name, 0, 500.0, 500.0);
        let words = [1, field.w.number(it)].map(|word| Argument([word, 0, 0, 0])).to_vec();
        dispatch(&mut field.w, &Message { kind: GameMessage_Type::MSG_CREATE_SELECTED_GROUP, player: 0, arguments: words });
        dispatch(&mut field.w, &Message { kind: GameMessage_Type::MSG_SELL, player: 0, arguments: vec![] });
        field.w[it].m_status.test(ObjectStatusTypes::OBJECT_STATUS_SOLD)
    });
    assert_eq!(isSold, [true, false, false])
}
