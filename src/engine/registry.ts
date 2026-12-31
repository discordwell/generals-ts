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

// Translated to TypeScript and changed: registry.cpp and Registry.h.
//
// A page has no registry. Whoever runs the engine writes into this one, before the start, what Windows would hold:
//   setStringInRegistry('HKEY_CURRENT_USER', ZERO_HOUR_REGISTRY_PATH, 'Language', 'german')
// The C++ asks for the language once and keeps the answer. Here nothing is saved by that, and a second engine may have another language.

import { RTS } from './basetype.ts'
import { ref, type Ref } from './ref.ts'

type HKEY = 'HKEY_LOCAL_MACHINE' | 'HKEY_CURRENT_USER'

export const ZERO_HOUR_REGISTRY_PATH = 'SOFTWARE\\Electronic Arts\\EA Games\\Command and Conquer Generals Zero Hour'
export const GENERALS_REGISTRY_PATH = 'SOFTWARE\\Electronic Arts\\EA Games\\Generals'

/** Texts and whole numbers by root, path and key. */
export const Registry = new Map<string, string | number>()

const nameOf = (root: HKEY, path: string, key: string): string => `${root}\\${path}\\${key}`

function getStringFromRegistry(root: HKEY, path: string, key: string, val: Ref<string>): boolean {
  const value = Registry.get(nameOf(root, path, key))
  if (typeof value !== 'string') return false
  val.value = value
  return true
}

function getUnsignedIntFromRegistry(root: HKEY, path: string, key: string, val: Ref<number>): boolean {
  const value = Registry.get(nameOf(root, path, key))
  if (typeof value !== 'number') return false
  val.value = value
  return true
}

export function setStringInRegistry(root: HKEY, path: string, key: string, val: string): boolean {
  Registry.set(nameOf(root, path, key), val)
  return true
}

export function setUnsignedIntInRegistry(root: HKEY, path: string, key: string, val: number): boolean {
  Registry.set(nameOf(root, path, key), val >>> 0)
  return true
}

/** Get a string from the original Generals Registry */
export function GetStringFromGeneralsRegistry(path: string, key: string, val: Ref<string>): boolean {
  const fullPath = GENERALS_REGISTRY_PATH + path
  if (getStringFromRegistry('HKEY_LOCAL_MACHINE', fullPath, key, val)) return true

  return getStringFromRegistry('HKEY_CURRENT_USER', fullPath, key, val)
}

/** Get a string from the registry */
export function GetStringFromRegistry(path: string, key: string, val: Ref<string>): boolean {
  const fullPath = (RTS.GENERALS ? GENERALS_REGISTRY_PATH : ZERO_HOUR_REGISTRY_PATH) + path
  if (getStringFromRegistry('HKEY_LOCAL_MACHINE', fullPath, key, val)) return true

  return getStringFromRegistry('HKEY_CURRENT_USER', fullPath, key, val)
}

/** Get an unsigned int from the registry */
export function GetUnsignedIntFromRegistry(path: string, key: string, val: Ref<number>): boolean {
  const fullPath = (RTS.GENERALS ? GENERALS_REGISTRY_PATH : ZERO_HOUR_REGISTRY_PATH) + path
  if (getUnsignedIntFromRegistry('HKEY_LOCAL_MACHINE', fullPath, key, val)) return true

  return getUnsignedIntFromRegistry('HKEY_CURRENT_USER', fullPath, key, val)
}

export function GetRegistryLanguage(): string {
  const val = ref('english')
  GetStringFromRegistry('', 'Language', val)
  return val.value
}

export function GetRegistryGameName(): string {
  const val = ref('GeneralsMPTest')
  GetStringFromRegistry('', 'SKU', val)
  return val.value
}

export function GetRegistryVersion(): number {
  const val = ref(65536)
  GetUnsignedIntFromRegistry('', 'Version', val)
  return val.value
}

export function GetRegistryMapPackVersion(): number {
  const val = ref(65536)
  GetUnsignedIntFromRegistry('', 'MapPackVersion', val)
  return val.value
}
