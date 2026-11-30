import * as THREE from "three"
import { HM, type Stage } from "./mind3d"

export type SceneKind = "studio" | "tavern" | "toybox"

export type SceneKit = {
  kind: SceneKind
  saleTag: [number, number, number, number]
  background: string
  curve: number
  pedestal(i: number, name: string): THREE.Group
  layout(xs: number[]): void
  update(t: number): void
  dispose(): void
}

const lin = (hex: string) => new THREE.Color(hex).convertSRGBToLinear()

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat = false) {
  const c = document.createElement("canvas")
  c.width = w
  c.height = h
  draw(c.getContext("2d")!)
  const t = new THREE.CanvasTexture(c)
  t.encoding = THREE.sRGBEncoding
  t.anisotropy = 4
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

function woodTexture(base: string, dark: string, seed: number) {
  return canvasTexture(512, 128, (g) => {
    g.fillStyle = base
    g.fillRect(0, 0, 512, 128)
    for (let i = 0; i < 46; i++) {
      const y = ((i * 37 + seed * 13) % 128) + Math.sin(i) * 3
      g.strokeStyle = dark
      g.globalAlpha = 0.12 + ((i * 7) % 10) / 60
      g.lineWidth = 1 + ((i * 3) % 3)
      g.beginPath()
      g.moveTo(0, y)
      for (let x = 0; x <= 512; x += 32) g.lineTo(x, y + Math.sin(x / 60 + i) * 2.5)
      g.stroke()
    }
    g.globalAlpha = 0.25
    for (let k = 0; k < 3; k++) {
      const x = (seed * 97 + k * 171) % 512
      g.fillStyle = dark
      g.beginPath()
      g.ellipse(x, 40 + k * 30, 9, 4, 0, 0, Math.PI * 2)
      g.fill()
    }
    g.globalAlpha = 1
  }, true)
}

const PLAQUE_FONT = "Tanker, Impact, sans-serif"

function fitFont(g: CanvasRenderingContext2D, text: string, size: number, maxWidth: number, family: string) {
  let s = size
  g.font = `400 ${s}px ${family}`
  while (s > 12 && g.measureText(text).width > maxWidth) {
    s -= 4
    g.font = `400 ${s}px ${family}`
  }
  return s
}

function screw(g: CanvasRenderingContext2D, x: number, y: number, r: number, turn: number) {
  const head = g.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r)
  head.addColorStop(0, "#fff1b8")
  head.addColorStop(0.55, "#c9962e")
  head.addColorStop(1, "#6e4a12")
  g.fillStyle = head
  g.beginPath()
  g.arc(x, y, r, 0, Math.PI * 2)
  g.fill()
  g.strokeStyle = "rgba(40,22,4,0.85)"
  g.lineWidth = r * 0.28
  g.beginPath()
  g.moveTo(x - Math.cos(turn) * r * 0.7, y - Math.sin(turn) * r * 0.7)
  g.lineTo(x + Math.cos(turn) * r * 0.7, y + Math.sin(turn) * r * 0.7)
  g.stroke()
}

