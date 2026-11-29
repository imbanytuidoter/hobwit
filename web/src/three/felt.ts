import * as THREE from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { HM, type Mind3D, type MoodName } from "./mind3d"
import { buildEyes, createGnome, type Bag, type Eyes, type GnomeOptions } from "./gnome"
import { PALETTE, TONES } from "@/game/look"

const MODEL_URL = "/models/hobwit-hy.glb"

const EYE_L = new THREE.Vector2(-0.0605, 0.0813)
const EYE_R = new THREE.Vector2(0.063, 0.081)
const EYE_Z = 0.1249
const EYE_RADIUS = new THREE.Vector2(0.027, 0.026)
const EYE_SCALE = 0.92
const SKIN_SRGB = new THREE.Color(0.816, 0.608, 0.529)
const MOUTH = new THREE.Vector3(0, 0.045, 0.18)
const HAT_RING = { y: 0.15, x: -0.005, z: 0, r: 0.175 }
const HAT_FRONT = new THREE.Vector3(0, 0.22, 0.162)
const MITTEN_R = new THREE.Vector3(0.235, -0.32, 0.03)
const MITTEN_L = new THREE.Vector3(-0.235, -0.27, 0.06)
const BELT = { y: -0.13, r: 0.2 }

const COATS = ["#5f7a3a", "#3f6fd8", "#2f9e6a", "#c4473f", "#7a52cc", "#d9822b", "#2a8fa3", "#b8457a", "#556070", "#8a6a3a", "#3b3f8f"]
const BOOTS = ["#3a2618", "#26201e", "#6e2a24", "#7d5a35"]
const FLOWERS = ["#ff85b5", "#ffd84d", "#7fe0ae", "#7fb8ff", "#ffffff"]

const lin = (hex: string) => new THREE.Color(hex).convertSRGBToLinear()

type Asset = { geometry: THREE.BufferGeometry; map: THREE.Texture; minY: number; height: number; scale: number }
let asset: Asset | null = null
let loading: Promise<void> | null = null

function dequantize(mesh: THREE.Mesh) {
  const g = mesh.geometry.clone()
  for (const name of ["position", "normal", "uv"]) {
    const a = g.getAttribute(name) as THREE.BufferAttribute | undefined
    if (!a) continue
    const out = new Float32Array(a.count * a.itemSize)
    const read = [(i: number) => a.getX(i), (i: number) => a.getY(i), (i: number) => a.getZ(i), (i: number) => a.getW(i)]
    for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = read[k](i)
    g.setAttribute(name, new THREE.BufferAttribute(out, a.itemSize))
  }
  mesh.updateMatrixWorld(true)
  g.applyMatrix4(mesh.matrixWorld)
  return g
}

export function feltReady() {
  return asset !== null
}

export function loadFelt(): Promise<void> {
  if (asset) return Promise.resolve()
  if (loading) return loading
  loading = new Promise<void>((resolve, reject) => {
    new GLTFLoader().load(
      MODEL_URL,
      (gltf) => {
        let mesh: THREE.Mesh | null = null
        gltf.scene.updateMatrixWorld(true)
        gltf.scene.traverse((n) => {
          if (!mesh && (n as THREE.Mesh).isMesh) mesh = n as THREE.Mesh
        })
        if (!mesh) return reject(new Error("no mesh in model"))
        const m = mesh as THREE.Mesh
        const geometry = dequantize(m)
        geometry.computeBoundingBox()
        const box = geometry.boundingBox!
        const map = (m.material as THREE.MeshStandardMaterial).map
        if (!map) return reject(new Error("model texture did not load"))
        map.anisotropy = 4
        const ref = createGnome({ tone: "pink", eyes: 0, hat: 0, outfit: 0, mood: "happy", seed: 1, shadow: false })
        const refHeight = new THREE.Box3().setFromObject(ref.group).getSize(new THREE.Vector3()).y
        ref.dispose()
        const height = box.max.y - box.min.y
        asset = { geometry, map, minY: box.min.y, height, scale: (refHeight * 0.96) / height }
        resolve()
      },
      undefined,
      (e) => reject(e instanceof Error ? e : new Error(String(e))),
    )
  })
  return loading
}

