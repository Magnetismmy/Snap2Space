import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { presets } from './catalog'
import type { Item } from './core'
const geometries = new Map<string, T.BufferGeometry>(),
  materials = new Map<string, T.Material>()
function geo(key: string, make: () => T.BufferGeometry) {
  if (!geometries.has(key)) geometries.set(key, make())
  return geometries.get(key)!
}
export function paint(c: string) {
  if (!materials.has(c))
    materials.set(
      c,
      new T.MeshStandardMaterial({
        color: c,
        roughness: c === brass ? 0.32 : 0.68,
        metalness: c === brass ? 0.5 : 0.02,
      }),
    )
  return materials.get(c)!
}
type Finish = string | T.Material
const brass = '#bd9351',
  dark = '#292722',
  cream = '#f5ebda',
  wood = '#9a623a',
  soil = '#453122',
  glass = '#adc1c0'
export function shape(
  g: T.Object3D,
  geometry: T.BufferGeometry,
  c: Finish,
  x: number,
  y: number,
  z: number,
) {
  const m = new T.Mesh(geometry, typeof c === 'string' ? paint(c) : c)
  m.position.set(x, y, z)
  m.castShadow = true
  m.receiveShadow = true
  g.add(m)
  return m
}
export function box(
  g: T.Object3D,
  w: number,
  h: number,
  d: number,
  c: Finish,
  x: number,
  y: number,
  z: number,
  r = 0,
) {
  const m = shape(
    g,
    r
      ? geo([w, h, d, r].join(), () => new RoundedBoxGeometry(w, h, d, 2, r))
      : geo('unit', () => new T.BoxGeometry()),
    c,
    x,
    y,
    z,
  )
  if (!r) m.scale.set(w, h, d)
  return m
}
function arch(r: number, h: number) {
  return geo('arch' + r + h, () => {
    const p = new T.Shape()
    p.moveTo(-r, 0)
    p.lineTo(r, 0)
    p.lineTo(r, h - r)
    p.absarc(0, h - r, r, 0, Math.PI, false)
    p.closePath()
    return new T.ExtrudeGeometry(p, { depth: 0.035, bevelEnabled: false })
  })
}
function potShadow() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const x = c.getContext('2d')!,
    grad = x.createRadialGradient(64, 64, 0, 64, 64, 64)
  grad.addColorStop(0, 'rgba(45,22,7,.49)')
  grad.addColorStop(0.6, 'rgba(60,34,14,.20)')
  grad.addColorStop(1, 'rgba(48,24,9,0)')
  x.fillStyle = grad
  x.fillRect(0, 0, 128, 128)
  return new T.MeshBasicMaterial({
    map: new T.CanvasTexture(c),
    transparent: true,
    depthWrite: false,
  })
}
let shadow: T.Material
export function contact(
  g: T.Object3D,
  w: number,
  d: number,
  x = 0,
  z = 0,
  y = 0.008,
) {
  const m = shape(
    g,
    geo('ground', () => new T.PlaneGeometry()),
    (shadow ??= potShadow()),
    x,
    y,
    z,
  )
  m.castShadow = false
  m.raycast = () => {}
  m.rotation.x = -Math.PI / 2
  m.scale.set(w * 1.65, d * 1.65, 1)
}
export function fitModel(obj: T.Object3D, size: number[]) {
  const b = new T.Box3().setFromObject(obj),
    center = b.getCenter(new T.Vector3()),
    dims = b.getSize(new T.Vector3())
  const g = new T.Group()
  g.add(obj)
  obj.position.sub(new T.Vector3(center.x, b.min.y, center.z))
  g.scale.set(
    size[0] / (dims.x || 1),
    size[1] / (dims.y || 1),
    size[2] / (dims.z || 1),
  )
  return g
}
export function furniture(i: Item, tint?: string, model?: T.Object3D) {
  const p = i.prefab,
    base = presets[p] || presets.cabinet,
    c = tint || base[3],
    g = new T.Group(),
    root = new T.Group()
  const B = (
    w: number,
    h: number,
    d: number,
    m: Finish,
    x: number,
    y: number,
    z: number,
    r = 0,
  ) => box(g, w, h, d, m, x, y, z, r)
  function C(
    r: number,
    h: number,
    m: Finish,
    x: number,
    y: number,
    z: number,
    bot = r,
  ) {
    const v = shape(
      g,
      geo('c' + bot / r, () => new T.CylinderGeometry(1, bot / r, 1, 32)),
      m,
      x,
      y,
      z,
    )
    v.scale.set(r, h, r)
    return v
  }
  function S(
    w: number,
    h: number,
    d: number,
    m: Finish,
    x: number,
    y: number,
    z: number,
  ) {
    const a = shape(
      g,
      geo('sphere', () => new T.SphereGeometry(1, 16, 14)),
      m,
      x,
      y,
      z,
    )
    a.scale.set(w, h, d)
    return a
  }
  const pair = [-1, 1]
  function legs(x: number, z: number, h: number, m = dark, r = 0.032) {
    for (const a of pair)
      for (const b of pair) C(r, h, m, x * a, h / 2, z * b, r * 0.78)
  }
  function bottles(x: number, y: number, z: number, n = 4) {
    for (let k = 0; k < n; k++) {
      const h = 0.13 + 0.035 * (k % 3),
        a = x + k * 0.088,
        cl = [soil, cream, '#b48b55', '#475445'][k % 4]
      C(0.034, h, cl, a, y + h / 2, z)
      C(0.019, 0.032, dark, a, y + h + 0.016, z)
      C(0.035, 0.05, cream, a, y + h * 0.48, z)
    }
  }
  if (model) {
    const clone = model.clone()
    clone.traverse((m) => {
      if (m instanceof T.Mesh) {
        m.castShadow = m.receiveShadow = true
        if (tint) m.material = paint(tint)
      }
    })
    g.add(clone)
  } else
    switch (p) {
      case 'barberChair': {
        C(0.32, 0.055, dark, 0, 0.035, 0, 0.35)
        C(0.29, 0.025, brass, 0, 0.068, 0)
        C(0.094, 0.34, dark, 0, 0.235, 0)
        C(0.075, 0.14, brass, 0, 0.36, 0)
        B(0.69, 0.09, 0.61, dark, 0, 0.44, 0, 0.04)
        B(0.65, 0.17, 0.61, c, 0, 0.54, 0, 0.068)
        B(0.66, 0.48, 0.15, c, 0, 0.79, -0.266, 0.066).rotation.x = -0.12
        for (let j = -3; j <= 3; j++)
          B(0.077, 0.38, 0.09, c, j * 0.081, 0.795, -0.218, 0.036).rotation.x =
            -0.12
        B(0.35, 0.13, 0.135, c, 0, 1.075, -0.32, 0.04)
        for (const a of pair) {
          B(0.045, 0.22, 0.42, dark, 0.344 * a, 0.57, 0.01, 0.014)
          B(0.11, 0.08, 0.59, c, 0.349 * a, 0.708, 0, 0.036)
          B(0.035, 0.4, 0.035, brass, 0.23 * a, 0.31, 0.408).rotation.x = -0.5
        }
        B(0.55, 0.045, 0.2, dark, 0, 0.13, 0.56, 0.02)
        break
      }
      case 'mirror': {
        shape(g, arch(0.535, 2.1), brass, 0, 0.45, -0.203)
        shape(g, arch(0.493, 2.024), glass, 0, 0.486, -0.162)
        for (const a of pair) {
          B(0.045, 1.23, 0.048, '#fff6d4', a * 0.492, 1.31, -0.12, 0.02)
          B(0.033, 0.85, 0.01, '#d9e6e4', a * 0.27, 1.68, -0.122).rotation.z =
            -0.32
        }
        B(1.32, 0.19, 0.44, c, 0, 0.862, 0, 0.025)
        B(1.34, 0.04, 0.45, cream, 0, 0.976, 0, 0.012)
        B(0.004, 0.14, 0.01, dark, 0, 0.86, 0.22)
        for (const a of pair) B(0.13, 0.014, 0.02, brass, a * 0.33, 0.86, 0.232)
        bottles(-0.56, 1, 0.065)
        C(0.078, 0.103, dark, 0.48, 1.05, 0.06)
        break
      }
      case 'desk': {
        B(1.93, 0.94, 0.65, c, 0, 0.53, 0, 0.075)
        B(1.82, 0.13, 0.56, soil, 0, 0.065, 0, 0.035)
        for (let j = -20; j <= 20; j++)
          B(0.028, 0.92, 0.036, '#e0b37c', j * 0.044, 0.54, 0.327, 0.011)
        B(2, 0.089, 0.73, cream, 0, 1.04, 0, 0.04)
        B(0.4, 0.025, 0.22, dark, -0.45, 1.1, 0, 0.01)
        B(0.06, 0.2, 0.05, dark, -0.45, 1.18, 0)
        B(0.48, 0.31, 0.032, dark, -0.45, 1.34, 0, 0.016).rotation.x = 0.14
        C(0.095, 0.17, cream, 0.63, 1.17, 0, 0.068)
        for (let j = -2; j <= 2; j++)
          S(0.042, 0.13, 0.04, '#63714a', 0.63 + j * 0.038, 1.3, 0).rotation.z =
            -j * 0.53
        break
      }
      case 'plant': {
        C(0.235, 0.42, cream, 0, 0.21, 0, 0.165)
        C(0.217, 0.02, soil, 0, 0.418, 0)
        for (let k = 0; k < 23; k++) {
          const a = k * 2.4,
            r = 0.17 + 0.19 * Math.abs(Math.sin(k * 4)),
            h = 1.75 - (r - 0.17) * 4.3 - 0.2 * Math.sin(k * 7) ** 2
          const stem = new T.Vector3(Math.cos(a) * r, h - 0.41, Math.sin(a) * r)
          const rod = C(
            0.008,
            stem.length(),
            '#42552b',
            stem.x / 2,
            0.41 + stem.y / 2,
            stem.z / 2,
          )
          rod.quaternion.setFromUnitVectors(
            new T.Vector3(0, 1, 0),
            stem.clone().normalize(),
          )
          const leaf = S(
            0.098,
            0.29,
            0.026,
            [c, '#466735', '#809446', '#305438', '#628048'][k % 5],
            stem.x,
            h,
            stem.z,
          )
          leaf.rotation.order = 'YXZ'
          leaf.rotation.y = Math.PI / 2 - a
          leaf.rotation.x = 0.34 + r * 2.2
        }
        break
      }
      case 'sofa':
      case 'lounge': {
        const w = p === 'sofa' ? 2.14 : 1.04,
          n = p === 'sofa' ? 2 : 1
        legs(w / 2 - 0.14, 0.31, 0.19, wood, 0.049)
        B(w, 0.24, 0.84, c, 0, 0.235, 0, 0.09)
        B(w, 0.61, 0.22, c, 0, 0.55, -0.348, 0.098)
        for (const a of pair)
          B(0.19, 0.46, 0.88, c, a * (w / 2 - 0.09), 0.41, 0, 0.088)
        for (let j = 0; j < n; j++) {
          const x = ((j - (n - 1) / 2) * (w - 0.36)) / n
          B((w - 0.37) / n, 0.195, 0.688, c, x, 0.386, 0.078, 0.075)
          B((w - 0.37) / n, 0.464, 0.214, c, x, 0.64, -0.19, 0.082).rotation.x =
            -0.18
        }
        for (const a of pair)
          if (n === 2) {
            const m = B(
              0.395,
              0.4,
              0.166,
              a < 0 ? '#d18948' : cream,
              a * 0.63,
              0.65,
              0.034,
              0.074,
            )
            m.rotation.set(-0.26, 0.17 * a, -a * 0.32)
          }
        break
      }
      case 'tea': {
        C(0.43, 0.043, c, 0, 0.38, 0)
        C(0.18, 0.36, c, 0, 0.18, 0, 0.245)
        B(0.25, 0.023, 0.175, cream, -0.11, 0.414, 0).rotation.y = 0.22
        C(0.054, 0.095, cream, 0.151, 0.452, 0.06)
        C(0.045, 0.004, soil, 0.151, 0.501, 0.06)
        break
      }
      case 'lamp':
      case 'light': {
        if (p === 'lamp') {
          C(0.21, 0.04, dark, 0, 0.02, 0)
          C(0.019, 1.5, brass, 0, 0.75, 0)
          C(0.18, 0.36, c, 0, 1.45, 0, 0.28)
        } else {
          C(0.012, 0.66, dark, 0, 0.61, 0)
          C(0.066, 0.09, brass, 0, 0.377, 0)
          S(0.19, 0.19, 0.19, c, 0, 0.19, 0)
        }
        break
      }
      case 'rug':
        B(2.55, 0.015, 1.68, c, 0, 0.008, 0)
        for (const a of pair) {
          B(2.44, 0.002, 0.02, cream, 0, 0.016, 0.77 * a)
          B(0.02, 0.002, 1.56, cream, 1.21 * a, 0.016, 0)
        }
        break
      case 'divider':
        for (let j = 0; j < 17; j++)
          B(0.055, 2.65, 0.13, c, j * 0.096, 1.325, 0)
        break
      case 'cart':
      case 'shelf': {
        const w = p === 'cart' ? 0.48 : 1.4,
          h = p === 'cart' ? 0.86 : 2,
          n = p === 'cart' ? 3 : 5
        legs(w / 2 - 0.025, 0.17, h, dark, 0.02)
        for (let j = 0; j < n; j++) {
          const y = 0.105 + ((h - 0.18) * j) / (n - 1)
          B(w, 0.055, 0.39, c, 0, y, 0, 0.01)
          if (p === 'shelf' && j < n - 1)
            bottles(-0.53 + (j % 2) * 0.25, y + 0.03, 0.07, 8)
        }
        if (p === 'cart') bottles(-0.16, h - 0.045, 0)
        break
      }
      case 'bed':
        B(1.8, 0.3, 2.12, wood, 0, 0.15, 0, 0.04)
        B(1.79, 0.23, 2, c, 0, 0.405, 0, 0.09)
        B(1.8, 0.98, 0.12, c, 0, 0.49, -1, 0.05)
        for (const a of pair)
          B(0.68, 0.16, 0.42, cream, 0.42 * a, 0.57, -0.71, 0.075)
        B(1.82, 0.22, 1.32, '#888c79', 0, 0.49, 0.38, 0.08)
        break
      case 'chair':
      case 'table':
      case 'office': {
        const [w, h, d] = base[2],
          top = p === 'chair' ? 0.46 : h
        legs(w / 2 - 0.07, d / 2 - 0.07, top, c, 0.045)
        B(w, 0.065, d, c, 0, top - 0.033, 0, 0.028)
        if (p === 'chair') B(w, 0.43, 0.065, c, 0, 0.63, -d / 2, 0.028)
        if (p === 'office') B(0.48, 0.52, 0.6, c, 0.44, 0.445, 0, 0.022)
        break
      }
      case 'wash':
        B(0.65, 0.49, 1.24, dark, 0, 0.245, 0.2, 0.06)
        B(0.73, 0.22, 0.99, c, 0, 0.58, 0.33, 0.09).rotation.x = 0.22
        B(0.71, 0.49, 0.18, c, 0, 0.72, -0.21, 0.08).rotation.x = -0.42
        S(0.39, 0.235, 0.35, cream, 0, 0.82, -0.52)
        S(0.31, 0.055, 0.29, '#bfb9ad', 0, 1, -0.52)
        break
      default: {
        const [w, h, d] = base[2]
        B(w, h, d, c, 0, h / 2, 0, 0.018)
        for (const a of pair) {
          B(w / 2 - 0.012, h - 0.025, 0.045, c, (a * w) / 4, h / 2, d / 2, 0.01)
          B(0.015, 0.16, 0.035, brass, a * 0.038, h * 0.51, d / 2 + 0.04)
        }
      }
    }
  root.add(fitModel(g, i.sizeWHD))
  if (i.baseM < 0.1 && p !== 'rug')
    contact(root, i.sizeWHD[0], i.sizeWHD[2], 0, 0, 0.012)
  return root
}