export function drawPlaque(g: CanvasRenderingContext2D, w: number, h: number, name: string, sub?: string) {
  const enamel = g.createLinearGradient(0, 0, 0, h)
  enamel.addColorStop(0, "#2e1a0d")
  enamel.addColorStop(1, "#160b05")
  g.fillStyle = enamel
  g.fillRect(0, 0, w, h)
  const glow = g.createRadialGradient(w / 2, h * 0.2, 0, w / 2, h * 0.2, w * 0.55)
  glow.addColorStop(0, "rgba(255,200,120,0.14)")
  glow.addColorStop(1, "rgba(255,200,120,0)")
  g.fillStyle = glow
  g.fillRect(0, 0, w, h)
  const inset = h * 0.09
  g.strokeStyle = "#c9962e"
  g.lineWidth = h * 0.022
  g.beginPath()
  g.roundRect(inset, inset, w - inset * 2, h - inset * 2, h * 0.12)
  g.stroke()
  const r = h * 0.085
  screw(g, inset * 2.6, h / 2, r, 0.6)
  screw(g, w - inset * 2.6, h / 2, r, 2.1)
  const label = name.toUpperCase().slice(0, 12)
  const maxText = w - inset * 7.5
  const nameY = sub ? h * 0.44 : h * 0.52
  const size = fitFont(g, label, sub ? h * 0.46 : h * 0.74, maxText, PLAQUE_FONT)
  g.textAlign = "center"
  g.textBaseline = "alphabetic"
  const baseline = nameY + size * 0.36
  g.fillStyle = "rgba(0,0,0,0.75)"
  g.fillText(label, w / 2, baseline + h * 0.025)
  const gold = g.createLinearGradient(0, baseline - size * 0.8, 0, baseline)
  gold.addColorStop(0, "#fff6cc")
  gold.addColorStop(0.5, "#ffd264")
  gold.addColorStop(1, "#b77d1e")
  g.fillStyle = gold
  g.fillText(label, w / 2, baseline)
  const dot = (x: number) => {
    g.save()
    g.translate(x, nameY)
    g.rotate(Math.PI / 4)
    g.fillStyle = "#c9962e"
    g.fillRect(-h * 0.03, -h * 0.03, h * 0.06, h * 0.06)
    g.restore()
  }
  const textW = g.measureText(label).width
  dot(w / 2 - textW / 2 - h * 0.12)
  dot(w / 2 + textW / 2 + h * 0.12)
  if (sub) {
    g.font = `600 ${Math.round(h * 0.15)}px 'JetBrains Mono', ui-monospace, monospace`
    g.fillStyle = "#e9c98a"
    g.fillText(sub, w / 2, h * 0.8)
  }
}

export function plaqueTexture(name: string, sub?: string, w = 1024, h = 256) {
  const t = canvasTexture(w, h, (g) => drawPlaque(g, w, h, name, sub))
  t.anisotropy = 8
  const redraw = () => {
    const c = t.image as HTMLCanvasElement
    drawPlaque(c.getContext("2d")!, w, h, name, sub)
    t.needsUpdate = true
  }
  document.fonts?.load(`400 64px ${PLAQUE_FONT}`).then(redraw, () => undefined)
  return t
}

function roundedRect(w: number, h: number, r: number) {
  const s = new THREE.Shape()
  s.moveTo(-w / 2 + r, -h / 2)
  s.lineTo(w / 2 - r, -h / 2)
  s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r)
  s.lineTo(w / 2, h / 2 - r)
  s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2)
  s.lineTo(-w / 2 + r, h / 2)
  s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r)
  s.lineTo(-w / 2, -h / 2 + r)
  s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2)
  return s
}

const PLAQUE_W = 0.9
const PLAQUE_H = 0.24
const PLAQUE_DEPTH = 0.018
const PLAQUE_BEVEL = 0.012
const PLAQUE_RIM = 0.026

function softSprite(color: string) {
  return canvasTexture(64, 64, (g) => {
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32)
    grad.addColorStop(0, color)
    grad.addColorStop(0.4, color)
    grad.addColorStop(1, "rgba(0,0,0,0)")
    g.fillStyle = grad
    g.fillRect(0, 0, 64, 64)
  })
}

type Disposer = { mats: THREE.Material[]; geos: THREE.BufferGeometry[]; texs: THREE.Texture[]; objs: THREE.Object3D[] }

function tracker() {
  const d: Disposer = { mats: [], geos: [], texs: [], objs: [] }
  return {
    d,
    m<M extends THREE.Material>(x: M) {
      d.mats.push(x)
      return x
    },
    g<G extends THREE.BufferGeometry>(x: G) {
      d.geos.push(x)
      return x
    },
    t<X extends THREE.Texture>(x: X) {
      d.texs.push(x)
      return x
    },
    free() {
      d.objs.forEach((o) => o.parent?.remove(o))
      d.mats.forEach((m) => m.dispose())
      d.geos.forEach((g) => g.dispose())
      d.texs.forEach((t) => t.dispose())
    },
  }
}

