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

//! Translated to Rust and changed: of WaveGuideUpdate.cpp and WaveGuideUpdate.h what a module has and what the original saves of it.

use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use object::*;

const MAX_WAVEGUIDE_SHAPE_POINTS: usize = WaveGuideUpdate_MAX_WAVEGUIDE_SHAPE_POINTS as usize;
const MAX_SHAPE_EFFECTS: usize = WaveGuideUpdate_MAX_SHAPE_EFFECTS as usize;

fields! {
    #[derive(Clone)]
    pub struct WaveGuideUpdate : UpdateModule, state {
        /// frame we became active on
        m_activeFrame: u32, state;
        m_needDisable: bool = true, state;
        /// set to TRUE after we're enabled and in motion
        m_initialized: bool, state;
        m_shapePointCount: i32, state;
        /// frame we last tried to play a splash sound on
        m_splashSoundFrame: u32, state;
        /// the final destination of the waveguide path
        m_finalDestination: Coord3D, state;
        /// array that will be our "shape" of sample points to affect the water
        m_shapePoints: [Coord3D; MAX_WAVEGUIDE_SHAPE_POINTS] = [Coord3D::default(); MAX_WAVEGUIDE_SHAPE_POINTS], state;
        /// m_shapePoints transformed into current world coords
        m_transformedShapePoints: [Coord3D; MAX_WAVEGUIDE_SHAPE_POINTS] = [Coord3D::default(); MAX_WAVEGUIDE_SHAPE_POINTS], state;
        /// particle effects on the wavefront
        m_shapeEffects: [[ParticleSystemID; MAX_SHAPE_EFFECTS]; MAX_WAVEGUIDE_SHAPE_POINTS] = [[ParticleSystemID::INVALID_PARTICLE_SYSTEM_ID; MAX_SHAPE_EFFECTS]; MAX_WAVEGUIDE_SHAPE_POINTS], state;
    }
}
class!(WaveGuideUpdate = classes::WAVE_GUIDE_UPDATE, private, is UpdateModule BehaviorModule);
// XFER 1

impl WaveGuideUpdate {
    pub const MODULE: ModuleClass = ModuleClass { update: Some(|_, _| later("WaveGuideUpdate.update")), ..ModuleClass::unsaved::<Self>() };
}
