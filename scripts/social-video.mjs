import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, rename, rm } from 'node:fs/promises'
import { pipeline } from 'node:stream/promises'
import { captureCards } from './social-card.mjs'

export async function recordVideo(name, frames, inputRate) {
  await mkdir('artifacts', { recursive: true })
  await captureCards(async (page, suffix) => {
    const file = `artifacts/${name}${suffix}.mp4`
    const temp = file + '.' + process.pid + '.mp4'
    const ffmpeg = spawn(
      'ffmpeg',
      [
        '-hide_banner',
        '-loglevel',
        'error',
        '-y',
        '-f',
        'image2pipe',
        '-framerate',
        String(inputRate),
        '-c:v',
        'png',
        '-i',
        'pipe:0',
        '-vf',
        'scale=1920:-2:flags=lanczos,fps=60',
        '-c:v',
        'libx264',
        '-crf',
        '15',
        '-pix_fmt',
        'yuv420p',
        '-movflags',
        '+faststart',
        temp,
      ],
      { stdio: ['pipe', 'ignore', 'inherit'] },
    )
    try {
      const [[code]] = await Promise.all([
        once(ffmpeg, 'close'),
        pipeline(frames(page, suffix === '-dark'), ffmpeg.stdin),
      ])
      if (code !== 0) throw Error('FFmpeg failed to encode ' + file)
      await rename(temp, file)
      console.log('Recorded ' + file)
    } finally {
      if (ffmpeg.exitCode === null) ffmpeg.kill()
      await rm(temp, { force: true })
    }
  })
}
