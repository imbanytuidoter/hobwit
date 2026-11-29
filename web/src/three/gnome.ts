import * as THREE from "three"
import { HM, type Mind3D, type MoodName } from "./mind3d"
import { PALETTE, TONES } from "@/game/look"

export type GnomeStyle = "vinyl" | "clay" | "felt"
export type GnomeOptions = { tone: number | string; eyes: number; hat: number; outfit: number; mood?: MoodName; style?: GnomeStyle; shadow?: boolean; seed?: number }

const LOW = (() => {
  try {
    const c = document.createElement("canvas")
    const gl = c.getContext("webgl")
    if (!gl) return true
    const info = gl.getExtension("WEBGL_debug_renderer_info")
    const name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : ""
    gl.getExtension("WEBGL_lose_context")?.loseContext()
    return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name)
  } catch {
    return false
  }
})()

const SEG = LOW ? 32 : 56
const SKIN = "#ffcfae"
const NOSE = "#ff9b86"
const BEARD = "#fbf7f0"
const BOOT = "#5b3b2f"
const GOLD = "#f2c14e"
const INK = "#1d1424"
const COATS = ["#3f6fd8", "#2f9e6a", "#d4473f", "#7a52cc", "#e08a2e", "#2a8fa3", "#c2477f", "#556070", "#8a6a3a", "#3b3f8f", "#e3b23c"]
const GHOST = "#e6def2"

const HEAD_Y = 1.08
const HEAD_R = 0.5
const HAT_BASE = 0.3

const lin = (hex: string) => new THREE.Color(hex).convertSRGBToLinear()

function rng(seed: number) {
  let s = (seed * 2654435761) >>> 0 || 1
  return () => {
    s ^= s << 13
    s ^= s >>> 17
    s ^= s << 5
    return ((s >>> 0) % 10000) / 10000
  }
}

function surface(style: GnomeStyle, hex: string, extra: Partial<THREE.MeshPhysicalMaterialParameters> = {}) {
  const p: THREE.MeshPhysicalMaterialParameters = { color: lin(hex), metalness: 0 }
  if (style === "vinyl") Object.assign(p, { roughness: 0.42, clearcoat: LOW ? 0 : 0.6, clearcoatRoughness: 0.3 })
  else if (style === "clay") Object.assign(p, { roughness: 0.82 })
  else Object.assign(p, { roughness: 0.95, sheen: LOW ? 0 : 1, sheenRoughness: 0.5, sheenColor: new THREE.Color(1, 1, 1) })
  return new THREE.MeshPhysicalMaterial(Object.assign(p, extra))
}

function fuzz(style: GnomeStyle, hex: string) {
  return new THREE.MeshPhysicalMaterial({ color: lin(hex), roughness: 0.92, metalness: 0, sheen: LOW || style === "vinyl" ? 0 : 1, sheenRoughness: 0.4, sheenColor: new THREE.Color(1, 1, 1) })
}

function gloss(hex: string) {
  return new THREE.MeshPhysicalMaterial({ color: lin(hex), roughness: 0.08, metalness: 0, clearcoat: LOW ? 0 : 1, clearcoatRoughness: 0.04 })
}

function glow(hex: string) {
  return new THREE.MeshBasicMaterial({ color: lin(hex) })
}

function displace(geo: THREE.BufferGeometry, amp: number, freq: number, phase: number) {
  const pos = geo.attributes.position as THREE.BufferAttribute
  const v = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    const len = v.length() || 1
    const n = Math.sin(v.x * freq + phase) * Math.sin(v.y * freq * 1.3 + phase * 0.7) * Math.sin(v.z * freq * 0.9 + phase * 1.3) + 0.5 * Math.sin(v.x * freq * 2.1 - v.z * freq * 1.7 + phase)
    v.multiplyScalar(1 + (n * amp) / len)
    pos.setXYZ(i, v.x, v.y, v.z)
  }
  geo.computeVertexNormals()
  return geo
}

function softDot(color: string) {
  const c = document.createElement("canvas")
  c.width = c.height = 64
  const g = c.getContext("2d")!
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  grad.addColorStop(0, color)
  grad.addColorStop(1, "rgba(0,0,0,0)")
  g.fillStyle = grad
  g.fillRect(0, 0, 64, 64)
  const t = new THREE.CanvasTexture(c)
  t.encoding = THREE.sRGBEncoding
  return t
}

function starShape(r: number, inner: number) {
  const s = new THREE.Shape()
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2
    const rr = i % 2 ? inner : r
    if (i === 0) s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr)
    else s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr)
  }
  s.closePath()
  return s
}

function heartShape(r: number) {
  const s = new THREE.Shape()
  s.moveTo(0, -r)
  s.bezierCurveTo(r * 1.4, -r * 0.1, r * 0.9, r * 1.1, 0, r * 0.45)
  s.bezierCurveTo(-r * 0.9, r * 1.1, -r * 1.4, -r * 0.1, 0, -r)
  return s
}

function onHead(theta: number, phi: number, lift = 0) {
  const r = HEAD_R + lift
  return new THREE.Vector3(Math.sin(phi) * Math.cos(theta) * r, Math.sin(theta) * r, Math.cos(phi) * Math.cos(theta) * r)
}

