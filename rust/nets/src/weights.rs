//! Reads the numbers of a net out of a .safetensors or a .pth. A .pth is an archive with a program (Python's pickle) that builds the table of its numbers and could do anything else: here it is not run. This knows
//! only the few words that a table needs, and says no to all others.

use crate::ops::{Dense, Each3};
use std::collections::HashMap;

type Shape = Vec<usize>;
pub struct Weights(HashMap<String, (Shape, Vec<f32>)>);

#[derive(Clone, Debug)]
enum Value {
    Text(String),
    Number(i64),
    List(Vec<Value>),
    Table(Vec<(Value, Value)>),
    Word(String),
    /// The name of a file in the archive and what its numbers are
    Store(String, String),
    Numbers(Box<Numbers>),
    Other,
}
#[derive(Clone, Debug)]
struct Numbers {
    store: (String, String),
    first: usize,
    shape: Shape,
    /// How far apart the numbers of each side lie
    steps: Shape,
}

fn whole(bytes: &[u8], at: usize, size: usize) -> Option<usize> {
    Some(bytes.get(at..at + size)?.iter().rev().fold(0, |sum, &byte| sum << 8 | byte as usize))
}

/// The files of an archive in which nothing is packed
fn files(zip: &[u8]) -> Option<HashMap<String, &[u8]>> {
    let end = (0..=zip.len().checked_sub(22)?).rev().find(|&at| zip[at..].starts_with(b"PK\x05\x06"))?;
    let (count, mut at) = (whole(zip, end + 10, 2)?, whole(zip, end + 16, 4)?);
    let mut files = HashMap::new();
    for _ in 0..count {
        let [method, size, name, more, words] = [(10, 2), (24, 4), (28, 2), (30, 2), (32, 2)].map(|(by, size)| whole(zip, at + by, size));
        let (size, name, start) = (size?, name?, whole(zip, at + 42, 4)?);
        if method? != 0 {
            return None;
        }
        let first = start + 30 + whole(zip, start + 26, 2)? + whole(zip, start + 28, 2)?;
        files.insert(String::from_utf8(zip.get(at + 46..at + 46 + name)?.to_vec()).ok()?, zip.get(first..first + size)?);
        at += 46 + name + more? + words?;
    }
    Some(files)
}

fn numbers_of(list: &Value) -> Option<Shape> {
    let Value::List(list) = list else { return None };
    list.iter().map(|value| if let Value::Number(number) = value { usize::try_from(*number).ok() } else { None }).collect()
}

fn table_of(program: &[u8]) -> Option<Value> {
    let (mut stack, mut marks, mut memo) = (Vec::<Value>::new(), Vec::new(), HashMap::new());
    let mut at = 0;
    loop {
        let word = *program.get(at)?;
        at += 1;
        let mut number = |size: usize| {
            at += size;
            whole(program, at - size, size)
        };
        match word {
            0x80 => drop(number(1)?), // which version
            0x95 => drop(number(8)?), // how long a part is
            b'(' => marks.push(stack.len()),
            b'}' => stack.push(Value::Table(vec![])),
            b']' | b')' => stack.push(Value::List(vec![])),
            b'X' | 0x8c => {
                let size = number(if word == b'X' { 4 } else { 1 })?;
                stack.push(Value::Text(String::from_utf8(program.get(at..at + size)?.to_vec()).ok()?));
                at += size;
            }
            b'K' => stack.push(Value::Number(number(1)? as i64)),
            b'M' => stack.push(Value::Number(number(2)? as i64)),
            b'J' => stack.push(Value::Number(number(4)? as i32 as i64)),
            0x8a => {
                let size = number(1)?;
                stack.push(Value::Number(number(size)? as i64));
            }
            b'G' => {
                number(8)?;
                stack.push(Value::Other);
            }
            b'N' | 0x88 | 0x89 => stack.push(Value::Other), // nothing, yes, no
            b'q' | b'r' => drop(memo.insert(number(if word == b'q' { 1 } else { 4 })?, stack.last()?.clone())),
            0x94 => drop(memo.insert(memo.len(), stack.last()?.clone())),
            b'h' | b'j' => stack.push(memo.get(&number(if word == b'h' { 1 } else { 4 })?)?.clone()),
            b'c' => {
                let mut lines = program[at..].splitn(3, |&byte| byte == b'\n');
                let (from, name) = (lines.next()?, lines.next()?);
                at += from.len() + name.len() + 2;
                stack.push(Value::Word(format!("{} {}", String::from_utf8_lossy(from), String::from_utf8_lossy(name))));
            }
            0x93 => {
                let (Value::Text(name), Value::Text(from)) = (stack.pop()?, stack.pop()?) else { return None };
                stack.push(Value::Word(format!("{from} {name}")));
            }
            b't' => {
                let list = stack.split_off(marks.pop()?);
                stack.push(Value::List(list));
            }
            0x85..=0x87 => {
                let list = stack.split_off(stack.len().checked_sub(word as usize - 0x84)?);
                stack.push(Value::List(list));
            }
            b'e' => {
                let more = stack.split_off(marks.pop()?);
                let Value::List(list) = stack.last_mut()? else { return None };
                list.extend(more);
            }
            b's' | b'u' => {
                let more = stack.split_off(if word == b'u' { marks.pop()? } else { stack.len().checked_sub(2)? });
                let Value::Table(table) = stack.last_mut()? else { return None };
                let mut more = more.into_iter();
                while let (Some(name), Some(value)) = (more.next(), more.next()) {
                    table.push((name, value));
                }
            }
            b'Q' => {
                // ('storage', a kind of number, a file, a device, how many)
                let Value::List(list) = stack.pop()? else { return None };
                let [_, Value::Word(kind), Value::Text(file), ..] = &list[..] else { return None };
                stack.push(Value::Store(file.clone(), kind.clone()));
            }
            b'R' => {
                let (Value::List(with), Value::Word(what)) = (stack.pop()?, stack.pop()?) else { return None };
                stack.push(match &what[..] {
                    "collections OrderedDict" => Value::Table(vec![]),
                    "torch._utils _rebuild_parameter" => with.into_iter().next()?,
                    "torch._utils _rebuild_tensor_v2" => {
                        let [Value::Store(file, kind), Value::Number(first), shape, steps, ..] = &with[..] else { return None };
                        Value::Numbers(Box::new(Numbers {
                            store: (file.clone(), kind.clone()),
                            first: usize::try_from(*first).ok()?,
                            shape: numbers_of(shape)?,
                            steps: numbers_of(steps)?,
                        }))
                    }
                    _ => return None,
                });
            }
            b'b' => drop(stack.pop()?), // what a table has beside its entries
            b'.' => return stack.pop(),
            _ => return None,
        }
    }
}

