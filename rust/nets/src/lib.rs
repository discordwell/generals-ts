//! Runs the large nets that make pictures larger, on the processor: ESRGAN (RRDB), the compact one of Real-ESRGAN, SPAN, RealPLKSR with DySample, and DAT. They are for making a set of pictures once, on a machine
//! that has the time: a picture of 256 by 256 points takes DAT a minute of one thread, the others a third of it. What a player's machine makes by itself is the crate enlarge.
//! `larger` makes a picture of a game four times as wide and high with several of them.
//!
//! Build it for the processor it runs on (RUSTFLAGS="-C target-cpu=native"): with AVX-512 it takes half as long.

#![allow(clippy::disallowed_methods, clippy::disallowed_types)] // A picture may have other last bits on another machine.

mod kinds;
mod larger;
mod ops;
mod quick;
mod relief;
mod weights;
mod wide;

pub use kinds::Net;
pub use larger::{Small, larger, looks_sharpened};
pub use ops::{T, set_threads};
pub use relief::{RELIEF_DEEPEST, relief};
pub use weights::Weights;