export type Bag = { mats: THREE.Material[]; geos: THREE.BufferGeometry[]; texs: THREE.Texture[] }

function bagged(bag: Bag) {
  return {
    m<M extends THREE.Material>(x: M) {
      bag.mats.push(x)
      return x
    },
    g<G extends THREE.BufferGeometry>(x: G) {
      bag.geos.push(x)
      return x
    },
    t<X extends THREE.Texture>(x: X) {
      bag.texs.push(x)
      return x
    },
  }
}

export type Eyes = { group: THREE.Group; lids: THREE.Object3D[] }

export function buildEyes(n: number, mood: MoodName, bag: Bag, style: GnomeStyle): Eyes {
  const T = bagged(bag)
  const group = new THREE.Group()
  const lids: THREE.Object3D[] = []
  const ink = T.m(gloss(INK))
  const white = T.m(glow("#ffffff"))
  const awake = mood === "happy" || mood === "flat" || mood === "sad"
  const sphere = T.g(new THREE.SphereGeometry(1, 24, 18))
  const arc = (r: number, tube: number, len: number) => T.g(new THREE.TorusGeometry(r, tube, 8, 20, len))
  const sides = [-1, 1]
  const place = (o: THREE.Object3D, s: number, lift = 0.005) => {
    o.position.copy(onHead(0.13, s * 0.33, lift))
    o.lookAt(o.position.clone().multiplyScalar(2))
    group.add(o)
  }
  if (mood === "ghost") {
    for (const s of sides) place(new THREE.Mesh(arc(0.065, 0.012, Math.PI * 2), T.m(new THREE.MeshBasicMaterial({ color: lin("#8e7fa8"), transparent: true, opacity: 0.8 }))), s)
    return { group, lids }
  }
  if (!awake) {
    for (const s of sides) {
      const lid = new THREE.Mesh(arc(0.06, 0.014, Math.PI), ink)
      lid.rotation.z = Math.PI
      const holder = new THREE.Group()
      holder.add(lid)
      place(holder, s)
    }
    return { group, lids }
  }
  const classic = (s: number, r = 0.085, highlights = 2, iris?: string) => {
    const eye = new THREE.Group()
    const ball = new THREE.Mesh(sphere, ink)
    ball.scale.set(r, r * 1.1, r * 0.55)
    eye.add(ball)
    if (iris) {
      const ir = new THREE.Mesh(sphere, T.m(gloss(iris)))
      ir.scale.set(r * 0.62, r * 0.7, r * 0.3)
      ir.position.set(0, -r * 0.18, r * 0.36)
      eye.add(ir)
    }
    const spots = [
      [-0.32, 0.38, 0.32],
      [0.3, -0.28, 0.16],
      [0.05, 0.45, 0.12],
    ].slice(0, highlights)
    for (const [x, y, k] of spots) {
      const h = new THREE.Mesh(sphere, white)
      h.scale.setScalar(r * k)
      h.position.set(x * r, y * r, r * 0.5)
      eye.add(h)
    }
    place(eye, s)
    lids.push(eye)
    return eye
  }
  const shaped = (shape: THREE.Shape, mat: THREE.Material) => {
    for (const s of sides) {
      const m = new THREE.Mesh(T.g(new THREE.ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 2 })), mat)
      const holder = new THREE.Group()
      holder.add(m)
      place(holder, s)
      lids.push(holder)
    }
  }
  switch (n) {
    case 1:
      shaped(starShape(0.085, 0.04), ink)
      break
    case 2:
      shaped(heartShape(0.07), T.m(gloss("#e2508e")))
      break
    case 3:
      for (const s of sides) classic(s, 0.1, 3)
      break
    case 4: {
      classic(-1)
      const wink = new THREE.Group()
      wink.add(new THREE.Mesh(arc(0.06, 0.014, Math.PI), ink))
      place(wink, 1)
      break
    }
    case 5:
      for (const s of sides) {
        const eye = classic(s, 0.08, 1)
        const lid = new THREE.Mesh(T.g(new THREE.SphereGeometry(0.09, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.5)), T.m(surface(style, SKIN)))
        lid.position.z = 0.012
        lid.rotation.x = 0.35
        eye.add(lid)
      }
      break
    case 6:
      for (const s of sides) {
        const eye = classic(s, 0.085, 1, "#7fe0ae")
        const slit = new THREE.Mesh(sphere, ink)
        slit.scale.set(0.012, 0.055, 0.01)
        slit.position.z = 0.05
        eye.add(slit)
      }
      break
    case 7:
      for (const s of sides) classic(s, 0.045, 1)
      break
    case 8:
      for (const s of sides) classic(s, 0.11, 3, "#7c5cff")
      break
    case 9:
      for (const s of sides) {
        const sp = new THREE.Group()
        for (const [r, t] of [[0.07, 0.012], [0.045, 0.011], [0.022, 0.01]]) sp.add(new THREE.Mesh(arc(r, t, Math.PI * 1.6), ink))
        place(sp, s)
        lids.push(sp)
      }
      break
    case 10: {
      for (const s of sides) classic(s, 0.06, 2)
      const frame = T.m(gloss("#2b2440"))
      for (const s of sides) place(new THREE.Mesh(arc(0.1, 0.014, Math.PI * 2), frame), s, 0.03)
      const bridge = new THREE.Mesh(T.g(new THREE.CylinderGeometry(0.012, 0.012, 0.13, 8)), frame)
      bridge.rotation.z = Math.PI / 2
      bridge.position.copy(onHead(0.15, 0, 0.04))
      group.add(bridge)
      break
    }
    default:
      for (const s of sides) classic(s)
  }
  return { group, lids }
}

