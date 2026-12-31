// node judge/films.ts FILM.bik ...   decodes each film with src/formats/bink.ts and with the ffmpeg of the machine, and compares every byte of every picture and every sample of its sound.
//   Pictures have to be the same. ffmpeg works out the sound in 32 bits, so samples differ in their last places: the largest difference is given in steps of 16 bits.

import { spawn } from 'node:child_process'
import { closeSync, openSync, readSync } from 'node:fs'
import { BinkAudio, BinkFilm, readBinkHead, type BinkRead } from '../src/formats/bink.ts'

/** Gives what ffmpeg writes in pieces of the size that is asked for, null at the end. */
function ffmpeg(film: string, ...args: string[]): (size: number) => Promise<Buffer | null> {
  const child = spawn('ffmpeg', ['-v', 'error', '-i', film, ...args, '-'], { stdio: ['ignore', 'pipe', 'inherit'] })
  const chunks = child.stdout[Symbol.asyncIterator]()
  let rest = Buffer.alloc(0)
  return async size => {
    while (rest.length < size) {
      const chunk = await chunks.next()
      if (chunk.done) return null
      rest = Buffer.concat([rest, chunk.value as Buffer])
    }
    const piece = rest.subarray(0, size)
    rest = rest.subarray(size)
    return piece
  }
}

async function compare(name: string): Promise<string> {
  const file = openSync(name, 'r')
  const read: BinkRead = (offset, into) => readSync(file, into, 0, into.length, offset)
  const head = readBinkHead(read)
  if (!head) return 'is no film'
  const { width, height, tracks } = head
  const frames = head.offsets.length - 1
  const film = new BinkFilm(head, read)
  const pictures = ffmpeg(name, '-map', '0:v', '-fps_mode', 'passthrough', '-f', 'rawvideo', '-pix_fmt', 'yuv420p')
  const halfWidth = (width + 1) >> 1
  const halfHeight = (height + 1) >> 1
  const planes = [{ width, height }, { width: halfWidth, height: halfHeight }, { width: halfWidth, height: halfHeight }]
  const wrong: string[] = []
  let time = 0
  let longest = 0
  for (let frame = 0; frame < frames; frame++) {
    const begin = performance.now()
    const whole = film.decode(frame, true)
    const took = performance.now() - begin
    time += took
    longest = Math.max(longest, took)
    const theirs = await pictures(width * height + 2 * halfWidth * halfHeight)
    if (!whole || !theirs) {
      wrong.push(`frame ${frame} ${whole ? 'is missing in ffmpeg' : 'is damaged'}`)
      break
    }
    let at = 0
    planes.forEach((plane, i) => {
      const { bytes, stride } = film.video.planes[i]!
      let different = 0
      for (let y = 0; y < plane.height; y++) for (let x = 0; x < plane.width; x++) if (bytes[y * stride + x] !== theirs[at++]) different++
      if (different && wrong.length < 5) wrong.push(`frame ${frame} plane ${i}: ${different} bytes`)
    })
  }
  let said = `${width}x${height}, ${frames} frames, ${(time / frames).toFixed(2)} ms each and ${longest.toFixed(1)} at most: ${wrong.length ? wrong.join(', ') : 'the same pictures'}`

  for (let t = 0; t < tracks.length; t++) {
    const track = tracks[t]!
    const audio = new BinkAudio(track)
    const samples = ffmpeg(name, '-map', `0:a:${t}`, '-f', 'f32le', '-c:a', 'pcm_f32le')
    const blocks: Float32Array[] = []
    let count = 0
    let largest = 0
    let loudest = 0
    let spent = 0
    for (let frame = 0; frame < frames; frame++) {
      const begin = performance.now()
      film.decode(frame, false, (which, words, start, end) => {
        if (which !== t) return
        audio.begin(words, start, end)
        while (audio.next()) blocks.push(...audio.out.map(channel => channel.slice()))
      })
      spent += performance.now() - begin
      for (let b = 0; b < blocks.length; b += track.channels) {
        const theirs = await samples(audio.blockLength * track.channels * 4)
        if (!theirs) return `${said}; sound ${t} is longer than ffmpeg's`
        for (let i = 0, at = 0; i < audio.blockLength; i++) {
          for (let c = 0; c < track.channels; c++, at += 4) {
            const mine = blocks[b + c]![i]!
            largest = Math.max(largest, Math.abs(mine - theirs.readFloatLE(at)))
            loudest = Math.max(loudest, Math.abs(mine))
          }
        }
        count += audio.blockLength
      }
      blocks.length = 0
    }
    said += `; sound ${t} ${track.dct ? 'DCT' : 'RDFT'} ${track.rate} x${track.channels}, ${(count / track.rate).toFixed(1)} s, loudest ${loudest.toFixed(2)}, differs by ${(largest * 32768).toFixed(4)} at most${(await samples(4)) ? ', and is shorter' : ''}, ${(spent / frames).toFixed(2)} ms a frame`
  }
  closeSync(file)
  return said
}

for (const name of process.argv.slice(2)) console.log(`${name.replace(/^.*\//, '')}: ${await compare(name)}`)
