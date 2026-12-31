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

// Translated to TypeScript and changed: GadgetSlider.h.

import {
  type _SliderData, G, GadgetButtonGetDisabledBorderColor, GadgetButtonGetDisabledColor, GadgetButtonGetDisabledImage, GadgetButtonGetDisabledSelectedBorderColor, GadgetButtonGetDisabledSelectedColor,
  GadgetButtonGetDisabledSelectedImage, GadgetButtonGetEnabledBorderColor, GadgetButtonGetEnabledColor, GadgetButtonGetEnabledImage, GadgetButtonGetEnabledSelectedBorderColor, GadgetButtonGetEnabledSelectedColor,
  GadgetButtonGetEnabledSelectedImage, GadgetButtonGetHiliteBorderColor, GadgetButtonGetHiliteColor, GadgetButtonGetHiliteImage, GadgetButtonGetHiliteSelectedBorderColor, GadgetButtonGetHiliteSelectedColor,
  GadgetButtonGetHiliteSelectedImage, GadgetButtonSetDisabledBorderColor, GadgetButtonSetDisabledColor, GadgetButtonSetDisabledImage, GadgetButtonSetDisabledSelectedBorderColor, GadgetButtonSetDisabledSelectedColor,
  GadgetButtonSetDisabledSelectedImage, GadgetButtonSetEnabledBorderColor, GadgetButtonSetEnabledColor, GadgetButtonSetEnabledImage, GadgetButtonSetEnabledSelectedBorderColor, GadgetButtonSetEnabledSelectedColor,
  GadgetButtonSetEnabledSelectedImage, GadgetButtonSetHiliteBorderColor, GadgetButtonSetHiliteColor, GadgetButtonSetHiliteImage, GadgetButtonSetHiliteSelectedBorderColor, GadgetButtonSetHiliteSelectedColor,
  GadgetButtonSetHiliteSelectedImage, GadgetGameMessage, type GameWindow, type Image, type Ref, WIN_COLOR_UNDEFINED,
} from './all.ts'

// Images: a slider has a left and right end, a repeating center, and a smaller repeating center to fill small seams. The left end of a horizontal slider is stored
// in the same place as the top end of a vertical one, and the right end in that of the bottom end.

export function GadgetSliderGetMinMax(g: GameWindow | null, min: Ref<number>, max: Ref<number>): void {
  const sData = g!.winGetUserData() as _SliderData

  max.value = sData.maxVal
  min.value = sData.minVal
}

export function GadgetSliderSetPosition(win: GameWindow | null, pos: number): void { G.TheWindowManager!.winSendSystemMsg(win, GadgetGameMessage.GSM_SET_SLIDER, pos, 0) }

export function GadgetSliderGetPosition(win: GameWindow | null): number {
  const sData = win!.winGetUserData() as _SliderData | null
  if (sData) return sData.position
  return -1
}

export function GadgetSliderGetThumb(g: GameWindow | null): GameWindow | null { return g!.winGetChild() }
export function GadgetSliderSetEnabledImages(g: GameWindow | null, left: Image | null, right: Image | null, center: Image | null, smallCenter: Image | null): void {
  g!.winSetEnabledImage(0, left)
  g!.winSetEnabledImage(1, right)
  g!.winSetEnabledImage(2, center)
  g!.winSetEnabledImage(3, smallCenter)
}

