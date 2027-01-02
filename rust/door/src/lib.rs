//! The door between the engine and whoever plays without it: a person's machine that only draws, a program, a net. Behind it there are bytes and nothing else: a letter out (`seen`), orders in.
//!
//! - [`Door`] reads the running engine once behind a step, for all at once: what there is, who sees it, what has happened. It gives a `seen::World`, and only that knows who may know what.
//! - [`Viewer`] is one player behind the door, or somebody who watches. It writes his letters and turns the names in his orders back into things. Viewers need nothing of each other, so each can have a thread.
//!
//! docs/seen-only.md says what may go out, docs/players.md how somebody writes a player.

mod arena;
mod book;
mod capture;
mod deeds;
mod heard;
mod legal;
mod matches;
mod notes;
mod orders;
mod outfits;
mod viewer;
pub mod witness;
pub use arena::Arena;
pub use book::{bookOf, groundOf};
pub use capture::{Door, WATCHER};
pub use deeds::*;
pub use legal::isLegal;
pub use matches::*;
pub use orders::{Limit, Refused};
pub use outfits::Outfits;
pub use viewer::{Viewer, Who};
