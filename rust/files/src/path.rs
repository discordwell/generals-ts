//! Paths as Windows takes them.

use text::AsciiString;

const isSeparator: fn(&u8) -> bool = |c| *c == b'\\' || *c == b'/';

/// The names of a path in lower case with one backslash between two.
pub fn join(path: &[u8]) -> AsciiString {
    let mut key = Vec::with_capacity(path.len());
    for name in path.split(isSeparator).filter(|name| !name.is_empty()) {
        if !key.is_empty() {
            key.push(b'\\')
        }
        key.extend(name.iter().map(u8::to_ascii_lowercase))
    }
    key.into()
}

/// One way to write a path, as GetFullPathName of Windows gives it: one backslash between two names, and no . or .. in it. Its first part is the drive, nothing for the root of the drive that is not named (so it
/// begins with two backslashes), or `.` for the working directory. No .. leads out of that.
pub fn normalizePath(path: &[u8]) -> AsciiString {
    let (drive, rest) = match path {
        [letter, b':', ..] if letter.is_ascii_alphabetic() => path.split_at(2),
        [b'\\' | b'/', ..] => (&b"\\"[..], path),
        _ => (&b"."[..], path),
    };
    let mut names: Vec<&[u8]> = Vec::new();
    for name in rest.split(isSeparator) {
        match name {
            b".." => _ = names.pop(),
            b"" | b"." => {}
            _ => names.push(name),
        }
    }
    let mut full = AsciiString::from(drive);
    for name in names {
        full.push(b'\\');
        full.append(name);
    }
    full
}

/// The same for all paths that Windows takes for one.
pub fn pathKey(path: &[u8]) -> AsciiString {
    let mut key = normalizePath(path);
    key.toLower();
    key
}

/// Of a normalized path or a key. Empty for the first part of a path.
pub fn parentPath(path: &[u8]) -> &[u8] {
    &path[..path.iter().rposition(|&c| c == b'\\').unwrap_or(0)]
}

/// Does the path stay in the folder when each .. in it is followed?
pub fn isPathInDirectory(testPath: &[u8], basePath: &[u8]) -> bool {
    let (test, mut base) = (pathKey(testPath), pathKey(basePath));
    base.push(b'\\');
    test.starts_with(&base)
}

/// Of FindFirstFile: `*.*` finds all names, and a pattern that ends in `*.` only those without a point. The name is in lower case.
pub fn fileMatches(name: &[u8], pattern: &[u8]) -> bool {
    fn matches(name: &[u8], pattern: &[u8]) -> bool {
        match (pattern, name) {
            ([], _) => name.is_empty(),
            ([b'*', rest @ ..], _) => (0..=name.len()).any(|at| matches(&name[at..], rest)),
            ([b'?', rest @ ..], [_, name @ ..]) => matches(name, rest),
            ([p, rest @ ..], [c, name @ ..]) => p.eq_ignore_ascii_case(c) && matches(name, rest),
            _ => false,
        }
    }
    match pattern {
        b"*.*" => true,
        [all @ .., b'.'] if all.ends_with(b"*") => !name.contains(&b'.') && matches(name, all),
        _ => matches(name, pattern),
    }
}
