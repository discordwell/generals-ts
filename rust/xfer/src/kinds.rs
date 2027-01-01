/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

//! XferSave.cpp, XferLoad.cpp, XferCRC.cpp and judge/dump.ts.

use crate::*;
use math::matrix3d::Matrix3D;
use std::fmt::Write;

/// Writes a saved game.
#[derive(Default)]
pub struct XferSave {
    pub data: Vec<u8>,
    position: usize,
    m_blockStack: Vec<usize>,
    /// For how many players, if they are more than the original has room for
    players: usize,
}
impl XferSave {
    pub fn forPlayers(players: usize) -> Self {
        XferSave { players, ..Default::default() }
    }
    fn write(&mut self, bytes: &[u8]) {
        let end = self.position + bytes.len();
        if end > self.data.len() {
            self.data.resize(end, 0)
        }
        self.data[self.position..end].copy_from_slice(bytes);
        self.position = end;
    }
}
impl Xfer for XferSave {
    fn getXferMode(&self) -> XferMode {
        XferMode::XFER_SAVE
    }
    fn getPlayerCount(&self) -> usize {
        self.players.max(ORIGINAL_PLAYERS)
    }
    /// No bytes at all are an error here, as in the C++.
    fn xferImplementation(&mut self, data: &mut [u8]) -> Result<()> {
        if data.is_empty() {
            return Err(Error("XFER_WRITE_ERROR"));
        }
        self.write(data);
        Ok(())
    }
    /// Keeps the place for the number of bytes that endBlock knows.
    fn beginBlock(&mut self) -> Result<i32> {
        self.m_blockStack.push(self.position);
        self.write(&[0; 4]);
        Ok(0)
    }
    fn endBlock(&mut self) -> Result<()> {
        let start = self.m_blockStack.pop().ok_or(Error("XFER_BEGIN_END_MISMATCH"))?;
        let size = (self.position - start - 4) as i32;
        self.data[start..start + 4].copy_from_slice(&size.to_le_bytes());
        Ok(())
    }
    /// Behind the end too: what lies between becomes zeros with the next byte that is written.
    fn skip(&mut self, dataSize: i32) -> Result<()> {
        if let Some(position) = self.position.checked_add_signed(dataSize as isize) {
            self.position = position
        }
        Ok(())
    }
    fn xferSnapshot(&mut self, snapshot: &mut dyn Snapshot) -> Result<()> {
        snapshot.xfer(self)
    }
    fn xferAsciiString(&mut self, text: &mut AsciiString) -> Result<()> {
        let length = u8::try_from(text.len()).map_err(|_| Error("XFER_STRING_ERROR"))?;
        self.write(&[length]);
        self.write(text);
        Ok(())
    }
    fn xferUnicodeString(&mut self, text: &mut UnicodeString) -> Result<()> {
        let length = u8::try_from(text.len()).map_err(|_| Error("XFER_STRING_ERROR"))?;
        self.write(&[length]);
        self.write(&wide(text));
        Ok(())
    }
    fn xferDrawableID(&mut self, id: &mut i32) -> Result<()> {
        id.xfer(self)
    }
    fn xferMatrix3D(&mut self, mtx: &mut Matrix3D) -> Result<()> {
        xferVersion(self, 1)?;
        raw(mtx, self)
    }
}

