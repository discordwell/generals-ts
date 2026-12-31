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

//! Translated to Rust and changed: of Geometry.h and Geometry.cpp the shape of a thing, as INI files say it and as each object keeps its own.

use crate::*;
use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use math::wwmath::WWMath;

fields! {
    #[derive(Clone)]
    pub struct GeometryInfo, version 1 {
        m_type: GeometryType, save;
        /// if true, geometry is assumed to fit in a single partition cell
        m_isSmall: bool, save;
        /// z-axis
        m_height: Real, save;
        /// x-axis
        m_majorRadius: Real, save;
        /// y-axis
        m_minorRadius: Real, save;
        /// not in INI file -- size of bounding circle (2d)
        m_boundingCircleRadius: Real, save;
        /// not in INI -- size of bounding sphere (3d)
        m_boundingSphereRadius: Real, save;
    }
}
impl GeometryInfo {
    pub fn new(geometryType: GeometryType, isSmall: bool, height: Real, majorRadius: Real, minorRadius: Real) -> Self {
        let mut it = Self::default();
        it.set(geometryType, isSmall, height, majorRadius, minorRadius);
        it
    }
    pub fn set(&mut self, geometryType: GeometryType, isSmall: bool, height: Real, majorRadius: Real, minorRadius: Real) {
        self.m_type = geometryType;
        self.m_isSmall = isSmall;
        (self.m_majorRadius, self.m_minorRadius, self.m_height) = match self.m_type {
            GeometryType::GEOMETRY_SPHERE => (majorRadius, majorRadius, majorRadius),
            GeometryType::GEOMETRY_CYLINDER => (majorRadius, majorRadius, height),
            _ => (majorRadius, minorRadius, height),
        };
        self.calcBoundingStuff()
    }
    pub fn calcBoundingStuff(&mut self) {
        let sqr = |x: Real| x * x;
        (self.m_boundingCircleRadius, self.m_boundingSphereRadius) = match self.m_type {
            GeometryType::GEOMETRY_SPHERE => (self.m_majorRadius, self.m_majorRadius),
            GeometryType::GEOMETRY_CYLINDER => {
                let half = self.m_height * 0.5;
                (self.m_majorRadius, if half < self.m_majorRadius { self.m_majorRadius } else { half })
            }
            _ => {
                let circle = sqr(self.m_majorRadius) + sqr(self.m_minorRadius);
                // 0.5 is a double, and with it the last sum and the root.
                let half = self.m_height as f64 * 0.5;
                (circle.sqrt(), (circle as f64 + half * half).sqrt() as Real)
            }
        }
    }

    pub fn parseGeometryType(ini: &mut INI, it: &mut GeometryInfo) -> Result<()> {
        it.m_type = GeometryType(INI::scanIndexList(ini.getNextToken()?, GeometryNames)?);
        it.calcBoundingStuff();
        Ok(())
    }
    pub fn parseGeometryIsSmall(ini: &mut INI, it: &mut GeometryInfo) -> Result<()> {
        it.m_isSmall = INI::scanBool(ini.getNextToken()?)?;
        it.calcBoundingStuff();
        Ok(())
    }
    pub fn parseGeometryHeight(ini: &mut INI, it: &mut GeometryInfo) -> Result<()> {
        it.m_height = INI::scanReal(ini.getNextToken()?)?;
        it.calcBoundingStuff();
        Ok(())
    }
    pub fn parseGeometryMajorRadius(ini: &mut INI, it: &mut GeometryInfo) -> Result<()> {
        it.m_majorRadius = INI::scanReal(ini.getNextToken()?)?;
        it.calcBoundingStuff();
        Ok(())
    }
    pub fn parseGeometryMinorRadius(ini: &mut INI, it: &mut GeometryInfo) -> Result<()> {
        it.m_minorRadius = INI::scanReal(ini.getNextToken()?)?;
        it.calcBoundingStuff();
        Ok(())
    }

    // bleah, icky but needed for legacy code
    pub fn setMajorRadius(&mut self, majorRadius: Real) {
        self.m_majorRadius = majorRadius;
        self.calcBoundingStuff()
    }
    pub fn setMinorRadius(&mut self, minorRadius: Real) {
        self.m_minorRadius = minorRadius;
        self.calcBoundingStuff()
    }
    pub fn getGeomType(&self) -> GeometryType {
        self.m_type
    }
    pub fn getMajorRadius(&self) -> Real {
        self.m_majorRadius
    }
    pub fn getMinorRadius(&self) -> Real {
        self.m_minorRadius
    }
    pub fn getBoundingCircleRadius(&self) -> Real {
        self.m_boundingCircleRadius
    }
    pub fn getBoundingSphereRadius(&self) -> Real {
        self.m_boundingSphereRadius
    }
    /// given an object with this geom, how far above the object's canonical position does its max z extend?
    pub fn getMaxHeightAbovePosition(&self) -> Real {
        if self.m_type == GeometryType::GEOMETRY_SPHERE { self.m_majorRadius } else { self.m_height }
    }
    /// given an object with this geom, how far below the object's canonical position does its max z extend?
    pub fn getMaxHeightBelowPosition(&self) -> Real {
        if self.m_type == GeometryType::GEOMETRY_SPHERE { self.m_majorRadius } else { 0.0 }
    }
    /// given an object with this geom, how far above/below the object's canonical position is its center?
    pub fn getZDeltaToCenterPosition(&self) -> Real {
        if self.m_type == GeometryType::GEOMETRY_SPHERE { 0.0 } else { self.m_height * 0.5 }
    }
    /// given an object with this geom, located at 'pos', and another obj with the given pos & geom, calc the min and max pitches from this to that.
    pub fn calcPitches(&self, thisPos: &Coord3D, that: &GeometryInfo, thatPos: &Coord3D) -> (Real, Real) {
        let thisCenter = self.getCenterPosition(thisPos);
        let (dx, dy) = (thatPos.x - thisCenter.x, thatPos.y - thisCenter.y);
        let dxy = WWMath::Sqrt(dx * dx + dy * dy);
        let maxPitch = WWMath::Atan2((thatPos.z + that.getMaxHeightAbovePosition()) - thisCenter.z, dxy);
        let minPitch = WWMath::Atan2((thatPos.z - that.getMaxHeightBelowPosition()) - thisCenter.z, dxy);
        (minPitch, maxPitch)
    }
    /// given an object with this geom, located at 'pos', where is the "center" of the geometry?
    pub fn getCenterPosition(&self, pos: &Coord3D) -> Coord3D {
        Coord3D { x: pos.x, y: pos.y, z: pos.z + self.getZDeltaToCenterPosition() }
    }
}
