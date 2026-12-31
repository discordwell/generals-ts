/** Writes rust/enums/src/lib.rs from src/engine/enums.ts, so that both engines have the same enums and lists of names: node tools/rustenums.ts */
import { readFileSync, writeFileSync } from 'node:fs'
import * as enums from '../src/engine/enums.ts'

const source = readFileSync('src/engine/enums.ts', 'latin1')
const licence = source.slice(0, source.indexOf('*/') + 3)
/** Words of Rust, and `Self`. */
const name = (s: string): string => (/^(Self|self|super|crate|_)$/.test(s) ? `${s}_` : /^(as|async|await|break|const|continue|dyn|else|enum|extern|false|fn|for|if|impl|in|let|loop|match|mod|move|mut|pub|ref|return|static|struct|trait|true|type|unsafe|use|where|while|abstract|become|box|do|final|macro|override|priv|try|typeof|unsized|virtual|yield)$/.test(s) ? `r#${s}` : s)
const text = (v: string | null): string => JSON.stringify(v)
/** An Int, as Visual C++ has every enum; a mask with its highest bit is the same bits. */
const int = (v: number): string => String(v | 0)
const wrapped = (items: string[]): string => {
  let lines = ''
  let line = '   '
  for (const item of items) {
    if (line.length + item.length > 157) {
      lines += `${line}\n`
      line = '   '
    }
    line += ` ${item}`
  }
  return line.trim() ? `${lines}${line}\n` : lines
}

let out = ''
const all: string[] = []
for (const line of source.split('\n')) {
  if (line.startsWith('// ') && line.endsWith('.h') || /^\/\/ \S+\.cpp$/.test(line)) out += `\n${line}\n`
  const alias = /^export \{ (\w+) as (\w+) \}/.exec(line)
  if (alias) out += `pub type ${alias[2]} = ${alias[1]};\n`
  const key = /^export const (\w+)/.exec(line)?.[1]
  if (!key) continue
  const value: unknown = enums[key as keyof typeof enums]
  if (typeof value === 'number') out += `pub const ${key}: ${Number.isInteger(value) ? (value === (value | 0) ? 'i32' : 'u32') : 'f64'} = ${value};\n`
  else if (typeof value === 'string') out += `pub const ${key}: &str = ${text(value)};\n`
  else if (Array.isArray(value)) {
    if (value.every(v => v === null || typeof v === 'string')) {
      const names = value.at(-1) === null ? value.slice(0, -1) : value
      if (names.includes(null)) throw new Error(`${key} has a hole`)
      out += `pub const ${key}: &[&str] = &[\n${wrapped(names.map(n => `${text(n)},`))}];\n`
    } else if (value.every(v => v !== null && typeof v === 'object' && 'name' in v && 'value' in v)) {
      const names = (value as { name: string | null; value: number }[]).filter(v => v.name !== null)
      out += `pub const ${key}: &[(&str, i32)] = &[\n${wrapped(names.map(v => `(${text(v.name)}, ${int(v.value)}),`))}];\n`
    } else throw new Error(`${key}: a list of something else`)
  } else if (value !== null && typeof value === 'object') {
    const members = Object.entries(value)
    if (!members.every(([, v]) => typeof v === 'number' && Number.isInteger(v))) throw new Error(`${key}: an enum of something else`)
    all.push(name(key))
    out += `enumeration!(${name(key)} {\n${wrapped(members.map(([k, v]) => `${name(k)} = ${int(v as number)},`))}});\n`
  } else throw new Error(`${key}: ${typeof value}`)
}

writeFileSync('rust/enums/src/lib.rs', `${licence}
//! The enums of the headers, and the lists of names that go with them. Written by tools/rustenums.ts from src/engine/enums.ts; do not edit.
//!
//! An enum is a number with names and not a Rust enum: the original keeps any number in one, takes masks for one, and gives two names the same number. An enum of a class has the name of the class before its own, \`Class_Enum\`.

macro_rules! enumeration {
    ($name:ident { $($member:ident = $value:literal,)* }) => {
        #[repr(transparent)]
        #[derive(Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Debug, Default)]
        pub struct $name(pub i32);
        impl $name {
            $(pub const $member: Self = Self($value);)*
        }
        impl From<i32> for $name {
            fn from(value: i32) -> Self {
                Self(value)
            }
        }
        impl From<$name> for i32 {
            fn from(value: $name) -> i32 {
                value.0
            }
        }
    };
}
${out}
/// Hands all of them to a macro of another crate, but for those that a saved game has in another way than as their number.
#[macro_export]
macro_rules! every_enum {
    ($do:ident) => {
        $do! {
${wrapped(all.filter(key => !/^(NameKeyType|ScienceType|DrawableID)$/.test(key)).map(key => `$crate::${key},`)).replace(/^/gm, '        ').trimEnd()}
        }
    };
}
`, 'latin1')