function hatGeometry(height: number, radius: number, seed: number) {
  const pts: THREE.Vector2[] = []
  const N = 22
  for (let i = 0; i <= N; i++) {
    const k = i / N
    pts.push(new THREE.Vector2(Math.max(0.001, radius * Math.pow(1 - k, 0.8)), k * height))
  }
  const geo = new THREE.LatheGeometry(pts, SEG)
  const pos = geo.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const k = y / height
    const a = Math.atan2(z, x)
    const fold = 1 + Math.sin(a * 5 + seed + k * 4) * 0.035 * (1 - k) + Math.sin(k * 11 + seed) * 0.02
    pos.setXYZ(i, x * fold, y, z * fold)
  }
  geo.computeVertexNormals()
  return geo
}

function bender(geo: THREE.BufferGeometry, height: number) {
  const pos = geo.attributes.position as THREE.BufferAttribute
  const base = Float32Array.from(pos.array as ArrayLike<number>)
  return (amount: number) => {
    for (let i = 0; i < pos.count; i++) {
      const y = base[i * 3 + 1]
      const k = Math.max(0, y / height)
      const off = amount * k * k * k * 1.2
      pos.setXYZ(i, base[i * 3] + off, y - Math.abs(off) * 0.55 * k, base[i * 3 + 2])
    }
    pos.needsUpdate = true
    geo.computeVertexNormals()
  }
}

type Hat = { group: THREE.Group; bend: (amount: number) => void; tip: THREE.Group; curl: number }

