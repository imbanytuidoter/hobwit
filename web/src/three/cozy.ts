import * as THREE from "three"
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js"
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js"
import { HM, type Mind3D, type MoodName } from "./mind3d"
import { createGnome, type GnomeOptions } from "./gnome"
import { PALETTE, TONES } from "@/game/look"

const BASE = "/models/cozy/"

type HatPart = "hat_wizard" | "hat_beanie" | "hat_crown" | "hat_explorer" | "hat_pirate" | "hat_chef"
type Outfit = { top: string; bottom: string | null; shoes: string; right: string | null; left: string | null }

const HATS: HatPart[] = ["hat_wizard", "hat_beanie", "hat_wizard", "hat_crown", "hat_pirate", "hat_wizard", "hat_explorer", "hat_wizard", "hat_wizard", "hat_beanie", "hat_chef"]
const HEADS = ["head_sunny", "head_scamp", "head_cheeky", "head_dreamy", "head_scamp", "head_cheeky", "head_scamp", "head_sunny", "head_dreamy", "head_cheeky", "head_sunny"]
const GLASSES = [false, false, false, false, false, false, false, false, false, false, true]
const EYE_COLORS = ["#3B2A24", "#2F4F86", "#3F6B3A", "#7A5230", "#26222A", "#6A4C93"]
const OUTFITS: Outfit[] = [
  { top: "top_tunic", bottom: "bottom_pants", shoes: "shoes_boots", right: null, left: null },
  { top: "top_sweater", bottom: "bottom_pants", shoes: "shoes_boots", right: "handR_lantern", left: null },
  { top: "top_tunic", bottom: "bottom_shorts", shoes: "shoes_boots", right: null, left: "handL_flower" },
  { top: "top_pirate", bottom: "bottom_puffy", shoes: "shoes_boots", right: "handR_spyglass", left: "handL_map" },
  { top: "top_tunic", bottom: "bottom_cargo", shoes: "shoes_boots", right: "handR_lantern", left: null },
  { top: "top_sweater", bottom: "bottom_cargo", shoes: "shoes_boots", right: "handR_rod", left: null },
  { top: "top_robe", bottom: null, shoes: "shoes_curly", right: "handR_wand", left: "handL_book" },
  { top: "top_tunic", bottom: "bottom_pants", shoes: "shoes_boots", right: null, left: "handL_potion" },
  { top: "top_sweater", bottom: "bottom_shorts", shoes: "shoes_boots", right: null, left: "handL_cupcake" },
  { top: "top_chef", bottom: "bottom_pants", shoes: "shoes_boots", right: "handR_pan", left: null },
  { top: "top_sweater", bottom: "bottom_pants", shoes: "shoes_boots", right: "handR_lantern", left: "handL_flower" },
]
const COATS = ["#5E8C6A", "#3F6FB0", "#C9563F", "#B8577A", "#6B8E3A", "#2F7F7A", "#7A52CC", "#D9822B", "#4B5A8C", "#F6EDDF", "#E8C15A"]
const PANTS = ["#4B5A8C", "#8C5A3C", "#5E6B3A", "#3C3F4A", "#7A5230"]
const SKINS = ["#F8CFB2", "#EDB894", "#DDA07A", "#C4865F", "#A56B48"]
const BEARDS = ["#F4F0EA", "#F4F0EA", "#E6E1DA", "#D4CEC6", "#F3DDA0", "#C9563F"]
const BOOT = "#6B4431"

const PARTS = [
  "body_chubby",
  "hair_tousled__short",
  "face_beard",
  "face_glasses",
  ...new Set([...HATS, ...HEADS, ...OUTFITS.flatMap((o) => [o.top, o.bottom, o.shoes, o.right, o.left])]),
].filter((x): x is string => !!x)

type Kit = { skeleton: GLTF; clips: THREE.AnimationClip[]; parts: Map<string, GLTF>; scale: number; mouth: THREE.Vector3 }
let kit: Kit | null = null
let loading: Promise<void> | null = null

const lin = (hex: string) => new THREE.Color(hex).convertSRGBToLinear()

function darker(hex: string, k: number) {
  const c = new THREE.Color(hex)
  const hsl = { h: 0, s: 0, l: 0 }
  c.getHSL(hsl)
  return "#" + c.setHSL(hsl.h, hsl.s, Math.max(0, hsl.l * k)).getHexString()
}

