//! A player that is a program of its own, in whatever language: it gets what it sees on its standard input and answers with its orders as lines of text. docs/players.md has the form.

use crate::{Begin, Glance, Orders, Player};
use std::io::{BufRead, BufReader, BufWriter, Write};
use std::process::{Child, ChildStdin, ChildStdout, Command, Stdio};

pub struct Outside {
    child: Child,
    to: BufWriter<ChildStdin>,
    from: BufReader<ChildStdout>,
    /// What it knows of the cells
    cells: Vec<u8>,
    words: Vec<i32>,
}
impl Outside {
    /// `command` as in a shell, without its quotation marks: the program and its words
    pub fn start(command: &str) -> Result<Outside, String> {
        let mut words = command.split_whitespace();
        let program = words.next().ok_or("run: which program?")?;
        let mut child =
            Command::new(program).args(words).stdin(Stdio::piped()).stdout(Stdio::piped()).spawn().map_err(|error| format!("{program}: {error}"))?;
        let (Some(to), Some(from)) = (child.stdin.take(), child.stdout.take()) else { return Err("no way to speak with it".into()) };
        Ok(Outside { child, to: BufWriter::new(to), from: BufReader::new(from), cells: Vec::new(), words: Vec::new() })
    }
}
impl Drop for Outside {
    fn drop(&mut self) {
        // It ends when nothing comes any more, or is ended.
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}

/// The first line: who he is, the rules, the ground
pub fn first_line(begin: &Begin) -> String {
    let ground = &begin.ground;
    let digits = |all: &[u8]| all.iter().map(|it| char::from(b'0' + it)).collect::<String>();
    let hex: String = ground.height.iter().map(|it| format!("{it:02x}")).collect();
    let starts: Vec<String> = ground.starts.iter().map(|[x, y]| format!("[{x},{y}]")).collect();
    let enemies: Vec<String> = begin.enemies.iter().map(|it| it.to_string()).collect();
    format!(
        r#"{{"form":1,"player":{},"enemies":[{}],"every":{},"ground":{{"wide":{},"high":{},"kind":"{}","height":"{hex}","starts":[{}]}},"book":{}}}"#,
        begin.player,
        enemies.join(","),
        begin.every,
        ground.wide,
        ground.high,
        digits(&ground.kind),
        starts.join(","),
        begin.book.json()
    )
}
/// Words of 32 bits: how many follow, the frame, and then four lists, each with its length before it: things (25 words each: name, is it in sight, and the row), facts, cells that have turned (2: which, and what it is now), and events (each
/// with its length before it: kind, number, place and height, the names of its things with their number before them, and its other words)
pub fn words_of(seen: &Glance, cells: &mut Vec<u8>, to: &mut Vec<i32>) {
    to.clear();
    to.extend([0, seen.frame, seen.names.len() as i32]);
    for ((name, row), isSeen) in seen.names.iter().zip(&seen.rows).zip(&seen.isSeen) {
        to.extend([*name as i32, *isSeen as i32]);
        to.extend(row)
    }
    to.push(seen.facts.len() as i32);
    to.extend(&seen.facts);
    cells.resize(seen.cells.len(), 0);
    let count = to.len();
    to.push(0);
    for (cell, (was, is)) in cells.iter_mut().zip(&seen.cells).enumerate().filter(|(_, (was, is))| **was != **is) {
        to.extend([cell as i32, *is as i32]);
        *was = *is;
        to[count] += 1
    }
    to.push(seen.events.len() as i32);
    for event in &seen.events {
        to.push((6 + event.things.len() + event.more.len()) as i32);
        to.extend([event.kind as i32, event.number as i32]);
        to.extend(event.at);
        to.push(event.things.len() as i32);
        to.extend(&event.things);
        to.extend(&event.more)
    }
    to[0] = to.len() as i32 - 1
}

impl Player for Outside {
    fn begin(&mut self, begin: &Begin) {
        self.cells.clear();
        // Whoever has ended gives no orders, and the match goes on.
        let _ = writeln!(self.to, "{}", first_line(begin));
    }
    fn look(&mut self, seen: &Glance, orders: &mut Orders) {
        words_of(seen, &mut self.cells, &mut self.words);
        let isSent = self.words.iter().try_for_each(|word| self.to.write_all(&word.to_le_bytes())).and_then(|()| self.to.flush());
        let mut line = String::new();
        while isSent.is_ok() && self.from.read_line(&mut line).is_ok_and(|count| count > 0) && line.trim() != "." {
            if !orders.say(line.trim()) {
                eprintln!("not understood: {}", line.trim())
            }
            line.clear()
        }
    }
}
