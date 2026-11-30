import * as THREE from "three"

const lin = (hex: string) => new THREE.Color(hex).convertSRGBToLinear()

export const COIN_RADIUS = 0.11
export const COIN_THICK = 0.031

function bodyGeometry() {
  const R = COIN_RADIUS
  const profile = [
    [0, 0.0105],
    [0.08, 0.0105],
    [0.086, 0.0148],
    [0.1, 0.0155],
    [0.107, 0.0128],
    [R, 0.0085],
    [R, -0.0085],
    [0.107, -0.0128],
    [0.1, -0.0155],
    [0.086, -0.0148],
    [0.08, -0.0105],
    [0, -0.0105],
  ].map(([x, y]) => new THREE.Vector2(x, y))
  const g = new THREE.LatheGeometry(profile, 64)
  g.computeVertexNormals()
  return g
}

function reedGeometry() {
  const g = new THREE.CylinderGeometry(COIN_RADIUS + 0.0006, COIN_RADIUS + 0.0006, 0.0165, 132, 1, true)
  const p = g.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)
    const z = p.getZ(i)
    const a = Math.atan2(z, x)
    const k = 1 + 0.022 * Math.sign(Math.sin(a * 66))
    p.setXYZ(i, x * k, p.getY(i), z * k)
  }
  g.computeVertexNormals()
  return g
}

function hatShape() {
  const s = new THREE.Shape()
  s.moveTo(-0.05, -0.034)
  s.lineTo(0.05, -0.034)
  s.quadraticCurveTo(0.054, -0.022, 0.044, -0.019)
  s.lineTo(0.03, -0.019)
  s.quadraticCurveTo(0.024, 0.02, 0.04, 0.036)
  s.quadraticCurveTo(0.046, 0.046, 0.034, 0.047)
  s.quadraticCurveTo(0.004, 0.044, -0.03, -0.019)
  s.lineTo(-0.044, -0.019)
  s.quadraticCurveTo(-0.054, -0.022, -0.05, -0.034)
  return s
}

function starShape(r: number, inner: number) {
  const s = new THREE.Shape()
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2
    const rr = i % 2 ? inner : r
    const x = Math.cos(a) * rr
    const y = Math.sin(a) * rr
    if (i === 0) s.moveTo(x, y)
    else s.lineTo(x, y)
  }
  s.closePath()
  return s
}

function relief(shape: THREE.Shape) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.0035, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.0012, bevelSegments: 2, curveSegments: 10 })
  g.rotateX(-Math.PI / 2)
  return g
}

export type CoinKit = { make: () => THREE.Group; dispose: () => void }

export function createCoinKit(low = false): CoinKit {
  const body = bodyGeometry()
  const reed = reedGeometry()
  const hat = relief(hatShape())
  const star = relief(starShape(0.042, 0.019))
  const gold = new THREE.MeshPhysicalMaterial({ color: lin("#f0b43c"), metalness: 1, roughness: 0.32, clearcoat: low ? 0 : 0.45, clearcoatRoughness: 0.25, emissive: lin("#6b4200"), emissiveIntensity: 0.35, side: THREE.DoubleSide })
  const shine = new THREE.MeshPhysicalMaterial({ color: lin("#ffd56b"), metalness: 1, roughness: 0.16, clearcoat: low ? 0 : 0.7, emissive: lin("#7a5200"), emissiveIntensity: 0.3 })
  const edge = new THREE.MeshPhysicalMaterial({ color: lin("#d99a2b"), metalness: 1, roughness: 0.42, emissive: lin("#4d2f00"), emissiveIntensity: 0.3 })
  return {
    make() {
      const g = new THREE.Group()
      const disc = new THREE.Mesh(body, gold)
      const ring = new THREE.Mesh(reed, edge)
      const top = new THREE.Mesh(hat, shine)
      top.position.y = 0.0102
      const bottom = new THREE.Mesh(star, shine)
      bottom.rotation.x = Math.PI
      bottom.position.y = -0.0102
      for (const x of [disc, ring, top, bottom]) {
        x.castShadow = !low
        g.add(x)
      }
      return g
    },
    dispose() {
      for (const x of [body, reed, hat, star]) x.dispose()
      for (const x of [gold, shine, edge]) x.dispose()
    },
  }
}
