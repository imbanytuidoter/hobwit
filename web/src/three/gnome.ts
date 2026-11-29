import * as THREE from "three"
import { HM, type Mind3D, type MoodName } from "./mind3d"
import { PALETTE, TONES } from "@/game/look"
import { D as INK, eyes as eyeShapes } from "@/game/glossyParts"

export type GnomeStyle = "vinyl" | "clay" | "felt"
export type GnomeOptions = { tone: number | string; eyes: number; hat: number; outfit: number; mood?: MoodName; style?: GnomeStyle; shadow?: boolean }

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

const SEG = LOW ? 28 : 48
const SKIN = "#ffc9a3"
const NOSE = "#ff9f8a"
const BEARD = "#fbf6ee"
const BOOT = "#5a3a2e"
const GOLD = "#f2c14e"
const COATS = ["#3f6fd8", "#2f9e6a", "#d4473f", "#7a52cc", "#e08a2e", "#2a8fa3", "#c2477f", "#556070", "#8a6a3a", "#3b3f8f", "#e3b23c"]
const GHOST = "#e6def2"

const lin = (hex: string) => new THREE.Color(hex).convertSRGBToLinear()

function makeMaterial(style: GnomeStyle, hex: string, extra: Partial<THREE.MeshPhysicalMaterialParameters> = {}) {
  const base: THREE.MeshPhysicalMaterialParameters = { color: lin(hex), metalness: 0 }
  if (style === "vinyl") Object.assign(base, { roughness: 0.34, clearcoat: LOW ? 0 : 1, clearcoatRoughness: 0.16 })
  else if (style === "clay") Object.assign(base, { roughness: 0.78, clearcoat: 0 })
  else Object.assign(base, { roughness: 0.92, sheen: LOW ? 0 : 1, sheenRoughness: 0.55, sheenColor: new THREE.Color(1, 1, 1) })
  return new THREE.MeshPhysicalMaterial(Object.assign(base, extra))
}

function toneName(t: number | string): string {
  return typeof t === "number" ? TONES[t] ?? "pink" : t
}

function drawFace(look: GnomeOptions, mood: MoodName, blink: boolean) {
  const c = document.createElement("canvas")
  c.width = 512
  c.height = 384
  const g = c.getContext("2d")!
  g.translate(256, 236)
  g.scale(2.9, 2.9)
  g.translate(-100, -112)
  const awake = mood === "happy" || mood === "flat" || mood === "sad"
  const stroke = (d: string, w = 4, color = INK) => {
    g.strokeStyle = color
    g.lineWidth = w
    g.lineCap = "round"
    g.lineJoin = "round"
    g.stroke(new Path2D(d))
  }
  const blob = (x: number, y: number, rx: number, ry: number, fill: string) => {
    g.fillStyle = fill
    g.beginPath()
    g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
    g.fill()
  }
  if (mood === "happy" || mood === "asleep") {
    blob(54, 134, 13, 8, "rgba(255,92,120,0.38)")
    blob(146, 134, 13, 8, "rgba(255,92,120,0.38)")
  }
  if (awake && blink) {
    stroke("M64 112 Q 76 118 88 112")
    stroke("M112 112 Q 124 118 136 112")
  } else if (awake) {
    const n = look.eyes | 0
    if (n > 0) {
      for (const z of eyeShapes(n)) {
        const p = new Path2D(z.d)
        if (z.f && z.f !== "none") {
          g.fillStyle = z.f
          g.fill(p)
        }
        if (z.s && z.s !== "none" && z.w) {
          g.strokeStyle = z.s
          g.lineWidth = z.w
          g.lineCap = "round"
          g.lineJoin = "round"
          g.stroke(p)
        }
      }
    } else {
      blob(76, 112, 12, 14, INK)
      blob(124, 112, 12, 14, INK)
      blob(80, 106, 4.5, 4.5, "#fff")
      blob(128, 106, 4.5, 4.5, "#fff")
    }
  } else if (mood === "asleep") {
    stroke("M64 112 Q 76 121 88 112")
    stroke("M112 112 Q 124 121 136 112")
  } else {
    g.setLineDash([4, 4])
    stroke("M65 112 a 11 12 0 1 0 22 0 a 11 12 0 1 0 -22 0", 3, "#8E7FA8")
    stroke("M113 112 a 11 12 0 1 0 22 0 a 11 12 0 1 0 -22 0", 3, "#8E7FA8")
    g.setLineDash([])
  }
  if (mood === "happy") {
    stroke("M62 92 Q 76 84 90 90", 5, "#d9d2c6")
    stroke("M110 90 Q 124 84 138 92", 5, "#d9d2c6")
  } else if (mood === "sad") {
    stroke("M62 88 Q 76 92 90 98", 5, "#d9d2c6")
    stroke("M110 98 Q 124 92 138 88", 5, "#d9d2c6")
  } else if (mood === "flat") {
    stroke("M63 93 L 89 93", 5, "#d9d2c6")
    stroke("M111 93 L 137 93", 5, "#d9d2c6")
  }
  const t = new THREE.CanvasTexture(c)
  t.encoding = THREE.sRGBEncoding
  t.anisotropy = 4
  return t
}