fn from_pth(bytes: &[u8]) -> Option<Weights> {
    let files = files(bytes)?;
    let folder = files.keys().find_map(|name| name.strip_suffix("data.pkl"))?.to_string();
    let mut table = table_of(files[&format!("{folder}data.pkl")])?;
    for inner in ["params_ema", "params", "state_dict"] {
        if let Value::Table(list) = &table
            && let Some((_, found)) = list.iter().find(|(name, _)| matches!(name, Value::Text(name) if name == inner))
        {
            table = found.clone();
            break;
        }
    }
    let Value::Table(list) = table else { return None };
    let mut all = HashMap::new();
    for (name, value) in list {
        let (Value::Text(name), Value::Numbers(numbers)) = (name, value) else { continue };
        let Numbers { store: (file, kind), first, shape, steps } = *numbers;
        if kind != "torch FloatStorage" {
            continue;
        }
        let from = files.get(&format!("{folder}data/{file}"))?.as_chunks::<4>().0;
        let mut places = vec![first];
        for (&size, &step) in shape.iter().zip(&steps) {
            places = places.iter().flat_map(|&place| (0..size).map(move |i| place + i * step)).collect();
        }
        let numbers = places.iter().map(|&place| from.get(place).map(|&four| f32::from_le_bytes(four))).collect::<Option<_>>()?;
        all.insert(plain_name(&name), (shape, numbers));
    }
    Some(Weights(all))
}

/// The first ESRGAN called its layers otherwise than Real-ESRGAN.
fn plain_name(name: &str) -> String {
    let Some(rest) = name.strip_prefix("model.") else { return name.to_string() };
    let parts: Vec<&str> = rest.split('.').collect();
    match parts[..] {
        ["1", "sub", block, dense, layer, "0", kind] => format!("body.{block}.{}.{layer}.{kind}", dense.to_lowercase()),
        ["1", "sub", _, kind] => format!("conv_body.{kind}"),
        [number, kind] => {
            let layer = [("0", "conv_first"), ("3", "conv_up1"), ("6", "conv_up2"), ("8", "conv_hr"), ("10", "conv_last")].iter().find(|(n, _)| *n == number);
            format!("{}.{kind}", layer.map_or(number, |(_, name)| name))
        }
        _ => name.to_string(),
    }
}

/// A table in JSON, then plain numbers
fn from_safetensors(bytes: &[u8]) -> Option<Weights> {
    let long = whole(bytes, 0, 8)?;
    let (head, body) = (std::str::from_utf8(bytes.get(8..8 + long)?).ok()?, &bytes[8 + long..]);
    let mut all = HashMap::new();
    for part in head.split("\"dtype\"").collect::<Vec<_>>().windows(2) {
        let name = part[0].rsplit('"').nth(1)?;
        let list = |key: &str| -> Option<Shape> {
            let from = &part[1][part[1].find(key)?..];
            Some(from[from.find('[')? + 1..from.find(']')?].split(',').filter_map(|number| number.trim().parse().ok()).collect())
        };
        let (shape, place) = (list("\"shape\"")?, list("\"data_offsets\"")?);
        if part[1].split('"').nth(1) == Some("F32") {
            all.insert(plain_name(name), (shape, body.get(place[0]..place[1])?.as_chunks::<4>().0.iter().map(|&four| f32::from_le_bytes(four)).collect()));
        }
    }
    Some(Weights(all))
}

impl Weights {
    pub fn read(bytes: &[u8]) -> Option<Weights> {
        if bytes.starts_with(b"PK") { from_pth(bytes) } else { from_safetensors(bytes) }
    }
    pub fn has(&self, name: &str) -> bool {
        self.0.contains_key(name)
    }
    pub fn get(&self, name: &str) -> &[f32] {
        &self.0.get(name).unwrap_or_else(|| panic!("the net has no {name}")).1
    }
    pub fn shape(&self, name: &str) -> &[usize] {
        &self.0.get(name).unwrap_or_else(|| panic!("the net has no {name}")).0
    }
    pub fn dense(&self, name: &str) -> Dense {
        let shape = self.shape(&format!("{name}.weight"));
        let bias = format!("{name}.bias");
        Dense::new(self.get(&format!("{name}.weight")), self.has(&bias).then(|| self.get(&bias)), shape[1], shape[0], shape.get(2).copied().unwrap_or(1))
    }
    pub fn each3(&self, name: &str) -> Each3 {
        Each3::new(self.get(&format!("{name}.weight")), self.get(&format!("{name}.bias")))
    }
    /// How many there are of a name in which # stands for 0, 1, 2 ...
    pub fn count(&self, form: &str) -> usize {
        (0..).take_while(|n| self.has(&form.replace('#', &n.to_string()))).count()
    }
}
