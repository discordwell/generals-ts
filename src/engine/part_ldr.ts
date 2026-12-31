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

// Translated to TypeScript and changed: part_ldr.h and part_ldr.cpp. formats/w3d.ts reads the file; here its numbers become those that an emitter is made of.
//
// Left out: files of version 1, lines and blurred tails, which no model of the game has, and saving.

import type { ChunkLoadClass } from '../formats/chunkio.ts'
import { Load_Emitter, type W3dEmitter } from '../formats/w3d.ts'
import { W3D_CHUNK_EMITTER, type W3dRGBAStruct, type W3dVolumeRandomizerStruct } from '../formats/w3d_file.ts'
import { ParticleEmitterClass, PrototypeClass, PrototypeLoaderClass, type RenderObjClass, RenderObjClass_CLASSID_PARTICLEEMITTER, ShaderClass, Vector3, W3dUtilityClass } from './all.ts'
import {
  type Vector3Randomizer, Vector3HollowSphereRandomizer, Vector3Randomizer_CLASSID_HOLLOWSPHERE, Vector3Randomizer_CLASSID_SOLIDCYLINDER, Vector3Randomizer_CLASSID_SOLIDSPHERE,
  Vector3SolidBoxRandomizer, Vector3SolidCylinderRandomizer, Vector3SolidSphereRandomizer,
} from './v3_rnd.ts'

/** How a property of a particle changes over its life: a value has one number, or three for a colour. Times are in seconds, and the start stands at 0. */
export interface ParticlePropertyStruct {
  readonly Start: readonly number[]
  readonly Rand: readonly number[]
  readonly KeyTimes: readonly number[]
  readonly Values: readonly (readonly number[])[]
}

const color = ({ R, G, B }: W3dRGBAStruct): number[] => [R / 255, G / 255, B / 255]
const property = <T extends { Time: number }>(keys: readonly T[], value: (key: T) => number[], Rand: number[]): ParticlePropertyStruct => ({
  Start: keys[0] ? value(keys[0]) : Rand.map(() => 0),
  Rand,
  KeyTimes: keys.slice(1).map(key => key.Time),
  Values: keys.slice(1).map(value),
})

function Create_Randomizer({ ClassID, Value1, Value2, Value3 }: W3dVolumeRandomizerStruct): Vector3Randomizer {
  switch (ClassID) {
    case Vector3Randomizer_CLASSID_SOLIDSPHERE: return new Vector3SolidSphereRandomizer(Value1)
    case Vector3Randomizer_CLASSID_HOLLOWSPHERE: return new Vector3HollowSphereRandomizer(Value1)
    case Vector3Randomizer_CLASSID_SOLIDCYLINDER: return new Vector3SolidCylinderRandomizer(Value1, Value2)
  }
  return new Vector3SolidBoxRandomizer(new Vector3(Value1, Value2, Value3))
}

/** What an emitter of a file is like. */
export class ParticleEmitterDefClass {
  readonly Name: string
  readonly TextureFilename: string
  readonly Lifetime: number
  readonly EmissionRate: number
  readonly MaxEmissions: number
  readonly BurstSize: number
  readonly FrameMode: number
  readonly OutwardVel: number
  readonly VelInherit: number
  readonly Velocity: Vector3
  readonly Acceleration: Vector3
  readonly CreationVolume: Vector3Randomizer
  readonly VelocityRandomizer: Vector3Randomizer
  readonly Shader = new ShaderClass()
  readonly ColorKeyframes: ParticlePropertyStruct
  readonly OpacityKeyframes: ParticlePropertyStruct
  readonly SizeKeyframes: ParticlePropertyStruct
  readonly RotationKeyframes: ParticlePropertyStruct
  readonly InitialOrientationRandom: number
  readonly FrameKeyframes: ParticlePropertyStruct

  constructor(data: W3dEmitter) {
    const { Info } = data
    const InfoV2 = data.InfoV2!
    const Props = data.Props!
    this.Name = data.Name
    this.TextureFilename = Info.TextureFilename.slice(Info.TextureFilename.lastIndexOf('\\') + 1)
    this.Lifetime = Info.Lifetime
    this.EmissionRate = Info.EmissionRate
    this.MaxEmissions = Info.MaxEmissions
    this.BurstSize = InfoV2.BurstSize
    this.FrameMode = InfoV2.FrameMode
    this.OutwardVel = InfoV2.OutwardVel
    this.VelInherit = InfoV2.VelInherit
    this.Velocity = new Vector3(Info.Velocity.X, Info.Velocity.Y, Info.Velocity.Z)
    this.Acceleration = new Vector3(Info.Acceleration.X, Info.Acceleration.Y, Info.Acceleration.Z)
    this.CreationVolume = Create_Randomizer(InfoV2.CreationVolume)
    this.VelocityRandomizer = Create_Randomizer(InfoV2.VelRandom)
    W3dUtilityClass.Convert_Shader(InfoV2.Shader, this.Shader)

    this.ColorKeyframes = property(data.ColorKeys, key => color(key.Color), color(Props.ColorRandom))
    // If the last keyframe is 'black' and we are using a color randomizer, then make sure the last color is less then 0 so any randomized color will end up as black
    const { Rand, Values } = this.ColorKeyframes
    if (Values.length > 1 && Values.at(-1)!.every(x => x === 0) && Rand.some(x => x > 0)) {
      this.ColorKeyframes = { ...this.ColorKeyframes, Values: [...Values.slice(0, -1), Rand.map(x => -x)] }
    }
    this.OpacityKeyframes = property(data.OpacityKeys, key => [key.Opacity], [Props.OpacityRandom])
    this.SizeKeyframes = property(data.SizeKeys, key => [key.Size], [Props.SizeRandom])
    this.RotationKeyframes = property(data.Rotation?.Keys ?? [], key => [key.Rotation], [data.Rotation?.Header.Random ?? 0])
    this.InitialOrientationRandom = data.Rotation?.Header.OrientationRandom ?? 0
    this.FrameKeyframes = property(data.Frame?.Keys ?? [], key => [key.Frame], [data.Frame?.Header.Random ?? 0])
  }
}

export class ParticleEmitterPrototypeClass extends PrototypeClass {
  private readonly m_pDefinition: ParticleEmitterDefClass
  constructor(pdef: ParticleEmitterDefClass) {
    super()
    this.m_pDefinition = pdef
  }
  Get_Name(): string { return this.m_pDefinition.Name }
  Get_Class_ID(): number { return RenderObjClass_CLASSID_PARTICLEEMITTER }
  Create(): RenderObjClass { return new ParticleEmitterClass(this.m_pDefinition) }
  Get_Definition(): ParticleEmitterDefClass { return this.m_pDefinition }
}

export class ParticleEmitterLoaderClass extends PrototypeLoaderClass {
  Chunk_Type(): number { return W3D_CHUNK_EMITTER }
  Load_W3D(cload: ChunkLoadClass): PrototypeClass | null {
    const data = Load_Emitter(cload)
    return data && data.InfoV2 && data.Props && new ParticleEmitterPrototypeClass(new ParticleEmitterDefClass(data))
  }
}
/** Not one of the default loaders: W3DDisplay::init registers it. */
export const _ParticleEmitterLoader = new ParticleEmitterLoaderClass()
