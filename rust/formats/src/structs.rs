//! Structures and numbers as they lie in a file, low byte first.

/// Something of a fixed size in a file.
pub trait FromBytes: Sized {
    const SIZE: usize;
    /// `bytes` has at least the size.
    fn from_bytes(bytes: &[u8]) -> Self;
}
macro_rules! numbers {
    ($($t:ty),*) => {$(
        impl FromBytes for $t {
            const SIZE: usize = size_of::<$t>();
            fn from_bytes(bytes: &[u8]) -> Self {
                <$t>::from_le_bytes(bytes[..Self::SIZE].try_into().unwrap())
            }
        }
    )*};
}
numbers!(u8, i8, u16, i16, u32, i32, f32);
impl<T: FromBytes, const N: usize> FromBytes for [T; N] {
    const SIZE: usize = T::SIZE * N;
    fn from_bytes(bytes: &[u8]) -> Self {
        std::array::from_fn(|i| T::from_bytes(&bytes[i * T::SIZE..]))
    }
}

/// Up to the first zero.
pub fn text(bytes: &[u8]) -> text::AsciiString {
    bytes[..bytes.iter().position(|&c| c == 0).unwrap_or(bytes.len())].into()
}

/// A structure with its size and the places of its fields: `structure!(Name 24 { Version: u32 = 0, Name: AsciiString = chars(4, 16) })`.
macro_rules! structure {
    ($name:ident $size:literal { $($field:ident : $type:ty = $($at:ident)?$(($($place:literal),*))?$($offset:literal)?,)* }) => {
        #[derive(Clone, Default, PartialEq, Debug)]
        pub struct $name {
            $(pub $field: $type,)*
        }
        impl $crate::structs::FromBytes for $name {
            const SIZE: usize = $size;
            fn from_bytes(bytes: &[u8]) -> Self {
                $name { $($field: $crate::structs::at!(bytes, $($at)?$(($($place),*))?$($offset)?),)* }
            }
        }
        impl $crate::canon::Canon for $name {
            fn canon(&self, sink: &mut $crate::canon::Sink) {
                $(sink.field(stringify!($field), &self.$field);)*
            }
        }
    };
}
macro_rules! at {
    ($bytes:ident, chars($offset:literal, $length:literal)) => {
        $crate::structs::text(&$bytes[$offset..$offset + $length])
    };
    ($bytes:ident, $offset:literal) => {
        $crate::structs::FromBytes::from_bytes(&$bytes[$offset..])
    };
}
pub(crate) use {at, structure};
