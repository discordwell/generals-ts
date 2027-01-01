//! How much one line bears. A letter that waits in front of a line that is full makes all behind it late, so less is sent before that happens: what the letters then leave out comes with the next ones.

use std::collections::VecDeque;
use std::time::Instant;

/// Bytes a second, with the heads of all layers: the least, with which a letter still says what is near his view, and where it begins
const LEAST: f64 = 3000.0;
const FIRST: f64 = 40_000.0;
/// Of a WebSocket, TLS, TCP and IP around each letter
pub const HEADS: usize = 78;
/// Milliseconds that something may wait on the way before less is sent, and below which more is tried
const MUCH: f64 = 90.0;
const LITTLE: f64 = 35.0;
/// For so long the quickest way counts as what the line takes when it is empty.
const WINDOW: f64 = 20_000.0;
/// A letter without an answer for so much longer than the way there and back: the line stands still.
const STILL: f64 = 700.0;
/// Then one goes now and then all the same, to see whether it moves again.
const TRIES: f64 = 400.0;

struct Sent {
    number: u32,
    at: f64,
    size: usize,
}
pub struct Flow {
    began: Instant,
    sent: VecDeque<Sent>,
    /// The quickest way there and back in this window and in the one before it
    quickest: [f64; 2],
    windowAt: f64,
    /// The last one
    pub roundTrip: f64,
    rate: f64,
    most: f64,
    changedAt: f64,
    /// Since `changedAt`: a letter would have had more to say, and bytes that have arrived
    isFull: bool,
    arrived: f64,
    triedAt: f64,
}
impl Flow {
    /// `most`: bytes a second that are ever of use
    pub fn new(began: Instant, most: f64) -> Flow {
        let rate = if most < FIRST { most } else { FIRST };
        Flow {
            began,
            sent: VecDeque::new(),
            quickest: [f64::INFINITY; 2],
            windowAt: 0.0,
            roundTrip: 0.0,
            rate,
            most,
            changedAt: 0.0,
            isFull: false,
            arrived: 0.0,
            triedAt: f64::NEG_INFINITY,
        }
    }
    fn time(&self, at: Instant) -> f64 {
        at.saturating_duration_since(self.began).as_secs_f64() * 1000.0
    }
    fn base(&self) -> f64 {
        let [a, b] = self.quickest;
        if a < b { a } else { b }
    }
    /// The letters begin anew, over a new line.
    pub fn restart(&mut self) {
        self.sent.clear();
        self.quickest = [f64::INFINITY; 2];
        self.triedAt = f64::NEG_INFINITY
    }
    /// Milliseconds since the oldest letter went of which nobody knows whether it has come
    pub fn waits(&self, now: Instant) -> f64 {
        self.sent.front().map_or(0.0, |first| self.time(now) - first.at)
    }
    /// How many bytes the next letter may have. None: not now.
    pub fn room(&mut self, now: Instant, lettersPerSecond: f64) -> Option<usize> {
        let now = self.time(now);
        let base = if self.base().is_finite() { self.base() } else { 1000.0 };
        if self.sent.front().is_some_and(|first| now - first.at > base + STILL) {
            if now - self.triedAt < TRIES {
                return None;
            }
            self.triedAt = now
        }
        let each = (self.rate / lettersPerSecond) as usize;
        Some(each.saturating_sub(HEADS))
    }
    pub fn isSent(&mut self, number: u32, size: usize, room: usize, now: Instant) {
        let at = self.time(now);
        self.isFull |= size + size / 5 >= room;
        self.sent.push_back(Sent { number, at, size: size + HEADS })
    }
    /// He has this letter since `at`, but for `held` milliseconds in which his answer has waited.
    pub fn arrived(&mut self, number: u32, held: u32, at: Instant) {
        let now = self.time(at);
        let Some(place) = self.sent.iter().position(|it| it.number == number) else { return };
        let took = now - self.sent[place].at - f64::from(held);
        // What was sent before it and has no answer yet is lost or late: it does not say that the line stands still.
        self.arrived += self.sent.drain(..=place).map(|it| it.size as f64).sum::<f64>();
        if took < 0.0 {
            return;
        }
        if now - self.windowAt > WINDOW {
            self.quickest = [f64::INFINITY, self.quickest[0]];
            self.windowAt = now
        }
        if took < self.quickest[0] {
            self.quickest[0] = took
        }
        self.roundTrip = took;
        let (waits, since) = (took - self.base(), now - self.changedAt);
        if since < (if took > 100.0 { took } else { 100.0 }) {
            return;
        }
        if waits > MUCH {
            let arrives = self.arrived / since * 1000.0;
            let bears = if arrives < self.rate { arrives } else { self.rate };
            self.rate = bears * 0.8;
        } else if waits < LITTLE && self.isFull {
            self.rate = self.rate * 1.1 + 500.0
        }
        self.rate = if self.rate < LEAST {
            LEAST
        } else if self.rate > self.most {
            self.most
        } else {
            self.rate
        };
        (self.changedAt, self.arrived, self.isFull) = (now, 0.0, false)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::Duration;

    /// A line that carries so many bytes a second, with so many milliseconds each way: how long letters take in the end, and what comes of it in a second. He always has more to say.
    fn line(carries: f64, way: f64) -> (f64, f64) {
        let began = Instant::now();
        let at = |time: f64| began + Duration::from_secs_f64(time / 1000.0);
        let mut flow = Flow::new(began, 36_000.0);
        let (mut free, mut answers, mut took, mut bytes) = (0.0, VecDeque::new(), 0.0, 0.0);
        let beat = 1000.0 / 30.0;
        for number in 0..3600u32 {
            let now = f64::from(number) * beat;
            while let Some((number, time)) = answers.pop_front() {
                if time > now {
                    answers.push_front((number, time));
                    break;
                }
                flow.arrived(number, 0, at(time))
            }
            let Some(room) = flow.room(at(now), 30.0) else { continue };
            flow.isSent(number, room, room, at(now));
            free = (if free > now { free } else { now }) + (room + HEADS) as f64 / carries * 1000.0;
            answers.push_back((number, free + 2.0 * way));
            if number >= 1800 {
                took += free + way - now;
                bytes += (room + HEADS) as f64
            }
        }
        (took / 1800.0, bytes / 60.0)
    }
    #[test]
    fn a_thin_line_is_full_and_nothing_waits_long_in_front_of_it() {
        for (carries, way) in [(8_000.0, 40.0), (20_000.0, 75.0), (20_000.0, 150.0), (1_000_000.0, 20.0)] {
            let (took, bytes) = line(carries, way);
            assert!(took < way + 160.0, "{carries} bytes a second, {way} ms: a letter takes {took:.0} ms");
            let can = if carries < 36_000.0 { carries } else { 36_000.0 };
            assert!(bytes > can * 0.7, "{carries} bytes a second, {way} ms: only {bytes:.0} arrive")
        }
    }
    #[test]
    fn a_line_that_stands_still_gets_nothing_but_a_try_now_and_then() {
        let began = Instant::now();
        let mut flow = Flow::new(began, 36_000.0);
        let sent = (0..300).filter(|number| {
            let now = began + Duration::from_millis(number * 33);
            let room = flow.room(now, 30.0);
            room.into_iter().for_each(|room| flow.isSent(*number as u32, room, room, now));
            room.is_some()
        });
        assert!((50..90).contains(&sent.count()))
    }
}
