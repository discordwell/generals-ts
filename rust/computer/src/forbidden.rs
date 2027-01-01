//! What a computer player leaves out since the pro rules of the game do not let him have it: docs/pro-rules.md.

use object::{Player, ThingTemplateRef};
use world::{Idx, W};

/// Stand-in until a world knows the pro rules of its game.
pub fn areProRulesOn(_: &W) -> bool {
    false
}
pub fn isOutOfReach(_: &W, _: Idx<Player>, _: ThingTemplateRef) -> bool {
    false
}
