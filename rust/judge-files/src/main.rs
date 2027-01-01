//! Reads every file of the player's archives and folders with the crates `files`, `formats` and `ini`, and writes for each what it found, as a sum. judge/rustfiles.ts starts it and holds that against what the
//! TypeScript engine finds.
//!
//!     judge-files list <Zero Hour> [<Generals>]            a line for each file: kind, sum, name
//!     judge-files show <name> <Zero Hour> [<Generals>]     all numbers of one file with their names
//!     judge-files time <Zero Hour> [<Generals>]            how long it takes by kinds, without the reading from the disk
//!     judge-files wagon | numbers                          what judge/ini.ts hands over, read by the crate `ini`
//!     judge-files rates FOLDER                             which numbers of the rules are others in a game of 60 steps a second, and by how much
//!     judge-files tokens                                   which tokens of the modules the crate `rules` does not know, of those that judge/rustrules.ts sends
//!     judge-files saved                                    a PhysicsBehavior that judge/rustrules.ts has saved
//!     judge-files rules <Zero Hour> [<Generals>]           the templates that rust/rules has, for judge/rustrules.ts
//!     judge-files repaired <Zero Hour> [<Generals>]        the same with what Optimized repairs in the files
//!     judge-files bones <Zero Hour> [<Generals>]           where all bones are that the logic can ask for, of each thing in each condition, for judge/rustbones.ts
#![allow(clippy::disallowed_types, clippy::disallowed_methods)] // A tool: no order of its maps counts.

mod templates;
mod wagon;

use files::{Disk, FileSystem, Folder};
use formats::canon::{Canon, Sink};
use formats::chunkio::Chunks;
use formats::datachunk::*;
use formats::hanim::*;
use formats::pose::{PoseCache, W3dAnim};
use formats::tga::{Targa, TargaOptions};
use formats::w3d::W3dPrototype;
use formats::w3d_file::*;
use formats::{cursor, dds, gametext, sound};
use ini::{INI, INIBlockParse, INILoadType};
use math::basetype::RTS;
use math::quat::Quaternion;
use math::vector3::Vector3;
use std::collections::BTreeMap;
use std::hint::black_box;
use std::io::Write;
use std::sync::Arc;
use std::time::Instant;
use text::{AsciiString, NameKeyGenerator};

const FIRST_GAME: &[u8] = b"C:\\Generals\\";

/// Those that stand behind the command, or else ZEROHOUR and GENERALS, which a page or Node hands over.
fn open(folders: &[String]) -> Arc<FileSystem> {
    let disks: Vec<Arc<dyn Disk>> = match folders {
        [] => page::folders().into_iter().filter(|disk| !disk.list("").is_empty()).collect(),
        some => some.iter().map(|folder| Folder::new(folder) as Arc<dyn Disk>).collect(),
    };
    let first = if disks.len() > 1 { FIRST_GAME } else { b"" };
    let mut files = FileSystem::default();
    for (path, disk) in [&b""[..], first].into_iter().zip(disks) {
        files.mount(path, disk)
    }
    files.init(first);
    Arc::new(files)
}

/// How many bones each hierarchy has. Of two of one name the first counts.
type Trees = BTreeMap<AsciiString, usize>;

fn main() {
    let (games, words): (Vec<String>, Vec<String>) = std::env::args().skip(1).partition(|word| word == "--generals");
    let (balance, words): (Vec<String>, Vec<String>) = words.into_iter().partition(|word| word.starts_with("list="));
    let balance = balance.first().map(|word| &word["list=".len()..]);
    RTS::setGenerals(!games.is_empty());
    match words.first().map(String::as_str) {
        Some("list") => list(&open(&words[1..])),
        Some("show") => {
            let files = open(&words[2..]);
            let name = words[1].as_bytes();
            let mut sink = Sink::detailed();
            read(kindOf(name), &files.readFile(name).expect("no such file"), &trees(&files), &mut sink);
            print!("{}", sink.text());
        }
        Some("time") => time(&open(&words[1..])),
        Some("wagon") => wagon::files(),
        Some("numbers") => wagon::numbers(),
        Some("saved") => templates::saved(),
        Some("tokens") => templates::tokens(),
        Some("rates") => templates::rates(&open(&words[1..])),
        Some("rules") => templates::rules(&open(&words[1..]), false, balance),
        Some("repaired") => templates::rules(&open(&words[1..]), true, balance),
        Some("bones") => templates::bones(&open(&words[1..])),
        _ => panic!("judge-files list|show|time ..."),
    }
}

