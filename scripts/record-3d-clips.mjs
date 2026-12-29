import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const CLIPS_DIR = path.join(ROOT, 'deliverables', 'clips')

function lerp(a, b, t) {
  return a + (b - a) * t
}

function easeInOutCubic(x) {
  const t = Math.max(0, Math.min(1, x))
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}

function startPreviewServer(port = 4188) {
  const proc = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(port)], {
    cwd: ROOT,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Preview server timeout')), 15000)
    proc.stdout.on('data', (d) => {
      if (d.toString().includes(String(port))) {
        clearTimeout(timer)
        resolve(proc)
      }
    })
    proc.on('error', (err) => {
      clearTimeout(timer)
      reject(err)
    })
  })
}

function encodeFramesToMp4(framesDir, fps, outPath) {
  return new Promise((resolve, reject) => {
    const ff = spawn(
      'ffmpeg',
      [
        '-y',
        '-framerate',
        String(fps),
        '-i',
        path.join(framesDir, 'f-%04d.jpg'),
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        '-preset',
        'fast',
        '-crf',
        '18',
        '-movflags',
        '+faststart',
        outPath,
      ],
      { stdio: 'ignore' }
    )
    ff.on('exit', (code) => {
      if (code === 0) resolve()
      else reject(new Error(`ffmpeg exited ${code}`))
    })
  })
}

async function main() {
  fs.mkdirSync(CLIPS_DIR, { recursive: true })
  const server = await startPreviewServer(4188)
  let browser

  try {
    browser = await chromium.launch({
      executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      headless: true,
      args: ['--use-gl=angle', '--enable-webgl', '--ignore-gpu-blocklist'],
    })
    const context = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      deviceScaleFactor: 1,
    })
    const page = await context.newPage()
    await page.addStyleTag({ content: 'button { display: none !important; }' }).catch(() => {})

    await page.goto('http://127.0.0.1:4188/?kiosk=1&style=whitebox&stop=waterfallHero', {
      waitUntil: 'networkidle',
    })
    await page.waitForSelector('canvas', { timeout: 15000 })
    await page.addStyleTag({ content: 'button { opacity: 0 !important; pointer-events: none !important; }' })
    await page.waitForTimeout(1000)

    const fps = 30

    const dir1 = path.join(CLIPS_DIR, '.tmp-c1')
    fs.rmSync(dir1, { recursive: true, force: true })
    fs.mkdirSync(dir1, { recursive: true })
    const frames1 = 180
    for (let i = 0; i < frames1; i++) {
      const u = easeInOutCubic(i / (frames1 - 1))
      const explode = +(lerp(0.78, 0.0, Math.min(1, u * 1.25))).toFixed(3)
      await page.evaluate((ex) => {
        window.__setFallingwaterState({
          style: 'whitebox',
          stop: 'waterfallHero',
          floor: 'all',
          explode: ex,
        })
      }, explode)
      await page.waitForTimeout(28)
      await page.screenshot({
        path: path.join(dir1, `f-${String(i + 1).padStart(4, '0')}.jpg`),
        type: 'jpeg',
        quality: 90,
      })
    }
    await encodeFramesToMp4(dir1, fps, path.join(CLIPS_DIR, 'clip1-whitebox-assembly.mp4'))
    fs.rmSync(dir1, { recursive: true, force: true })
    console.log('[Clips] Encoded clip1-whitebox-assembly.mp4')

    const dir2 = path.join(CLIPS_DIR, '.tmp-c2')
    fs.rmSync(dir2, { recursive: true, force: true })
    fs.mkdirSync(dir2, { recursive: true })
    await page.evaluate(() => {
      window.__setFallingwaterState({
        style: 'architectural',
        season: 'spring',
        stop: 'greatRoomHearth',
        floor: 'L1',
        explode: 0,
      })
    })
    await page.waitForTimeout(900)
    const frames2 = 165
    for (let i = 0; i < frames2; i++) {
      if (i === 85) {
        await page.evaluate(() => {
          window.__setFallingwaterState({
            style: 'architectural',
            season: 'autumn',
            stop: 'miteredCorner',
            floor: 'all',
            explode: 0,
          })
        })
      }
      await page.waitForTimeout(28)
      await page.screenshot({
        path: path.join(dir2, `f-${String(i + 1).padStart(4, '0')}.jpg`),
        type: 'jpeg',
        quality: 90,
      })
    }
    await encodeFramesToMp4(dir2, fps, path.join(CLIPS_DIR, 'clip2-cutaway-interior.mp4'))
    fs.rmSync(dir2, { recursive: true, force: true })
    console.log('[Clips] Encoded clip2-cutaway-interior.mp4')

    const dir3 = path.join(CLIPS_DIR, '.tmp-c3')
    fs.rmSync(dir3, { recursive: true, force: true })
    fs.mkdirSync(dir3, { recursive: true })
    await page.evaluate(() => {
      window.__setFallingwaterState({
        style: 'architectural',
        season: 'autumn',
        stop: 'southCantilever',
        floor: 'all',
        explode: 0,
      })
    })
    await page.waitForTimeout(900)
    const frames3 = 180
    for (let i = 0; i < frames3; i++) {
      if (i === 55) {
        await page.evaluate(() => {
          window.__setFallingwaterState({
            style: 'architectural',
            season: 'autumn',
            stop: 'waterfallHero',
            floor: 'all',
            explode: 0,
          })
        })
      }
      await page.waitForTimeout(28)
      await page.screenshot({
        path: path.join(dir3, `f-${String(i + 1).padStart(4, '0')}.jpg`),
        type: 'jpeg',
        quality: 90,
      })
    }
    await encodeFramesToMp4(dir3, fps, path.join(CLIPS_DIR, 'clip3-cantilever-finale.mp4'))
    fs.rmSync(dir3, { recursive: true, force: true })
    console.log('[Clips] Encoded clip3-cantilever-finale.mp4')
  } finally {
    if (browser) await browser.close()
    server.kill()
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
