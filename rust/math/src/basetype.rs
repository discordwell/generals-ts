/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

// Translated to Rust and changed: Lib/BaseType.h. The reference has cut it into Coord2D.h, Region3D.h, BaseFunctions.h and so on, and has added functions: those are here too.

use crate::real::{lowBits, realBits, toInt};
use crate::trig::{ACos, Sqrt};
use std::ops::{Add, AddAssign, Neg, Sub, SubAssign};
use std::sync::atomic::{AtomicBool, Ordering};

static GENERALS: AtomicBool = AtomicBool::new(false);

/** Which game runs. The C++ is compiled once for each of the two, with RTS_GENERALS or RTS_ZEROHOUR. */
pub struct RTS;
impl RTS {
    #[inline(always)]
    pub fn GENERALS() -> bool {
        GENERALS.load(Ordering::Relaxed)
    }
    /** Once, before an engine starts. */
    pub fn setGenerals(on: bool) {
        GENERALS.store(on, Ordering::Relaxed);
    }
}

/** A 32-bit float. */
pub type Real = f32;
pub type Int = i32;
pub type UnsignedInt = u32;
pub type Short = i16;
pub type UnsignedShort = u16;
pub type Byte = i8;
pub type UnsignedByte = u8;
pub type Bool = bool;

pub const PI: Real = 3.14159265359;
pub const TWO_PI: Real = 6.28318530718;

/** Of a Real. */
#[inline(always)]
pub fn sqr(x: Real) -> Real {
    x * x
}

/** As in Electronic Arts' release, with `val` in the middle. */
#[inline]
pub fn clamp<T: PartialOrd>(lo: T, val: T, hi: T) -> T {
    if val < lo {
        lo
    } else if val > hi {
        hi
    } else {
        val
    }
}

pub fn sign(x: Real) -> Int {
    (x > 0.0) as Int - (x < 0.0) as Int
}

pub fn rad2deg(rad: Real) -> Real {
    rad * (180.0 / PI)
}
pub fn deg2rad(deg: Real) -> Real {
    deg * (PI / 180.0)
}

/** Halves go away from zero, as in the reference. The original rounds as the processor is set. Infinity gives the smallest int. */
#[inline]
pub fn fast_float2long_round(f: Real) -> Int {
    let whole = toInt(f);
    let rest = f - whole as Real;
    if whole == Int::MIN { whole } else { whole + (rest >= 0.5) as Int - (rest <= -0.5) as Int }
}

/** Cuts off. From 2 to the power of 32 on the C++ loses bits that are no fraction: its shift count wraps. */
#[inline]
pub fn fast_float_trunc(f: Real) -> Real {
    if f.abs() < 4294967296.0 {
        return f.trunc() + 0.0; // never -0
    }
    let bits = realBits(f) as i32;
    let exp = (bits >> 23) & 0xff;
    Real::from_bits((bits & (0xff800000_u32 as i32).wrapping_shr((exp - 127) as u32)) as u32)
}

/** The largest float below 1 */
const almost1: Real = 0.99999994;

/** A fault of the C++, in Zero Hour only: a negative whole number becomes the next lower one, so -2 becomes -3. */
#[inline]
pub fn fast_float_floor(f: Real) -> Real {
    fast_float_trunc(if f < 0.0 { f - almost1 } else { f })
}

/** A fault of the C++, in Zero Hour only: a positive whole number becomes the next higher one, so 2 becomes 3. */
#[inline]
pub fn fast_float_ceil(f: Real) -> Real {
    fast_float_trunc(if f >= 0.0 { f + almost1 } else { f })
}

/** `fast_float2long_round(fast_float_ceil(x))` in the C++. What comes out of the inner one is whole, so to cut off once is enough. */
#[inline]
pub fn REAL_TO_INT_CEIL(x: Real) -> Int {
    toInt(if RTS::GENERALS() {
        x.ceil()
    } else if x >= 0.0 {
        x + almost1
    } else {
        x
    })
}
#[inline]
pub fn REAL_TO_INT_FLOOR(x: Real) -> Int {
    toInt(if RTS::GENERALS() {
        x.floor()
    } else if x < 0.0 {
        x - almost1
    } else {
        x
    })
}