function buildHat(n: number, tone: string, style: GnomeStyle, bag: Bag, seed: number): Hat {
  const T = bagged(bag)
  const pal = PALETTE[tone as keyof typeof PALETTE] ?? PALETTE.pink
  const group = new THREE.Group()
  const height = n === 8 ? 1.35 : n === 1 ? 1.15 : 1.0
  const radius = 0.55
  const curl = n === 1 ? 0.85 : n === 8 ? 0.25 : 0.5
  const fabric: GnomeStyle = style === "vinyl" ? "felt" : style
  const gold = T.m(surface(style, GOLD, { metalness: style === "vinyl" ? 0.6 : 0.2, roughness: 0.3 }))
  const white = T.m(fuzz(style, "#ffffff"))
  const tip = new THREE.Group()
  if (n === 9) {
    const cap = new THREE.Mesh(T.g(displace(new THREE.SphereGeometry(0.66, SEG, 22, 0, Math.PI * 2, 0, Math.PI * 0.52), 0.012, 9, seed)), T.m(surface(style, "#e2483f")))
    cap.scale.set(1, 0.8, 1)
    cap.position.y = 0.02
    group.add(cap)
    group.add(new THREE.Mesh(T.g(new THREE.CylinderGeometry(0.64, 0.5, 0.06, SEG)), T.m(surface(style, "#fff1de"))))
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + seed
      const up = i % 2 ? 0.35 : 0.68
      const dot = new THREE.Mesh(T.g(new THREE.SphereGeometry(0.075, 14, 10)), white)
      dot.position.set(Math.sin(a) * 0.66 * Math.cos(up), 0.02 + 0.66 * 0.8 * Math.sin(up), Math.cos(a) * 0.66 * Math.cos(up))
      dot.scale.set(1, 0.45, 1)
      dot.lookAt(dot.position.clone().multiplyScalar(2))
      group.add(dot)
    }
    return { group, bend: () => {}, tip, curl: 0 }
  }
  const geo = T.g(hatGeometry(height, radius, seed))
  let map: THREE.Texture | undefined
  if (n === 6) {
    const c = document.createElement("canvas")
    c.width = 16
    c.height = 256
    const g = c.getContext("2d")!
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? "#ffffff" : pal[1]
      g.fillRect(0, i * 32, 16, 32)
    }
    map = T.t(new THREE.CanvasTexture(c))
    map.encoding = THREE.sRGBEncoding
  }
  group.add(new THREE.Mesh(geo, T.m(surface(fabric, map ? "#ffffff" : pal[1], map ? { map } : {}))))
  const bend = bender(geo, height)
  bend(curl)
  const brim = new THREE.Mesh(T.g(displace(new THREE.TorusGeometry(radius - 0.02, 0.085, 14, SEG), 0.006, 14, seed)), T.m(surface(fabric, pal[2])))
  brim.rotation.x = Math.PI / 2
  brim.position.y = 0.03
  group.add(brim)
  tip.position.set(curl * 1.2, height - curl * 1.2 * 0.55, 0)
  group.add(tip)
  if (n === 2) tip.add(new THREE.Mesh(T.g(displace(new THREE.SphereGeometry(0.15, 20, 16), 0.02, 18, seed)), white))
  if (n === 4) {
    const star = new THREE.Mesh(T.g(new THREE.ExtrudeGeometry(starShape(0.18, 0.08), { depth: 0.06, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 })), gold)
    star.position.set(0.02, 0.06, -0.03)
    tip.add(star)
  }
  if (n === 7) {
    const bell = new THREE.Mesh(T.g(new THREE.SphereGeometry(0.11, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.72)), gold)
    bell.rotation.x = Math.PI
    bell.position.y = -0.06
    tip.add(bell)
  }
  if (n === 3) {
    const band = new THREE.Mesh(T.g(new THREE.CylinderGeometry(radius + 0.03, radius + 0.05, 0.1, SEG, 1, true)), gold)
    band.position.y = 0.08
    group.add(band)
    const gems = ["#e2508e", "#3f6fd8", "#2f9e6a", "#7a52cc"]
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2
      const spike = new THREE.Mesh(T.g(new THREE.ConeGeometry(0.065, 0.2, 8)), gold)
      spike.position.set(Math.sin(a) * (radius + 0.03), 0.22, Math.cos(a) * (radius + 0.03))
      group.add(spike)
      if (i % 2 === 0) {
        const gem = new THREE.Mesh(T.g(new THREE.SphereGeometry(0.035, 10, 8)), T.m(gloss(gems[i / 2])))
        gem.position.set(Math.sin(a) * (radius + 0.08), 0.08, Math.cos(a) * (radius + 0.08))
        group.add(gem)
      }
    }
  }
  if (n === 5) {
    const petals = ["#ff85b5", "#ffd84d", "#ffffff", "#7fb8ff", "#ff9b86"]
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2
      const f = new THREE.Group()
      f.add(new THREE.Mesh(T.g(new THREE.SphereGeometry(0.03, 8, 6)), gold))
      const pm = T.m(surface(style, petals[i % petals.length]))
      for (let k = 0; k < 5; k++) {
        const p = new THREE.Mesh(T.g(new THREE.SphereGeometry(0.04, 8, 6)), pm)
        const pa = (k / 5) * Math.PI * 2
        p.position.set(Math.cos(pa) * 0.045, Math.sin(pa) * 0.045, -0.01)
        p.scale.set(1, 1, 0.5)
        f.add(p)
      }
      f.position.set(Math.sin(a) * (radius + 0.08), 0.06, Math.cos(a) * (radius + 0.08))
      f.lookAt(f.position.clone().multiplyScalar(2).setY(0.06))
      group.add(f)
    }
  }
  if (n === 8) {
    for (const [k, a] of [[0.2, 0.2], [0.38, 1.1], [0.55, -0.6], [0.3, -1.5], [0.46, 2.0], [0.7, 0.4]] as const) {
      const r = radius * Math.pow(1 - k, 0.8) + 0.012
      const s = new THREE.Mesh(T.g(new THREE.ExtrudeGeometry(starShape(0.06, 0.026), { depth: 0.015, bevelEnabled: false })), gold)
      s.position.set(Math.sin(a) * r + curl * k * k * k * 1.2, k * height - curl * 1.2 * 0.55 * k * k * k * k, Math.cos(a) * r)
      s.rotation.y = a
      group.add(s)
    }
  }
  if (n === 10) {
    const halo = new THREE.Mesh(T.g(new THREE.TorusGeometry(0.32, 0.035, 10, 40)), T.m(new THREE.MeshPhysicalMaterial({ color: lin(GOLD), emissive: lin("#ffcf5a"), emissiveIntensity: 0.6, roughness: 0.3 })))
    halo.rotation.x = Math.PI / 2
    halo.position.y = 0.38
    halo.userData.float = true
    tip.add(halo)
  }
  return { group, bend, tip, curl }
}