function plaque(T: ReturnType<typeof tracker>, name: string) {
  const g = new THREE.Group()
  const plate = new THREE.ExtrudeGeometry(roundedRect(PLAQUE_W, PLAQUE_H, 0.05), { depth: PLAQUE_DEPTH, bevelEnabled: true, bevelThickness: PLAQUE_BEVEL, bevelSize: PLAQUE_BEVEL, bevelSegments: 3, curveSegments: 8 })
  const brass = new THREE.Mesh(T.g(plate), T.m(new THREE.MeshPhysicalMaterial({ color: new THREE.Color("#d9a441").convertSRGBToLinear(), metalness: 1, roughness: 0.3, clearcoat: 0.5, emissive: new THREE.Color("#3a2405").convertSRGBToLinear(), emissiveIntensity: 0.6 })))
  const tex = T.t(plaqueTexture(name))
  const face = new THREE.Mesh(T.g(new THREE.PlaneGeometry(PLAQUE_W - PLAQUE_RIM * 2, PLAQUE_H - PLAQUE_RIM * 2)), T.m(new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.6, roughness: 0.45, metalness: 0.2 })))
  face.position.z = PLAQUE_DEPTH + PLAQUE_BEVEL + 0.001
  g.add(brass, face)
  g.rotation.x = -0.12
  return g
}

function studio(stage: Stage): SceneKit {
  const T = tracker()
  const rim = new THREE.DirectionalLight(lin("#c8f751"), 0.55)
  rim.position.set(3, 5, -6)
  const fill = new THREE.DirectionalLight(lin("#b9a8ff"), 0.25)
  fill.position.set(6, 2, 5)
  stage.scene.add(rim, fill)
  T.d.objs.push(rim, fill)
  const colors = ["#c8f751", "#ffffff"]
  return {
    kind: "studio",
    saleTag: [0, -0.75, 1.02, 1],
    background: "var(--hero)",
    curve: 1,
    pedestal(i, name) {
      const g = new THREE.Group()
      const h = 1.5
      const body = HM.mesh(T.g(new THREE.CylinderGeometry(0.98, 1.04, h, 48)), T.m(HM.vinyl(colors[i % 2])), 0, -h / 2, 0)
      const ring = HM.mesh(T.g(new THREE.TorusGeometry(0.98, 0.035, 8, 48)), T.m(HM.vinyl("#ffffff")), 0, -0.005, 0)
      ring.rotation.x = Math.PI / 2
      const p = plaque(T, name)
      p.position.set(0, -0.32, 1.03)
      g.add(body, ring, p)
      return g
    },
    layout() {},
    update() {},
    dispose: T.free,
  }
}

