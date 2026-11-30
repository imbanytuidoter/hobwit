import * as THREE from "three"
import { createCoinKit } from "./coin"
import { gsap } from "gsap"
import { HM, type Mind3D, type MoodName as Mood3D, type Stage } from "./mind3d"
import { buildScene, type SceneKind } from "./scenes"
import type { Look, MoodName } from "@/chain/types"
import { TONES } from "@/game/look"

export const look3d = (l: Look) => ({ ...l, tone: TONES[l.tone] ?? "pink" })

export type ShelfMind = { id: number; look: Look; mood: MoodName; forSale: boolean; name?: string }

export type Shelf = {
  setMinds(list: ShelfMind[]): void
  select(id: number): void
  feed(id: number): void
  coin(id: number): void
  celebrate(id: number): void
  anchor(id: number): { x: number; y: number } | null
  onSelect(fn: (id: number) => void): void
  onMove(fn: () => void): void
  background: string
  dispose(): void
}

const SPACING = 2.3
const HEADROOM = 0.3
const PICK_HEIGHT = 2.4

export function mood3d(m: MoodName): Mood3D {
  switch (m) {
    case "full":
    case "content":
      return "happy"
    case "hungry":
      return "flat"
    case "starving":
      return "sad"
    case "asleep":
      return "asleep"
    case "ghost":
      return "ghost"
  }
}

type Unit = {
  id: number
  group: THREE.Group
  lift: THREE.Group
  mind: Mind3D
  base: THREE.Group
  tag: THREE.Mesh | null
  key: string
}

function pedestal(height: number, color: string) {
  const g = new THREE.Group()
  const body = HM.mesh(new THREE.CylinderGeometry(0.98, 1.04, height, 40), HM.vinyl(color), 0, -height / 2, 0)
  const ring = HM.mesh(new THREE.TorusGeometry(0.98, 0.035, 8, 48), HM.vinyl("#ffffff"), 0, -0.005, 0)
  ring.rotation.x = Math.PI / 2
  g.add(body, ring)
  return g
}

function saleTag() {
  const c = document.createElement("canvas")
  c.width = 256
  c.height = 128
  const g = c.getContext("2d")!
  g.fillStyle = "#0c0b12"
  g.beginPath()
  g.roundRect(4, 4, 248, 120, 24)
  g.fill()
  g.fillStyle = "#c8f751"
  g.font = "700 64px Tanker, Impact, sans-serif"
  g.textAlign = "center"
  g.textBaseline = "middle"
  g.fillText("FOR SALE", 128, 68)
  const tex = new THREE.CanvasTexture(c)
  tex.encoding = THREE.sRGBEncoding
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.55), new THREE.MeshBasicMaterial({ map: tex, transparent: true }))
  m.position.set(0, -0.75, 1.02)
  return m
}

function scrap(o: THREE.Object3D) {
  o.parent?.remove(o)
  o.traverse((n) => {
    const mesh = n as THREE.Mesh
    mesh.geometry?.dispose()
    const mat = mesh.material as THREE.Material | THREE.Material[] | undefined
    if (Array.isArray(mat)) mat.forEach((x) => x.dispose())
    else mat?.dispose()
  })
}

export type Figure = (o: { tone: string; eyes: number; hat: number; outfit: number; mood: Mood3D; seed?: number }) => Mind3D

