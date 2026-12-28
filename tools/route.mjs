import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const url = pathToFileURL(process.argv[3] || 'dist/index.html').href
const out = process.argv[2] || 'evidence'
fs.mkdirSync(out, { recursive: true })
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  const views = JSON.parse(fs.readFileSync('art/cameras.json'))
  for (const [key, c] of Object.entries(views)) {
    await p.goto(url + '?view=' + key)
    await p.waitForSelector('body[data-ready], dialog[open] #picker')
    if (await p.isVisible('#picker')) await p.click('#picker [data-act=start]')
    await p.waitForSelector('body[data-ready]')
    const label = await p.innerText('#coords')
    assert.equal(label, c.center[1].toFixed(2) + '°N  ' + c.center[0].toFixed(2) + '°E')
    const covered = await p.evaluate(() => {
      const hud = Array.from(
        document.querySelectorAll('#readout,#wallet,#flow-bar,nav,#controls,#overview,#updates'),
        (el) => el.getBoundingClientRect(),
      )
      return Array.from(document.querySelectorAll('.point'))
        .filter((el) => {
          const { x, y, right, bottom } = el.getBoundingClientRect()
          return hud.some(
            (r) => r.width && x < r.right && right > r.left && y < r.bottom && bottom > r.top,
          )
        })
        .map((el) => el.dataset.unit)
    })
    assert.deepEqual(covered, [], key + ' lights over instruments')
    if (key !== 'eu01' || process.argv[2])
      await p.screenshot({ path: out + '/' + key + '.jpg', quality: 93 })
  }
  const metrics = await p.evaluate(async () => {
    const times = [],
      intervals = []
    const next = () => new Promise((r) => requestAnimationFrame(r))
    // Trigger ordinary arrow-key panning, one camera update per render.
    let last = await next()
    for (let i = 0; i < 36; i++) {
      const start = performance.now()
      document.dispatchEvent(new KeyboardEvent('keydown', { key: i < 18 ? 'ArrowRight' : 'ArrowLeft' }))
      const frame = await next()
      if (i > 4) {
        times.push(performance.now() - start)
        intervals.push(frame - last)
      }
      last = frame
    }
    const stats = (arr) => {
      arr.sort((a, b) => a - b)
      return { median: arr[Math.floor(arr.length * 0.5)], p95: arr[Math.floor(arr.length * 0.95)] }
    }
    return {
      samples: times.length,
      frameMs: stats(intervals),
      inputToNextFrameMs: stats(times),
      final: document.querySelector('#coords').innerText,
    }
  })
  assert.ok(!errors.length)
  if (process.argv[2])
    fs.writeFileSync(
      out + '/route.json',
      JSON.stringify(
        { renderer: 'Chromium headless, software WebGL', cameras: Object.keys(views), ...metrics },
        null,
        2,
      ) + '\n',
    )
  console.log(
    JSON.stringify(
      { renderer: 'Chromium headless, software WebGL', cameras: Object.keys(views), ...metrics },
      null,
      2,
    ),
  )
} finally {
  await b.close()
}
