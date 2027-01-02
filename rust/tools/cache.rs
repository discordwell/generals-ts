//! Stands between cargo and rustc (RUSTC_WRAPPER) and keeps what rustc has made: a crate that was built from the same sources with the same words, in whichever folder, is taken from the store.
//! It is made for this workspace: all sources are beside each other below ENGINE_ROOT, everything is built below ENGINE_TARGET, and nothing is built bit by bit (incremental).
//!
//! The key is made of the words for rustc, what cargo says to the crate, the contents of the crates it is made with, and the contents of the files it was made of the last time. Those files stand in
//! KEY.from, by which the next one finds what to read. KEY.made holds what rustc said and the files it wrote.

use std::collections::BTreeSet;
use std::ffi::OsString;
use std::io::Write;
use std::os::unix::fs::PermissionsExt;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio, exit};
use std::time::SystemTime;
use std::{env, fs};

/// Another number makes everything anew.
const VERSION: u32 = 2;
/// So many lists of files are kept for one crate: branches have other files.
const LISTS: usize = 12;
/// Programs and tests with all that is in them: one of twelve is larger than this, and together they were two thirds of all bytes of the store, so that the libraries, which are asked for again twice as
/// often, were thrown out after two hours. To link one takes some seconds.
const LARGEST: usize = 32 << 20;

struct Hash([u64; 2], u64);

/// Enough against chance. Nobody here means harm.
impl Hash {
    fn new() -> Hash {
        Hash([0x9e37_79b9_7f4a_7c15, 0xc2b2_ae3d_27d4_eb4f], 0)
    }

    fn add(&mut self, bytes: &[u8]) {
        let mut mix = |word: u64| {
            self.0[0] = (self.0[0] ^ word).wrapping_mul(0xff51_afd7_ed55_8ccd).rotate_left(31);
            self.0[1] = (self.0[1].rotate_left(29) ^ word).wrapping_mul(0xc4ce_b9fe_1a85_ec53) ^ (self.0[0] >> 32);
        };
        let mut words = bytes.chunks_exact(8);
        for word in &mut words {
            mix(u64::from_le_bytes(word.try_into().unwrap()));
        }
        let mut last = [0; 8];
        last[..words.remainder().len()].copy_from_slice(words.remainder());
        mix(u64::from_le_bytes(last));
        mix(bytes.len() as u64);
        self.1 += 1;
    }

    fn name(mut self) -> String {
        let count = self.1;
        for _ in 0..4 {
            self.add(&count.to_le_bytes());
        }
        format!("{:016x}{:016x}", self.0[0], self.0[1])
    }
}

struct Places {
    root: String,
    target: String,
    store: PathBuf,
}

impl Places {
    /// The same words in every folder.
    fn plain(&self, text: &str) -> String {
        text.replace(&self.target, "%TARGET%").replace(&self.root, "%ROOT%")
    }

    fn here(&self, text: &str) -> String {
        text.replace("%TARGET%", &self.target).replace("%ROOT%", &self.root)
    }

    fn file(&self, key: &str, kind: &str) -> PathBuf {
        self.store.join(&key[..2]).join(format!("{key}.{kind}"))
    }
}

fn main() {
    let words: Vec<String> = env::args().skip(1).collect();
    let said = |name: &str| env::var(name).ok();
    let (Some(root), Some(target), Some(store)) = (said("ENGINE_ROOT"), said("ENGINE_TARGET"), said("ENGINE_STORE")) else { run_only(&words) };
    let places = Places { root, target, store: store.into() };
    let after = |flag: &str| words.iter().position(|word| word == flag).and_then(|at| words.get(at + 1));
    let codegen = |name: &str| words.windows(2).find(|pair| pair[0] == "-C" && pair[1].starts_with(name)).map(|pair| pair[1][name.len()..].to_string());
    let (Some(name), Some(out), Some(extra)) = (after("--crate-name"), after("--out-dir"), codegen("extra-filename=")) else { run_only(&words) };
    if codegen("incremental=").is_some() || !words.iter().any(|word| word.starts_with("--emit") && word.contains("dep-info")) {
        run_only(&words);
    }
    let out = Path::new(out);
    let base = base_key(&places, &words);

    let from = places.file(&base, "from");
    let lists: Vec<String> = fs::read_to_string(&from).unwrap_or_default().split("\n\n").filter(|list| !list.is_empty()).map(str::to_string).collect();
    for list in &lists {
        let Some(key) = full_key(&places, &base, list) else { continue };
        let file = places.file(&key, "made");
        if let Ok(made) = fs::read(&file)
            && bring_back(&places, out, &made).is_some()
        {
            // rust/x throws out what nobody has used for some days.
            let _ = fs::File::options().append(true).open(&file).and_then(|file| file.set_modified(SystemTime::now()));
            note("taken", name);
            exit(0);
        }
    }

    let result = Command::new(&words[0]).args(&words[1..]).arg(format!("--remap-path-prefix={}=.", places.root)).stdin(Stdio::inherit()).output().unwrap_or_else(|error| {
        eprintln!("{}: {error}", words[0]);
        exit(127)
    });
    let _ = std::io::stdout().write_all(&result.stdout);
    let _ = std::io::stderr().write_all(&result.stderr);
    if result.status.success() && result.stdout.is_empty() {
        note("made", name);
        let _ = keep(&places, &base, lists, out, &format!("{name}{extra}"), &result.stderr);
    }
    exit(result.status.code().unwrap_or(1));
}

fn run_only(words: &[String]) -> ! {
    let status = Command::new(&words[0]).args(&words[1..]).status();
    exit(status.ok().and_then(|status| status.code()).unwrap_or(1))
}