/// All files, those on the disk too.
fn names(files: &FileSystem) -> Vec<AsciiString> {
    files.getFileListInDirectory(b"", b"*", true)
}

fn kindOf(name: &[u8]) -> &'static str {
    let ending = name.rsplit(|&c| c == b'.').next().unwrap_or(b"").to_ascii_lowercase();
    match &ending[..] {
        b"ini" => "ini",
        b"w3d" => "w3d",
        b"tga" => "tga",
        b"dds" => "dds",
        b"ani" | b"cur" => "cursor",
        b"wav" => "wav",
        b"mp3" => "mp3",
        b"csf" => "csf",
        b"str" => "str",
        b"map" | b"scb" => "chunks",
        _ => "bytes",
    }
}

fn list(files: &FileSystem) {
    let mut out = std::io::BufWriter::new(std::io::stdout().lock());
    let trees = trees(files);
    for (name, bones) in &trees {
        writeln!(out, "tree {bones} {name}").unwrap();
    }
    for name in names(files) {
        let info = files.getFileInfo(&name).unwrap_or_default();
        let Some(file) = files.openFile(&name) else {
            writeln!(out, "closed {} {name}", info.size).unwrap();
            continue;
        };
        // Of the large ones, such as films, the beginning and the end.
        const PART: usize = 1 << 18;
        let kind = kindOf(&name);
        let mut content = Sink::default();
        let bytes = if kind == "bytes" && file.size > 2 * PART as u64 {
            let mut parts = vec![0; 2 * PART];
            let (first, last) = parts.split_at_mut(PART);
            file.read(0, first);
            file.read(file.size - PART as u64, last);
            parts
        } else {
            file.readEntire()
        };
        content.length(file.size as usize);
        bytes.chunks(4).for_each(|word| content.length(word.iter().rev().fold(0, |all, &b| all << 8 | b as usize)));
        writeln!(out, "bytes {:08x} {name}", content.sum()).unwrap();
        if kind != "bytes" {
            let mut sink = Sink::default();
            read(kind, &bytes, &trees, &mut sink);
            writeln!(out, "{kind} {:08x} {name}", sink.sum()).unwrap();
        }
    }
}

fn trees(files: &FileSystem) -> Trees {
    let mut trees = Trees::new();
    for name in names(files).iter().filter(|name| kindOf(name) == "w3d") {
        let Some(bytes) = files.readFile(name) else { continue };
        for tree in Chunks(&bytes).filter(|chunk| chunk.id == W3D_CHUNK_HIERARCHY).filter_map(|chunk| W3dHTree::Load_W3D(&chunk)) {
            trees.entry(tree.Name.to_ascii_lowercase().into()).or_insert(tree.Pivot.len());
        }
    }
    trees
}

