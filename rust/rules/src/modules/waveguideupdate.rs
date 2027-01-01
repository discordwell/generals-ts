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

//! Translated to Rust and changed: of WaveGuideUpdate.cpp and WaveGuideUpdate.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct WaveGuideUpdateModuleData : UpdateModuleData {
        /// delay in frames to start the wave from when we become enabled
        m_waveDelay: Real, "WaveDelay": INI::parseDurationReal;
        /// size of object in Y
        m_ySize: Real, "YSize": INI::parseReal;
        /// linear waves get created at this resolution across the object
        m_linearWaveSpacing: Real, "LinearWaveSpacing": INI::parseReal;
        /// for curved waveshape, larger # = more straight
        m_waveBendMagnitude: Real, "WaveBendMagnitude": INI::parseReal;
        /// (in distance per frame) this amount of force is applied to the water
        m_waterVelocity: Real, "WaterVelocity": INI::parseVelocityReal;
        /// this is our preferred water height after the wave passes
        m_preferredHeight: Real, "PreferredHeight": INI::parseReal;
        /// this far behind the wave we "hit" the shore
        m_shorelineEffectDistance: Real, "ShorelineEffectDistance": INI::parseReal;
        /// damage distance from sample points to do damage
        m_damageRadius: Real, "DamageRadius": INI::parseReal;
        m_damageAmount: Real, "DamageAmount": INI::parseReal;
        /// force strength we topple things with
        m_toppleForce: Real, "ToppleForce": perFrame(INI::parseReal);
        /// random splash sound to play sometimes during the wave
        m_randomSplashSound: AsciiString, "RandomSplashSound": parseAudioEventRTS;
        /// number from 1-100 that must be above to play
        m_randomSplashSoundFrequency: i32, "RandomSplashSoundFrequency": INI::parseInt;
        /// Particle system to play when the wave hits a bridge. The C++ does not set it: null, as all memory.
        m_bridgeParticle: ParticleSystemTemplateRef, "BridgeParticle": parseParticleSystemTemplate;
        /// angle to offset the bridge particle system
        m_bridgeParticleAngleFudge: Real, "BridgeParticleAngleFudge": INI::parseAngleReal;
        /// Sound that plays once wave guide is triggered.
        m_loopingSound: AsciiString, "LoopingSound": parseAudioEventRTS;
    }
}
module_data!(WaveGuideUpdateModuleData: UpdateModuleData);