/// For who looks whether it helps: ENGINE_NOTE is a file.
fn note(what: &str, name: &str) {
    if let Some(file) = env::var_os("ENGINE_NOTE")
        && let Ok(mut file) = fs::OpenOptions::new().append(true).create(true).open(file)
    {
        let _ = writeln!(file, "{what} {name}");
    }
}

fn base_key(places: &Places, words: &[String]) -> String {
    let mut hash = Hash::new();
    hash.add(&VERSION.to_le_bytes());
    hash.add(env::var("ENGINE_RUSTC").unwrap_or_default().as_bytes());
    for (at, word) in words.iter().enumerate() {
        hash.add(places.plain(word).as_bytes());
        if at > 0 && words[at - 1] == "--extern"
            && let Some((_, file)) = word.split_once('=')
        {
            hash.add(&fs::read(file).unwrap_or_default());
        }
    }
    let told: BTreeSet<(String, String)> = env::vars().filter(|(name, _)| name.starts_with("CARGO_PKG_") || name == "CARGO_CRATE_NAME" || name == "CARGO_BIN_NAME").collect();
    for (name, value) in told {
        hash.add(name.as_bytes());
        hash.add(value.as_bytes());
    }
    hash.name()
}

/// A list has a line for each file and, with a `$`, for each word of the environment. None: a file is not there.
fn full_key(places: &Places, base: &str, list: &str) -> Option<String> {
    let mut hash = Hash::new();
    hash.add(base.as_bytes());
    for line in list.lines() {
        hash.add(line.as_bytes());
        match line.strip_prefix('$') {
            Some(name) => hash.add(env::var(name).unwrap_or("%NONE%".into()).as_bytes()),
            None => hash.add(&fs::read(Path::new(&places.root).join(places.here(line))).ok()?),
        }
    }
    Some(hash.name())
}

/// What rustc has written into NAME.d: `file: file file`, then an empty rule for each file, then `# env-dep:NAME=VALUE`.
fn list_of(places: &Places, text: &str) -> String {
    let mut lines = BTreeSet::new();
    for line in text.lines() {
        if let Some(word) = line.strip_prefix("# env-dep:") {
            lines.insert(format!("${}", word.split('=').next().unwrap()));
        } else if let Some(file) = line.strip_suffix(':') {
            lines.insert(places.plain(&file.replace("\\ ", " ")));
        }
    }
    lines.into_iter().collect::<Vec<_>>().join("\n")
}

fn keep(places: &Places, base: &str, lists: Vec<String>, out: &Path, stem: &str, said: &[u8]) -> std::io::Result<()> {
    let list = list_of(places, &fs::read_to_string(out.join(format!("{stem}.d")))?);
    let Some(key) = full_key(places, base, &list) else { return Ok(()) };
    let mut made = Vec::new();
    put(&mut made, places.plain(&String::from_utf8_lossy(said)).as_bytes());
    for file in fs::read_dir(out)? {
        let file = file?;
        let name = file.file_name().into_string().unwrap_or_default();
        let is_ours = [stem.to_string(), format!("lib{stem}")].iter().any(|stem| name == *stem || name.strip_prefix(stem.as_str()).is_some_and(|rest| rest.starts_with('.')));
        if !is_ours || name.ends_with(".o") {
            continue;
        }
        let bytes = fs::read(file.path())?;
        put(&mut made, name.as_bytes());
        put(&mut made, &[file.metadata()?.permissions().mode() as u8 & 0o100]);
        put(&mut made, &if name.ends_with(".d") { places.plain(&String::from_utf8_lossy(&bytes)).into_bytes() } else { bytes });
    }
    if made.len() > LARGEST {
        return Ok(());
    }
    write_whole(&places.file(&key, "made"), &made)?;
    let others = lists.into_iter().filter(|other| *other != list).take(LISTS - 1);
    let all: Vec<String> = std::iter::once(list.clone()).chain(others).collect();
    write_whole(&places.file(base, "from"), all.join("\n\n").as_bytes())
}

fn bring_back(places: &Places, out: &Path, made: &[u8]) -> Option<()> {
    let mut rest = made;
    let said = places.here(std::str::from_utf8(take(&mut rest)?).ok()?);
    while !rest.is_empty() {
        let name = std::str::from_utf8(take(&mut rest)?).ok()?;
        let is_program = take(&mut rest)? != [0];
        let bytes = take(&mut rest)?;
        let file = out.join(name);
        // cargo gives its files other names by hard links: what is there is replaced, not written over.
        let _ = fs::remove_file(&file);
        if name.ends_with(".d") { fs::write(&file, places.here(std::str::from_utf8(bytes).ok()?)) } else { fs::write(&file, bytes) }.ok()?;
        if is_program {
            fs::set_permissions(&file, fs::Permissions::from_mode(0o755)).ok()?;
        }
    }
    std::io::stderr().write_all(said.as_bytes()).ok()
}

fn put(made: &mut Vec<u8>, bytes: &[u8]) {
    made.extend((bytes.len() as u64).to_le_bytes());
    made.extend(bytes);
}

fn take<'a>(rest: &mut &'a [u8]) -> Option<&'a [u8]> {
    let (count, after) = rest.split_first_chunk::<8>()?;
    let (bytes, after) = after.split_at_checked(u64::from_le_bytes(*count) as usize)?;
    *rest = after;
    Some(bytes)
}

/// Others see it whole or not at all.
fn write_whole(file: &Path, bytes: &[u8]) -> std::io::Result<()> {
    fs::create_dir_all(file.parent().unwrap())?;
    let mut new: OsString = file.into();
    new.push(format!(".{}", std::process::id()));
    fs::write(&new, bytes)?;
    fs::rename(&new, file)
}