fn read(kind: &str, bytes: &[u8], trees: &Trees, sink: &mut Sink) {
    let reader = |offset: u64, buffer: &mut [u8]| {
        let rest = &bytes[(offset as usize).min(bytes.len())..];
        let count = rest.len().min(buffer.len());
        buffer[..count].copy_from_slice(&rest[..count]);
        count
    };
    match kind {
        "ini" => lines(bytes, sink),
        "w3d" => assets(bytes, trees, sink),
        "tga" => {
            for (invert_image, flip) in [(false, false), (true, true)] {
                match Targa::Load(bytes, TargaOptions { invert_image, flip, palette: Some(0) }) {
                    Ok(targa) => targa.canon(sink),
                    Err(error) => error.canon(sink),
                }
            }
        }
        "dds" => {
            for reduction in [0, 1] {
                let Some(file) = dds::DDSFile::new(bytes, reduction) else {
                    sink.none();
                    continue;
                };
                (file.Format as i32).canon(sink);
                (file.Type as i32).canon(sink);
                [file.FullWidth, file.FullHeight, file.FullDepth, file.MipLevels].canon(sink);
                for level in 0..file.MipLevels {
                    let (width, height) = (file.Get_Width(level), file.Get_Height(level));
                    [width, height, file.Get_Depth(level)].canon(sink);
                    let blocks = file.Get_Memory_Pointer(0, level);
                    words(blocks, sink);
                    // The pixels of the smaller levels are enough.
                    if width * height <= 128 * 128 {
                        words(&file.Copy_Level_To_Surface(level).unwrap_or_default(), sink);
                        words(&dds::decodeDXT(blocks, width as usize, height as usize, file.Format), sink);
                    }
                }
            }
        }
        "cursor" => cursor::readCursor(bytes).canon(sink),
        "wav" => sound::parseWav(reader, bytes.len() as u64).canon(sink),
        "mp3" => sound::mp3Milliseconds(reader, bytes.len() as u64).canon(sink),
        "csf" => gametext::parseCSF(bytes).canon(sink),
        "str" => {
            let (list, whole) = gametext::parseStringFile(bytes, |text| text);
            list.canon(sink);
            whole.canon(sink);
        }
        "chunks" => match files::decompressData(bytes.to_vec()) {
            Some(data) => {
                chunks(&data, sink);
                // Its beginning packed again.
                words(&files::compressData(&data[..data.len().min(200_000)]), sink);
            }
            None => sink.none(),
        },
        _ => {}
    }
}

/// Bytes, four at a time.
fn words(bytes: &[u8], sink: &mut Sink) {
    sink.length(bytes.len());
    bytes.chunks(4).for_each(|word| sink.length(word.iter().rev().fold(0, |all, &b| all << 8 | b as usize)));
}

/// Each line of an INI file, each token of it, and what each token is as a whole number, as a number and as a percentage.
fn lines(bytes: &[u8], sink: &mut Sink) {
    let mut text = bytes.to_vec();
    INI::ready(&mut text);
    let mut ini = INI::new(&text, b"", INILoadType::INI_LOAD_OVERWRITE, None);
    fn block(_: &[u8]) -> Option<INIBlockParse<Sink>> {
        Some(|ini, sink| {
            let line = ini.getLine();
            sink.length(ini.getLineNum() as usize);
            words(line, sink);
            // The first token was taken to find this function.
            let mut again = INI::new(line, b"", INILoadType::INI_LOAD_OVERWRITE, None);
            again.load(sink, |_| Some(first))
        })
    }
    fn first(ini: &mut INI, sink: &mut Sink) -> ini::Result<()> {
        let mut line = ini.getLine();
        let start = line.iter().position(|c| !b" =".contains(c)).unwrap();
        line = &line[start..];
        token(&line[..line.iter().position(|c| b" =".contains(c)).unwrap_or(line.len())], sink);
        while let Some(next) = ini.getNextTokenOrNull() {
            token(next, sink)
        }
        Ok(())
    }
    fn token(token: &[u8], sink: &mut Sink) {
        words(token, sink);
        INI::scanInt(token).ok().canon(sink);
        INI::scanReal(token).ok().canon(sink);
        INI::scanPercentToReal(token).ok().canon(sink);
    }
    ini.load(sink, block).unwrap();
    sink.length(ini.getLineNum() as usize);
}

struct Tree(W3dHTree);
impl Canon for Tree {
    fn canon(&self, sink: &mut Sink) {
        sink.field("Name", &self.0.Name);
        for pivot in &self.0.Pivot {
            sink.field("Name", &pivot.Name);
            sink.field("Parent", &pivot.Parent);
            sink.field("BaseTransform", &pivot.BaseTransform().Row);
        }
    }
}