function tavern(stage: Stage): SceneKit {
  const T = tracker()
  stage.hemi.intensity = 0.18
  stage.hemi.color = lin("#ffd9a8")
  stage.hemi.groundColor = lin("#2a1508")
  stage.key.intensity = 0.42
  stage.key.color = lin("#ffe2b8")
  const warm = new THREE.PointLight(lin("#ffb35c"), 1.4, 14, 1.6)
  warm.position.set(0, 4.2, 2.2)
  const rim = new THREE.DirectionalLight(lin("#ff9a4a"), 0.7)
  rim.position.set(-4, 4, -5)
  const cool = new THREE.DirectionalLight(lin("#8fa8ff"), 0.18)
  cool.position.set(5, 2, 6)
  stage.scene.add(warm, rim, cool)
  T.d.objs.push(warm, rim, cool)

  const wallTex = T.t(canvasTexture(1024, 512, (g) => {
    for (let i = 0; i < 16; i++) {
      const shade = 34 + ((i * 7) % 5) * 4
      g.fillStyle = `rgb(${shade + 26},${shade + 10},${shade - 6})`
      g.fillRect(i * 64, 0, 64, 512)
      g.fillStyle = "rgba(0,0,0,0.35)"
      g.fillRect(i * 64, 0, 3, 512)
      for (let k = 0; k < 9; k++) {
        g.strokeStyle = "rgba(0,0,0,0.12)"
        g.beginPath()
        const x = i * 64 + 8 + ((k * 13 + i * 5) % 50)
        g.moveTo(x, 0)
        for (let y = 0; y <= 512; y += 32) g.lineTo(x + Math.sin(y / 70 + k) * 2, y)
        g.stroke()
      }
    }
    const v = g.createRadialGradient(512, 200, 40, 512, 260, 620)
    v.addColorStop(0, "rgba(255,170,80,0.22)")
    v.addColorStop(1, "rgba(0,0,0,0.55)")
    g.fillStyle = v
    g.fillRect(0, 0, 1024, 512)
  }))
  const wall = new THREE.Mesh(T.g(new THREE.PlaneGeometry(40, 16)), T.m(new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.9 })))
  wall.position.set(0, 3, -3.2)
  stage.scene.add(wall)
  T.d.objs.push(wall)

  const plankTex = T.t(woodTexture("#8a5a34", "#3e2210", 3))
  plankTex.repeat.set(6, 1)
  const plankMat = T.m(new THREE.MeshStandardMaterial({ map: plankTex, roughness: 0.62, metalness: 0 }))
  const plank = new THREE.Mesh(T.g(new THREE.BoxGeometry(40, 0.22, 2.6)), plankMat)
  plank.position.set(0, -0.23, 0)
  stage.scene.add(plank)
  T.d.objs.push(plank)
  const lip = new THREE.Mesh(T.g(new THREE.BoxGeometry(40, 0.12, 0.08)), T.m(new THREE.MeshStandardMaterial({ color: lin("#4a2a14"), roughness: 0.6 })))
  lip.position.set(0, -0.18, 1.32)
  stage.scene.add(lip)
  T.d.objs.push(lip)

  const bulbs: { mesh: THREE.Mesh; glow: THREE.Sprite; phase: number }[] = []
  const wirePts: THREE.Vector3[] = []
  for (let i = 0; i <= 40; i++) {
    const x = -16 + i * 0.8
    wirePts.push(new THREE.Vector3(x, 4.4 - 0.45 * Math.cos(((x % 4) / 4) * Math.PI * 2) * 0.5 - 0.25, -1.6))
  }
  const wire = new THREE.Mesh(T.g(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wirePts), 200, 0.012, 5)), T.m(new THREE.MeshBasicMaterial({ color: lin("#1a0d06") })))
  stage.scene.add(wire)
  T.d.objs.push(wire)
  const glowTex = T.t(softSprite("rgba(255,190,110,0.9)"))
  const bulbMat = T.m(new THREE.MeshBasicMaterial({ color: lin("#ffe0a0") }))
  const bulbGeo = T.g(new THREE.SphereGeometry(0.07, 12, 10))
  for (let i = 2; i < wirePts.length - 2; i += 2) {
    const p = wirePts[i]
    const mesh = new THREE.Mesh(bulbGeo, bulbMat)
    mesh.position.set(p.x, p.y - 0.12, p.z)
    const glow = new THREE.Sprite(T.m(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })))
    glow.position.copy(mesh.position)
    glow.scale.setScalar(0.9)
    stage.scene.add(mesh, glow)
    T.d.objs.push(mesh, glow)
    bulbs.push({ mesh, glow, phase: i * 1.7 })
  }
  const bokehTex = T.t(softSprite("rgba(255,170,90,0.55)"))
  const bokeh: { s: THREE.Sprite; phase: number }[] = []
  for (let i = 0; i < 26; i++) {
    const s = new THREE.Sprite(T.m(new THREE.SpriteMaterial({ map: bokehTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.5 })))
    s.position.set(-14 + ((i * 53) % 28), 0.5 + ((i * 29) % 50) / 10, -3.1)
    s.scale.setScalar(0.5 + ((i * 17) % 10) / 9)
    stage.scene.add(s)
    T.d.objs.push(s)
    bokeh.push({ s, phase: i * 2.3 })
  }
  const coasterTex = T.t(woodTexture("#b07a48", "#5a3418", 9))
  const coasterMat = T.m(new THREE.MeshStandardMaterial({ map: coasterTex, roughness: 0.55 }))
  return {
    kind: "tavern",
    saleTag: [0.66, 0.2, 0.62, 0.55],
    background: "#1c0f08",
    curve: 0,
    pedestal(_i, name) {
      const g = new THREE.Group()
      const coaster = new THREE.Mesh(T.g(new THREE.CylinderGeometry(0.85, 0.9, 0.12, 40)), coasterMat)
      coaster.position.y = -0.06
      const p = plaque(T, name)
      p.position.set(0, -0.07, 1.37)
      p.scale.setScalar(1.2)
      g.add(coaster, p)
      return g
    },
    layout() {},
    update(t) {
      for (const b of bulbs) {
        const k = 0.85 + Math.sin(t * 2.1 + b.phase) * 0.08 + Math.sin(t * 7.3 + b.phase) * 0.04
        b.glow.scale.setScalar(0.9 * k)
      }
      for (const b of bokeh) (b.s.material as THREE.SpriteMaterial).opacity = 0.32 + Math.sin(t * 0.7 + b.phase) * 0.18
      warm.intensity = 1.35 + Math.sin(t * 3.1) * 0.05
    },
    dispose() {
      T.free()
      stage.hemi.intensity = 0.35
      stage.key.intensity = 0.55
    },
  }
}

