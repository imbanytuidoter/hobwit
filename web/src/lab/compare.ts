import "../index.css"
import * as THREE from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { HM } from "@/three/mind3d"
import { buildScene } from "@/three/scenes"
import { createGnome } from "@/three/gnome"

const MODEL = new URLSearchParams(location.search).get("model") || "/models/hobwit-hy.glb"

const root = document.getElementById("compare")!
root.innerHTML = `
<main class="min-h-screen bg-[#1c0f08] text-white">
  <header class="gutter flex flex-wrap items-end justify-between gap-4 py-6">
    <div>
      <p class="font-mono text-xs text-white/55">Hobwit · model comparison, not chain data</p>
      <h1 class="poster mt-2 text-[clamp(44px,7vw,92px)]">Built <span class="text-lime">vs</span> generated</h1>
    </div>
    <p class="max-w-md text-sm text-white/65" data-stats>Loading the generated model…</p>
  </header>
  <div class="relative h-[min(72vh,700px)] min-h-[420px] w-full" data-stage></div>
  <div class="gutter grid grid-cols-2 gap-4 py-6 text-center text-sm text-white/70">
    <p><b class="poster block text-3xl text-white">Built in code</b>parts from the NFT look: 12 colours, 11 eyes, 11 hats, 11 outfits</p>
    <p><b class="poster block text-3xl text-white">TRELLIS.2</b>one fixed figure from the Grok picture, made on Hugging Face</p>
  </div>
</main>`

const host = root.querySelector<HTMLElement>("[data-stage]")!
const stats = root.querySelector<HTMLElement>("[data-stats]")!
const close = new URLSearchParams(location.search).has("close")
const stage = HM.createStage(host, close ? { fov: 24, position: [1.25, 1.6, 4.2], target: [1.25, 1.05, 0], reducedMotion: false } : { fov: 28, position: [0, 2.1, 9.5], target: [0, 1.05, 0], reducedMotion: false })
if (stage) {
  const s = stage
  const kit = buildScene("tavern", s)
  const left = new THREE.Group()
  left.position.x = -1.25
  const built = createGnome({ tone: "#e2508e", eyes: 3, hat: 2, outfit: 1, mood: "happy", seed: 1, style: "vinyl" })
  left.add(built.group, kit.pedestal(0, "Built"))
  const right = new THREE.Group()
  right.position.x = 1.25
  right.add(kit.pedestal(1, "TRELLIS"))
  s.scene.add(left, right)

  new GLTFLoader().load(
    MODEL,
    (gltf) => {
      const obj = gltf.scene
      let tris = 0
      obj.traverse((n) => {
        const m = n as THREE.Mesh
        if (!m.isMesh) return
        m.castShadow = true
        m.receiveShadow = true
        const idx = m.geometry.index
        tris += (idx ? idx.count : m.geometry.attributes.position.count) / 3
        const mat = m.material as THREE.MeshStandardMaterial
        if (mat && "roughness" in mat) {
          mat.roughness = Math.max(mat.roughness, 0.75)
          mat.metalness = 0
        }
      })
      const box = new THREE.Box3().setFromObject(obj)
      const size = box.getSize(new THREE.Vector3())
      const target = new THREE.Box3().setFromObject(built.group).getSize(new THREE.Vector3()).y
      const k = target / size.y
      obj.scale.setScalar(k)
      const box2 = new THREE.Box3().setFromObject(obj)
      const c = box2.getCenter(new THREE.Vector3())
      obj.position.x -= c.x
      obj.position.z -= c.z
      obj.position.y -= box2.min.y
      const spin = new THREE.Group()
      spin.add(obj)
      right.add(spin)
      ;(window as unknown as { __spin: THREE.Group }).__spin = spin
      stats.textContent = `Generated model: ${Math.round(tris).toLocaleString("en-US")} triangles, scaled to the same height as the built gnome.`
    },
    undefined,
    (e) => {
      stats.textContent = `Could not load ${MODEL}: ${String(e)}`
    },
  )

  s.onFrame((t, dt) => {
    kit.update(t)
    built.update(t, dt)
    const yaw = Math.sin(t * 0.45) * 0.7
    built.group.rotation.y = yaw
    const spin = (window as unknown as { __spin?: THREE.Group }).__spin
    if (spin) spin.rotation.y = yaw
  })
  s.start()
}
