//! Four at once: what thousands of units need in a frame. Each function gives in each lane the same bits as the one for a single number, on every machine; `rust/x node mathjudge` with the
//! tests `same:...` proves it over all floats there are.
//!
//! The numbers of four units lie side by side: `F32x4::load(&x[i..])` takes those of the units i to i + 3 out of a row.
use std::ops::{Add, BitAnd, BitOr, BitXor, Div, Mul, Neg, Not, Sub};

mod functions;
pub use functions::*;

#[cfg(target_arch = "aarch64")]
#[path = "arm.rs"]
mod machine;
#[cfg(target_arch = "wasm32")]
#[path = "wasm.rs"]
mod machine;
#[cfg(target_arch = "x86_64")]
#[path = "x86.rs"]
mod machine;

use machine as m;

/** Four floats. */
#[derive(Clone, Copy)]
#[repr(transparent)]
pub struct F32x4(m::F);

/** Four ints. They wrap. */
#[derive(Clone, Copy)]
#[repr(transparent)]
pub struct I32x4(m::I);

/** Yes or no for each lane. */
#[derive(Clone, Copy)]
#[repr(transparent)]
pub struct Mask4(m::I);

impl F32x4 {
    pub const LANES: usize = 4;

    #[inline(always)]
    pub fn splat(x: f32) -> F32x4 {
        F32x4(m::f_splat(x))
    }
    #[inline(always)]
    pub fn from_array(a: [f32; 4]) -> F32x4 {
        // SAFETY: both are sixteen bytes, any of which are good.
        F32x4(unsafe { std::mem::transmute::<[f32; 4], m::F>(a) })
    }
    #[inline(always)]
    pub fn to_array(self) -> [f32; 4] {
        // SAFETY: both are sixteen bytes, any of which are good.
        unsafe { std::mem::transmute::<m::F, [f32; 4]>(self.0) }
    }
    /** The first four of a row. */
    #[inline(always)]
    pub fn load(from: &[f32]) -> F32x4 {
        F32x4::from_array(*from.first_chunk().expect("four floats"))
    }
    #[inline(always)]
    pub fn store(self, to: &mut [f32]) {
        *to.first_chunk_mut().expect("four floats") = self.to_array();
    }
    #[inline(always)]
    pub fn sqrt(self) -> F32x4 {
        F32x4(m::f_sqrt(self.0))
    }
    #[inline(always)]
    pub fn abs(self) -> F32x4 {
        F32x4::from_bits(self.to_bits() & I32x4::splat(i32::MAX))
    }
    /** For what stays inside of the engine. Whoever shows the bits of a NaN asks realBits lane by lane. */
    #[inline(always)]
    pub fn to_bits(self) -> I32x4 {
        I32x4(m::f_bits(self.0))
    }
    #[inline(always)]
    pub fn from_bits(bits: I32x4) -> F32x4 {
        F32x4(m::i_float(bits.0))
    }
    /** toInt */
    #[inline(always)]
    pub fn to_int(self) -> I32x4 {
        I32x4(m::to_int(self.0))
    }
    #[inline(always)]
    pub fn lt(self, b: F32x4) -> Mask4 {
        Mask4(m::f_lt(self.0, b.0))
    }
    #[inline(always)]
    pub fn le(self, b: F32x4) -> Mask4 {
        Mask4(m::f_le(self.0, b.0))
    }
    #[inline(always)]
    pub fn gt(self, b: F32x4) -> Mask4 {
        b.lt(self)
    }
    #[inline(always)]
    pub fn ge(self, b: F32x4) -> Mask4 {
        b.le(self)
    }
    #[inline(always)]
    pub fn eq(self, b: F32x4) -> Mask4 {
        Mask4(m::f_eq(self.0, b.0))
    }
}