function buildOutfit(n: number, style: GnomeStyle, bag: Bag) {
  const T = bagged(bag)
  const g = new THREE.Group()
  const gold = T.m(surface(style, GOLD, { metalness: style === "vinyl" ? 0.6 : 0.2, roughness: 0.3 }))
  if (n === 1) {
    const mat = T.m(fuzz(style, "#ff6b5e"))
    const scarf = new THREE.Mesh(T.g(displace(new THREE.TorusGeometry(0.38, 0.1, 14, SEG), 0.008, 16, 1)), mat)
    scarf.rotation.x = Math.PI / 2
    scarf.position.y = 0.74
    const tail = new THREE.Mesh(T.g(new THREE.CapsuleGeometry(0.08, 0.3, 6, 14)), mat)
    tail.position.set(0.24, 0.52, 0.32)
    tail.rotation.z = 0.3
    g.add(scarf, tail)
  }
  if (n === 2) {
    const bow = T.m(gloss("#e2508e"))
    for (const s of [-1, 1]) {
      const wing = new THREE.Mesh(T.g(new THREE.ConeGeometry(0.1, 0.18, 14)), bow)
      wing.rotation.z = (s * Math.PI) / 2
      wing.position.set(s * 0.1, 0.72, 0.42)
      g.add(wing)
    }
    const knot = new THREE.Mesh(T.g(new THREE.SphereGeometry(0.055, 12, 10)), bow)
    knot.position.set(0, 0.72, 0.44)
    g.add(knot)
  }
  if (n === 3) {
    const lantern = new THREE.Group()
    const glass = new THREE.Mesh(T.g(new THREE.CylinderGeometry(0.09, 0.09, 0.17, 14)), T.m(new THREE.MeshPhysicalMaterial({ color: lin("#ffd76a"), emissive: lin("#ffb627"), emissiveIntensity: 1.2, roughness: 0.2 })))
    const capMat = T.m(surface(style, "#2b2d42"))
    const cap = new THREE.Mesh(T.g(new THREE.ConeGeometry(0.11, 0.08, 14)), capMat)
    cap.position.y = 0.12
    const ring = new THREE.Mesh(T.g(new THREE.TorusGeometry(0.05, 0.012, 6, 16)), capMat)
    ring.position.y = 0.19
    lantern.add(glass, cap, ring)
    lantern.position.set(-0.65, 0.06, 0.05)
    lantern.scale.setScalar(0.9)
    g.add(lantern)
  }
  if (n === 4 || n === 5) {
    const apron = new THREE.Mesh(T.g(new THREE.SphereGeometry(0.53, SEG, 16, Math.PI * 0.5 - 0.62, 1.24, Math.PI * 0.46, Math.PI * 0.42)), T.m(surface(style, n === 4 ? "#f2e6cf" : "#6b4a3a")))
    apron.position.y = 0.32
    g.add(apron)
  }
  if (n === 6) {
    const pearl = T.m(gloss("#fffaf0"))
    const geo = T.g(new THREE.SphereGeometry(0.04, 10, 8))
    for (let i = 0; i < 12; i++) {
      const a = Math.PI * 0.16 + (i / 11) * Math.PI * 0.68
      const p = new THREE.Mesh(geo, pearl)
      p.position.set(Math.cos(a) * 0.36, 0.72, Math.sin(a) * 0.36)
      g.add(p)
    }
  }
  if (n === 7) {
    const medal = new THREE.Mesh(T.g(new THREE.CylinderGeometry(0.085, 0.085, 0.03, 24)), gold)
    medal.rotation.x = Math.PI / 2
    medal.position.set(0.2, 0.5, 0.48)
    const ribbon = new THREE.Mesh(T.g(new THREE.BoxGeometry(0.07, 0.12, 0.02)), T.m(surface(style, "#3f6fd8")))
    ribbon.position.set(0.2, 0.6, 0.47)
    g.add(ribbon, medal)
  }
  if (n === 8) {
    const collar = new THREE.Mesh(T.g(displace(new THREE.TorusGeometry(0.4, 0.07, 12, SEG), 0.006, 20, 2)), T.m(fuzz(style, "#ffffff")))
    collar.rotation.x = Math.PI / 2
    collar.position.y = 0.76
    g.add(collar)
  }
  if (n === 9) {
    const tie = new THREE.Mesh(T.g(new THREE.ConeGeometry(0.065, 0.3, 4)), T.m(surface(style, "#2b2d42")))
    tie.rotation.z = Math.PI
    tie.position.set(0, 0.5, 0.47)
    g.add(tie)
  }
  if (n === 10) {
    const colors = ["#ff85b5", "#ffd84d", "#7fe0ae", "#7fb8ff"]
    const geo = T.g(new THREE.SphereGeometry(0.055, 10, 8))
    const mats = colors.map((c) => T.m(surface(style, c)))
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2
      const f = new THREE.Mesh(geo, mats[i % 4])
      f.position.set(Math.sin(a) * 0.4, 0.74, Math.cos(a) * 0.4)
      g.add(f)
    }
  }
  return g
}

