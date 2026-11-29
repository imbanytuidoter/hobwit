import { createRequire } from 'node:module'
const require = createRequire('/home/claude/.npm/_npx/9833c18b2d85bc59/node_modules/')
const { chromium } = require('playwright-core')
const browser = await chromium.launch({ executablePath: '/opt/google/chrome/chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'] })
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } })
const page = await ctx.newPage()
page.on('console', (m) => console.log('console', m.type(), m.text().slice(0, 200)))
page.on('pageerror', (e) => console.log('pageerror', String(e).slice(0, 300)))
await page.goto('http://127.0.0.1:18780/', { waitUntil: 'networkidle' })
await page.waitForTimeout(5000)
await page.evaluate(() => { const el = document.getElementById('story'); window.scrollTo({ top: el.offsetTop + 0.33 * (el.offsetHeight - window.innerHeight), behavior: 'instant' }) })
await page.waitForTimeout(4000)
console.log(JSON.stringify(await page.evaluate(() => {
  const el = document.getElementById('story')
  const sticky = el.firstElementChild
  const r = sticky.getBoundingClientRect()
  const c = el.querySelector('canvas')
  const hit = document.elementFromPoint(640, 400)
  return { scrollY: window.scrollY, docH: document.documentElement.scrollHeight, storyTop: el.offsetTop, storyH: el.offsetHeight, sticky: [r.top, r.height], canvas: c ? [c.width, c.height, c.getBoundingClientRect().top] : null, hit: hit ? hit.tagName + '.' + hit.className.slice(0, 60) : null, navTop: document.querySelector('header').getBoundingClientRect().top }
})))
await page.screenshot({ path: '/root/hungry-minds-gno/shots/probe-landing.jpg', type: 'jpeg', quality: 60, timeout: 300000 })
await browser.close()