export function GadgetSliderSetEnabledImageLeft(g: GameWindow | null, left: Image | null): void { g!.winSetEnabledImage(0, left) }
export function GadgetSliderSetEnabledImageTop(g: GameWindow | null, left: Image | null): void { g!.winSetEnabledImage(0, left) }
export function GadgetSliderSetEnabledImageRight(g: GameWindow | null, right: Image | null): void { g!.winSetEnabledImage(1, right) }
export function GadgetSliderSetEnabledImageBottom(g: GameWindow | null, right: Image | null): void { g!.winSetEnabledImage(1, right) }
export function GadgetSliderSetEnabledImageCenter(g: GameWindow | null, center: Image | null): void { g!.winSetEnabledImage(2, center) }
export function GadgetSliderSetEnabledImageSmallCenter(g: GameWindow | null, smallCenter: Image | null): void { g!.winSetEnabledImage(3, smallCenter) }
export function GadgetSliderSetEnabledColor(g: GameWindow | null, color: number): void { g!.winSetEnabledColor(0, color) }
export function GadgetSliderSetEnabledBorderColor(g: GameWindow | null, color: number): void { g!.winSetEnabledBorderColor(0, color) }
export function GadgetSliderGetEnabledImageLeft(g: GameWindow | null): Image | null { return g!.winGetEnabledImage(0) }
export function GadgetSliderGetEnabledImageTop(g: GameWindow | null): Image | null { return g!.winGetEnabledImage(0) }
export function GadgetSliderGetEnabledImageRight(g: GameWindow | null): Image | null { return g!.winGetEnabledImage(1) }
export function GadgetSliderGetEnabledImageBottom(g: GameWindow | null): Image | null { return g!.winGetEnabledImage(1) }
export function GadgetSliderGetEnabledImageCenter(g: GameWindow | null): Image | null { return g!.winGetEnabledImage(2) }
export function GadgetSliderGetEnabledImageSmallCenter(g: GameWindow | null): Image | null { return g!.winGetEnabledImage(3) }
export function GadgetSliderGetEnabledColor(g: GameWindow | null): number { return g!.winGetEnabledColor(0) }
export function GadgetSliderGetEnabledBorderColor(g: GameWindow | null): number { return g!.winGetEnabledBorderColor(0) }
export function GadgetSliderSetDisabledImages(g: GameWindow | null, left: Image | null, right: Image | null, center: Image | null, smallCenter: Image | null): void {
  g!.winSetDisabledImage(0, left)
  g!.winSetDisabledImage(1, right)
  g!.winSetDisabledImage(2, center)
  g!.winSetDisabledImage(3, smallCenter)
}

export function GadgetSliderSetDisabledImageLeft(g: GameWindow | null, left: Image | null): void { g!.winSetDisabledImage(0, left) }
export function GadgetSliderSetDisabledImageTop(g: GameWindow | null, left: Image | null): void { g!.winSetDisabledImage(0, left) }
export function GadgetSliderSetDisabledImageRight(g: GameWindow | null, right: Image | null): void { g!.winSetDisabledImage(1, right) }
export function GadgetSliderSetDisabledImageBottom(g: GameWindow | null, right: Image | null): void { g!.winSetDisabledImage(1, right) }
export function GadgetSliderSetDisabledImageCenter(g: GameWindow | null, center: Image | null): void { g!.winSetDisabledImage(2, center) }
export function GadgetSliderSetDisabledImageSmallCenter(g: GameWindow | null, smallCenter: Image | null): void { g!.winSetDisabledImage(3, smallCenter) }
export function GadgetSliderSetDisabledColor(g: GameWindow | null, color: number): void { g!.winSetDisabledColor(0, color) }
export function GadgetSliderSetDisabledBorderColor(g: GameWindow | null, color: number): void { g!.winSetDisabledBorderColor(0, color) }
export function GadgetSliderGetDisabledImageLeft(g: GameWindow | null): Image | null { return g!.winGetDisabledImage(0) }
export function GadgetSliderGetDisabledImageTop(g: GameWindow | null): Image | null { return g!.winGetDisabledImage(0) }
export function GadgetSliderGetDisabledImageRight(g: GameWindow | null): Image | null { return g!.winGetDisabledImage(1) }
export function GadgetSliderGetDisabledImageBottom(g: GameWindow | null): Image | null { return g!.winGetDisabledImage(1) }
export function GadgetSliderGetDisabledImageCenter(g: GameWindow | null): Image | null { return g!.winGetDisabledImage(2) }
export function GadgetSliderGetDisabledImageSmallCenter(g: GameWindow | null): Image | null { return g!.winGetDisabledImage(3) }
export function GadgetSliderGetDisabledColor(g: GameWindow | null): number { return g!.winGetDisabledColor(0) }
export function GadgetSliderGetDisabledBorderColor(g: GameWindow | null): number { return g!.winGetDisabledBorderColor(0) }
export function GadgetSliderSetHiliteImages(g: GameWindow | null, left: Image | null, right: Image | null, center: Image | null, smallCenter: Image | null): void {
  g!.winSetHiliteImage(0, left)
  g!.winSetHiliteImage(1, right)
  g!.winSetHiliteImage(2, center)
  g!.winSetHiliteImage(3, smallCenter)
}

