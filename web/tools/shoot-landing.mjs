import { createRequire } from 'node:module'
const require = createRequire('/home/claude/.npm/_npx/9833c18b2d85bc59/node_modules/')
const { chromium } = require('playwright-core')

const url = process.argv[2] || 'http://127.0.0.1:18780/'
const out = process.argv[3] || '/root/hungry-minds-gno/shots/landing'
const only = process.argv[4]
const browser = await chromium.launch({ executablePath: '/opt/google/chrome/chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'] })
const report = {}
for (const [name, vp] of [['desktop', { width: 1440, height: 900 }], ['mobile', { width: 390, height: 844 }]]) {
  if (only && only !== name) continue
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1 })
  const page = await ctx.newPage()
  const errors = []
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)) })
  page.on('pageerror', (e) => errors.push('pageerror: ' + String(e).slice(0, 300)))
  await page.goto(url, { waitUntil: 'networkidle', timeout: 90000 })
  await page.waitForTimeout(7000)
  const shots = (process.env.SHOTS || 'p00:0,p33:0.33,p69:0.69').split(',').map((x) => { const [a, b] = x.split(':'); return [a, Number(b)] })
  for (const [label, p] of shots) {
    await page.evaluate((p) => {
      const el = document.getElementById('story')
      const top = el.offsetTop + p * (el.offsetHeight - window.innerHeight)
      window.scrollTo({ top, behavior: 'instant' })
    }, p)
    await page.waitForTimeout(label === 'p00' ? 500 : 4500)
    await page.screenshot({ path: `${out}-${name}-${label}.jpg`, quality: 75, type: 'jpeg', timeout: 400000 })
  }
  for (const id of ['live', 'proof']) {
    await page.evaluate((id) => document.getElementById(id).scrollIntoView({ behavior: 'instant' }), id)
    await page.waitForTimeout(2500)
    await page.screenshot({ path: `${out}-${name}-${id}.jpg`, quality: 75, type: 'jpeg', timeout: 400000 })
  }
  await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }))
  await page.waitForTimeout(4000)
  await page.screenshot({ path: `${out}-${name}-end.jpg`, quality: 75, type: 'jpeg', timeout: 400000 })
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  report[name] = { overflow, errors }
  await ctx.close()
}
await browser.close()
console.log(JSON.stringify(report, null, 1))
