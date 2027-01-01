//! What every rule of the simulation stands on. docs/rust.md says how rules are written, docs/fast-order.md what the fast order is.
//!
//! - **Rows.** A class of the original is a struct, all its rows lie side by side, and a pointer is a number: [`Idx`], or [`Mine`] for a row of the one whose turn it is. [`class!`] makes a class known.
//! - **Turns.** A module's `update` gets the world as the one whose turn it is sees it, [`W`]: he reads everybody, writes only himself, and does something to others by naming a deed, [`W::then`].
//! - **Deeds** get the whole world, [`Now`], and count at once, like the C++.
//! - **Two orders.** [`Order::Exact`] is the original's, one after the other, bit for bit. In [`Order::Fast`] many have their turns at the same time, see the others as they were before, and the deeds are done when the
//!   batch is over. A rule stands once and does not know in which order it runs.
//!
//! ```
//! use fields::fields;
//! use std::sync::Arc;
//! use world::*;
//!
//! fields! {
//!     #[derive(Clone)]
//!     pub struct Object, state { m_health: f32 = 100.0, state; m_kills: u32, state; }
//! }
//! class!(Object = 10, shared);
//!
//! /// A turn: he shoots at the other one, if that one lives.
//! fn shoot(w: &mut W, other: Idx<Object>) {
//!     let me = w.whose::<Object>();
//!     if w[other].m_health <= 0.0 { return }
//!     w.then(Rank::of(1), other, move |w| damage(w, me.idx()));
//! }
//! /// A deed: it is done to `w.whose()`.
//! fn damage(w: &mut Now, by: Idx<Object>) {
//!     let me = w.whose::<Object>();
//!     if w[me].m_health <= 0.0 { return }
//!     w[me].m_health -= 60.0;
//!     if w[me].m_health <= 0.0 { w[by].m_kills += 1 }
//! }
//!
//! let mut w = World::new(Order::Fast(1), 1, Arc::new(()), Arc::new(threads::Threads::new(1)));
//! let all = [(); 3].map(|_| w.begin(Object::default()));
//! w.batch(0, 2, Sees::All, |w, i| { w.begin(all[i], 1); shoot(w, all[2]) });
//! assert!(w[all[2]].m_health < 0.0 && w[all[0]].m_kills + w[all[1]].m_kills == 1);
//! ```
//!
//! What would be right in only one of the orders does not compile. A turn writes to nobody else:
//! ```compile_fail,E0594
//! # use {fields::fields, world::*};
//! # fields! { #[derive(Clone)] pub struct Object, state { m_health: f32, state; } }
//! # class!(Object = 10, shared);
//! fn rule(w: &mut W, other: Idx<Object>) { w[other].m_health = 0.0 }
//! ```
//! It does not look at what only the other one knows, for he may be writing to it:
//! ```compile_fail,E0277
//! # use {fields::fields, world::*};
//! # fields! { #[derive(Clone)] pub struct Plan, state { m_step: u32, state; } }
//! # class!(Plan = 10, private);
//! fn rule(w: &mut W, his: Idx<Plan>) -> u32 { w[his].m_step }
//! ```
//! A deed answers nothing, for in the fast order it has not been done yet:
//! ```compile_fail,E0308
//! # use {fields::fields, world::*};
//! # fields! { #[derive(Clone)] pub struct Object, state { m_health: f32, state; } }
//! # class!(Object = 10, shared);
//! fn rule(w: &mut W, other: Idx<Object>) -> bool { w.then(Rank::of(1), other, |w| w[w.whose::<Object>()].m_health > 0.0) }
//! ```
//! It takes no reference into the world with it, for the world has gone on when it is done:
//! ```compile_fail
//! # use {fields::fields, world::*};
//! # fields! { #[derive(Clone)] pub struct Object, state { m_health: f32, state; } }
//! # class!(Object = 10, shared);
//! fn rule(w: &mut W, other: Idx<Object>) { let him = &w[other]; w.then(Rank::of(1), other, move |w| { let me = w.whose::<Object>(); w[me].m_health = him.m_health }) }
//! ```
//! A turn does not call what needs the whole world:
//! ```compile_fail,E0308
//! # use {fields::fields, world::*};
//! # fields! { #[derive(Clone)] pub struct Object, state { m_health: f32, state; } }
//! # class!(Object = 10, shared);
//! fn kill(w: &mut Now, victim: Idx<Object>) { w[victim].m_health = 0.0 }
//! fn rule(w: &mut W, other: Idx<Object>) { kill(w, other) }
//! ```

mod batch;
mod class;
mod deeds;
mod handles;
mod pools;
mod slots;
mod state;
mod touched;
mod turn;
mod updates;
mod watch;
mod world;

pub use batch::Sees;
pub use class::{Class, ClassInfo, Is, Shared};
pub use deeds::{Rank, readAgain};
pub use handles::{Idx, Mine, Pointed};
pub use slots::{Slot, missing, missingTimes, notYet};
pub use state::Difference;
pub use threads::clock;
pub use turn::{Now, W};
pub use updates::*;
pub use watch::{Spent, Stage, Watch};
pub use world::{Done, One, Order, World};
