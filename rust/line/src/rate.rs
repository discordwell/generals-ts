//! A game goes on with 30 steps a second in place of 60, or with 60 again, because one of its players' machines cannot do more, or can again. The relay says so in the frames (src/net/game.ts), and a page that plays alone says it to itself
//! (src/rust/steps.ts). It is an order like any other, so all machines do it at the head of the same step, and recordings have it.

use crate::Start;
use enums::GameMessage_Type;
use files::Disk;
use object::Rules;
use std::sync::Arc;
use weapons::DumbProjectileBehavior;
use world::World;

/// Ours, beside those of src/engine/takeover.ts. Its one argument: how many steps a second there are from now on
pub const MSG_STEPS: GameMessage_Type = GameMessage_Type(1802);

/// The rules of a game for each number of steps, as soon as somebody has asked for them
pub struct RulesByRate {
    folders: [Arc<dyn Disk>; 2],
    all: Vec<Arc<Rules>>,
}
impl RulesByRate {
    pub fn new(folders: &[Arc<dyn Disk>; 2], first: Arc<Rules>) -> RulesByRate {
        RulesByRate { folders: folders.clone(), all: vec![first] }
    }
    pub fn of(&mut self, began: &Start, steps: u32) -> Arc<Rules> {
        if let Some(rules) = self.all.iter().find(|rules| rules.steps() == steps) {
            return rules.clone();
        }
        let rules = began.rules(&self.folders, steps).unwrap_or_else(|error| panic!("the rules for {steps} steps a second: {error}"));
        self.all.push(rules.clone());
        rules
    }
}

/// Everything in this world lasts as long as before and is as fast.
pub fn goOnWith(w: &mut World, rules: Arc<Rules>) {
    let steps = rules.steps();
    w.goOnWith(steps, rules);
    DumbProjectileBehavior::goOnWith(w, steps)
}