/** These cut off. */
#[inline(always)]
pub fn REAL_TO_INT(x: Real) -> Int {
    toInt(x)
}
#[inline(always)]
pub fn REAL_TO_UNSIGNEDINT(x: Real) -> UnsignedInt {
    lowBits(x) as UnsignedInt
}
#[inline(always)]
pub fn REAL_TO_SHORT(x: Real) -> Short {
    toInt(x) as Short
}
#[inline(always)]
pub fn REAL_TO_UNSIGNEDSHORT(x: Real) -> UnsignedShort {
    toInt(x) as UnsignedShort
}
#[inline(always)]
pub fn REAL_TO_BYTE(x: Real) -> Byte {
    toInt(x) as Byte
}
#[inline(always)]
pub fn REAL_TO_UNSIGNEDBYTE(x: Real) -> UnsignedByte {
    toInt(x) as UnsignedByte
}
#[inline(always)]
pub fn DOUBLE_TO_INT(x: f64) -> Int {
    toInt(x)
}
#[inline(always)]
pub fn DOUBLE_TO_REAL(x: f64) -> Real {
    x as Real
}
#[inline(always)]
pub fn INT_TO_REAL(x: Int) -> Real {
    x as Real
}

/** real-valued range defined by low and high values */
#[repr(C)]
#[derive(Clone, Copy, Default, Debug, PartialEq)]
pub struct RealRange {
    pub lo: Real,
    pub hi: Real,
}

impl RealRange {
    pub const fn new(lo: Real, hi: Real) -> RealRange {
        RealRange { lo, hi }
    }
    pub fn zero(&mut self) {
        *self = RealRange::default();
    }
    pub fn is(&self, value: Real) -> Bool {
        self.lo == value && self.hi == value
    }
    /** combine the given range with us such that we now encompass both ranges */
    pub fn combine(&mut self, other: &RealRange) {
        self.lo = if self.lo < other.lo { self.lo } else { other.lo };
        self.hi = if self.hi > other.hi { self.hi } else { other.hi };
    }
}

/** What the four coordinates have alike. `plus` and so on say how the numbers add up: an Int wraps. */
macro_rules! coordinates {
    ($name:ident of $number:ty { $($c:ident)+ } $plus:expr, $minus:expr, $negated:expr) => {
        #[repr(C)]
        #[derive(Clone, Copy, Default, Debug, PartialEq)]
        pub struct $name {
            $(pub $c: $number,)+
        }

        impl $name {
            #[inline(always)]
            pub const fn new($($c: $number),+) -> $name {
                $name { $($c),+ }
            }
            pub fn zero(&mut self) {
                *self = $name::default();
            }
            pub fn is(&self, value: $number) -> Bool {
                $(self.$c == value)&&+
            }
            pub fn set(&mut self, $($c: $number),+) {
                $(self.$c = $c;)+
            }
            #[inline]
            pub fn updateMin(&mut self, other: &$name) {
                $(if self.$c > other.$c { self.$c = other.$c })+
            }
            #[inline]
            pub fn updateMax(&mut self, other: &$name) {
                $(if self.$c < other.$c { self.$c = other.$c })+
            }
        }

        /** In the order of its fields, as an INI file and a saved game have it. */
        impl From<[$number; [$(stringify!($c)),+].len()]> for $name {
            fn from([$($c),+]: [$number; [$(stringify!($c)),+].len()]) -> $name {
                $name { $($c),+ }
            }
        }
        impl From<$name> for [$number; [$(stringify!($c)),+].len()] {
            fn from(of: $name) -> Self {
                [$(of.$c),+]
            }
        }

        impl Add for $name {
            type Output = $name;
            #[inline(always)]
            fn add(self, b: $name) -> $name {
                $name { $($c: $plus(self.$c, b.$c)),+ }
            }
        }
        impl Sub for $name {
            type Output = $name;
            #[inline(always)]
            fn sub(self, b: $name) -> $name {
                $name { $($c: $minus(self.$c, b.$c)),+ }
            }
        }
        impl Neg for $name {
            type Output = $name;
            #[inline(always)]
            fn neg(self) -> $name {
                $name { $($c: $negated(self.$c)),+ }
            }
        }
        impl AddAssign for $name {
            #[inline(always)]
            fn add_assign(&mut self, b: $name) {
                *self = *self + b;
            }
        }
        impl SubAssign for $name {
            #[inline(always)]
            fn sub_assign(&mut self, b: $name) {
                *self = *self - b;
            }
        }
    };
}