function toybox(stage: Stage): SceneKit {
  const T = tracker()
  stage.hemi.intensity = 0.55
  stage.hemi.color = lin("#ffffff")
  stage.hemi.groundColor = lin("#f0d9c8")
  stage.key.intensity = 0.62
  const sweepGeo = T.g(new THREE.PlaneGeometry(60, 30, 1, 40))
  const pos = sweepGeo.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) + 15
    const z = y < 6 ? 0 : -Math.pow(y - 6, 1.5) * 0.0
    const curveZ = y < 4 ? 4 - y : 0
    pos.setXYZ(i, pos.getX(i), y < 4 ? 0 : y - 4, (y < 4 ? curveZ : 0) - 3 + z)
  }
  sweepGeo.computeVertexNormals()
  const sweep = new THREE.Mesh(sweepGeo, T.m(new THREE.MeshStandardMaterial({ color: lin("#f6efe4"), roughness: 0.95 })))
  sweep.position.y = -0.321
  stage.scene.add(sweep)
  T.d.objs.push(sweep)
  const pastel = ["#ffd0e3", "#d8fbe8", "#fff4c2", "#ddf0ff", "#eee4ff", "#ffe2d1"]
  return {
    kind: "toybox",
    saleTag: [0.66, 0.2, 0.62, 0.55],
    background: "#f6efe4",
    curve: 0.6,
    pedestal(i, name) {
      const g = new THREE.Group()
      const puck = HM.mesh(T.g(new THREE.CylinderGeometry(0.95, 1.0, 0.32, 48)), T.m(HM.vinyl(pastel[i % pastel.length])), 0, -0.16, 0)
      const p = plaque(T, name)
      p.position.set(0, -0.16, 1.01)
      p.scale.setScalar(0.8)
      const shadow = HM.contactShadow(1.5)
      shadow.position.y = -0.315
      g.add(puck, p, shadow)
      return g
    },
    layout() {},
    update() {},
    dispose() {
      T.free()
      stage.hemi.intensity = 0.35
      stage.key.intensity = 0.55
    },
  }
}

export function buildScene(kind: SceneKind, stage: Stage): SceneKit {
  if (kind === "tavern") return tavern(stage)
  if (kind === "toybox") return toybox(stage)
  return studio(stage)
}
