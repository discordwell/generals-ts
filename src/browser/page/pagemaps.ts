// The maps that come with the page (tools/maps.ts). They lie beside its scripts, and one is loaded when the game first opens it.

import { MapUtilFile, mountFolder } from '../../engine/all.ts'

/** What maps.json has for each: the folder's name, and its files with their addresses. */
export interface PageMap {
  name: string
  /** An earlier file of a map, for recordings that were made on it */
  isOld: boolean
  files: { name: string; size: number; address: string }[]
}

export async function mountPageMaps(beside: string = import.meta.url): Promise<void> {
  // Without them the game is the same but for these maps.
  const answer = await fetch(new URL('maps.json', beside)).catch(() => null)
  if (!answer?.ok) return
  const maps = (await answer.json()) as PageMap[]
  for (const { name, files } of maps) {
    const contents = new Map<string, Uint8Array>()
    mountFolder(`Maps\\${name}`, {
      list: () => files.map(file => ({ name: file.name, isDirectory: false, size: file.size, time: 0 })),
      read(path, offset, buffer) {
        let bytes = contents.get(path)
        if (!bytes) {
          const request = new XMLHttpRequest()
          request.open('GET', new URL(files.find(file => file.name === path)!.address, beside), false)
          request.responseType = 'arraybuffer'
          request.send()
          if (request.status !== 200) throw new Error(`${path}: the server answers ${request.status}`)
          contents.set(path, (bytes = new Uint8Array(request.response as ArrayBuffer)))
        }
        const part = bytes.subarray(offset, offset + buffer.length)
        buffer.set(part)
        return part.length
      },
    })
  }
  MapUtilFile.m_ownMaps = maps.filter(({ isOld }) => !isOld).map(({ name }) => name)
  MapUtilFile.m_oldMaps = maps.filter(({ isOld }) => isOld).map(({ name }) => name)
}