coordinates!(Coord2D of Real { x y } |a: Real, b: Real| a + b, |a: Real, b: Real| a - b, |a: Real| -a);
coordinates!(Coord3D of Real { x y z } |a: Real, b: Real| a + b, |a: Real, b: Real| a - b, |a: Real| -a);
coordinates!(ICoord2D of Int { x y } Int::wrapping_add, Int::wrapping_sub, Int::wrapping_neg);
coordinates!(ICoord3D of Int { x y z } Int::wrapping_add, Int::wrapping_sub, Int::wrapping_neg);

impl Coord2D {
    #[inline]
    pub fn length(&self) -> Real {
        Sqrt(self.lengthSqr())
    }
    #[inline]
    pub fn lengthSqr(&self) -> Real {
        self.x * self.x + self.y * self.y
    }

    #[inline]
    pub fn normalize(&mut self) {
        let len = self.length();
        if len != 0.0 {
            self.x /= len;
            self.y /= len;
        }
    }

    /** turn 2D vector into angle (where angle 0 is down the +x axis) */
    pub fn toAngle(&self) -> Real {
        let len = self.length();
        if len == 0.0 {
            return 0.0;
        }

        // Generals multiplies by 1/length and asks the sign of that product. Zero Hour divides.
        let (mut c, y) = if RTS::GENERALS() { (self.x * (1.0 / len), self.y * (1.0 / len)) } else { (self.x / len, self.y) };

        // bound it in case of numerical error
        if c < -1.0 {
            c = -1.0;
        } else if c > 1.0 {
            c = 1.0;
        }

        if y < 0.0 { -ACos(c) } else { ACos(c) }
    }
}

impl ICoord2D {
    pub fn length(&self) -> Int {
        toInt((self.lengthSqr() as f64).sqrt())
    }
    pub fn lengthSqr(&self) -> Int {
        self.x.wrapping_mul(self.x).wrapping_add(self.y.wrapping_mul(self.y))
    }
}

impl Coord3D {
    pub fn asCoord2D(&self) -> Coord2D {
        Coord2D::new(self.x, self.y)
    }

    #[inline]
    pub fn length(&self) -> Real {
        Sqrt(self.lengthSqr())
    }
    #[inline]
    pub fn lengthSqr(&self) -> Real {
        self.x * self.x + self.y * self.y + self.z * self.z
    }

    #[inline]
    pub fn normalize(&mut self) {
        let len = self.length();
        if len != 0.0 {
            self.x /= len;
            self.y /= len;
            self.z /= len;
        }
    }

    #[inline]
    pub fn crossProduct(a: &Coord3D, b: &Coord3D) -> Coord3D {
        Coord3D { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x }
    }

    pub fn scale(&mut self, scale: Real) {
        self.x *= scale;
        self.y *= scale;
        self.z *= scale;
    }
}

impl ICoord3D {
    pub fn asICoord2D(&self) -> ICoord2D {
        ICoord2D::new(self.x, self.y)
    }
    pub fn length(&self) -> Int {
        toInt((self.lengthSqr() as f64).sqrt())
    }
    pub fn lengthSqr(&self) -> Int {
        self.x.wrapping_mul(self.x).wrapping_add(self.y.wrapping_mul(self.y)).wrapping_add(self.z.wrapping_mul(self.z))
    }
}

