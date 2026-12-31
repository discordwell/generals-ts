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

// Translated to TypeScript and changed: BorderColors.h.

export interface BorderColor {
  m_colorName: string
  m_borderColor: number
}

export const BORDER_COLORS: readonly BorderColor[] = [
  { m_colorName: 'Orange', m_borderColor: 0xffff8700 },
  { m_colorName: 'Green', m_borderColor: 0xff00ff00 },
  { m_colorName: 'Blue', m_borderColor: 0xff0000ff },
  { m_colorName: 'Cyan', m_borderColor: 0xff00ffff },
  { m_colorName: 'Magenta', m_borderColor: 0xffff00ff },
  { m_colorName: 'Yellow', m_borderColor: 0xffffff00 },
  { m_colorName: 'Purple', m_borderColor: 0xff9e00ff },
  { m_colorName: 'Pink', m_borderColor: 0xffff8670 },
]

export const BORDER_COLORS_SIZE = BORDER_COLORS.length