const RECOLOR = /* glsl */ `
uniform vec3 uHat;
uniform vec3 uCoat;
uniform vec3 uBoot;
uniform vec3 uSkin;
uniform float uGhost;
varying vec3 vObj;
vec3 hsvOf(vec3 c) {
  vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
  vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
  vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
  float d = q.x - min(q.w, q.y);
  return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + 1e-10)), d / (q.x + 1e-10), q.x);
}
vec3 rgbOf(vec3 c) {
  vec3 p = abs(fract(c.xxx + vec3(1.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0);
  return c.z * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), c.y);
}
float hueGap(float a, float b) { float d = abs(a - b); return min(d, 360.0 - d); }
vec3 retint(vec3 hsv, vec3 target, float refS, float refV) {
  vec3 t = hsvOf(target);
  return rgbOf(vec3(t.x, clamp(t.y * hsv.y / refS, 0.0, 1.0), clamp(t.z * hsv.z / refV, 0.0, 1.0)));
}
`

function feltMaterial(asset: Asset) {
  const mat = new THREE.MeshStandardMaterial({ map: asset.map, roughness: 0.9, metalness: 0 })
  const uniforms = {
    uHat: { value: new THREE.Color() },
    uCoat: { value: new THREE.Color() },
    uBoot: { value: new THREE.Color() },
    uSkin: { value: SKIN_SRGB.clone() },
    uGhost: { value: 0 },
  }
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vObj;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvObj = position;")
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\n" + RECOLOR).replace(
      "#include <map_fragment>",
      `#include <map_fragment>
      {
        vec3 c = pow(max(diffuseColor.rgb, vec3(0.0)), vec3(1.0 / 2.2));
        vec3 hsv = hsvOf(c);
        float h = hsv.x * 360.0;
        float cheek = step(0.08, vObj.z) * (1.0 - smoothstep(0.075, 0.098, vObj.y));
        float hatM = (1.0 - smoothstep(16.0, 30.0, hueGap(h, 348.0))) * smoothstep(0.22, 0.38, hsv.y) * smoothstep(-0.01, 0.03, vObj.y) * (1.0 - cheek);
        float coatM = (1.0 - smoothstep(20.0, 34.0, hueGap(h, 64.0))) * smoothstep(0.1, 0.2, hsv.y) * (1.0 - smoothstep(0.42, 0.52, hsv.z)) * (1.0 - smoothstep(0.085, 0.115, vObj.y));
        float bootM = (1.0 - smoothstep(14.0, 28.0, hueGap(h, 30.0))) * (1.0 - smoothstep(0.32, 0.5, hsv.z)) * (1.0 - smoothstep(-0.37, -0.33, vObj.y));
        c = mix(c, retint(hsv, uHat, 0.61, 0.76), hatM);
        c = mix(c, retint(hsv, uCoat, 0.36, 0.3), coatM);
        c = mix(c, retint(hsv, uBoot, 0.69, 0.137), bootM);
        vec2 dl = (vObj.xy - vec2(${EYE_L.x}, ${EYE_L.y})) / vec2(${EYE_RADIUS.x}, ${EYE_RADIUS.y});
        vec2 dr = (vObj.xy - vec2(${EYE_R.x}, ${EYE_R.y})) / vec2(${EYE_RADIUS.x}, ${EYE_RADIUS.y});
        float eye = (1.0 - smoothstep(0.8, 1.15, min(length(dl), length(dr)))) * step(0.095, vObj.z);
        c = mix(c, uSkin * (0.92 + 0.08 * hsv.z), eye);
        c = mix(c, mix(vec3(0.85, 0.8, 0.95), vec3(dot(c, vec3(0.33))), 0.3), uGhost);
        diffuseColor.rgb = pow(c, vec3(2.2));
      }`,
    )
  }
  mat.customProgramCacheKey = () => "hobwit-felt-v1"
  return { mat, uniforms }
}

function toneName(tone: number | string) {
  return typeof tone === "number" ? TONES[tone] ?? "pink" : tone
}

