import type * as THREE from "three"

export type MoodName = "happy" | "flat" | "sad" | "asleep" | "ghost"
export type LookSpec = { tone: number | string; eyes: number; hat: number; outfit: number }

export interface Mind3D {
  group: THREE.Group
  setMood(mood: MoodName): void
  setLook(look: LookSpec): void
  poke(strength?: number): void
  mouth(): void
  update(t: number, dt: number): void
  dispose(): void
}

export interface Stage {
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  renderer: THREE.WebGLRenderer
  canvas: HTMLCanvasElement
  target: THREE.Vector3
  pointer: { x: number; y: number }
  key: THREE.DirectionalLight
  hemi: THREE.HemisphereLight
  onFrame(fn: (t: number, dt: number) => void): void
  onResize(fn: (w: number, h: number, camera: THREE.PerspectiveCamera) => void): void
  start(): void
  render(): void
  pick(e: { clientX: number; clientY: number }, objects: THREE.Object3D[]): Mind3D | null
  project(v: THREE.Vector3): { x: number; y: number }
  dispose(): void
}

export const HM: {
  createMind(o: LookSpec & { mood?: MoodName }): Mind3D
  createStage(host: HTMLElement, o?: { fov?: number; position?: [number, number, number]; target?: [number, number, number]; reducedMotion?: boolean }): Stage | null
  makeFood(kind: "strawberry" | "donut" | "cookie"): THREE.Object3D
  makeCoin(): THREE.Object3D
  contactShadow(radius: number): THREE.Mesh
  vinyl(hex: string, extra?: object): THREE.Material
  gold(): THREE.Material
  lin(hex: string): THREE.Color
  mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x?: number, y?: number, z?: number): THREE.Mesh
  feed(stage: Stage, mind: Mind3D, kind: "strawberry" | "donut" | "cookie", done?: () => void): void
  TOP: number
}
