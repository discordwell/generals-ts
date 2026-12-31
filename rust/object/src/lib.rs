//! The things of the game: what every area looks into. A struct stands here when others ask for its fields; what the class does stands in the crate of its area, as `#[members] impl` (docs/rust.md).

mod areas;
mod calls;
mod damage;
mod modules;
mod object;
mod physics;
pub use areas::*;
pub use calls::*;
pub use damage::*;
pub use modules::*;
pub use object::*;
pub use physics::*;

// What every rule needs, so that one line brings it: `use object::*`.
pub use rules::*;
pub use world::{self, BehaviorModule, Idx, Mine, Now, SleepTime, UPDATE_SLEEP_FOREVER, UPDATE_SLEEP_NONE, UpdateModule, W, class};

use enums::ObjectID;
use world::{Is, Rank};

/// The numbers of all classes that have rows. BehaviorModule and UpdateModule are 1 and 2. The ones of modules follow when their areas come: a number is given once and stays, since it stands in the state as bytes.
pub mod classes {
    pub const OBJECT: u16 = 3;
    pub const TEAM: u16 = 4;
    pub const WEAPON: u16 = 5;
    pub const AI_ATTACK_STATE: u16 = 6;
    pub const PHYSICS_BEHAVIOR: u16 = 20;
    pub const ACTIVE_BODY: u16 = 21;
    pub const OPEN_CONTAIN: u16 = 22;
    pub const GARRISON_CONTAIN: u16 = 23;
    pub const AI_UPDATE_INTERFACE: u16 = 24;
}
/// What there is once.
pub mod ones {
    pub const MODULE_CLASSES: usize = 0;
    pub const PLAYERS: usize = 1;
    pub const HISTORIC_DAMAGE: usize = 2;
    pub const TERRAIN_LOGIC: usize = 3;
    pub const PARTITION_MANAGER: usize = 4;
    pub const GAME_LOGIC: usize = 5;
}
/// In which order the fast order does what a batch has left: docs/fast-order.md.
pub mod rank {
    use super::Rank;
    /// Who gets something that only one can have: a door, a place, a dock
    pub const CLAIM: Rank = Rank::of(10);
    /// Shots: whom they hit is seen when the batch is over, and what it does to him
    pub const DAMAGE: Rank = Rank::of(20);
    /// In and out
    pub const CONTAIN: Rank = Rank::of(30);
    /// Orders and words to an AI, new owners
    pub const ORDER: Rank = Rank::of(40);
    /// Whatever is made
    pub const MAKE: Rank = Rank::ofMakers(50);
    pub const MONEY: Rank = Rank::of(60);
    /// Counts, cells and sight: what is a sum
    pub const COUNT: Rank = Rank::of(70);
}

class!(Object = classes::OBJECT, shared);
class!(Team = classes::TEAM, shared);
class!(Weapon = classes::WEAPON, shared);
class!(AIAttackState = classes::AI_ATTACK_STATE, private);

/// Whose turn it is, and the original's names for what the world knows.
pub trait Turn {
    fn me(&self) -> Mine<Object>;
    fn findObjectByID(&self, id: ObjectID) -> Option<Obj>;
    fn getID(&self, object: Obj) -> ObjectID;
}
impl Turn for W<'_> {
    #[inline(always)]
    fn me(&self) -> Mine<Object> {
        self.whose()
    }
    #[inline(always)]
    fn findObjectByID(&self, id: ObjectID) -> Option<Obj> {
        self.find(id.0 as u32)
    }
    #[inline(always)]
    fn getID(&self, object: Obj) -> ObjectID {
        ObjectID(self.number(object) as i32)
    }
}

/// All templates: `rules(w).TheWeaponStore[weapon]`. They can be held while the world changes.
#[inline(always)]
pub fn rules<'a>(w: &W<'a>) -> &'a Rules {
    w.rules()
}
/// getModuleData: `data::<PhysicsBehaviorModuleData>(w, this)`, of the module's own class or of one above it.
pub fn data<'a, D: ModuleData>(w: &W<'a>, this: Idx<impl Is<BehaviorModule>>) -> &'a D {
    rules(w).moduleDatas.get(w.moduleData(this.up()))
}
