//! The arithmetic of the engine: the same bits as the original's on every machine. docs/rust.md says what stands where and how it is proven.
//!
//! A name is the original's, with the endings that src/engine gives to a function with several signatures. What the C++ writes into a parameter comes back
//! as the result, and its operators are Rust's.
#![allow(non_snake_case, non_upper_case_globals, non_camel_case_types)]

pub mod aabox;
pub mod basetype;
pub mod bezier;
pub mod castres;
pub mod colmath;
pub mod crc;
pub mod four;
pub mod frustum;
#[rustfmt::skip]
#[allow(clippy::all)]
pub mod gamemath;
pub mod line2d;
pub mod lineseg;
pub mod matrix3;
pub mod matrix3d;
pub mod matrix4;
pub mod obbox;
pub mod plane;
pub mod quat;
pub mod randomvalue;
pub mod real;
pub mod sphere;
pub mod tri;
pub mod trig;
pub mod unitrandom;
pub mod vector2;
pub mod vector3;
pub mod vector4;
pub mod wwmath;