/** What the four regions have alike. */
macro_rules! regions {
    ($name:ident of $corner:ident of $number:ty { $($c:ident)+ } $united:ident) => {
        #[repr(C)]
        #[derive(Clone, Copy, Default, Debug, PartialEq)]
        pub struct $name {
            pub lo: $corner,
            pub hi: $corner,
        }

        impl $name {
            pub const fn new(lo: $corner, hi: $corner) -> $name {
                $name { lo, hi }
            }
            pub fn zero(&mut self) {
                *self = $name::default();
            }
            pub fn is(&self, value: $number) -> Bool {
                self.lo.is(value) && self.hi.is(value)
            }

            /** Keep only the overlapping portion of both regions. */
            pub fn intersectWith(&mut self, other: &$name) {
                self.lo.updateMax(&other.lo);
                self.hi.updateMin(&other.hi);
            }
            /** Expand to include the point. */
            pub fn uniteWith(&mut self, point: &$corner) {
                self.lo.updateMin(point);
                self.hi.updateMax(point);
            }
            pub fn $united(&mut self, other: &$name) {
                self.lo.updateMin(&other.lo);
                self.hi.updateMax(&other.hi);
            }

            /** With the border. */
            #[inline]
            pub fn contains(&self, point: &$corner) -> Bool {
                $(self.lo.$c <= point.$c && point.$c <= self.hi.$c)&&+
            }
            /** Without the border. */
            #[inline]
            pub fn containsWithin(&self, point: &$corner) -> Bool {
                $(self.lo.$c < point.$c && point.$c < self.hi.$c)&&+
            }
            /** With the border. */
            pub fn containsRegion(&self, other: &$name) -> Bool {
                $(self.lo.$c <= other.lo.$c && other.hi.$c <= self.hi.$c)&&+
            }
            /** Without the border. */
            pub fn containsRegionWithin(&self, other: &$name) -> Bool {
                $(self.lo.$c < other.lo.$c && other.hi.$c < self.hi.$c)&&+
            }
        }
    };
}

/* bounds of 2D rectangular region */
regions!(Region2D of Coord2D of Real { x y } uniteWith_Region2D);
regions!(IRegion2D of ICoord2D of Int { x y } uniteWith_IRegion2D);
/* axis-aligned bounding box */
regions!(Region3D of Coord3D of Real { x y z } uniteWith_Region3D);
regions!(IRegion3D of ICoord3D of Int { x y z } uniteWith_IRegion3D);

impl Region2D {
    pub fn width(&self) -> Real {
        self.hi.x - self.lo.x
    }
    pub fn height(&self) -> Real {
        self.hi.y - self.lo.y
    }
}

impl IRegion2D {
    pub fn width(&self) -> Int {
        self.hi.x.wrapping_sub(self.lo.x)
    }
    pub fn height(&self) -> Int {
        self.hi.y.wrapping_sub(self.lo.y)
    }
}

impl Region3D {
    pub fn width(&self) -> Real {
        self.hi.x - self.lo.x
    }
    pub fn height(&self) -> Real {
        self.hi.y - self.lo.y
    }
    pub fn depth(&self) -> Real {
        self.hi.z - self.lo.z
    }

    /** Set XY from a 2D region and leave Z unchanged. */
    pub fn setXY(&mut self, region: &Region2D) {
        self.lo.x = region.lo.x;
        self.lo.y = region.lo.y;
        self.hi.x = region.hi.x;
        self.hi.y = region.hi.y;
    }

    /** Set XY from any amount of points and leave Z unchanged. */
    pub fn setXYFromPoints(&mut self, points: &[Coord3D]) {
        let mut around = Region3D::default();
        around.setFromPoints(points);
        self.setXY(&around.asRegion2D());
    }
    pub fn setFromPoints(&mut self, points: &[Coord3D]) {
        self.lo = points[0];
        self.hi = points[0];
        for point in &points[1..] {
            self.uniteWith(point);
        }
    }