function stripeTexture(a: string, b: string) {
  const c = document.createElement("canvas")
  c.width = 64
  c.height = 256
  const g = c.getContext("2d")!
  for (let i = 0; i < 8; i++) {
    g.fillStyle = i % 2 ? b : a
    g.fillRect(0, i * 32, 64, 32)
  }
  const t = new THREE.CanvasTexture(c)
  t.encoding = THREE.sRGBEncoding
  t.wrapS = t.wrapT = THREE.RepeatWrapping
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

const HEAD_Y = 1.2
const HEAD_R = 0.42
const HAT_BASE = HEAD_Y + 0.25

function hatGeometry(height: number, radius: number) {
  const pts: THREE.Vector2[] = []
  const N = 18
  for (let i = 0; i <= N; i++) {
    const k = i / N
    pts.push(new THREE.Vector2(Math.max(0.001, radius * Math.pow(1 - k, 0.85)), k * height))
  }
  return new THREE.LatheGeometry(pts, SEG)
}

function bendGeometry(geo: THREE.BufferGeometry, height: number, bend: number) {
  const pos = geo.attributes.position as THREE.BufferAttribute
  const base = Float32Array.from(pos.array as ArrayLike<number>)
  return (amount: number) => {
    for (let i = 0; i < pos.count; i++) {
      const y = base[i * 3 + 1]
      const k = Math.max(0, y / height)
      const off = bend * amount * k * k
      pos.setXYZ(i, base[i * 3] + off, y - Math.abs(off) * 0.35 * k, base[i * 3 + 2])
    }
    pos.needsUpdate = true
    geo.computeVertexNormals()
  }
}

type HatParts = { group: THREE.Group; bend: (amount: number) => void; tip: THREE.Object3D }

function buildHat(n: number, tone: string, style: GnomeStyle, mats: THREE.Material[]): HatParts {
  const pal = PALETTE[tone as keyof typeof PALETTE] ?? PALETTE.pink
  const group = new THREE.Group()
  const track = <M extends THREE.Material>(m: M) => {
    mats.push(m)
    return m
  }
  const mushroom = n === 9
  const height = n === 8 ? 1.25 : n === 1 ? 1.0 : 0.95
  const radius = 0.47
  const geo = mushroom ? new THREE.SphereGeometry(0.62, SEG, 20, 0, Math.PI * 2, 0, Math.PI * 0.5) : hatGeometry(height, radius)
  const color = mushroom ? "#e2483f" : pal[1]
  const hatMat = track(makeMaterial(style, color, n === 6 ? { map: stripeTexture(pal[1], "#ffffff") } : {}))
  const cone = new THREE.Mesh(geo, hatMat)
  if (mushroom) {
    cone.scale.set(0.9, 0.78, 0.9)
    cone.position.y = 0.06
  }
  group.add(cone)
  const bendAmount = n === 1 ? 0.75 : n === 8 ? 0.3 : 0.42
  const bend = mushroom ? () => {} : bendGeometry(geo, height, bendAmount)
  bend(1)
  const brim = new THREE.Mesh(new THREE.TorusGeometry(radius - 0.01, 0.07, 12, SEG), track(makeMaterial(style, mushroom ? "#fff4e6" : pal[2])))
  brim.rotation.x = Math.PI / 2
  brim.position.y = mushroom ? 0.05 : 0.02
  group.add(brim)
  const tip = new THREE.Group()
  tip.position.set(bendAmount * 1, height - bendAmount * 0.35, 0)
  if (!mushroom) group.add(tip)
  const gold = track(makeMaterial(style, GOLD, style === "vinyl" ? { metalness: 0.55, roughness: 0.25 } : {}))
  const white = track(makeMaterial(style, "#ffffff"))
  if (n === 2) tip.add(new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 14), white))
  if (n === 4) {
    const star = new THREE.Mesh(new THREE.ExtrudeGeometry(starShape(0.17, 0.075), { depth: 0.06, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 }), gold)
    star.position.z = -0.03
    tip.add(star)
  }
  if (n === 7) {
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.7), gold)
    bell.rotation.x = Math.PI
    bell.position.y = -0.04
    tip.add(bell)
  }
  if (n === 3) {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 8), gold)
      spike.position.set(Math.sin(a) * (radius + 0.02), 0.12, Math.cos(a) * (radius + 0.02))
      group.add(spike)
    }
    const band = new THREE.Mesh(new THREE.CylinderGeometry(radius + 0.03, radius + 0.04, 0.09, SEG, 1, true), gold)
    band.position.y = 0.05
    group.add(band)
  }
  if (n === 5) {
    const petals = ["#ff85b5", "#ffd84d", "#7fe0ae", "#7fb8ff", "#ffffff"]
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), track(makeMaterial(style, petals[i % petals.length])))
      f.position.set(Math.sin(a) * (radius + 0.04), 0.07, Math.cos(a) * (radius + 0.04))
      group.add(f)
    }
  }
  if (n === 8) {
    for (const [k, a] of [[0.22, 0], [0.42, 0.9], [0.6, -0.7], [0.32, -1.6], [0.5, 1.9]] as const) {
      const r = radius * Math.pow(1 - k, 0.85) + 0.012
      const s = new THREE.Mesh(new THREE.ExtrudeGeometry(starShape(0.055, 0.024), { depth: 0.015, bevelEnabled: false }), gold)
      s.position.set(Math.sin(a) * r + bendAmount * k * k, k * height - bendAmount * 0.35 * k * k * k, Math.cos(a) * r)
      s.rotation.y = a
      group.add(s)
    }
  }
  if (n === 9) {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.4
      const up = i % 2 ? 0.28 : 0.42
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 8), white)
      dot.position.set(Math.sin(a) * 0.62 * Math.cos(up) , 0.62 * Math.sin(up) * 0.85, Math.cos(a) * 0.62 * Math.cos(up))
      dot.scale.set(1, 0.5, 1)
      dot.lookAt(dot.position.clone().multiplyScalar(2))
      group.add(dot)
    }
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), white)
    top.position.y = 0.53
    top.scale.y = 0.5
    group.add(top)
  }
  if (n === 10) {
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.035, 10, 40), gold)
    halo.rotation.x = Math.PI / 2
    halo.position.y = 0.32
    halo.userData.float = true
    tip.add(halo)
  }
  return { group, bend, tip }
}