export function cozyReady(): boolean {
  return kit !== null
}

export function loadCozy(): Promise<void> {
  if (kit) return Promise.resolve()
  if (loading) return loading
  const loader = new GLTFLoader()
  const get = (f: string) => loader.loadAsync(BASE + f)
  loading = Promise.all([get("skeleton.glb"), get("animations.glb"), Promise.all(PARTS.map((p) => get(`parts/${p}.glb`)))]).then(([skeleton, anims, parts]) => {
    const map = new Map(PARTS.map((p, i) => [p, parts[i]]))
    const box = new THREE.Box3()
    for (const p of ["body_chubby", "head_sunny", "hat_wizard", "shoes_boots"]) box.union(new THREE.Box3().setFromObject(map.get(p)!.scene))
    const head = new THREE.Box3().setFromObject(map.get("head_sunny")!.scene)
    const ref = createGnome({ tone: "pink", eyes: 0, hat: 0, outfit: 0, mood: "happy", seed: 1, shadow: false })
    const refHeight = new THREE.Box3().setFromObject(ref.group).getSize(new THREE.Vector3()).y
    ref.dispose()
    const scale = (refHeight * 0.96) / (box.max.y - box.min.y)
    const mouth = new THREE.Vector3(0, head.min.y + (head.max.y - head.min.y) * 0.3, head.max.z)
    kit = { skeleton, clips: anims.animations, parts: map, scale, mouth }
  })
  loading.catch(() => {
    loading = null
  })
  return loading
}

type Colors = Record<string, string>

function partColors(id: string, look: GnomeOptions, base: Colors, outfit: number): Colors {
  const tone = typeof look.tone === "number" ? TONES[look.tone] ?? "pink" : look.tone
  const pal = PALETTE[tone as keyof typeof PALETTE] ?? PALETTE.pink
  const coat = COATS[outfit % COATS.length]
  const pants = PANTS[outfit % PANTS.length]
  if (id.startsWith("hat_")) {
    if (id === "hat_crown") return { ...base, secondary: pal[2], accent: pal[1], metal: "#E8C15A" }
    if (id === "hat_chef") return { ...base, primary: "#FBF8F3", secondary: pal[2] }
    return { ...base, primary: pal[2], secondary: darker(pal[2], 0.55), accent: "#F6D272" }
  }
  if (id.startsWith("top_")) return { ...base, primary: coat, secondary: darker(coat, 0.5), accent: "#F6D272", metal: "#E8C15A" }
  if (id.startsWith("bottom_")) return { ...base, primary: pants, secondary: BOOT }
  if (id.startsWith("shoes_")) return { ...base, primary: BOOT, secondary: "#3C2A20", accent: "#D39B5F", metal: "#E8C15A" }
  if (id === "body_chubby") return { ...base, secondary: coat }
  return base
}