export function GadgetSliderSetHiliteImageLeft(g: GameWindow | null, left: Image | null): void { g!.winSetHiliteImage(0, left) }
export function GadgetSliderSetHiliteImageTop(g: GameWindow | null, left: Image | null): void { g!.winSetHiliteImage(0, left) }
export function GadgetSliderSetHiliteImageRight(g: GameWindow | null, right: Image | null): void { g!.winSetHiliteImage(1, right) }
export function GadgetSliderSetHiliteImageBottom(g: GameWindow | null, right: Image | null): void { g!.winSetHiliteImage(1, right) }
export function GadgetSliderSetHiliteImageCenter(g: GameWindow | null, center: Image | null): void { g!.winSetHiliteImage(2, center) }
export function GadgetSliderSetHiliteImageSmallCenter(g: GameWindow | null, smallCenter: Image | null): void { g!.winSetHiliteImage(3, smallCenter) }
export function GadgetSliderSetHiliteColor(g: GameWindow | null, color: number): void { g!.winSetHiliteColor(0, color) }
export function GadgetSliderSetHiliteBorderColor(g: GameWindow | null, color: number): void { g!.winSetHiliteBorderColor(0, color) }
export function GadgetSliderGetHiliteImageLeft(g: GameWindow | null): Image | null { return g!.winGetHiliteImage(0) }
export function GadgetSliderGetHiliteImageTop(g: GameWindow | null): Image | null { return g!.winGetHiliteImage(0) }
export function GadgetSliderGetHiliteImageRight(g: GameWindow | null): Image | null { return g!.winGetHiliteImage(1) }
export function GadgetSliderGetHiliteImageBottom(g: GameWindow | null): Image | null { return g!.winGetHiliteImage(1) }
export function GadgetSliderGetHiliteImageCenter(g: GameWindow | null): Image | null { return g!.winGetHiliteImage(2) }
export function GadgetSliderGetHiliteImageSmallCenter(g: GameWindow | null): Image | null { return g!.winGetHiliteImage(3) }
export function GadgetSliderGetHiliteColor(g: GameWindow | null): number { return g!.winGetHiliteColor(0) }
export function GadgetSliderGetHiliteBorderColor(g: GameWindow | null): number { return g!.winGetHiliteBorderColor(0) }
export function GadgetSliderSetEnabledThumbImage(g: GameWindow | null, image: Image | null): void {
  const thumb = g!.winGetChild()
  if (thumb) GadgetButtonSetEnabledImage(thumb, image)
}

export function GadgetSliderSetEnabledThumbColor(g: GameWindow | null, color: number): void {
  const thumb = g!.winGetChild()
  if (thumb) GadgetButtonSetEnabledColor(thumb, color)
}

export function GadgetSliderSetEnabledThumbBorderColor(g: GameWindow | null, color: number): void {
  const thumb = g!.winGetChild()
  if (thumb) GadgetButtonSetEnabledBorderColor(thumb, color)
}

export function GadgetSliderSetEnabledSelectedThumbImage(g: GameWindow | null, image: Image | null): void {
  const thumb = g!.winGetChild()
  if (thumb) GadgetButtonSetEnabledSelectedImage(thumb, image)
}