fn assets(bytes: &[u8], trees: &Trees, sink: &mut Sink) {
    let numPivots = |name: &AsciiString| trees.get(&name.to_ascii_lowercase()[..]).copied();
    for chunk in Chunks(bytes) {
        sink.length(chunk.id as usize);
        match chunk.id {
            W3D_CHUNK_HIERARCHY => W3dHTree::Load_W3D(&chunk).map(Tree).canon(sink),
            W3D_CHUNK_ANIMATION | W3D_CHUNK_COMPRESSED_ANIMATION | W3D_CHUNK_MORPH_ANIMATION => {
                let anim = W3dAnim::Load_W3D(&chunk, &numPivots);
                match &anim {
                    Some(W3dAnim::Raw(anim)) => anim.canon(sink),
                    Some(W3dAnim::Compressed(anim)) => anim.canon(sink),
                    Some(W3dAnim::Morph(anim)) => anim.canon(sink),
                    None => sink.none(),
                }
                anim.iter().for_each(|anim| poses(anim, sink));
            }
            _ => W3dPrototype::Load_W3D(&chunk).canon(sink),
        }
    }
}

#[derive(Default)]
struct State {
    names: NameKeyGenerator,
    sink: Sink,
}
type Parser = DataChunkParser<State>;

/// Where the bones are in some frames, forwards, back and by leaps, since one kind of animation remembers what it was asked for.
fn poses(anim: &W3dAnim, sink: &mut Sink) {
    let mut cache = PoseCache::default();
    let last = anim.Get_Num_Frames() as f32;
    for frame in [0.0, 1.0, 1.25, 2.5, 3.0, 9.75, 4.0, last - 1.0, last * 0.5, last * 0.5 + 0.3, last - 0.25, 0.5] {
        for pividx in 0..anim.Get_Num_Pivots() {
            sink.field("Transform", &anim.Get_Transform(pividx, frame, &mut cache).Row);
            let Vector3 { X, Y, Z } = anim.Get_Translation(pividx, frame, &mut cache);
            sink.field("Translation", &[X, Y, Z]);
            let Quaternion { X, Y, Z, W } = anim.Get_Orientation(pividx, frame, &mut cache);
            sink.field("Orientation", &[X, Y, Z, W]);
            sink.field("Visibility", &anim.Get_Visibility(pividx, frame));
        }
    }
}

/// All chunks of a map or of scripts. Sides, objects and scripts are gone into, and of the others the bytes count.
fn chunks(data: &[u8], sink: &mut Sink) {
    let mut state = State { sink: std::mem::take(sink), ..Default::default() };
    let mut file = DataChunkInput::new(data);
    let whole = file.parse(PARSERS, &mut state).ok();
    *sink = state.sink;
    file.isValidFileType().canon(sink);
    whole.canon(sink);
}

const PARSERS: &[Parser] = &[
    Parser { label: "HeightMapData", parentLabel: "", parse: bytes },
    Parser { label: "BlendTileData", parentLabel: "", parse: bytes },
    Parser { label: "GlobalLighting", parentLabel: "", parse: bytes },
    Parser { label: "PolygonTriggers", parentLabel: "", parse: bytes },
    Parser { label: "WaypointsList", parentLabel: "", parse: bytes },
    Parser { label: "ScriptsPlayers", parentLabel: "", parse: bytes },
    Parser { label: "ScriptTeams", parentLabel: "", parse: bytes },
    Parser { label: "WorldInfo", parentLabel: "", parse: world },
    Parser { label: "ObjectsList", parentLabel: "", parse: holds },
    Parser { label: "Object", parentLabel: "ObjectsList", parse: object },
    Parser { label: "SidesList", parentLabel: "", parse: sides },
    Parser { label: "PlayerScriptsList", parentLabel: "", parse: holds },
    Parser { label: "PlayerScriptsList", parentLabel: "SidesList", parse: holds },
    Parser { label: "ScriptList", parentLabel: "PlayerScriptsList", parse: holds },
    Parser { label: "ScriptGroup", parentLabel: "ScriptList", parse: group },
    Parser { label: "Script", parentLabel: "ScriptList", parse: script },
    Parser { label: "Script", parentLabel: "ScriptGroup", parse: script },
    Parser { label: "OrCondition", parentLabel: "Script", parse: holds },
    Parser { label: "Condition", parentLabel: "OrCondition", parse: bytes },
    Parser { label: "ScriptAction", parentLabel: "Script", parse: bytes },
    Parser { label: "ScriptActionFalse", parentLabel: "Script", parse: bytes },
];