export function createShelf(host: HTMLElement, reducedMotion: boolean, figure: Figure = (o) => HM.createMind(o), sceneKind: SceneKind = "studio"): Shelf | null {
  const stage: Stage | null = HM.createStage(host, { fov: 28, position: [0, 3, 14], target: [0, 0.95, 0], reducedMotion })
  if (!stage) return null
  const s = stage
  const coinKit = createCoinKit()
  const kit = buildScene(sceneKind, s)
  const units: Unit[] = []
  const tweens: gsap.core.Tween[] = []
  let selected = -1
  let focusX = 0
  let wantX = 0
  let tall = false
  let selectFn: (id: number) => void = () => {}
  let moveFn: () => void = () => {}
  const tmp = new THREE.Vector3()

  const track = <T extends gsap.core.Tween>(t: T) => {
    if (tweens.length > 80) tweens.splice(0, tweens.length, ...tweens.filter((x) => x.isActive()))
    tweens.push(t)
    return t
  }

  function layout() {
    const n = units.length
    units.forEach((u, i) => {
      const x = (i - (n - 1) / 2) * SPACING
      u.group.position.set(x, 0, -0.035 * x * x * (tall ? 0.4 : 1) * kit.curve)
    })
  }

  function xOf(i: number) {
    return (i - (units.length - 1) / 2) * SPACING
  }

  function frame(w: number, h: number, camera: THREE.PerspectiveCamera) {
    if (!w || !h) return
    const aspect = w / h
    tall = aspect < 1.1
    layout()
    if (selected >= 0) wantX = wantsPan() ? xOf(selected) : 0
    focusX = wantX
    const tan = Math.tan((camera.fov * Math.PI) / 360)
    const span = tall ? 1.35 : Math.min(Math.max(units.length, 3), 5) * SPACING * 0.5 + 0.4
    const dist = Math.max(span / (tan * aspect), (tall ? 3.1 : 2.9) / tan)
    const lookY = 0.95 + tan * dist * HEADROOM
    camera.position.set(focusX, lookY + dist * 0.13, dist)
    s.target.set(focusX, lookY, 0)
    moveFn()
  }

  function wantsPan() {
    if (tall) return true
    const visible = 5
    return units.length > visible
  }

  function applyFocus(x: number) {
    focusX = x
    s.camera.position.x = x
    s.target.x = x
    moveFn()
  }

  function focusOn(i: number, snap = false) {
    wantX = wantsPan() ? xOf(i) : 0
    if (reducedMotion || snap) {
      applyFocus(wantX)
      s.render()
    }
  }

  s.onResize(frame)

  s.onFrame((t, dt) => {
    kit.update(t)
    if (Math.abs(wantX - focusX) > 0.0005) applyFocus(focusX + (wantX - focusX) * (1 - Math.exp(-Math.min(dt, 0.1) * 7)))
    for (let i = 0; i < units.length; i++) {
      const m = units[i].mind
      m.update(t, dt)
      const turn = s.pointer.x * 0.35 + (units[i].group.position.x - focusX) * -0.06
      m.group.rotation.y += (turn - m.group.rotation.y) * 0.07
    }
    moveFn()
  })

  function indexOf(id: number) {
    return units.findIndex((u) => u.id === id)
  }

  function setSelected(i: number, poke = true) {
    const first = selected < 0
    selected = i
    units.forEach((u, k) => {
      const y = k === i ? 0.22 : 0
      if (reducedMotion) u.lift.position.y = y
      else track(gsap.to(u.lift.position, { y, duration: 0.5, ease: y > 0 ? "back.out(2.2)" : "power3.out" }))
    })
    if (i >= 0) {
      if (poke) units[i].mind.poke(5.5)
      focusOn(i, first)
    }
    if (reducedMotion) s.render()
  }

  function nearest(e: PointerEvent) {
    const r = host.getBoundingClientRect()
    const px = e.clientX - r.left
    const py = e.clientY - r.top
    s.camera.updateMatrixWorld()
    let best = -1
    let bestD = Infinity
    units.forEach((u, i) => {
      u.lift.getWorldPosition(tmp)
      const foot = s.project(tmp.clone())
      tmp.y += PICK_HEIGHT
      const head = s.project(tmp)
      const half = Math.abs(foot.y - head.y) * 0.45
      if (py < head.y - half * 0.6 || py > foot.y + half * 0.3) return
      const d = Math.abs(px - foot.x)
      if (d < half && d < bestD) {
        best = i
        bestD = d
      }
    })
    return best
  }

  function down(e: PointerEvent) {
    const i = nearest(e)
    if (i >= 0) {
      setSelected(i)
      selectFn(units[i].id)
    }
  }
  host.addEventListener("pointerdown", down)
  s.start()

  return {
    background: kit.background,
    setMinds(list) {
      const keep = new Map(units.map((u) => [u.id, u]))
      const next: Unit[] = []
      list.forEach((m, i) => {
        const key = `${m.look.tone}.${m.look.eyes}.${m.look.hat}.${m.look.outfit}`
        let u = keep.get(m.id)
        if (u && u.key !== key) {
          u.mind.setLook(look3d(m.look))
          u.key = key
        }
        if (!u) {
          const group = new THREE.Group()
          const lift = new THREE.Group()
          const mind = figure({ ...look3d(m.look), mood: mood3d(m.mood), seed: m.id })
          lift.add(mind.group)
          const base = kit.pedestal(i, m.name ?? "")
          group.add(lift, base)
          s.scene.add(group)
          u = { id: m.id, group, lift, mind, base, tag: null, key }
          if (!reducedMotion) track(gsap.delayedCall(0.1 + 0.08 * i, () => u!.mind.poke(6)))
        }
        keep.delete(m.id)
        u.mind.setMood(mood3d(m.mood))
        if (m.forSale && !u.tag) {
          u.tag = saleTag()
          const [tx, ty, tz, ts] = kit.saleTag
          u.tag.position.set(tx, ty, tz)
          u.tag.scale.setScalar(ts)
          u.group.add(u.tag)
        } else if (!m.forSale && u.tag) {
          scrap(u.tag)
          u.tag = null
        }
        next.push(u)
      })
      keep.forEach((u) => {
        u.mind.dispose()
        scrap(u.group)
      })
      const selId = selected >= 0 ? units[selected]?.id : undefined
      units.splice(0, units.length, ...next)
      layout()
      frame(host.clientWidth || 1, host.clientHeight || 1, s.camera)
      const again = selId === undefined ? -1 : indexOf(selId)
      selected = again
      if (again >= 0) focusOn(again)
      s.render()
    },
    select(id) {
      const i = indexOf(id)
      if (i >= 0 && i !== selected) setSelected(i)
    },
    feed(id) {
      const i = indexOf(id)
      if (i < 0) return
      const kinds = ["strawberry", "donut", "cookie"] as const
      HM.feed(s, units[i].mind, kinds[Math.floor(Math.random() * 3)])
    },
    coin(id) {
      const i = indexOf(id)
      if (i < 0 || reducedMotion) return
      const u = units[i]
      for (let k = 0; k < 4; k++) {
        const coin = coinKit.make()
        coin.scale.setScalar(1.6)
        coin.position.set(u.group.position.x + (k - 1.5) * 0.3, 4.2 + k * 0.4, u.group.position.z + 0.75)
        coin.rotation.set(0, Math.random() * Math.PI, 0.25)
        s.scene.add(coin)
        track(gsap.to(coin.rotation, { x: Math.PI * 6, duration: 1.1 + k * 0.12, ease: "power2.out" }))
        track(
          gsap.to(coin.position, {
            y: 0.22,
            duration: 1 + k * 0.12,
            ease: "bounce.out",
            onComplete: () => {
              track(gsap.to(coin.scale, { x: 0.01, y: 0.01, z: 0.01, duration: 0.35, delay: 0.5, onComplete: () => { coin.parent?.remove(coin) } }))
            },
          }),
        )
      }
      track(gsap.delayedCall(0.9, () => u.mind.poke(4)))
    },
    celebrate(id) {
      const i = indexOf(id)
      if (i < 0) return
      const u = units[i]
      u.mind.mouth()
      u.mind.poke(8)
      if (!reducedMotion) track(gsap.fromTo(u.lift.position, { y: 0.22 }, { y: 0.9, duration: 0.28, yoyo: true, repeat: 1, ease: "power2.out" }))
    },
    anchor(id) {
      const i = indexOf(id)
      if (i < 0) return null
      s.camera.lookAt(s.target)
      s.camera.updateMatrixWorld()
      tmp.copy(units[i].group.position)
      tmp.y -= 0.5
      tmp.z += 1.05
      return s.project(tmp)
    },
    onSelect(fn) {
      selectFn = fn
    },
    onMove(fn) {
      moveFn = fn
    },
    dispose() {
      tweens.forEach((t) => t.kill())
      host.removeEventListener("pointerdown", down)
      units.forEach((u) => u.mind.dispose())
      kit.dispose()
      coinKit.dispose()
      s.dispose()
    },
  }
}

export function createPreview(host: HTMLElement, look: Look, reducedMotion: boolean, figure: Figure = (o) => HM.createMind(o)) {
  const stage = HM.createStage(host, { fov: 26, position: [0, 2.4, 9], target: [0, 1.05, 0], reducedMotion })
  if (!stage) return null
  const s = stage
  const mind = figure({ ...look3d(look), mood: "happy" })
  const base = pedestal(0.5, "#c8f751")
  s.scene.add(mind.group, base)
  let spin = 0
  s.onResize((w, h, camera) => {
    const tan = Math.tan((camera.fov * Math.PI) / 360)
    const dist = Math.max(1.9 / (tan * (w / h)), 2.15 / tan)
    s.target.set(0, 1.25, 0)
    camera.position.set(0, 1.25 + dist * 0.08, dist)
  })
  s.onFrame((t, dt) => {
    mind.update(t, dt)
    spin += dt * 0.35
    mind.group.rotation.y = Math.sin(spin) * 0.6 + s.pointer.x * 0.4
  })
  s.start()
  return {
    setLook(l: Look) {
      mind.setLook(look3d(l))
      mind.poke(5)
      if (reducedMotion) s.render()
    },
    dispose() {
      mind.dispose()
      s.dispose()
    },
  }
}
