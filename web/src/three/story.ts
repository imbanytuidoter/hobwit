import * as THREE from "three"
import { COIN_RADIUS, COIN_THICK, createCoinKit } from "./coin"
import { restHeight, spotInJar, type Placed } from "./pile"
import { gsap } from "gsap"
import { HM, type Mind3D } from "./mind3d"
import { buildScene } from "./scenes"
import { createGnome } from "./gnome"
import { look3d, mood3d } from "./shelf"
import type { Look, MoodName } from "@/chain/types"

export type StoryGnome = { id: number; name: string; look: Look; mood: MoodName }

export const BEATS = [0.16, 0.32, 0.5, 0.68, 0.86] as const

const JAR_TOP = 0.34
const JAR_BOTTOM = 0.3
const JAR_HEIGHT = 0.7
const JAR_FLOOR = 0.031
const KEPT_COINS = 14
const DROP_COINS = 12
const MAX_COINS = 48
const DROP_FROM = 2.4
const DROP_GAP = 0.16

type Key = { p: number; pos: [number, number, number]; look: [number, number, number] }

const KEYS: Key[] = [
  { p: 0, pos: [0, 2.7, 13.5], look: [0, 1.25, 0] },
  { p: 0.14, pos: [-1.0, 2.0, 7.6], look: [-1.05, 1.35, 0] },
  { p: 0.3, pos: [-1.7, 1.95, 5.9], look: [-0.95, 1.5, 0] },
  { p: 0.48, pos: [0.5, 2.0, 6.8], look: [-0.25, 1.1, 0.2] },
  { p: 0.66, pos: [0.3, 1.8, 6.2], look: [-0.25, 1.25, 0.5] },
  { p: 0.84, pos: [-0.7, 2.2, 7.8], look: [-1.0, 1.4, 0] },
  { p: 1, pos: [0, 3.0, 14], look: [0, 1.3, 0] },
]

const smooth = (t: number) => t * t * (3 - 2 * t)

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas")
  c.width = w
  c.height = h
  draw(c.getContext("2d")!)
  const t = new THREE.CanvasTexture(c)
  t.encoding = THREE.sRGBEncoding
  t.anisotropy = 4
  return t
}

function parchmentTexture(lines: string[]) {
  return canvasTexture(512, 640, (g) => {
    const grad = g.createLinearGradient(0, 0, 512, 640)
    grad.addColorStop(0, "#f7ead0")
    grad.addColorStop(1, "#e9d3a6")
    g.fillStyle = grad
    g.fillRect(0, 0, 512, 640)
    g.strokeStyle = "rgba(120,80,30,0.35)"
    g.lineWidth = 6
    g.strokeRect(18, 18, 476, 604)
    g.fillStyle = "#3b2508"
    g.font = "400 46px Tanker, Impact, sans-serif"
    g.fillText("SIGNED REPLY", 44, 92)
    g.font = "500 22px 'JetBrains Mono', monospace"
    g.fillStyle = "#5a3a14"
    lines.forEach((l, i) => g.fillText(l, 44, 150 + i * 40))
  })
}

function plaqueTexture(top: string, bottom: string) {
  return canvasTexture(512, 160, (g) => {
    const grad = g.createLinearGradient(0, 0, 0, 160)
    grad.addColorStop(0, "#f6d77a")
    grad.addColorStop(0.5, "#d8a93c")
    grad.addColorStop(1, "#b98a26")
    g.fillStyle = grad
    g.beginPath()
    g.roundRect(4, 4, 504, 152, 18)
    g.fill()
    g.fillStyle = "#3b2508"
    g.textAlign = "center"
    g.font = "400 64px Tanker, Impact, sans-serif"
    g.fillText(top.toUpperCase().slice(0, 12), 256, 78)
    g.font = "600 26px 'JetBrains Mono', monospace"
    g.fillText(bottom, 256, 128)
  })
}