function buildHatDecor(n: number, bag: Bag) {
  const g = new THREE.Group()
  const keep = <T extends THREE.Material | THREE.BufferGeometry>(x: T) => {
    if (x instanceof THREE.Material) bag.mats.push(x)
    else bag.geos.push(x)
    return x
  }
  const gold = keep(new THREE.MeshStandardMaterial({ color: lin("#e9b949"), metalness: 0.85, roughness: 0.3 }))
  const kind = [0, 1, 0, 2, 1, 3, 4, 1, 2, 4, 3][n % 11]
  if (kind === 1) {
    const s = new THREE.Shape()
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2
      const r = i % 2 ? 0.016 : 0.036
      if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r)
      else s.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    }
    const star = new THREE.Mesh(keep(new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 2 })), gold)
    star.position.copy(HAT_FRONT)
    star.rotation.x = -0.32
    g.add(star)
  } else if (kind === 2) {
    const band = new THREE.Mesh(keep(new THREE.TorusGeometry(HAT_RING.r + 0.004, 0.012, 10, 64)), gold)
    band.rotation.x = Math.PI / 2
    band.position.set(HAT_RING.x, HAT_RING.y, HAT_RING.z)
    g.add(band)
  } else if (kind === 3) {
    const ball = keep(new THREE.SphereGeometry(1, 14, 10))
    const mats = FLOWERS.map((c) => keep(new THREE.MeshStandardMaterial({ color: lin(c), roughness: 0.85 })))
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2
      const f = new THREE.Mesh(ball, mats[i % mats.length])
      f.scale.setScalar(0.021)
      f.position.set(HAT_RING.x + Math.sin(a) * (HAT_RING.r + 0.012), HAT_RING.y + 0.012, HAT_RING.z + Math.cos(a) * (HAT_RING.r + 0.012))
      g.add(f)
    }
  } else if (kind === 4) {
    const feather = new THREE.Group()
    const vane = new THREE.Mesh(keep(new THREE.SphereGeometry(1, 16, 12)), keep(new THREE.MeshStandardMaterial({ color: lin(n % 2 ? "#2a8fa3" : "#d4473f"), roughness: 0.8 })))
    vane.scale.set(0.04, 0.11, 0.012)
    vane.position.y = 0.09
    const quill = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.003, 0.003, 0.2, 6)), keep(new THREE.MeshStandardMaterial({ color: lin("#f4ede2"), roughness: 0.6 })))
    quill.position.y = 0.08
    feather.add(vane, quill)
    feather.position.set(0.15, 0.17, 0.04)
    feather.rotation.set(0.1, 0.3, -0.55)
    g.add(feather)
  }
  return g
}

function buildAccessory(n: number, bag: Bag) {
  const g = new THREE.Group()
  const keep = <T extends THREE.Material | THREE.BufferGeometry>(x: T) => {
    if (x instanceof THREE.Material) bag.mats.push(x)
    else bag.geos.push(x)
    return x
  }
  if (n === 3 || n === 10) {
    const lantern = new THREE.Group()
    const glass = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.026, 0.026, 0.05, 14)), keep(new THREE.MeshStandardMaterial({ color: lin("#ffd76a"), emissive: lin("#ffb627"), emissiveIntensity: 1.3, roughness: 0.25 })))
    const iron = keep(new THREE.MeshStandardMaterial({ color: lin("#2b2d42"), roughness: 0.5, metalness: 0.5 }))
    const cap = new THREE.Mesh(keep(new THREE.ConeGeometry(0.032, 0.024, 14)), iron)
    cap.position.y = 0.036
    const base = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.03, 0.03, 0.008, 14)), iron)
    base.position.y = -0.029
    const ring = new THREE.Mesh(keep(new THREE.TorusGeometry(0.014, 0.0035, 6, 16)), iron)
    ring.position.y = 0.056
    lantern.add(glass, cap, base, ring)
    lantern.position.set(MITTEN_R.x + 0.01, MITTEN_R.y - 0.05, MITTEN_R.z + 0.02)
    g.add(lantern)
  }
  if (n === 4 || n === 7) {
    const wood = keep(new THREE.MeshStandardMaterial({ color: lin("#8a5a32"), roughness: 0.75 }))
    const hoop = keep(new THREE.MeshStandardMaterial({ color: lin("#3a3330"), roughness: 0.45, metalness: 0.6 }))
    const mug = new THREE.Group()
    const cup = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.036, 0.032, 0.075, 18)), wood)
    const foam = new THREE.Mesh(keep(new THREE.SphereGeometry(0.037, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2)), keep(new THREE.MeshStandardMaterial({ color: lin("#fff6e0"), roughness: 0.9 })))
    foam.scale.y = 0.55
    foam.position.y = 0.037
    const bands = [0.022, -0.022].map((y) => {
      const t = new THREE.Mesh(keep(new THREE.TorusGeometry(0.035, 0.004, 6, 22)), hoop)
      t.rotation.x = Math.PI / 2
      t.position.y = y
      return t
    })
    const handle = new THREE.Mesh(keep(new THREE.TorusGeometry(0.02, 0.006, 6, 14, Math.PI)), wood)
    handle.rotation.z = -Math.PI / 2
    handle.position.x = -0.036
    mug.add(cup, foam, handle, ...bands)
    mug.position.set(MITTEN_L.x - 0.005, MITTEN_L.y - 0.01, MITTEN_L.z + 0.05)
    mug.rotation.y = 0.5
    g.add(mug)
  }
  if (n === 5 || n === 8) {
    const leather = keep(new THREE.MeshStandardMaterial({ color: lin(n === 5 ? "#7a4b2a" : "#4b3a5a"), roughness: 0.7 }))
    const pouch = new THREE.Mesh(keep(new THREE.SphereGeometry(1, 18, 14)), leather)
    pouch.scale.set(0.045, 0.05, 0.03)
    const flap = new THREE.Mesh(keep(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2)), leather)
    flap.scale.set(0.047, 0.025, 0.033)
    flap.position.y = 0.018
    const clasp = new THREE.Mesh(keep(new THREE.SphereGeometry(0.008, 10, 8)), keep(new THREE.MeshStandardMaterial({ color: lin("#e9b949"), metalness: 0.8, roughness: 0.3 })))
    clasp.position.set(0, 0.006, 0.032)
    const bag = new THREE.Group()
    bag.add(pouch, flap, clasp)
    const a = 0.75
    bag.position.set(Math.sin(a) * BELT.r, BELT.y - 0.04, Math.cos(a) * BELT.r)
    bag.rotation.y = a
    g.add(bag)
  }
  return g
}