impl I32x4 {
    #[inline(always)]
    pub fn splat(x: i32) -> I32x4 {
        I32x4(m::i_splat(x))
    }
    #[inline(always)]
    pub fn from_array(a: [i32; 4]) -> I32x4 {
        // SAFETY: both are sixteen bytes, any of which are good.
        I32x4(unsafe { std::mem::transmute::<[i32; 4], m::I>(a) })
    }
    #[inline(always)]
    pub fn to_array(self) -> [i32; 4] {
        // SAFETY: both are sixteen bytes, any of which are good.
        unsafe { std::mem::transmute::<m::I, [i32; 4]>(self.0) }
    }
    /** The first four of a row. */
    #[inline(always)]
    pub fn load(from: &[i32]) -> I32x4 {
        I32x4::from_array(*from.first_chunk().expect("four ints"))
    }
    #[inline(always)]
    pub fn store(self, to: &mut [i32]) {
        *to.first_chunk_mut().expect("four ints") = self.to_array();
    }
    #[inline(always)]
    pub fn to_float(self) -> F32x4 {
        F32x4(m::to_float(self.0))
    }
    /** Of what is an UnsignedInt. */
    #[inline(always)]
    pub fn unsigned_to_float(self) -> F32x4 {
        F32x4(m::unsigned_to_float(self.0))
    }
    #[inline(always)]
    pub fn shl<const N: i32>(self) -> I32x4 {
        I32x4(m::shl::<N>(self.0))
    }
    /** With the sign. */
    #[inline(always)]
    pub fn shr<const N: i32>(self) -> I32x4 {
        I32x4(m::shr::<N>(self.0))
    }
    #[inline(always)]
    pub fn unsigned_shr<const N: i32>(self) -> I32x4 {
        I32x4(m::unsigned_shr::<N>(self.0))
    }
    #[inline(always)]
    pub fn eq(self, b: I32x4) -> Mask4 {
        Mask4(m::i_eq(self.0, b.0))
    }
    #[inline(always)]
    pub fn gt(self, b: I32x4) -> Mask4 {
        Mask4(m::i_gt(self.0, b.0))
    }
    #[inline(always)]
    pub fn lt(self, b: I32x4) -> Mask4 {
        b.gt(self)
    }
}

impl Mask4 {
    /** `a` where it is yes, and `b` elsewhere. */
    #[inline(always)]
    pub fn select(self, a: F32x4, b: F32x4) -> F32x4 {
        F32x4::from_bits(self.select_int(a.to_bits(), b.to_bits()))
    }
    #[inline(always)]
    pub fn select_int(self, a: I32x4, b: I32x4) -> I32x4 {
        I32x4(m::select(self.0, a.0, b.0))
    }
    /** `a` where it is yes, and 0 elsewhere. */
    #[inline(always)]
    pub fn keep(self, a: F32x4) -> F32x4 {
        F32x4::from_bits(I32x4(m::and(a.to_bits().0, self.0)))
    }
    /** `a` where it is no, and 0 elsewhere. */
    #[inline(always)]
    pub fn drop(self, a: F32x4) -> F32x4 {
        F32x4::from_bits(self.drop_int(a.to_bits()))
    }
    #[inline(always)]
    pub fn drop_int(self, a: I32x4) -> I32x4 {
        I32x4(m::and_not(a.0, self.0))
    }
    #[inline(always)]
    pub fn any(self) -> bool {
        self.bits() != 0
    }
    #[inline(always)]
    pub fn all(self) -> bool {
        self.bits() == 15
    }
    /** Lane 0 in the lowest bit. */
    #[inline(always)]
    pub fn bits(self) -> u8 {
        m::bitmask(self.0)
    }
}

macro_rules! operators {
    ($($name:ident: $trait:ident $method:ident $f:ident;)+) => { $(
        impl $trait for $name {
            type Output = $name;
            #[inline(always)]
            fn $method(self, b: $name) -> $name {
                $name(m::$f(self.0, b.0))
            }
        }
    )+ };
}
operators! {
    F32x4: Add add f_add; F32x4: Sub sub f_sub; F32x4: Mul mul f_mul; F32x4: Div div f_div;
    I32x4: Add add i_add; I32x4: Sub sub i_sub; I32x4: Mul mul i_mul;
    I32x4: BitAnd bitand and; I32x4: BitOr bitor or; I32x4: BitXor bitxor xor;
    Mask4: BitAnd bitand and; Mask4: BitOr bitor or;
}
impl Neg for F32x4 {
    type Output = F32x4;
    #[inline(always)]
    fn neg(self) -> F32x4 {
        F32x4::from_bits(self.to_bits() ^ I32x4::splat(i32::MIN))
    }
}
impl Not for Mask4 {
    type Output = Mask4;
    #[inline(always)]
    fn not(self) -> Mask4 {
        Mask4(m::xor(self.0, m::i_splat(-1)))
    }
}