function buildOutfit(n: number, style: GnomeStyle, mats: THREE.Material[], coatColor: string) {
  const g = new THREE.Group()
  const track = <M extends THREE.Material>(m: M) => {
    mats.push(m)
    return m
  }
  const gold = track(makeMaterial(style, GOLD, style === "vinyl" ? { metalness: 0.55, roughness: 0.25 } : {}))
  if (n === 1) {
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.09, 12, SEG), track(makeMaterial(style, "#ff6b5e")))
    scarf.rotation.x = Math.PI / 2
    scarf.position.y = 0.86
    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.28, 6, 12), scarf.material as THREE.Material)
    tail.position.set(0.26, 0.66, 0.36)
    tail.rotation.z = 0.25
    g.add(scarf, tail)
  }
  if (n === 2) {
    const bowMat = track(makeMaterial(style, "#e2508e"))
    for (const s of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.18, 12), bowMat)
      wing.rotation.z = (s * Math.PI) / 2
      wing.position.set(s * 0.1, 0.84, 0.44)
      g.add(wing)
    }
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), bowMat)
    knot.position.set(0, 0.84, 0.46)
    g.add(knot)
  }
  if (n === 4 || n === 5) {
    const apron = new THREE.Mesh(new THREE.SphereGeometry(0.635, SEG, 16, Math.PI * 0.5 - 0.65, 1.3, Math.PI * 0.48, Math.PI * 0.4), track(makeMaterial(style, n === 4 ? "#f2e6cf" : "#6b4a3a")))
    apron.position.y = 0.42
    g.add(apron)
  }
  if (n === 6) {
    for (let i = 0; i < 11; i++) {
      const a = Math.PI * 0.18 + (i / 10) * Math.PI * 0.64
      const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), track(makeMaterial(style, "#fffaf0", { clearcoat: 1 })))
      pearl.position.set(Math.cos(a) * 0.4, 0.84 - Math.sin(a) * 0.04, Math.sin(a) * 0.4)
      g.add(pearl)
    }
  }
  if (n === 7) {
    const medal = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 24), gold)
    medal.rotation.x = Math.PI / 2
    medal.position.set(0.22, 0.62, 0.55)
    g.add(medal)
  }
  if (n === 8) {
    const knit = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.06, 10, SEG), track(makeMaterial(style, "#ffffff")))
    knit.rotation.x = Math.PI / 2
    knit.position.y = 0.88
    g.add(knit)
  }
  if (n === 9) {
    const tie = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.32, 4), track(makeMaterial(style, "#2b2d42")))
    tie.rotation.z = Math.PI
    tie.position.set(0, 0.62, 0.56)
    g.add(tie)
  }
  if (n === 10) {
    const colors = ["#ff85b5", "#ffd84d", "#7fe0ae", "#7fb8ff"]
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), track(makeMaterial(style, colors[i % 4])))
      f.position.set(Math.sin(a) * 0.42, 0.86, Math.cos(a) * 0.42)
      g.add(f)
    }
  }
  if (n === 3) {
    const lantern = new THREE.Group()
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.17, 12), track(new THREE.MeshPhysicalMaterial({ color: lin("#ffd76a"), emissive: lin("#ffb627"), emissiveIntensity: 0.9, roughness: 0.2 })))
    const capTop = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.08, 12), track(makeMaterial(style, "#2b2d42")))
    capTop.position.y = 0.12
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 6, 16), capTop.material as THREE.Material)
    ring.position.y = 0.19
    lantern.add(glass, capTop, ring)
    lantern.position.set(0.68, 0.38, 0.18)
    g.add(lantern)
  }
  if (coatColor) g.userData.coat = coatColor
  return g
}