export function createCozyGnome(options: GnomeOptions): Mind3D {
  if (!kit) return createGnome({ ...options, style: "vinyl" })
  const k = kit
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
  const skin = SKINS[Math.floor(rand() * SKINS.length)]
  const beard = BEARDS[Math.floor(rand() * BEARDS.length)]

  const root = new THREE.Group()
  const scaler = new THREE.Group()
  scaler.scale.setScalar(k.scale * (0.96 + rand() * 0.08))
  root.add(scaler)
  const rig = new THREE.Group()
  scaler.add(rig)
  const model = cloneSkinned(k.skeleton.scene)
  rig.add(model)
  const bones = new Map<string, THREE.Bone>()
  model.traverse((n) => {
    if ((n as THREE.Bone).isBone) bones.set(n.name, n as THREE.Bone)
  })
  const shadow = HM.contactShadow(0.95)
  if (look.shadow !== false) root.add(shadow)

  const mixer = new THREE.AnimationMixer(model)
  const clip = (name: string) => k.clips.find((c) => c.name === name)
  const idleClip = clip("idle")
  const idle = idleClip ? mixer.clipAction(idleClip) : null
  idle?.play()
  let reaction: THREE.AnimationAction | null = null
  mixer.addEventListener("finished", (e) => {
    if (!reaction || e.action !== reaction) return
    reaction.fadeOut(0.25)
    idle?.reset().fadeIn(0.25).play()
    reaction = null
  })

  let meshes: THREE.SkinnedMesh[] = []
  let mats: THREE.Material[] = []

  function clearParts() {
    meshes.forEach((m) => m.removeFromParent())
    mats.forEach((m) => m.dispose())
    meshes = []
    mats = []
  }

  function addPart(id: string, colors: Colors, ghost: boolean) {
    const src = k.parts.get(id)
    if (!src) return
    const copy = cloneSkinned(src.scene)
    const found: THREE.SkinnedMesh[] = []
    copy.traverse((n) => {
      if ((n as THREE.SkinnedMesh).isSkinnedMesh) found.push(n as THREE.SkinnedMesh)
    })
    for (const m of found) {
      const skel = new THREE.Skeleton(
        m.skeleton.bones.map((b) => bones.get(b.name) ?? b),
        m.skeleton.boneInverses,
      )
      model.add(m)
      m.bind(skel, m.bindMatrix)
      m.castShadow = false
      m.receiveShadow = false
      m.frustumCulled = false
      const mat = (m.material as THREE.MeshStandardMaterial).clone()
      const hex = colors[mat.name]
      if (hex) mat.color.copy(lin(hex))
      mat.roughness = Math.max(mat.roughness, 0.55)
      if (ghost) {
        mat.transparent = true
        mat.opacity = 0.55
        mat.color.lerp(lin("#d9cdeb"), 0.6)
      }
      m.material = mat
      mats.push(mat)
      if (m.morphTargetDictionary && m.morphTargetInfluences) {
        const i = m.morphTargetDictionary.chubby
        if (i !== undefined) m.morphTargetInfluences[i] = 1
      }
      meshes.push(m)
    }
  }

  function applyLook() {
    clearParts()
    const ghost = mood === "ghost"
    const outfitN = Math.abs(look.outfit | 0)
    const eyesN = Math.abs(look.eyes | 0)
    const hatN = Math.abs(look.hat | 0)
    const outfit = OUTFITS[outfitN % OUTFITS.length]
    const base: Colors = { skin, hair: beard, eyes: EYE_COLORS[eyesN % EYE_COLORS.length] }
    const head = mood === "asleep" ? "head_cheeky" : HEADS[eyesN % HEADS.length]
    const ids = [
      "body_chubby",
      head,
      "hair_tousled__short",
      HATS[hatN % HATS.length],
      "face_beard",
      GLASSES[eyesN % GLASSES.length] ? "face_glasses" : null,
      outfit.top,
      outfit.bottom,
      outfit.shoes,
      outfit.right,
      outfit.left,
    ]
    for (const id of ids) if (id) addPart(id, partColors(id, look, base, outfitN), ghost)
    zzz.forEach((s) => (s.visible = mood === "asleep"))
    if (idle) idle.timeScale = mood === "asleep" ? 0.35 : mood === "sad" ? 0.6 : 1
  }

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

  applyLook()

  const spring = { v: 0, x: 0 }
  const phase = rand() * 10
  mixer.update(phase)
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
      const c = clip(strength > 6 ? "jump" : "wave")
      if (!c || mood === "asleep" || mood === "ghost") return
      reaction?.stop()
      reaction = mixer.clipAction(c)
      reaction.setLoop(THREE.LoopOnce, 1)
      reaction.clampWhenFinished = true
      idle?.fadeOut(0.2)
      reaction.reset().fadeIn(0.2).play()
    },
    mouth(out?: THREE.Vector3) {
      const v = out ?? tmp
      v.copy(k.mouth)
      return model.localToWorld(v)
    },
    update(t: number, dt: number) {
      dt = Math.min(dt, 0.05)
      mixer.update(dt)
      spring.v += (-spring.x * 190 - spring.v * 11) * dt
      spring.x += spring.v * dt
      rig.scale.set(1 + spring.x * 0.4, 1 - spring.x * 0.9, 1 + spring.x * 0.4)
      rig.position.y = mood === "ghost" ? 0.3 + Math.sin(t * 1.6 + phase) * 0.1 : 0
      rig.rotation.z = Math.sin(t * 0.9 + phase) * 0.02 - spring.x * 0.15
      rig.rotation.x = mood === "sad" ? 0.06 : mood === "asleep" ? 0.1 : 0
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
      mixer.stopAllAction()
      clearParts()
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

export const hobwitFigure = (o: { tone: string | number; eyes: number; hat: number; outfit: number; mood: MoodName; seed?: number; shadow?: boolean }) => createCozyGnome({ ...o })