export function createStory(host: HTMLElement, reducedMotion: boolean) {
  gsap.ticker.lagSmoothing(0)
  const stage = HM.createStage(host, { fov: 30, position: KEYS[0].pos, target: KEYS[0].look, reducedMotion })
  if (!stage) return null
  const s = stage
  const kit = buildScene("tavern", s)
  const tweens: gsap.core.Animation[] = []
  const track = <T extends gsap.core.Animation>(t: T) => {
    tweens.push(t)
    return t
  }
  const owned: { geos: THREE.BufferGeometry[]; mats: THREE.Material[]; texs: THREE.Texture[] } = { geos: [], mats: [], texs: [] }
  const g = <G extends THREE.BufferGeometry>(x: G) => (owned.geos.push(x), x)
  const m = <M extends THREE.Material>(x: M) => (owned.mats.push(x), x)
  const t = <X extends THREE.Texture>(x: X) => (owned.texs.push(x), x)

  type Unit = { id: number; group: THREE.Group; mind: Mind3D }
  let units: Unit[] = []
  let hero: Unit | null = null
  let tall = false
  let heroLift = 1.7
  let progress = 0
  let pointerX = 0

  const spot = new THREE.SpotLight(new THREE.Color("#ffe1a8").convertSRGBToLinear(), 0, 12, 0.42, 0.6, 1.2)
  spot.position.set(0, 6.5, 2.5)
  s.scene.add(spot, spot.target)

  const jar = new THREE.Group()
  const glassLook = { color: new THREE.Color("#cfe8ff"), roughness: 0.05, transparent: true, opacity: 0.22, clearcoat: 1, depthWrite: false }
  const glassGeo = g(new THREE.CylinderGeometry(JAR_TOP, JAR_BOTTOM, JAR_HEIGHT, 40, 1, true))
  const glassBack = new THREE.Mesh(glassGeo, m(new THREE.MeshPhysicalMaterial({ ...glassLook, side: THREE.BackSide })))
  const glassFront = new THREE.Mesh(glassGeo, m(new THREE.MeshPhysicalMaterial({ ...glassLook, side: THREE.FrontSide })))
  glassBack.renderOrder = 1
  glassFront.renderOrder = 3
  glassBack.position.y = glassFront.position.y = JAR_HEIGHT / 2
  const rim = new THREE.Mesh(g(new THREE.TorusGeometry(JAR_TOP, 0.022, 10, 48)), m(new THREE.MeshPhysicalMaterial({ color: new THREE.Color("#e8f4ff"), roughness: 0.1, transparent: true, opacity: 0.55, depthWrite: false })))
  rim.rotation.x = Math.PI / 2
  rim.position.y = JAR_HEIGHT
  rim.renderOrder = 3
  const jarBase = new THREE.Mesh(g(new THREE.CylinderGeometry(JAR_BOTTOM, JAR_BOTTOM, 0.03, 40)), glassFront.material as THREE.Material)
  jarBase.renderOrder = 3
  jar.add(glassBack, glassFront, rim, jarBase)
  jar.position.set(1.25, 0, 0.72)
  s.scene.add(jar)
  type Coin = { obj: THREE.Group; vy: number; rest: number; spin: THREE.Vector3; tilt: [number, number]; wait: number; landed: boolean; kept: boolean }
  const coinKit = createCoinKit()
  const coins: Coin[] = []
  const pile: Placed[] = []
  let dropped = 0
  let jarKick = 0
  let firstClink = false

  const parchment = new THREE.Group()
  const sheetTex = t(parchmentTexture(["request sha256:", "  9f3a…c41e", "response sha256:", "  4c4c…b1cd", "signer ed25519:", "  c9bd…f34e", "", "checked by the realm"]))
  const sheet = new THREE.Mesh(g(new THREE.PlaneGeometry(1.25, 1.56, 12, 1)), m(new THREE.MeshStandardMaterial({ map: sheetTex, roughness: 0.9, side: THREE.DoubleSide })))
  const pos = sheet.geometry.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin((pos.getX(i) / 1.25) * Math.PI) * 0.05)
  sheet.geometry.computeVertexNormals()
  parchment.add(sheet)
  const seal = new THREE.Group()
  const wax = new THREE.Mesh(g(new THREE.CylinderGeometry(0.17, 0.19, 0.06, 28)), m(new THREE.MeshPhysicalMaterial({ color: new THREE.Color("#b3202c").convertSRGBToLinear(), roughness: 0.35, clearcoat: 0.8 })))
  wax.rotation.x = Math.PI / 2
  const emblem = new THREE.Mesh(g(new THREE.ConeGeometry(0.08, 0.14, 4)), m(new THREE.MeshPhysicalMaterial({ color: new THREE.Color("#8a1520").convertSRGBToLinear(), roughness: 0.4 })))
  emblem.rotation.x = Math.PI / 2
  emblem.position.z = 0.05
  seal.add(wax, emblem)
  seal.position.set(0.32, -0.52, 0.12)
  seal.scale.setScalar(0.001)
  parchment.add(seal)
  parchment.position.set(1.4, -1.4, 1.42)
  parchment.rotation.set(-0.08, -0.32, -0.04)
  parchment.visible = false
  s.scene.add(parchment)

  const ownerPlaque = new THREE.Mesh(g(new THREE.PlaneGeometry(1.0, 0.31)), m(new THREE.MeshPhysicalMaterial({ roughness: 0.35, metalness: 0.4, clearcoat: 0.6 })))
  ownerPlaque.position.set(0, -0.06, 1.38)
  s.scene.add(ownerPlaque)
  let plaqueTex: THREE.Texture | null = null
  const setPlaque = (name: string, owner: string) => {
    plaqueTex?.dispose()
    plaqueTex = plaqueTexture(name, owner)
    ;(ownerPlaque.material as THREE.MeshPhysicalMaterial).map = plaqueTex
    ;(ownerPlaque.material as THREE.MeshPhysicalMaterial).needsUpdate = true
  }

  const camPos = new THREE.Vector3()
  const camLook = new THREE.Vector3()
  const tmpA = new THREE.Vector3()
  const tmpB = new THREE.Vector3()

  function sample(p: number) {
    let i = 0
    while (i < KEYS.length - 2 && p > KEYS[i + 1].p) i++
    const a = KEYS[i]
    const b = KEYS[i + 1]
    const k = smooth(Math.min(1, Math.max(0, (p - a.p) / (b.p - a.p))))
    camPos.set(...a.pos).lerp(tmpA.set(...b.pos), k)
    camLook.set(...a.look).lerp(tmpB.set(...b.look), k)
    if (tall) {
      camLook.x *= 0.12
      camPos.x *= 0.3
      const k = Math.min(1, p / 0.14)
      const lift = heroLift * (1 - k) - 1.15 * k
      camLook.y += lift
      camPos.y += lift
      const away = camPos.clone().sub(camLook)
      camPos.copy(camLook).add(away.multiplyScalar(1.4 + 0.25 * k))
    }
  }

  function applyCamera() {
    sample(progress)
    s.camera.position.copy(camPos)
    s.camera.position.x += pointerX * 0.25
    s.target.copy(camLook)
    const k = Math.max(0, 1 - Math.abs(progress - 0.5) / 0.42)
    spot.intensity = 1.5 * smooth(Math.min(1, k * 1.4))
  }

  s.onResize((w, h) => {
    tall = w / h < 1.05
    jar.position.set(tall ? 0.78 : 1.25, 0, tall ? 1.02 : 0.72)
    heroLift = h < 760 ? 2.5 : 1.7
    applyCamera()
  })

  let last = -1
  let lastSig = ""
  function beatAt(p: number) {
    let b = -1
    BEATS.forEach((x, i) => {
      if (p >= x - 0.06) b = i
    })
    return b
  }

  function addCoin(i: number, kept: boolean, delay: number): Coin {
    const spot = spotInJar(i, JAR_BOTTOM, COIN_RADIUS)
    const rest = restHeight(spot.x, spot.z, pile, COIN_RADIUS, COIN_THICK, JAR_FLOOR)
    pile.push({ ...spot, y: rest })
    const obj = coinKit.make()
    obj.position.set(spot.x, DROP_FROM + delay * 0.4, spot.z)
    obj.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI * 2, Math.random() * Math.PI)
    const coin: Coin = {
      obj,
      vy: -0.4,
      rest,
      spin: new THREE.Vector3((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 10),
      tilt: [(Math.random() - 0.5) * 0.22, (Math.random() - 0.5) * 0.22],
      wait: delay,
      landed: false,
      kept,
    }
    if (kept || reducedMotion) settle(coin, true)
    obj.visible = coin.wait <= 0
    jar.add(obj)
    coins.push(coin)
    return coin
  }

  for (let i = 0; i < KEPT_COINS; i++) addCoin(i, true, 0)

  function dropCoins() {
    if (!hero) return
    firstClink = false
    for (let k = 0; k < DROP_COINS && coins.length < MAX_COINS; k++) addCoin(KEPT_COINS + dropped++, false, reducedMotion ? 0 : k * DROP_GAP)
  }

  function wrap(a: number) {
    return Math.atan2(Math.sin(a), Math.cos(a))
  }

  function settle(c: Coin, snap: boolean) {
    c.landed = true
    c.obj.position.y = c.rest
    const fx = Math.abs(wrap(c.obj.rotation.x)) > Math.PI / 2 ? Math.PI : 0
    const tx = fx + c.tilt[0]
    const tz = c.tilt[1]
    if (snap) c.obj.rotation.set(tx, c.obj.rotation.y, tz)
    else {
      c.obj.rotation.x = wrap(c.obj.rotation.x)
      c.obj.rotation.z = wrap(c.obj.rotation.z)
      c.tilt = [tx, tz]
    }
  }

  function stepCoins(dt: number, time: number) {
    for (const c of coins) {
      if (c.wait > 0) {
        c.wait -= dt
        if (c.wait <= 0) c.obj.visible = true
        continue
      }
      if (c.landed) {
        c.obj.rotation.x += (c.tilt[0] - c.obj.rotation.x) * Math.min(1, dt * 12)
        c.obj.rotation.z += (c.tilt[1] - c.obj.rotation.z) * Math.min(1, dt * 12)
        continue
      }
      c.vy -= 9.8 * dt
      c.obj.position.y += c.vy * dt
      c.obj.rotation.x += c.spin.x * dt
      c.obj.rotation.y += c.spin.y * dt
      c.obj.rotation.z += c.spin.z * dt
      if (c.obj.position.y <= c.rest) {
        c.obj.position.y = c.rest
        jarKick = Math.min(0.05, jarKick + 0.018)
        if (!firstClink) {
          firstClink = true
          hero?.mind.poke(5)
        }
        if (c.vy < -1.4) {
          c.vy = -c.vy * 0.28
          c.spin.multiplyScalar(0.45)
        } else settle(c, false)
      }
    }
    if (jarKick > 0.0005) {
      jar.rotation.z = Math.sin(time * 34) * jarKick
      jarKick *= Math.exp(-dt * 7)
    } else if (jar.rotation.z !== 0) jar.rotation.z = 0
  }

  function removeCoin(c: Coin) {
    jar.remove(c.obj)
    const i = coins.indexOf(c)
    if (i >= 0) coins.splice(i, 1)
  }

  function clearCoins() {
    for (const c of coins.filter((x) => !x.kept)) removeCoin(c)
    pile.length = 0
    coins.forEach((c) => pile.push({ x: c.obj.position.x, z: c.obj.position.z, y: c.rest }))
    dropped = 0
    jarKick = 0
    jar.rotation.z = 0
  }


  function sign(on: boolean) {
    if (reducedMotion) {
      parchment.visible = on
      parchment.position.y = on ? 1.05 : -1.4
      seal.scale.setScalar(on ? 0.75 : 0.001)
      return
    }
    if (on) {
      parchment.visible = true
      track(gsap.to(parchment.position, { y: 1.05, duration: 0.9, ease: "back.out(1.4)" }))
      track(gsap.fromTo(seal.scale, { x: 1.6, y: 1.6, z: 1.6 }, { x: 0.75, y: 0.75, z: 0.75, duration: 0.35, delay: 0.9, ease: "power4.in", onComplete: () => hero?.mind.poke(3) }))
    } else {
      track(gsap.to(parchment.position, { y: -1.4, duration: 0.5, ease: "power2.in", onComplete: () => { parchment.visible = false } }))
      seal.scale.setScalar(0.001)
    }
  }

  let saleOwner = ["g1zk3x…8tj2", "g1a4dy…te86"]
  let heroName = ""
  function sell(on: boolean) {
    if (!hero) return
    setPlaque(heroName, on ? `owner ${saleOwner[1]}` : `owner ${saleOwner[0]}`)
    if (on && !reducedMotion) {
      track(gsap.fromTo(hero.mind.group.rotation, { y: 0 }, { y: Math.PI * 2, duration: 0.9, ease: "power3.inOut" }))
      track(gsap.fromTo(hero.mind.group.position, { y: 0 }, { y: 0.7, duration: 0.4, yoyo: true, repeat: 1, ease: "power2.out" }))
    }
  }

  function onBeat(b: number, prev: number) {
    if (!hero) return
    if (b >= 1 && prev < 1) {
      HM.feed(s, hero.mind, "donut")
      track(gsap.delayedCall(0.5, () => hero && HM.feed(s, hero.mind, "strawberry")))
    }
    if (b >= 2 && prev < 2) dropCoins()
    if (b < 2 && prev >= 2) clearCoins()
    if (b >= 3 && prev < 3) sign(true)
    if (b < 3 && prev >= 3) sign(false)
    if (b >= 4 && prev < 4) sell(true)
    if (b < 4 && prev >= 4) sell(false)
  }

  s.onFrame((time, dt) => {
    kit.update(time)
    stepCoins(Math.min(dt, 0.1), time)
    for (const u of units) {
      u.mind.update(time, dt)
      const turn = (u === hero ? 0 : -u.group.position.x * 0.08) + pointerX * 0.3
      u.mind.group.rotation.y += (turn - u.mind.group.rotation.y) * 0.05
    }
    applyCamera()
  })

  const move = (e: PointerEvent) => {
    pointerX = (e.clientX / window.innerWidth) * 2 - 1
  }
  window.addEventListener("pointermove", move, { passive: true })
  s.start()

  return {
    setGnomes(list: StoryGnome[], heroId: number, owners?: [string, string]) {
      const sig = JSON.stringify([heroId, owners ?? null, list.slice(0, 5).map((x) => [x.id, x.name, x.look, x.mood])])
      if (sig === lastSig) return
      lastSig = sig
      clearCoins()
      units.forEach((u) => {
        u.mind.dispose()
        s.scene.remove(u.group)
      })
      const picked = list.slice(0, 5)
      const heroGnome = picked.find((x) => x.id === heroId) ?? picked[0]
      const others = picked.filter((x) => x !== heroGnome)
      const mid = Math.floor(picked.length / 2)
      const ordered = heroGnome ? [...others.slice(0, mid), heroGnome, ...others.slice(mid)] : []
      units = ordered.map((gn, i) => {
        const group = new THREE.Group()
        const mind = createGnome({ ...look3d(gn.look), mood: mood3d(gn.mood), seed: gn.id, style: "vinyl" })
        group.position.set((i - (ordered.length - 1) / 2) * 2.3, 0, 0)
        group.add(mind.group)
        group.add(kit.pedestal(i, gn === heroGnome ? "" : gn.name))
        s.scene.add(group)
        return { id: gn.id, group, mind }
      })
      hero = units.find((u) => u.id === heroGnome?.id) ?? null
      if (hero && heroGnome) {
        heroName = heroGnome.name
        if (owners) saleOwner = owners
        setPlaque(heroName, `owner ${saleOwner[0]}`)
        ownerPlaque.position.x = hero.group.position.x
      }
      last = -1
      onBeat(beatAt(progress), -1)
      last = beatAt(progress)
      s.render()
    },
    setProgress(p: number) {
      progress = Math.min(1, Math.max(0, p))
      const b = beatAt(progress)
      if (b !== last) {
        onBeat(b, last)
        last = b
      }
      if (reducedMotion) {
        applyCamera()
        s.render()
      }
    },
    dispose() {
      tweens.forEach((x) => x.kill())
      window.removeEventListener("pointermove", move)
      coins.slice().forEach(removeCoin)
      coinKit.dispose()
      units.forEach((u) => u.mind.dispose())
      kit.dispose()
      plaqueTex?.dispose()
      owned.geos.forEach((x) => x.dispose())
      owned.mats.forEach((x) => x.dispose())
      owned.texs.forEach((x) => x.dispose())
      s.dispose()
    },
  }
}