impl State {
    fn head(&mut self, info: &DataChunkInfo) {
        info.label.canon(&mut self.sink);
        [info.version as i32, info.dataSize].canon(&mut self.sink);
    }
    fn put(&mut self, value: impl Canon) {
        value.canon(&mut self.sink)
    }
}
fn bytes(file: &mut DataChunkInput, info: &DataChunkInfo, state: &mut State) -> Result<bool> {
    state.head(info);
    words(file.readArrayOfBytes(info.dataSize.max(0) as usize), &mut state.sink);
    Ok(true)
}
fn holds(file: &mut DataChunkInput, info: &DataChunkInfo, state: &mut State) -> Result<bool> {
    state.head(info);
    file.parse(PARSERS, state)
}
fn world(file: &mut DataChunkInput, info: &DataChunkInfo, state: &mut State) -> Result<bool> {
    state.head(info);
    let dict = file.readDict(&mut state.names)?;
    state.put(dict);
    Ok(true)
}
fn object(file: &mut DataChunkInput, info: &DataChunkInfo, state: &mut State) -> Result<bool> {
    state.head(info);
    state.put([file.readReal(), file.readReal(), file.readReal(), file.readReal()]);
    state.put(file.readInt());
    state.put(file.readAsciiString());
    if info.version >= 2 {
        let dict = file.readDict(&mut state.names)?;
        state.put(dict);
    }
    Ok(true)
}
fn sides(file: &mut DataChunkInput, info: &DataChunkInfo, state: &mut State) -> Result<bool> {
    state.head(info);
    for _ in 0..file.readInt() {
        let dict = file.readDict(&mut state.names)?;
        state.put(dict);
        for _ in 0..file.readInt() {
            state.put([file.readAsciiString(), file.readAsciiString()]);
            state.put([file.readReal(), file.readReal(), file.readReal(), file.readReal()]);
            state.put(file.readByte());
            state.put(file.readInt());
            if info.version >= 3 {
                state.put(file.readAsciiString());
                state.put(file.readInt());
                state.put([file.readByte(), file.readByte(), file.readByte()]);
            }
        }
    }
    if info.version >= 2 {
        for _ in 0..file.readInt() {
            let dict = file.readDict(&mut state.names)?;
            state.put(dict);
        }
    }
    file.parse(PARSERS, state)
}
fn group(file: &mut DataChunkInput, info: &DataChunkInfo, state: &mut State) -> Result<bool> {
    state.head(info);
    state.put(file.readAsciiString());
    for _ in 0..if info.version == 2 { 2 } else { 1 } {
        state.put(file.readByte());
    }
    file.parse(PARSERS, state)
}
fn script(file: &mut DataChunkInput, info: &DataChunkInfo, state: &mut State) -> Result<bool> {
    state.head(info);
    for _ in 0..4 {
        state.put(file.readAsciiString());
    }
    for _ in 0..6 {
        state.put(file.readByte());
    }
    if info.version >= 2 {
        state.put(file.readInt());
    }
    file.parse(PARSERS, state)
}

