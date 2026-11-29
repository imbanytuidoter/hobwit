import { createRequire } from 'node:module'
const require = createRequire('/home/claude/.npm/_npx/9833c18b2d85bc59/node_modules/')
const { chromium } = require('playwright-core')

const url = process.argv[2] || 'http://127.0.0.1:18780/'
const out = process.argv[3] || '/root/hungry-minds-gno/shots/web'
const browser = await chromium.launch({ executablePath: '/opt/google/chrome/chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'] })
const report = {}
for (const [name, vp] of [['desktop', { width: 1440, height: 900 }], ['mobile', { width: 390, height: 844 }]]) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1 })
  const page = await ctx.newPage()
  const errors = []
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)) })
  page.on('pageerror', (e) => errors.push('pageerror: ' + String(e).slice(0, 300)))
  await page.goto(url, { waitUntil: 'networkidle', timeout: 90000 })
  await page.waitForTimeout(6000)
  await page.screenshot({ path: `${out}-${name}-top.jpg`, quality: 80, type: 'jpeg', timeout: 150000 })
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  await page.screenshot({ path: `${out}-${name}-full.jpg`, quality: 70, type: 'jpeg', fullPage: true, timeout: 200000 })
  if (process.argv[4] === 'open') {
    await page.getByRole('button', { name: /^Hire, feed or buy/ }).first().click()
    await page.waitForTimeout(3500)
    await page.screenshot({ path: `${out}-${name}-sheet.jpg`, quality: 80, type: 'jpeg', timeout: 150000 })
  }
  report[name] = { overflow, errors }
  await ctx.close()
}
await browser.close()
console.log(JSON.stringify(report, null, 1))