export function GadgetSliderSetEnabledSelectedThumbColor(g: GameWindow | null, color: number): void {
  const thumb = g!.winGetChild()
  if (thumb) GadgetButtonSetEnabledSelectedColor(thumb, color)
}

export function GadgetSliderSetEnabledSelectedThumbBorderColor(g: GameWindow | null, color: number): void {
  const thumb = g!.winGetChild()
  if (thumb) GadgetButtonSetEnabledSelectedBorderColor(thumb, color)
}

export function GadgetSliderGetEnabledThumbImage(g: GameWindow | null): Image | null {
  const thumb = g!.winGetChild()
  if (thumb) return GadgetButtonGetEnabledImage(thumb)
  else return null
}

export function GadgetSliderGetEnabledThumbColor(g: GameWindow | null): number {
  const thumb = g!.winGetChild()
  if (thumb) return GadgetButtonGetEnabledColor(thumb)
  else return WIN_COLOR_UNDEFINED
}

export function GadgetSliderGetEnabledThumbBorderColor(g: GameWindow | null): number {
  const thumb = g!.winGetChild()
  if (thumb) return GadgetButtonGetEnabledBorderColor(thumb)
  else return WIN_COLOR_UNDEFINED
}

export function GadgetSliderGetEnabledSelectedThumbImage(g: GameWindow | null): Image | null {
  const thumb = g!.winGetChild()
  if (thumb) return GadgetButtonGetEnabledSelectedImage(thumb)
  else return null
}

export function GadgetSliderGetEnabledSelectedThumbColor(g: GameWindow | null): number {
  const thumb = g!.winGetChild()
  if (thumb) return GadgetButtonGetEnabledSelectedColor(thumb)
  else return WIN_COLOR_UNDEFINED
}

export function GadgetSliderGetEnabledSelectedThumbBorderColor(g: GameWindow | null): number {
  const thumb = g!.winGetChild()
  if (thumb) return GadgetButtonGetEnabledSelectedBorderColor(thumb)
  else return WIN_COLOR_UNDEFINED
}

export function GadgetSliderSetDisabledThumbImage(g: GameWindow | null, image: Image | null): void {
  const thumb = g!.winGetChild()
  if (thumb) GadgetButtonSetDisabledImage(thumb, image)
}

export function GadgetSliderSetDisabledThumbColor(g: GameWindow | null, color: number): void {
  const thumb = g!.winGetChild()
  if (thumb) GadgetButtonSetDisabledColor(thumb, color)
}

export function GadgetSliderSetDisabledThumbBorderColor(g: GameWindow | null, color: number): void {
  const thumb = g!.winGetChild()
  if (thumb) GadgetButtonSetDisabledBorderColor(thumb, color)
}

export function GadgetSliderSetDisabledSelectedThumbImage(g: GameWindow | null, image: Image | null): void {
  const thumb = g!.winGetChild()
  if (thumb) GadgetButtonSetDisabledSelectedImage(thumb, image)
}

export function GadgetSliderSetDisabledSelectedThumbColor(g: GameWindow | null, color: number): void {
  const thumb = g!.winGetChild()
  if (thumb) GadgetButtonSetDisabledSelectedColor(thumb, color)
}

export function GadgetSliderSetDisabledSelectedThumbBorderColor(g: GameWindow | null, color: number): void {
  const thumb = g!.winGetChild()
  if (thumb) GadgetButtonSetDisabledSelectedBorderColor(thumb, color)
}

export function GadgetSliderGetDisabledThumbImage(g: GameWindow | null): Image | null {
  const thumb = g!.winGetChild()
  if (thumb) return GadgetButtonGetDisabledImage(thumb)
  else return null
}

export function GadgetSliderGetDisabledThumbColor(g: GameWindow | null): number {
  const thumb = g!.winGetChild()
  if (thumb) return GadgetButtonGetDisabledColor(thumb)
  else return WIN_COLOR_UNDEFINED
}