    /** Without z, for containsRegion and so on. */
    pub fn asRegion2D(&self) -> Region2D {
        Region2D::new(self.lo.asCoord2D(), self.hi.asCoord2D())
    }

    /** The names in Electronic Arts' release for containsWithin, without and with z. */
    #[inline]
    pub fn isInRegionNoZ(&self, query: &Coord3D) -> Bool {
        self.containsWithin_Coord2D(&query.asCoord2D())
    }
    #[inline]
    pub fn isInRegionWithZ(&self, query: &Coord3D) -> Bool {
        self.containsWithin(query)
    }

    /** With the border, and z does not count. In the TypeScript this one has the plain name. */
    #[inline]
    pub fn contains_Coord2D(&self, point: &Coord2D) -> Bool {
        self.lo.x <= point.x && point.x <= self.hi.x && self.lo.y <= point.y && point.y <= self.hi.y
    }
    /** Without the border, and z does not count. */
    #[inline]
    pub fn containsWithin_Coord2D(&self, point: &Coord2D) -> Bool {
        self.lo.x < point.x && point.x < self.hi.x && self.lo.y < point.y && point.y < self.hi.y
    }
}

impl IRegion3D {
    pub fn width(&self) -> Int {
        self.hi.x.wrapping_sub(self.lo.x)
    }
    pub fn height(&self) -> Int {
        self.hi.y.wrapping_sub(self.lo.y)
    }
    pub fn depth(&self) -> Int {
        self.hi.z.wrapping_sub(self.lo.z)
    }

    /** With the border, and z does not count. In the TypeScript this one has the plain name. */
    pub fn contains_ICoord2D(&self, point: &ICoord2D) -> Bool {
        self.lo.x <= point.x && point.x <= self.hi.x && self.lo.y <= point.y && point.y <= self.hi.y
    }
    /** Without the border, and z does not count. */
    pub fn containsWithin_ICoord2D(&self, point: &ICoord2D) -> Bool {
        self.lo.x < point.x && point.x < self.hi.x && self.lo.y < point.y && point.y < self.hi.y
    }
}

/** range between 0 and 1. The arithmetic that the reference has added is left out. */
#[repr(C)]
#[derive(Clone, Copy, Default, Debug, PartialEq)]
pub struct RGBColor {
    pub red: Real,
    pub green: Real,
    pub blue: Real,
}

impl From<[Real; 3]> for RGBColor {
    fn from([red, green, blue]: [Real; 3]) -> RGBColor {
        RGBColor { red, green, blue }
    }
}
impl From<RGBColor> for [Real; 3] {
    fn from(of: RGBColor) -> Self {
        [of.red, of.green, of.blue]
    }
}
impl From<[UnsignedInt; 4]> for RGBAColorInt {
    fn from([red, green, blue, alpha]: [UnsignedInt; 4]) -> RGBAColorInt {
        RGBAColorInt { red, green, blue, alpha }
    }
}
impl From<RGBAColorInt> for [UnsignedInt; 4] {
    fn from(of: RGBAColorInt) -> Self {
        [of.red, of.green, of.blue, of.alpha]
    }
}

impl RGBColor {
    pub const fn new(red: Real, green: Real, blue: Real) -> RGBColor {
        RGBColor { red, green, blue }
    }

    pub fn getAsInt(&self) -> Int {
        let part = |of: Real| toInt(of as f64 * 255.0);
        part(self.red) << 16 | part(self.green) << 8 | part(self.blue)
    }

    pub fn setFromInt(&mut self, c: Int) {
        let part = |shift: Int| (c >> shift & 0xff) as Real / 255.0;
        *self = RGBColor::new(part(16), part(8), part(0));
    }
}

/** range between 0 and 255 */
#[repr(C)]
#[derive(Clone, Copy, Default, Debug, PartialEq, Eq)]
pub struct RGBAColorInt {
    pub red: UnsignedInt,
    pub green: UnsignedInt,
    pub blue: UnsignedInt,
    pub alpha: UnsignedInt,
}
