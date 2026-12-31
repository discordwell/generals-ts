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

// Translated to TypeScript and changed: what rendobj.cpp, hlod.cpp and animobj.cpp ask of the classes of camera.h, scene.h, rinfo.h, coltest.h (without its ray), inttest.h, decalsys.h.
//
// These classes only draw or pick with the mouse and are not translated yet. Whoever translates one makes a file for it and takes its interface away here.

import type { RenderObjClass } from './rendobj.ts'
import type { Vector2 } from './vector2.ts'
import type { Vector3 } from './vector3.ts'

export interface CameraClass {
  Get_Position(): Vector3
  Get_Viewport(): { Width(): number; Height(): number }
  Get_View_Plane(set_min: Vector2, set_max: Vector2): void
}
/** SceneClass::RegType */
export const SceneClass_ON_FRAME_UPDATE = 0
export interface SceneClass {
  Add_Render_Object(obj: RenderObjClass): void
  Remove_Render_Object(obj: RenderObjClass): void
  Register(obj: RenderObjClass, for_what: number): void
  Unregister(obj: RenderObjClass, for_what: number): void
}
export interface RenderInfoClass {
  Camera: CameraClass
}
/** SpecialRenderInfoClass::RENDER_SHADOW */
export const RENDER_SHADOW = 1
export interface SpecialRenderInfoClass extends RenderInfoClass {
  RenderType: number
}
export interface DecalGeneratorClass {
  Get_Decal_ID(): number
}
/** A test finds what it hits and keeps the nearest in Result. */
export interface CollisionTestClass {
  CollisionType: number
}
export interface AABoxCollisionTestClass extends CollisionTestClass {
  readonly Box: object
  readonly Move: Vector3
}
export interface OBBoxCollisionTestClass extends CollisionTestClass {
  readonly Box: object
  readonly Move: Vector3
}
export interface AABoxIntersectionTestClass extends CollisionTestClass {
  readonly Box: object
}
export interface OBBoxIntersectionTestClass extends CollisionTestClass {
  readonly Box: object
}