/// Only reads, and forgets what it has read. The TypeScript engine has the same in judge/rustfiles.ts.
fn only(kind: &str, bytes: &[u8], trees: &Trees) {
    let reader = |offset: u64, buffer: &mut [u8]| {
        let rest = &bytes[(offset as usize).min(bytes.len())..];
        let count = rest.len().min(buffer.len());
        buffer[..count].copy_from_slice(&rest[..count]);
        count
    };
    match kind {
        "ini" => {
            let mut text = bytes.to_vec();
            INI::ready(&mut text);
            // The first word of a line is looked up, and all behind it are numbers or words.
            let each: fn(&[u8]) -> Option<INIBlockParse<f32>> = |_| {
                Some(|ini, sum| {
                    while let Some(token) = ini.getNextTokenOrNull() {
                        match token[0] {
                            b'0'..=b'9' | b'-' | b'.' => *sum += INI::scanReal(token).unwrap_or(1.0),
                            _ => *sum += AsciiString::from(token).len() as f32,
                        }
                    }
                    Ok(())
                })
            };
            let mut sum = 0.0;
            let _ = INI::new(&text, b"", INILoadType::INI_LOAD_OVERWRITE, None).load(&mut sum, each);
            black_box(sum);
        }
        "w3d" => {
            let numPivots = |name: &AsciiString| trees.get(&name.to_ascii_lowercase()[..]).copied();
            for chunk in Chunks(bytes) {
                match chunk.id {
                    W3D_CHUNK_HIERARCHY => _ = black_box(W3dHTree::Load_W3D(&chunk)),
                    W3D_CHUNK_ANIMATION => _ = black_box(W3dRawAnim::Load_W3D(&chunk, &numPivots)),
                    W3D_CHUNK_COMPRESSED_ANIMATION => _ = black_box(W3dCompressedAnim::Load_W3D(&chunk, &numPivots)),
                    _ => _ = black_box(W3dPrototype::Load_W3D(&chunk)),
                }
            }
        }
        "tga" => _ = black_box(Targa::Load(bytes, TargaOptions::default())),
        "dds" => {
            _ = black_box(
                dds::DDSFile::new(bytes, 0)
                    .map(|file| dds::decodeDXT(file.Get_Memory_Pointer(0, 0), file.Get_Width(0) as usize, file.Get_Height(0) as usize, file.Format)),
            )
        }
        "cursor" => _ = black_box(cursor::readCursor(bytes)),
        "wav" => _ = black_box(sound::parseWav(reader, bytes.len() as u64)),
        "mp3" => _ = black_box(sound::mp3Milliseconds(reader, bytes.len() as u64)),
        "csf" => _ = black_box(gametext::parseCSF(bytes)),
        "str" => _ = black_box(gametext::parseStringFile(bytes, |text| text)),
        "chunks" => _ = black_box(files::decompressData(bytes.to_vec())),
        _ => {}
    }
}

/// In milliseconds. Where the system does not say it, the time of the clock.
fn processorTime() -> f64 {
    static START: std::sync::LazyLock<Instant> = std::sync::LazyLock::new(Instant::now);
    let spent = std::fs::read_to_string("/proc/thread-self/schedstat").ok().and_then(|text| text.split(' ').next()?.parse::<f64>().ok());
    spent.map_or_else(|| START.elapsed().as_secs_f64() * 1000.0, |nanoseconds| nanoseconds / 1e6)
}

fn time(files: &FileSystem) {
    let trees = trees(files);
    let mut contents: BTreeMap<&str, Vec<Vec<u8>>> = BTreeMap::new();
    for name in names(files) {
        let kind = kindOf(&name);
        if kind != "bytes" {
            contents.entry(kind).or_default().extend(files.readFile(&name));
        }
    }
    for (kind, files) in contents {
        // The best of three.
        let once = |_| {
            let start = processorTime();
            files.iter().for_each(|bytes| only(kind, bytes, &trees));
            processorTime() - start
        };
        let best = (0..3).map(once).fold(f64::INFINITY, |a, b| if b < a { b } else { a });
        println!("Rust {kind}: {} files, {} bytes, {best:.1} ms", files.len(), files.iter().map(Vec::len).sum::<usize>());
    }
}
