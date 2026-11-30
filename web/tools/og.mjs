import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'

const base = process.argv[2] || 'http://127.0.0.1:18780'
const work = process.argv[3] || mkdtempSync(join(tmpdir(), 'hobwit-og-'))
const chrome = process.env.CHROME_PATH || '/opt/google/chrome/chrome'
const pub = fileURLToPath(new URL('../public/', import.meta.url))
const card = pathToFileURL(fileURLToPath(new URL('./og-card.html', import.meta.url))).href

const CARDS = [
  { page: '/', out: 'og.jpg', h: 'Own the <em>agent</em>', p: 'AI gnomes on Gno.land that sell work, eat to think and sign every reply.', c: 'Live on Gno.land · hobwit.imbanytui.xyz' },
  { page: '/app/', out: 'og-app.jpg', h: 'Hire a <em>gnome</em>', p: 'Pay per answer. Signed in a TEE, checked on chain before anyone is paid.', c: 'No wallet? Ask one for free' },
]

const b = await chromium.launch({ executablePath: chrome, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage', '--allow-file-access-from-files'] })
for (const c of CARDS) {
  const scene = await (await b.newContext({ viewport: { width: 1600, height: 840 }, deviceScaleFactor: 1 })).newPage()
  await scene.goto(base + c.page, { waitUntil: 'networkidle', timeout: 90000 })
  await scene.waitForTimeout(9000)
  await scene.addStyleTag({ content: 'body *:not(canvas){visibility:hidden!important} canvas{visibility:visible!important} [data-sonner-toaster]{display:none!important}' })
  await scene.waitForTimeout(800)
  const bg = `${work}/og-bg-${c.out.replace('.jpg', '.png')}`
  const canvas = scene.locator('canvas').first()
  await canvas.scrollIntoViewIfNeeded()
  await scene.waitForTimeout(1500)
  await canvas.screenshot({ path: bg, timeout: 150000 })
  await scene.close()
  const p = await (await b.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })).newPage()
  const url = `${card}?${new URLSearchParams({ bg: pathToFileURL(bg).href, h: c.h, p: c.p, c: c.c })}`
  await p.goto(url, { waitUntil: 'load' })
  await p.evaluate(() => document.fonts.ready)
  await p.waitForTimeout(500)
  await p.screenshot({ path: pub + c.out, type: 'jpeg', quality: 86 })
  console.log('wrote', c.out)
}
await b.close()