export function createGnome(options: GnomeOptions): Mind3D {
  const look: GnomeOptions = { style: "vinyl", ...options }
  let mood: MoodName = options.mood ?? "happy"
  const style = look.style ?? "vinyl"
  const root = new THREE.Group()
  const rig = new THREE.Group()
  rig.scale.setScalar(1)
  const body = new THREE.Group()
  body.scale.setScalar(1.15)
  root.add(body)
  body.add(rig)
  const shadow = HM.contactShadow(1.1)
  if (look.shadow !== false) root.add(shadow)

  const mats: THREE.Material[] = []
  const track = <M extends THREE.Material>(m: M) => {
    mats.push(m)
    return m
  }
  const geos: THREE.BufferGeometry[] = []
  const geo = <G extends THREE.BufferGeometry>(g: G) => {
    geos.push(g)
    return g
  }

  const coatProfile = [
    [0.0, 0.12], [0.44, 0.12], [0.58, 0.2], [0.64, 0.34], [0.62, 0.52], [0.55, 0.72], [0.46, 0.88], [0.34, 0.98], [0.0, 1.0],
  ].map(([r, y]) => new THREE.Vector2(r, y))
  const coatMat = track(makeMaterial(style, COATS[0]))
  const coat = new THREE.Mesh(geo(new THREE.LatheGeometry(new THREE.SplineCurve(coatProfile).getPoints(28), SEG)), coatMat)
  coat.scale.z = 0.9
  rig.add(coat)

  const beltMat = track(makeMaterial(style, "#3b2a24"))
  const belt = new THREE.Mesh(geo(new THREE.TorusGeometry(0.625, 0.045, 10, SEG)), beltMat)
  belt.rotation.x = Math.PI / 2
  belt.position.y = 0.4
  belt.scale.y = 0.9
  const buckle = new THREE.Mesh(geo(new THREE.BoxGeometry(0.16, 0.12, 0.04)), track(makeMaterial(style, GOLD, style === "vinyl" ? { metalness: 0.55, roughness: 0.25 } : {})))
  buckle.position.set(0, 0.4, 0.58)
  rig.add(belt, buckle)

  const bootMat = track(makeMaterial(style, BOOT))
  const ball = geo(new THREE.SphereGeometry(1, 20, 14))
  for (const s of [-1, 1]) {
    const boot = new THREE.Mesh(ball, bootMat)
    boot.scale.set(0.18, 0.11, 0.24)
    boot.position.set(s * 0.25, 0.1, 0.16)
    rig.add(boot)
  }

  const skinMat = track(makeMaterial(style, SKIN))
  const arms = [-1, 1].map((s) => {
    const arm = new THREE.Group()
    const sleeve = new THREE.Mesh(geo(new THREE.CapsuleGeometry(0.11, 0.26, 6, 14)), coatMat)
    sleeve.position.y = -0.17
    const mitt = new THREE.Mesh(ball, skinMat)
    mitt.scale.setScalar(0.1)
    mitt.position.y = -0.38
    arm.add(sleeve, mitt)
    arm.position.set(s * 0.56, 0.78, 0.04)
    arm.rotation.z = s * 0.45
    rig.add(arm)
    return arm
  })

  const head = new THREE.Group()
  head.position.y = HEAD_Y
  rig.add(head)
  const skull = new THREE.Mesh(geo(new THREE.SphereGeometry(HEAD_R, SEG, 24)), skinMat)
  head.add(skull)
  const faceMat = track(new THREE.MeshPhysicalMaterial({ transparent: true, depthWrite: false, roughness: style === "vinyl" ? 0.3 : 0.8, polygonOffset: true, polygonOffsetFactor: -2 }))
  const face = new THREE.Mesh(geo(new THREE.SphereGeometry(HEAD_R * 1.004, SEG, 24, Math.PI * 0.5 - 0.95, 1.9, 0.62, 1.05)), faceMat)
  face.renderOrder = 2
  head.add(face)
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(ball, skinMat)
    ear.scale.set(0.07, 0.11, 0.07)
    ear.position.set(s * HEAD_R * 0.98, -0.02, 0)
    head.add(ear)
  }
  const nose = new THREE.Mesh(ball, track(makeMaterial(style, NOSE)))
  nose.scale.setScalar(0.135)
  nose.position.set(0, -0.06, HEAD_R + 0.04)
  head.add(nose)

  const beardMat = track(makeMaterial(style, BEARD, { roughness: style === "vinyl" ? 0.45 : 0.95 }))
  const beard = new THREE.Group()
  const beardProfile = [
    [0.0, 0.0], [0.16, 0.02], [0.3, 0.1], [0.38, 0.24], [0.4, 0.38], [0.36, 0.5], [0.24, 0.6], [0.0, 0.64],
  ].map(([r, y]) => new THREE.Vector2(r, y))
  const beardBody = new THREE.Mesh(geo(new THREE.LatheGeometry(new THREE.SplineCurve(beardProfile).getPoints(24), SEG)), beardMat)
  beardBody.rotation.x = Math.PI
  beardBody.scale.set(1.08, 1.05, 0.72)
  beardBody.position.set(0, -0.04, 0.34)
  beard.add(beardBody)
  const puffs: [number, number, number, number][] = [
    [-0.37, -0.1, 0.24, 0.13], [0.37, -0.1, 0.24, 0.13],
    [-0.33, -0.3, 0.38, 0.12], [0.33, -0.3, 0.38, 0.12],
    [-0.2, -0.48, 0.44, 0.12], [0.2, -0.48, 0.44, 0.12],
    [0, -0.62, 0.42, 0.115],
  ]
  for (const [x, y, z, r] of puffs) {
    const p = new THREE.Mesh(ball, beardMat)
    p.scale.set(r, r, r * 0.85)
    p.position.set(x, y, z)
    beard.add(p)
  }
  for (const s of [-1, 1]) {
    const tash = new THREE.Mesh(ball, beardMat)
    tash.scale.set(0.16, 0.07, 0.09)
    tash.position.set(s * 0.13, -0.15, HEAD_R + 0.02)
    tash.rotation.z = s * -0.35
    beard.add(tash)
  }
  head.add(beard)

  const hatHolder = new THREE.Group()
  hatHolder.position.y = HAT_BASE - HEAD_Y
  head.add(hatHolder)
  let hat: HatParts | null = null
  const outfitHolder = new THREE.Group()
  rig.add(outfitHolder)

  const zzz = [0, 1, 2].map(() => {
    const c = document.createElement("canvas")
    c.width = 64
    c.height = 64
    const g = c.getContext("2d")!
    g.fillStyle = "#ffffff"
    g.font = "700 52px sans-serif"
    g.textAlign = "center"
    g.textBaseline = "middle"
    g.fillText("z", 32, 34)
    const tex = new THREE.CanvasTexture(c)
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }))
    root.add(s)
    return s
  })

  let textures: THREE.Texture[] = []
  let partMats: THREE.Material[] = []
  const spring = { v: 0, x: 0 }
  let blinkAt = 1 + Math.random() * 3
  let blinking = false
  const phase = Math.random() * 10

  function clearGroup(o: THREE.Group) {
    o.traverse((n) => {
      const m = n as THREE.Mesh
      if (m.geometry && m.geometry !== ball) m.geometry.dispose()
    })
    o.clear()
  }

  function applyLook() {
    const ghost = mood === "ghost"
    const tone = toneName(look.tone)
    coatMat.color.copy(lin(ghost ? GHOST : COATS[(look.outfit | 0) % COATS.length]))
    skinMat.color.copy(lin(ghost ? GHOST : SKIN))
    textures.forEach((t) => t.dispose())
    textures = [drawFace(look, mood, false), drawFace(look, mood, true)]
    faceMat.map = textures[0]
    faceMat.needsUpdate = true
    partMats.forEach((m) => {
      const mm = m as THREE.MeshPhysicalMaterial
      mm.map?.dispose()
      m.dispose()
    })
    partMats = []
    clearGroup(hatHolder)
    hat = buildHat(look.hat | 0, ghost ? "ghost" : tone, style, partMats)
    hatHolder.add(hat.group)
    clearGroup(outfitHolder)
    outfitHolder.add(buildOutfit(look.outfit | 0, style, partMats, COATS[(look.outfit | 0) % COATS.length]))
    hat.bend(mood === "sad" ? 1.3 : mood === "asleep" ? 1.45 : mood === "ghost" ? 1.2 : 1)
    root.traverse((n) => {
      const m = n as THREE.Mesh
      if (!m.material || (n as THREE.Sprite).isSprite || n === shadow || n === face) return
      const mat = m.material as THREE.Material
      mat.transparent = ghost
      mat.opacity = ghost ? 0.55 : 1
      mat.needsUpdate = true
    })
    zzz.forEach((s) => (s.visible = mood === "asleep"))
    head.rotation.x = mood === "sad" ? 0.12 : mood === "asleep" ? 0.22 : 0
  }

  applyLook()

  const mouthLocal = new THREE.Vector3()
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
      const v = out ?? mouthLocal
      v.set(0, HEAD_Y - 0.22, HEAD_R + 0.14)
      return rig.localToWorld(v)
    },
    update(t: number, dt: number) {
      dt = Math.min(dt, 0.05)
      spring.v += (-spring.x * 190 - spring.v * 11) * dt
      spring.x += spring.v * dt
      const slow = mood === "asleep" ? 0.5 : 1
      const breathe = Math.sin((t + phase) * 2.2 * slow) * 0.012
      rig.scale.set(1 + spring.x * 0.45 - breathe, 1 - spring.x + breathe, 1 + spring.x * 0.45 - breathe)
      rig.position.y = mood === "ghost" ? 0.3 + Math.sin(t * 1.6 + phase) * 0.1 : Math.max(0, -spring.x) * 0.9
      hatHolder.rotation.z = Math.sin(t * 1.7 + phase) * 0.05 - spring.x * 0.5
      hatHolder.rotation.x = Math.sin(t * 1.3 + phase) * 0.03
      beard.rotation.x = Math.sin(t * 2.4 + phase) * 0.02 + spring.x * 0.2
      arms[1].rotation.z = 0.45 + (mood === "happy" ? Math.max(0, Math.sin(t * 1.3 + phase)) * Math.sin(t * 9) * 0.35 : 0)
      arms[0].rotation.z = -0.45 - (mood === "sad" ? 0.15 : 0)
      if (hat) hat.tip.children.forEach((c) => { if (c.userData.float) c.position.y = 0.32 + Math.sin(t * 2 + phase) * 0.05 })
      if (mood === "happy" || mood === "flat" || mood === "sad") {
        if (!blinking && t > blinkAt && dt < 0.05) {
          blinking = true
          faceMat.map = textures[1]
          blinkAt = t + 0.13
        } else if (blinking && t > blinkAt) {
          blinking = false
          faceMat.map = textures[0]
          blinkAt = t + 2 + Math.random() * 3.5
        }
      }
      if (mood === "asleep") {
        zzz.forEach((s, i) => {
          const k = (t * 0.35 + i / 3) % 1
          s.position.set(0.55 + k * 0.5, HEAD_Y + 0.5 + k * 0.9, 0.4)
          ;(s.material as THREE.SpriteMaterial).opacity = Math.sin(k * Math.PI)
          s.scale.setScalar(0.18 + k * 0.22)
        })
      }
    },
    dispose() {
      textures.forEach((t) => t.dispose())
      partMats.forEach((m) => m.dispose())
      mats.forEach((m) => {
        ;(m as THREE.MeshPhysicalMaterial).map?.dispose()
        m.dispose()
      })
      zzz.forEach((s) => {
        s.material.map?.dispose()
        s.material.dispose()
      })
      clearGroup(hatHolder)
      clearGroup(outfitHolder)
      geos.forEach((g) => g.dispose())
      ;(shadow.material as THREE.Material).dispose()
      shadow.geometry.dispose()
    },
  }
  root.userData.mind = api
  return api
}

export const gnomeFigure = (o: { tone: string; eyes: number; hat: number; outfit: number; mood: MoodName }) => createGnome({ ...o, style: "vinyl" })