/// Reads one.
pub struct XferLoad<'a> {
    data: &'a [u8],
    position: usize,
    /// Where the blocks end in which it is
    m_blockStack: Vec<usize>,
    players: usize,
}
impl<'a> XferLoad<'a> {
    pub fn new(data: &'a [u8]) -> Self {
        XferLoad { data, position: 0, m_blockStack: Vec::new(), players: 0 }
    }
    pub fn forPlayers(self, players: usize) -> Self {
        XferLoad { players, ..self }
    }
    pub fn position(&self) -> usize {
        self.position
    }
    /// The bytes behind a length, up to the first zero.
    fn characters(&mut self, size: usize) -> Result<Vec<u8>> {
        let mut length = [0];
        self.xferImplementation(&mut length)?;
        let mut bytes = vec![0; length[0] as usize * size];
        if !bytes.is_empty() {
            self.xferImplementation(&mut bytes)?;
        }
        if let Some(end) = bytes.chunks(size).position(|c| c.iter().all(|&b| b == 0)) {
            bytes.truncate(end * size)
        }
        Ok(bytes)
    }
}
impl Xfer for XferLoad<'_> {
    fn getXferMode(&self) -> XferMode {
        XferMode::XFER_LOAD
    }
    fn getPlayerCount(&self) -> usize {
        self.players.max(ORIGINAL_PLAYERS)
    }
    fn bytesLeft(&self) -> usize {
        self.data.len().saturating_sub(self.position)
    }
    fn xferImplementation(&mut self, data: &mut [u8]) -> Result<()> {
        let end = self.position + data.len();
        match self.data.get(self.position..end) {
            Some(bytes) if !data.is_empty() => data.copy_from_slice(bytes),
            _ => return Err(Error("XFER_READ_ERROR")),
        }
        self.position = end;
        Ok(())
    }
    fn beginBlock(&mut self) -> Result<i32> {
        let mut size = [0; 4];
        let size = self.xferImplementation(&mut size).map_or(0, |()| i32::from_le_bytes(size));
        // Not in the C++: whoever skips less than nothing comes by here again.
        if usize::try_from(size).map_or(true, |size| size > self.bytesLeft()) {
            return Err(Error("XFER_READ_ERROR"));
        }
        self.m_blockStack.push(self.position + size as usize);
        Ok(size)
    }
    /// The C++ does not look whether a block was read to its end.
    fn endBlock(&mut self) -> Result<()> {
        if self.m_blockStack.pop() == Some(self.position) { Ok(()) } else { Err(Error("a block that was not read to its end")) }
    }
    fn skip(&mut self, dataSize: i32) -> Result<()> {
        self.position = self.position.checked_add_signed(dataSize as isize).ok_or(Error("XFER_SKIP_ERROR"))?;
        Ok(())
    }
    fn xferSnapshot(&mut self, snapshot: &mut dyn Snapshot) -> Result<()> {
        snapshot.xfer(self)
    }
    fn xferAsciiString(&mut self, text: &mut AsciiString) -> Result<()> {
        *text = self.characters(1)?.into();
        Ok(())
    }
    fn xferUnicodeString(&mut self, text: &mut UnicodeString) -> Result<()> {
        *text = self.characters(2)?.chunks(2).map(|c| u16::from_le_bytes([c[0], c[1]])).collect::<Vec<u16>>().into();
        Ok(())
    }
    fn xferDrawableID(&mut self, id: &mut i32) -> Result<()> {
        id.xfer(self)
    }
    fn xferMatrix3D(&mut self, mtx: &mut Matrix3D) -> Result<()> {
        xferVersion(self, 1)?;
        raw(mtx, self)
    }
}

/// The checksum of a frame. Words of four bytes from the start of each piece, so four Bools in one piece are not four pieces of one Bool.
pub struct XferCRC {
    m_crc: u32,
    deep: bool,
}
impl XferCRC {
    /// Electronic Arts' GameLogic::getCRC takes this one.
    pub fn new() -> Self {
        XferCRC { m_crc: 0, deep: false }
    }
    /// An XferDeepCRC in the mode XFER_CRC, as the reference takes it: the two differ by the lengths of the strings.
    pub fn deep() -> Self {
        XferCRC { m_crc: 0, deep: true }
    }
    fn addCRC(&mut self, val: u32) {
        self.m_crc = self.m_crc.rotate_left(1).wrapping_add(val)
    }
    /// In network byte order.
    pub fn getCRC(&self) -> u32 {
        self.m_crc.swap_bytes()
    }
}
impl Default for XferCRC {
    fn default() -> Self {
        Self::new()
    }
}
impl Xfer for XferCRC {
    fn getXferMode(&self) -> XferMode {
        XferMode::XFER_CRC
    }
    fn xferImplementation(&mut self, data: &mut [u8]) -> Result<()> {
        let (words, rest) = data.as_chunks::<4>();
        for word in words {
            self.addCRC(u32::from_be_bytes(*word));
        }
        if !rest.is_empty() {
            // These bytes are added the other way round than the words.
            self.addCRC(rest.iter().rev().fold(0, |val, &b| val << 8 | b as u32));
        }
        Ok(())
    }
    fn xferSnapshot(&mut self, snapshot: &mut dyn Snapshot) -> Result<()> {
        snapshot.crc(self)
    }
    fn xferAsciiString(&mut self, text: &mut AsciiString) -> Result<()> {
        if self.deep {
            if text.len() > 16385 {
                return Err(Error("XFER_STRING_ERROR"));
            }
            (text.len() as u16).xfer(self)?;
        }
        self.xferImplementation(&mut text.to_vec())
    }
    fn xferUnicodeString(&mut self, text: &mut UnicodeString) -> Result<()> {
        if self.deep {
            if text.len() > 255 {
                return Err(Error("XFER_STRING_ERROR"));
            }
            // The C++'s length is a Byte with a sign: of a string of 128 characters and more only the length is summed.
            let mut length = text.len() as i8;
            length.xfer(self)?;
            if length < 0 {
                return Ok(());
            }
        }
        self.xferImplementation(&mut wide(text))
    }
    fn xferDrawableID(&mut self, id: &mut i32) -> Result<()> {
        id.xfer(self)
    }
    fn xferMatrix3D(&mut self, mtx: &mut Matrix3D) -> Result<()> {
        xferVersion(self, 1)?;
        raw(mtx, self)
    }
}