export function GadgetSliderGetDisabledThumbBorderColor(g: GameWindow | null): number {
  const thumb = g!.winGetChild()
  if (thumb) return GadgetButtonGetDisabledBorderColor(thumb)
  else return WIN_COLOR_UNDEFINED
}

export function GadgetSliderGetDisabledSelectedThumbImage(g: GameWindow | null): Image | null {
  const thumb = g!.winGetChild()
  if (thumb) return GadgetButtonGetDisabledSelectedImage(thumb)
  else return null
}

export function GadgetSliderGetDisabledSelectedThumbColor(g: GameWindow | null): number {
  const thumb = g!.winGetChild()
  if (thumb) return GadgetButtonGetDisabledSelectedColor(thumb)
  else return WIN_COLOR_UNDEFINED
}

export function GadgetSliderGetDisabledSelectedThumbBorderColor(g: GameWindow | null): number {
  const thumb = g!.winGetChild()
  if (thumb) return GadgetButtonGetDisabledSelectedBorderColor(thumb)
  else return WIN_COLOR_UNDEFINED
}

export function GadgetSliderSetHiliteThumbImage(g: GameWindow | null, image: Image | null): void {
  const thumb = g!.winGetChild()
  if (thumb) GadgetButtonSetHiliteImage(thumb, image)
}

export function GadgetSliderSetHiliteThumbColor(g: GameWindow | null, color: number): void {
  const thumb = g!.winGetChild()
  if (thumb) GadgetButtonSetHiliteColor(thumb, color)
}

export function GadgetSliderSetHiliteThumbBorderColor(g: GameWindow | null, color: number): void {
  const thumb = g!.winGetChild()
  if (thumb) GadgetButtonSetHiliteBorderColor(thumb, color)
}

export function GadgetSliderSetHiliteSelectedThumbImage(g: GameWindow | null, image: Image | null): void {
  const thumb = g!.winGetChild()
  if (thumb) GadgetButtonSetHiliteSelectedImage(thumb, image)
}

export function GadgetSliderSetHiliteSelectedThumbColor(g: GameWindow | null, color: number): void {
  const thumb = g!.winGetChild()
  if (thumb) GadgetButtonSetHiliteSelectedColor(thumb, color)
}

export function GadgetSliderSetHiliteSelectedThumbBorderColor(g: GameWindow | null, color: number): void {
  const thumb = g!.winGetChild()
  if (thumb) GadgetButtonSetHiliteSelectedBorderColor(thumb, color)
}

export function GadgetSliderGetHiliteThumbImage(g: GameWindow | null): Image | null {
  const thumb = g!.winGetChild()
  if (thumb) return GadgetButtonGetHiliteImage(thumb)
  else return null
}

export function GadgetSliderGetHiliteThumbColor(g: GameWindow | null): number {
  const thumb = g!.winGetChild()
  if (thumb) return GadgetButtonGetHiliteColor(thumb)
  else return WIN_COLOR_UNDEFINED
}

export function GadgetSliderGetHiliteThumbBorderColor(g: GameWindow | null): number {
  const thumb = g!.winGetChild()
  if (thumb) return GadgetButtonGetHiliteBorderColor(thumb)
  else return WIN_COLOR_UNDEFINED
}

export function GadgetSliderGetHiliteSelectedThumbImage(g: GameWindow | null): Image | null {
  const thumb = g!.winGetChild()
  if (thumb) return GadgetButtonGetHiliteSelectedImage(thumb)
  else return null
}

export function GadgetSliderGetHiliteSelectedThumbColor(g: GameWindow | null): number {
  const thumb = g!.winGetChild()
  if (thumb) return GadgetButtonGetHiliteSelectedColor(thumb)
  else return WIN_COLOR_UNDEFINED
}

export function GadgetSliderGetHiliteSelectedThumbBorderColor(g: GameWindow | null): number {
  const thumb = g!.winGetChild()
  if (thumb) return GadgetButtonGetHiliteSelectedBorderColor(thumb)
  else return WIN_COLOR_UNDEFINED
}
