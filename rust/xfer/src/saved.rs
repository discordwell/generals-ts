use crate::*;
use math::basetype::*;
use math::matrix3d::Matrix3D;

/// A value of a field, as it goes into a saved game.
pub trait Saved {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> Result<()>;
}

/// A number whose bytes are saved as they lie in memory.
pub trait Plain: Copy {
    const SIZE: usize;
    fn toBytes(self, bytes: &mut [u8]);
    fn ofBytes(bytes: &[u8]) -> Self;
}
macro_rules! plain {
    ($($t:ty),*) => {$(
        impl Plain for $t {
            const SIZE: usize = size_of::<$t>();
            fn toBytes(self, bytes: &mut [u8]) {
                bytes.copy_from_slice(&self.to_le_bytes())
            }
            fn ofBytes(bytes: &[u8]) -> Self {
                Self::from_le_bytes(bytes.try_into().unwrap())
            }
        }
        impl Saved for $t {
            fn xfer(&mut self, xfer: &mut dyn Xfer) -> Result<()> {
                piece(std::slice::from_mut(self), xfer)
            }
        }
    )*};
}
plain!(u8, i8, u16, i16, u32, i32, u64, i64);

/// All NaN are the one that an x86 makes, as in the TypeScript engine.
impl Plain for f32 {
    const SIZE: usize = 4;
    fn toBytes(self, bytes: &mut [u8]) {
        let bits = if self.is_nan() { 0xffc00000 } else { self.to_bits() };
        bytes.copy_from_slice(&bits.to_le_bytes())
    }
    fn ofBytes(bytes: &[u8]) -> Self {
        f32::from_bits(u32::ofBytes(bytes))
    }
}
impl Saved for f32 {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> Result<()> {
        piece(std::slice::from_mut(self), xfer)
    }
}
impl Plain for bool {
    const SIZE: usize = 1;
    fn toBytes(self, bytes: &mut [u8]) {
        bytes[0] = self as u8
    }
    fn ofBytes(bytes: &[u8]) -> Self {
        bytes[0] != 0
    }
}
impl Saved for bool {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> Result<()> {
        piece(std::slice::from_mut(self), xfer)
    }
}

/// xferUser: several numbers in one piece, which the checksum tells from several pieces.
pub fn piece<T: Plain>(values: &mut [T], xfer: &mut dyn Xfer) -> Result<()> {
    let mut short = [0; 64];
    let mut long;
    let size = values.len() * T::SIZE;
    let bytes = if size <= short.len() {
        &mut short[..size]
    } else {
        long = vec![0; size];
        &mut long[..]
    };
    for (value, bytes) in values.iter().zip(bytes.chunks_mut(T::SIZE)) {
        value.toBytes(bytes)
    }
    xfer.xferImplementation(bytes)?;
    if xfer.getXferMode() == XferMode::XFER_LOAD {
        for (value, bytes) in values.iter_mut().zip(bytes.chunks(T::SIZE)) {
            *value = T::ofBytes(bytes)
        }
    }
    Ok(())
}
impl<T: Plain, const N: usize> Saved for [T; N] {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> Result<()> {
        piece(self, xfer)
    }
}

/// Many coordinates in one piece.
pub fn pieceOf(all: &mut [Coord3D], xfer: &mut dyn Xfer) -> Result<()> {
    let mut numbers: Vec<f32> = all.iter().flat_map(|c| [c.x, c.y, c.z]).collect();
    piece(&mut numbers, xfer)?;
    if xfer.getXferMode() == XferMode::XFER_LOAD {
        all.iter_mut().zip(numbers.chunks(3)).for_each(|(c, n)| *c = Coord3D { x: n[0], y: n[1], z: n[2] })
    }
    Ok(())
}

/// Coordinates and colours: their numbers one after the other.
macro_rules! coordinates {
    ($($name:ty as $numbers:ty),*) => {$(
        impl Saved for $name {
            fn xfer(&mut self, xfer: &mut dyn Xfer) -> Result<()> {
                let mut numbers = <$numbers>::from(*self);
                piece(&mut numbers, xfer)?;
                if xfer.getXferMode() == XferMode::XFER_LOAD {
                    *self = numbers.into()
                }
                Ok(())
            }
        }
    )*};
}
coordinates!(Coord2D as [f32; 2], Coord3D as [f32; 3], ICoord2D as [i32; 2], ICoord3D as [i32; 3], RGBColor as [f32; 3], RGBAColorInt as [u32; 4]);

macro_rules! regions {
    ($($name:ty),*) => {$(
        impl Saved for $name {
            fn xfer(&mut self, xfer: &mut dyn Xfer) -> Result<()> {
                self.lo.xfer(xfer)?;
                self.hi.xfer(xfer)
            }
        }
    )*};
}
regions!(Region2D, Region3D, IRegion2D, IRegion3D);

impl Saved for Matrix3D {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> Result<()> {
        xfer.xferMatrix3D(self)
    }
}

impl Saved for AsciiString {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> Result<()> {
        xfer.xferAsciiString(self)
    }
}
impl Saved for UnicodeString {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> Result<()> {
        xfer.xferUnicodeString(self)
    }
}

/// One behind the other
impl<A: Saved, B: Saved> Saved for (A, B) {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> Result<()> {
        self.0.xfer(xfer)?;
        self.1.xfer(xfer)
    }
}
/// xferSTLObjectIDVector and its like: a version, a count and the elements.
impl<T: Saved + Default> Saved for Vec<T> {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> Result<()> {
        xferVersion(xfer, 1)?;
        let mut listCount = self.len() as u16;
        listCount.xfer(xfer)?;
        if xfer.getXferMode() == XferMode::XFER_LOAD {
            // the list should be empty before we transfer more data into it
            if !self.is_empty() {
                return Err(Error("XFER_LIST_NOT_EMPTY"));
            }
            self.resize_with(listCount as usize, T::default)
        }
        self.iter_mut().try_for_each(|element| element.xfer(xfer))
    }
}

/// A type that is a number with a name of its own, such as an ID or an enum, is saved as the number, and is so in the state.
#[macro_export]
macro_rules! saved_as_number {
    ($($t:ty),* $(,)?) => {$(
        $crate::numbered!($t);
        impl $crate::Saved for $t {
            fn xfer(&mut self, xfer: &mut dyn $crate::Xfer) -> $crate::Result<()> {
                $crate::piece(std::slice::from_mut(self), xfer)
            }
        }
    )*};
}
/// The same for one that a saved game has in another way: only for the state.
#[macro_export]
macro_rules! numbered {
    ($t:ty) => {
        impl $crate::Plain for $t {
            const SIZE: usize = 4;
            fn toBytes(self, bytes: &mut [u8]) {
                $crate::Plain::toBytes(self.0, bytes)
            }
            fn ofBytes(bytes: &[u8]) -> Self {
                Self($crate::Plain::ofBytes(bytes))
            }
        }
        $crate::state_as_number!($t);
    };
}

// Visual C++ makes every enum an int.
enums::every_enum!(saved_as_number);
numbered!(enums::NameKeyType);
numbered!(enums::ScienceType);
numbered!(enums::DrawableID);
impl Saved for enums::DrawableID {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> Result<()> {
        xfer.xferDrawableID(&mut self.0)
    }
}