/// The sum of the judge over a block or an object, and with `detail` each piece with the name of its field. It takes the mode for saving.
pub struct XferJudge {
    pub sum: u32,
    pub detail: Option<String>,
    place: (&'static str, &'static str),
    /// How many pieces this field has had: some are written by hand and say no name.
    pieces: u32,
    /// Leaves out what no rule asks, as judge/rustturns.ts does.
    pub leavesOut: bool,
    isWaitingForPath: bool,
    isEmptyHouse: bool,
}
impl XferJudge {
    pub const BASIS: u32 = 2166136261;
    pub fn new(detail: bool) -> Self {
        XferJudge {
            sum: Self::BASIS,
            detail: detail.then(String::new),
            place: ("", ""),
            pieces: 0,
            leavesOut: false,
            isWaitingForPath: false,
            isEmptyHouse: false,
        }
    }
}
impl XferJudge {
    /// How a hidden unit glimmers: that is drawn by chance of the picture's own. When it has flashed at a window. How fast somebody is, which is reckoned anew when it is not known. And where somebody went the last time that he was in this state: as soon as he has his way it is where he goes now.
    fn asksNobody(&mut self, data: &[u8]) -> bool {
        match self.place {
            ("StealthUpdate", "m_pulsePhase") | ("PhysicsBehavior", "m_velMag") | ("AIInternalMoveToState", "m_blockedRepathTimestamp") => true,
            // When dust comes out of a falling building next is by chance of the picture's own too.
            ("GarrisonPointData", "lastEffectFrame") | ("StructureToppleUpdate", "m_nextBurstFrame") => true,
            // The numbers of beams and flares, and where two of them begin
            ("ParticleUplinkCannonUpdate", _) => true,
            // An empty house may have noted its team or not: when a recording begins each does, since the player at the screen changes.
            ("GarrisonContain", "m_originalTeam") => self.isEmptyHouse,
            ("OpenContain", "m_containList") => {
                self.isEmptyHouse = data == [0; 4];
                false
            }
            ("AIInternalMoveToState", "m_pathGoalPosition" | "m_pathTimestamp") => self.isWaitingForPath,
            ("AIInternalMoveToState", "m_waitingForPath") => {
                self.isWaitingForPath = data != [0];
                false
            }
            _ => false,
        }
    }
}
impl Xfer for XferJudge {
    fn getXferMode(&self) -> XferMode {
        XferMode::XFER_SAVE
    }
    fn onlyLooks(&self) -> bool {
        true
    }
    fn xferImplementation(&mut self, data: &mut [u8]) -> Result<()> {
        let nothing = vec![0; data.len()];
        let data: &[u8] = if self.leavesOut && self.pieces == 0 && self.asksNobody(data) { &nothing } else { data };
        self.sum = data.iter().fold(self.sum, |sum, &b| (sum ^ b as u32).wrapping_mul(16777619));
        if let Some(text) = &mut self.detail {
            let _ = write!(text, ". {}.{}", self.place.0, self.place.1);
            if self.pieces > 0 {
                let _ = write!(text, "+{}", self.pieces);
            }
            text.push_str(" raw ");
            data.iter().for_each(|b| _ = write!(text, "{b:02x}"));
            text.push('\n');
        }
        self.pieces += 1;
        Ok(())
    }
    /// The owner of the objects gives each its own line, and calls their `xfer` itself.
    fn xferSnapshot(&mut self, snapshot: &mut dyn Snapshot) -> Result<()> {
        snapshot.xfer(self)
    }
    fn xferAsciiString(&mut self, text: &mut AsciiString) -> Result<()> {
        self.xferImplementation(&mut text.to_vec())
    }
    fn xferUnicodeString(&mut self, text: &mut UnicodeString) -> Result<()> {
        self.xferImplementation(&mut wide(text))
    }
    fn xferDrawableID(&mut self, _: &mut i32) -> Result<()> {
        Ok(())
    }
    fn xferMatrix3D(&mut self, mtx: &mut Matrix3D) -> Result<()> {
        raw(mtx, self)
    }
    fn at(&mut self, class: &'static str, field: &'static str) {
        (self.place, self.pieces) = ((class, field), 0)
    }
}

/// The twelve numbers of a matrix in one piece.
pub fn raw(mtx: &mut Matrix3D, xfer: &mut dyn Xfer) -> Result<()> {
    piece(mtx.Row.as_flattened_mut(), xfer)
}

/// Many of them, all in one piece.
pub fn rawAll<const N: usize>(all: &mut [Matrix3D; N], xfer: &mut dyn Xfer) -> Result<()> {
    let mut numbers: Vec<f32> = all.iter().flat_map(|mtx| mtx.Row.as_flattened().to_vec()).collect();
    piece(&mut numbers, xfer)?;
    if xfer.getXferMode() == XferMode::XFER_LOAD {
        all.iter_mut().zip(numbers.chunks(12)).for_each(|(mtx, numbers)| mtx.Row.as_flattened_mut().copy_from_slice(numbers))
    }
    Ok(())
}

fn wide(text: &UnicodeString) -> Vec<u8> {
    text.iter().flat_map(|c| c.to_le_bytes()).collect()
}