export function createFeltGnome(options: GnomeOptions): Mind3D {
  if (!asset) return createGnome({ ...options, style: "vinyl" })
  const a = asset
  const look: GnomeOptions = { ...options }
  let mood: MoodName = options.mood ?? "happy"
  const seed = options.seed ?? 1
  let rnd = (seed * 2654435761) >>> 0 || 1
  const rand = () => {
    rnd ^= rnd << 13
    rnd ^= rnd >>> 17
    rnd ^= rnd << 5
    return ((rnd >>> 0) % 10000) / 10000
  }

  const root = new THREE.Group()
  const scaler = new THREE.Group()
  const k = a.scale * (0.96 + rand() * 0.08)
  scaler.scale.setScalar(k)
  root.add(scaler)
  const rig = new THREE.Group()
  scaler.add(rig)
  const body = new THREE.Group()
  body.position.y = -a.minY
  rig.add(body)
  const shadow = HM.contactShadow(0.95)
  if (look.shadow !== false) root.add(shadow)

  const { mat, uniforms } = feltMaterial(a)
  const mesh = new THREE.Mesh(a.geometry, mat)
  mesh.castShadow = true
  mesh.receiveShadow = true
  body.add(mesh)

  const eyeHolder = new THREE.Group()
  const ek = (EYE_R.x - EYE_L.x) / (2 * Math.sin(0.33) * Math.cos(0.13) * 0.5)
  eyeHolder.scale.setScalar(ek)
  eyeHolder.position.set((EYE_L.x + EYE_R.x) / 2, (EYE_L.y + EYE_R.y) / 2 - Math.sin(0.13) * 0.5 * ek, EYE_Z + 0.016 - Math.cos(0.33) * Math.cos(0.13) * 0.5 * ek)
  body.add(eyeHolder)
  const decor = new THREE.Group()
  body.add(decor)
  const extra = new THREE.Group()
  body.add(extra)

  let parts: Bag = { mats: [], geos: [], texs: [] }
  let eyes: Eyes = { group: new THREE.Group(), lids: [] }

  const zzz = [0, 1, 2].map(() => {
    const c = document.createElement("canvas")
    c.width = c.height = 64
    const g = c.getContext("2d")!
    g.fillStyle = "#ffffff"
    g.font = "700 52px sans-serif"
    g.textAlign = "center"
    g.textBaseline = "middle"
    g.fillText("z", 32, 34)
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }))
    root.add(s)
    return s
  })

  function freeParts() {
    parts.mats.forEach((m) => m.dispose())
    parts.geos.forEach((g) => g.dispose())
    parts.texs.forEach((t) => t.dispose())
    parts = { mats: [], geos: [], texs: [] }
  }

  function applyLook() {
    const ghost = mood === "ghost"
    const pal = PALETTE[toneName(look.tone) as keyof typeof PALETTE] ?? PALETTE.pink
    const outfit = Math.abs(look.outfit | 0)
    uniforms.uHat.value.set(pal[2])
    uniforms.uCoat.value.set(COATS[outfit % COATS.length])
    uniforms.uBoot.value.set(BOOTS[outfit % BOOTS.length])
    uniforms.uGhost.value = ghost ? 1 : 0
    mat.transparent = ghost
    mat.opacity = ghost ? 0.6 : 1
    mat.needsUpdate = true
    freeParts()
    eyeHolder.clear()
    eyes = buildEyes(look.eyes | 0, mood, parts, "vinyl")
    eyes.group.children.forEach((c) => c.scale.multiplyScalar(EYE_SCALE))
    eyeHolder.add(eyes.group)
    decor.clear()
    decor.add(buildHatDecor(Math.abs(look.hat | 0), parts))
    extra.clear()
    extra.add(buildAccessory(outfit, parts))
    zzz.forEach((s) => (s.visible = mood === "asleep"))
    body.rotation.x = mood === "sad" ? 0.08 : mood === "asleep" ? 0.12 : 0
  }
  applyLook()

  const spring = { v: 0, x: 0 }
  let blinkAt = 1 + rand() * 3
  let blinkT = -1
  const phase = rand() * 10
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
      v.copy(MOUTH)
      return body.localToWorld(v)
    },
    update(t: number, dt: number) {
      dt = Math.min(dt, 0.05)
      spring.v += (-spring.x * 190 - spring.v * 11) * dt
      spring.x += spring.v * dt
      const slow = mood === "asleep" ? 0.5 : 1
      const breathe = Math.sin((t + phase) * 2.2 * slow) * 0.012
      rig.scale.set(1 + spring.x * 0.4 - breathe, 1 - spring.x * 0.9 + breathe, 1 + spring.x * 0.4 - breathe)
      rig.position.y = mood === "ghost" ? 0.3 + Math.sin(t * 1.6 + phase) * 0.1 : Math.max(0, -spring.x) * 0.9
      rig.rotation.z = Math.sin(t * 0.9 + phase) * 0.025 - spring.x * 0.15
      rig.rotation.y = Math.sin(t * 0.6 + phase) * 0.05
      if (mood === "happy" || mood === "flat" || mood === "sad") {
        if (blinkT < 0 && t > blinkAt) blinkT = 0
        if (blinkT >= 0) {
          blinkT += dt
          const kk = blinkT < 0.07 ? 1 - blinkT / 0.07 : Math.min(1, (blinkT - 0.07) / 0.08)
          eyes.lids.forEach((l) => (l.scale.y = Math.max(0.08, kk) * EYE_SCALE))
          if (blinkT > 0.15) {
            blinkT = -1
            eyes.lids.forEach((l) => (l.scale.y = EYE_SCALE))
            blinkAt = t + 2 + rand() * 3.5
          }
        }
      }
      if (mood === "asleep") {
        zzz.forEach((s, i) => {
          const kk = (t * 0.35 + i / 3) % 1
          s.position.set(0.5 + kk * 0.5, 1.9 + kk * 0.9, 0.4)
          ;(s.material as THREE.SpriteMaterial).opacity = Math.sin(kk * Math.PI)
          s.scale.setScalar(0.18 + kk * 0.22)
        })
      }
    },
    dispose() {
      freeParts()
      mat.dispose()
      zzz.forEach((s) => {
        ;(s.material as THREE.SpriteMaterial).map?.dispose()
        s.material.dispose()
      })
      ;(shadow.material as THREE.Material).dispose()
      shadow.geometry.dispose()
    },
  }
  root.userData.mind = api
  return api
}

export const hobwitFigure = (o: { tone: string | number; eyes: number; hat: number; outfit: number; mood: MoodName; seed?: number; shadow?: boolean }) => createFeltGnome({ ...o })
