//! One way to write down what was read, for judge/rustfiles.ts to hold against what the TypeScript engine reads from the same file: all numbers and texts one after the other, as a sum or with their names.

use std::fmt::Write;
use text::{AsciiString, UnicodeString};

pub struct Sink {
    sum: u32,
    /// The names of the fields that are open, and everything written with them.
    detail: Option<(Vec<&'static str>, String)>,
}
impl Default for Sink {
    fn default() -> Self {
        Sink { sum: 2166136261, detail: None }
    }
}
impl Sink {
    pub fn detailed() -> Self {
        Sink { detail: Some(Default::default()), ..Default::default() }
    }
    pub fn sum(&self) -> u32 {
        self.sum
    }
    pub fn text(self) -> String {
        self.detail.map_or(String::new(), |(_, text)| text)
    }
    fn mix(&mut self, x: u32) {
        let sum = (self.sum ^ x).wrapping_mul(16777619);
        self.sum = sum ^ sum >> 15;
    }
    fn note(&mut self, value: impl FnOnce() -> String) {
        if let Some((names, text)) = &mut self.detail {
            let _ = writeln!(text, "{} {}", names.join("."), value());
        }
    }
    /// JavaScript does not tell one NaN from another.
    pub fn number(&mut self, value: f64) {
        let bits = if value.is_nan() { 0x7ff8000000000000 } else { value.to_bits() };
        self.mix(bits as u32);
        self.mix((bits >> 32) as u32);
        self.note(|| format!("{bits:016x} {value:?}"));
    }
    pub fn length(&mut self, length: usize) {
        self.mix(length as u32);
        self.note(|| format!("[{length}]"));
    }
    pub fn none(&mut self) {
        self.mix(0xffffffff);
        self.note(|| "null".into());
    }
    pub fn units(&mut self, units: &[u16]) {
        self.mix(units.len() as u32);
        units.iter().for_each(|&c| self.mix(c as u32));
        self.note(|| format!("{units:?}"));
    }
    pub fn field(&mut self, name: &'static str, value: &impl Canon) {
        if let Some((names, _)) = &mut self.detail {
            names.push(name)
        }
        value.canon(self);
        if let Some((names, _)) = &mut self.detail {
            names.pop();
        }
    }
}

pub trait Canon {
    /// How many numbers of a flat list it is.
    const FLAT: usize = 1;
    fn canon(&self, sink: &mut Sink);
    /// As a part of a list.
    fn item(&self, sink: &mut Sink) {
        self.canon(sink)
    }
}
macro_rules! numbers {
    ($($t:ty),*) => {$(
        impl Canon for $t {
            fn canon(&self, sink: &mut Sink) {
                sink.number(*self as f64)
            }
        }
    )*};
}
numbers!(u8, i8, u16, i16, u32, i32, usize, f32, f64);
impl Canon for bool {
    fn canon(&self, sink: &mut Sink) {
        sink.number(*self as u8 as f64)
    }
}
impl Canon for str {
    fn canon(&self, sink: &mut Sink) {
        sink.units(&self.encode_utf16().collect::<Vec<_>>())
    }
}
impl Canon for AsciiString {
    fn canon(&self, sink: &mut Sink) {
        sink.units(&self.iter().map(|&c| c as u16).collect::<Vec<_>>())
    }
}
impl Canon for UnicodeString {
    fn canon(&self, sink: &mut Sink) {
        sink.units(self)
    }
}
impl<T: Canon> Canon for Option<T> {
    fn canon(&self, sink: &mut Sink) {
        match self {
            Some(value) => value.canon(sink),
            None => sink.none(),
        }
    }
}
impl<T: Canon, const N: usize> Canon for [T; N] {
    const FLAT: usize = N * T::FLAT;
    fn canon(&self, sink: &mut Sink) {
        sink.length(Self::FLAT);
        self.item(sink)
    }
    fn item(&self, sink: &mut Sink) {
        self.iter().for_each(|value| value.item(sink))
    }
}
impl<T: Canon> Canon for Vec<T> {
    fn canon(&self, sink: &mut Sink) {
        sink.length(self.len() * T::FLAT);
        self.iter().for_each(|value| value.item(sink))
    }
}

/// The fields of a struct in the order in which the TypeScript engine has them.
macro_rules! canon {
    ($($name:ident { $($field:ident),* $(,)? })*) => {$(
        impl $crate::canon::Canon for $name {
            fn canon(&self, sink: &mut $crate::canon::Sink) {
                $(sink.field(stringify!($field), &self.$field);)*
            }
        }
    )*};
}
pub(crate) use canon;