export function createGnome(options: GnomeOptions): Mind3D {
  const look: GnomeOptions = { style: "vinyl", ...options }
  let mood: MoodName = options.mood ?? "happy"
  const style = look.style ?? "vinyl"
  const seed = look.seed ?? Math.floor(Math.random() * 1000)
  const rand = rng(seed + 7)
  const stature = 0.94 + rand() * 0.12
  const girth = 0.94 + rand() * 0.14

  const base: Bag = { mats: [], geos: [], texs: [] }
  const T = bagged(base)
  let parts: Bag = { mats: [], geos: [], texs: [] }

  const root = new THREE.Group()
  const scaler = new THREE.Group()
  scaler.scale.set(1.12 * girth, 1.12 * stature, 1.12 * girth)
  root.add(scaler)
  const rig = new THREE.Group()
  scaler.add(rig)
  const shadow = HM.contactShadow(1.05)
  if (look.shadow !== false) root.add(shadow)

  const coatMat = T.m(surface(style, COATS[0]))
  const coatProfile = [
    [0.0, 0.1], [0.4, 0.1], [0.52, 0.17], [0.56, 0.3], [0.53, 0.46], [0.45, 0.62], [0.34, 0.74], [0.0, 0.78],
  ].map(([r, y]) => new THREE.Vector2(r, y))
  const coat = new THREE.Mesh(T.g(new THREE.LatheGeometry(new THREE.SplineCurve(coatProfile).getPoints(30), SEG)), coatMat)
  coat.scale.z = 0.9
  rig.add(coat)
  const placket = new THREE.Mesh(T.g(new THREE.BoxGeometry(0.06, 0.46, 0.02)), T.m(surface(style, "#2b1e2e")))
  placket.position.set(0, 0.44, 0.47)
  placket.rotation.x = -0.2
  rig.add(placket)
  const goldMat = T.m(surface(style, GOLD, { metalness: style === "vinyl" ? 0.6 : 0.2, roughness: 0.3 }))
  const buttonGeo = T.g(new THREE.SphereGeometry(0.03, 10, 8))
  for (const y of [0.58, 0.44]) {
    const b = new THREE.Mesh(buttonGeo, goldMat)
    b.position.set(0.07, y, 0.49 - (0.6 - y) * 0.1)
    rig.add(b)
  }
  const belt = new THREE.Mesh(T.g(new THREE.TorusGeometry(0.555, 0.045, 10, SEG)), T.m(surface(style, "#3b2a24")))
  belt.rotation.x = Math.PI / 2
  belt.position.y = 0.3
  belt.scale.y = 0.9
  const buckle = new THREE.Mesh(T.g(new THREE.TorusGeometry(0.06, 0.022, 6, 4)), goldMat)
  buckle.rotation.z = Math.PI / 4
  buckle.position.set(0, 0.3, 0.52)
  rig.add(belt, buckle)

  const bootMat = T.m(surface(style, BOOT))
  const soleMat = T.m(surface(style, "#2c1e19"))
  const ball = T.g(new THREE.SphereGeometry(1, 22, 16))
  const soleGeo = T.g(new THREE.CylinderGeometry(1, 1, 1, 22))
  for (const s of [-1, 1]) {
    const boot = new THREE.Mesh(ball, bootMat)
    boot.scale.set(0.17, 0.11, 0.24)
    boot.position.set(s * 0.22, 0.1, 0.12)
    const sole = new THREE.Mesh(soleGeo, soleMat)
    sole.scale.set(0.16, 0.03, 0.23)
    sole.position.set(s * 0.22, 0.015, 0.12)
    rig.add(boot, sole)
  }

  const skinMat = T.m(surface(style, SKIN, { roughness: style === "vinyl" ? 0.5 : 0.85 }))
  const sleeveGeo = T.g(new THREE.CapsuleGeometry(0.1, 0.2, 6, 14))
  const cuffGeo = T.g(new THREE.TorusGeometry(0.095, 0.03, 8, 18))
  const cuffMat = T.m(fuzz(style, "#f4ede2"))
  const arms = [-1, 1].map((s) => {
    const arm = new THREE.Group()
    const sleeve = new THREE.Mesh(sleeveGeo, coatMat)
    sleeve.position.y = -0.14
    const cuff = new THREE.Mesh(cuffGeo, cuffMat)
    cuff.rotation.x = Math.PI / 2
    cuff.position.y = -0.27
    const mitt = new THREE.Mesh(ball, skinMat)
    mitt.scale.set(0.1, 0.095, 0.1)
    mitt.position.y = -0.33
    arm.add(sleeve, cuff, mitt)
    arm.position.set(s * 0.5, 0.64, 0.04)
    arm.rotation.z = s * 0.42
    rig.add(arm)
    return arm
  })

  const head = new THREE.Group()
  head.position.y = HEAD_Y
  rig.add(head)
  const skull = new THREE.Mesh(T.g(new THREE.SphereGeometry(HEAD_R, SEG, 28)), skinMat)
  skull.scale.set(1.04, 0.96, 0.98)
  head.add(skull)
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(ball, skinMat)
    ear.scale.set(0.07, 0.12, 0.09)
    ear.position.set(s * HEAD_R, 0, -0.02)
    ear.rotation.z = s * -0.25
    head.add(ear)
  }
  const blush = T.m(new THREE.MeshBasicMaterial({ map: T.t(softDot("rgba(255,110,130,0.55)")), transparent: true, depthWrite: false }))
  const cheekGeo = T.g(new THREE.PlaneGeometry(0.2, 0.13))
  const cheeks = [-1, 1].map((s) => {
    const c = new THREE.Mesh(cheekGeo, blush)
    c.position.copy(onHead(-0.05, s * 0.55, 0.006))
    c.lookAt(c.position.clone().multiplyScalar(2))
    head.add(c)
    return c
  })
  const nose = new THREE.Mesh(ball, T.m(surface(style, NOSE, { roughness: 0.4 })))
  nose.scale.set(0.15, 0.135, 0.14)
  nose.position.copy(onHead(-0.06, 0, 0.06))
  head.add(nose)
  const shine = new THREE.Mesh(ball, T.m(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 })))
  shine.scale.setScalar(0.03)
  shine.position.copy(nose.position).add(new THREE.Vector3(-0.05, 0.05, 0.11))
  head.add(shine)

  const beardMat = T.m(fuzz(style, BEARD))
  const beard = new THREE.Group()
  const beardProfile = [
    [0.0, 0.0], [0.2, 0.03], [0.36, 0.13], [0.44, 0.28], [0.44, 0.42], [0.36, 0.56], [0.2, 0.66], [0.0, 0.7],
  ].map(([r, y]) => new THREE.Vector2(r, y))
  const beardBody = new THREE.Mesh(T.g(displace(new THREE.LatheGeometry(new THREE.SplineCurve(beardProfile).getPoints(26), SEG), 0.028, 13, seed)), beardMat)
  beardBody.rotation.x = Math.PI
  beardBody.scale.set(1.1, 1.0, 0.72)
  beardBody.position.set(0, -0.1, 0.27)
  beard.add(beardBody)
  const tuftGeo = T.g(displace(new THREE.SphereGeometry(1, 18, 14), 0.08, 5, seed))
  const tufts: [number, number, number, number][] = [
    [-0.43, -0.08, 0.2, 0.14], [0.43, -0.08, 0.2, 0.14],
    [-0.38, -0.3, 0.32, 0.13], [0.38, -0.3, 0.32, 0.13],
    [-0.24, -0.5, 0.4, 0.12], [0.24, -0.5, 0.4, 0.12],
    [0, -0.66, 0.36, 0.12],
  ]
  for (const [x, y, z, r] of tufts) {
    const p = new THREE.Mesh(tuftGeo, beardMat)
    p.scale.set(r, r, r * 0.85)
    p.position.set(x, y, z)
    p.rotation.set(rand() * 3, rand() * 3, rand() * 3)
    beard.add(p)
  }
  const tashGeo = T.g(displace(new THREE.CapsuleGeometry(0.06, 0.16, 6, 14), 0.01, 20, seed))
  const tashes = [-1, 1].map((s) => {
    const t = new THREE.Mesh(tashGeo, beardMat)
    t.rotation.z = Math.PI / 2 + s * 0.45
    t.position.copy(onHead(-0.27, s * 0.22, 0.05))
    beard.add(t)
    return t
  })
  head.add(beard)

  const mouth = new THREE.Mesh(T.g(new THREE.SphereGeometry(0.075, 20, 12, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5)), T.m(new THREE.MeshBasicMaterial({ color: lin("#7a2e3b") })))
  mouth.scale.set(1, 0.7, 0.4)
  mouth.position.copy(onHead(-0.42, 0, 0.12))
  head.add(mouth)

  const browMat = T.m(fuzz(style, "#e9e2d6"))
  const browGeo = T.g(new THREE.CapsuleGeometry(0.028, 0.1, 4, 10))
  const brows = [-1, 1].map((s) => {
    const b = new THREE.Mesh(browGeo, browMat)
    b.position.copy(onHead(0.3, s * 0.32, 0.02))
    b.rotation.z = Math.PI / 2
    head.add(b)
    return b
  })

  const eyeHolder = new THREE.Group()
  head.add(eyeHolder)
  let eyes: Eyes = { group: new THREE.Group(), lids: [] }

  const hatHolder = new THREE.Group()
  hatHolder.position.y = HAT_BASE
  head.add(hatHolder)
  let hat: Hat | null = null
  const outfitHolder = new THREE.Group()
  rig.add(outfitHolder)

  const zzz = [0, 1, 2].map(() => {
    const c = document.createElement("canvas")
    c.width = c.height = 64
    const g = c.getContext("2d")!
    g.fillStyle = "#ffffff"
    g.font = "700 52px sans-serif"
    g.textAlign = "center"
    g.textBaseline = "middle"
    g.fillText("z", 32, 34)
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.t(new THREE.CanvasTexture(c)), transparent: true, depthWrite: false }))
    T.m(s.material)
    root.add(s)
    return s
  })

  const spring = { v: 0, x: 0 }
  let blinkAt = 1 + rand() * 3
  let blinkT = -1
  const phase = rand() * 10

  function freeParts() {
    parts.mats.forEach((m) => m.dispose())
    parts.geos.forEach((g) => g.dispose())
    parts.texs.forEach((t) => t.dispose())
    parts = { mats: [], geos: [], texs: [] }
  }

  function applyLook() {
    const ghost = mood === "ghost"
    const tone = typeof look.tone === "number" ? TONES[look.tone] ?? "pink" : look.tone
    coatMat.color.copy(lin(ghost ? GHOST : COATS[(look.outfit | 0) % COATS.length]))
    skinMat.color.copy(lin(ghost ? GHOST : SKIN))
    freeParts()
    eyeHolder.clear()
    eyes = buildEyes(look.eyes | 0, mood, parts, style)
    eyeHolder.add(eyes.group)
    hatHolder.clear()
    hat = buildHat(look.hat | 0, ghost ? "ghost" : tone, style, parts, seed)
    hatHolder.add(hat.group)
    outfitHolder.clear()
    outfitHolder.add(buildOutfit(look.outfit | 0, style, parts))
    hat.bend(Math.min(0.95, hat.curl * (mood === "sad" ? 1.6 : mood === "asleep" ? 1.9 : mood === "ghost" ? 1.4 : 1)))
    const happy = mood === "happy"
    mouth.visible = happy || mood === "flat"
    mouth.scale.set(happy ? 1 : 0.7, happy ? 0.7 : 0.2, 0.4)
    cheeks.forEach((c) => (c.visible = happy || mood === "asleep"))
    brows.forEach((b, i) => {
      const s = i ? 1 : -1
      b.rotation.set(0, 0, Math.PI / 2 + (mood === "sad" ? s * -0.45 : happy ? s * 0.25 : 0))
      b.position.copy(onHead(happy ? 0.33 : mood === "sad" ? 0.28 : 0.3, s * 0.32, 0.02))
    })
    tashes.forEach((t, i) => (t.rotation.z = Math.PI / 2 + (i ? 1 : -1) * (happy ? 0.55 : mood === "sad" ? 0.2 : 0.45)))
    root.traverse((n) => {
      const m = n as THREE.Mesh
      if (!m.material || (n as THREE.Sprite).isSprite || n === shadow || cheeks.includes(m as never)) return
      const mat = m.material as THREE.Material
      mat.transparent = ghost
      mat.opacity = ghost ? 0.55 : 1
      mat.needsUpdate = true
    })
    zzz.forEach((s) => (s.visible = mood === "asleep"))
    head.rotation.x = mood === "sad" ? 0.12 : mood === "asleep" ? 0.2 : 0
  }

  applyLook()

  const tmp = new THREE.Vector3()
  const api: Mind3D & { look: GnomeOptions; mood: MoodName } = {
    group: root,
    get look() {
      return look
    },
    get mood() {
      return mood
    },
    setMood(m: MoodName) {
      if (m !== mood) {
        mood = m
        applyLook()
      }
    },
    setLook(l) {
      Object.assign(look, l)
      applyLook()
    },
    poke(strength = 5) {
      spring.v += strength
    },
    mouth(out?: THREE.Vector3) {
      const v = out ?? tmp
      v.copy(mouth.position)
      return head.localToWorld(v)
    },
    update(t: number, dt: number) {
      dt = Math.min(dt, 0.05)
      spring.v += (-spring.x * 190 - spring.v * 11) * dt
      spring.x += spring.v * dt
      const slow = mood === "asleep" ? 0.5 : 1
      const breathe = Math.sin((t + phase) * 2.2 * slow) * 0.012
      rig.scale.set(1 + spring.x * 0.45 - breathe, 1 - spring.x + breathe, 1 + spring.x * 0.45 - breathe)
      rig.position.y = mood === "ghost" ? 0.3 + Math.sin(t * 1.6 + phase) * 0.1 : Math.max(0, -spring.x) * 0.9
      head.rotation.z = Math.sin(t * 0.9 + phase) * 0.035
      head.rotation.y = Math.sin(t * 0.6 + phase) * 0.06
      hatHolder.rotation.z = Math.sin(t * 1.7 + phase) * 0.05 - spring.x * 0.6
      hatHolder.rotation.x = Math.sin(t * 1.3 + phase) * 0.03
      beard.rotation.x = Math.sin(t * 2.4 + phase) * 0.02 + spring.x * 0.2
      arms[1].rotation.z = 0.42 + (mood === "happy" ? Math.max(0, Math.sin(t * 1.3 + phase)) * Math.sin(t * 9) * 0.35 : 0)
      arms[0].rotation.z = -0.42 - (mood === "sad" ? 0.15 : 0)
      if (hat) hat.tip.children.forEach((c) => { if (c.userData.float) c.position.y = 0.38 + Math.sin(t * 2 + phase) * 0.05 })
      if (mood === "happy" || mood === "flat" || mood === "sad") {
        if (blinkT < 0 && t > blinkAt) blinkT = 0
        if (blinkT >= 0) {
          blinkT += dt
          const k = blinkT < 0.07 ? 1 - blinkT / 0.07 : Math.min(1, (blinkT - 0.07) / 0.08)
          eyes.lids.forEach((l) => (l.scale.y = Math.max(0.08, k)))
          if (blinkT > 0.15) {
            blinkT = -1
            eyes.lids.forEach((l) => (l.scale.y = 1))
            blinkAt = t + 2 + rand() * 3.5
          }
        }
      }
      if (mood === "asleep") {
        zzz.forEach((s, i) => {
          const k = (t * 0.35 + i / 3) % 1
          s.position.set(0.6 + k * 0.5, 1.9 + k * 0.9, 0.4)
          ;(s.material as THREE.SpriteMaterial).opacity = Math.sin(k * Math.PI)
          s.scale.setScalar(0.18 + k * 0.22)
        })
      }
    },
    dispose() {
      freeParts()
      base.mats.forEach((m) => m.dispose())
      base.geos.forEach((g) => g.dispose())
      base.texs.forEach((t) => t.dispose())
      ;(shadow.material as THREE.Material).dispose()
      shadow.geometry.dispose()
    },
  }
  root.userData.mind = api
  return api
}

export const gnomeFigure = (o: { tone: string; eyes: number; hat: number; outfit: number; mood: MoodName; seed?: number }) => createGnome({ ...o, style: "vinyl" })
