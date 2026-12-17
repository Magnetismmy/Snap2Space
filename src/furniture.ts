import { espresso, bottles as bottleRow } from './fixtures'
import {
  palette,
  type Part,
  type Recipe,
} from '../skills/snap2space/scripts/recipe.mjs'
import * as T from 'three'
import { textured } from './finishes'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { presets } from './catalog'
import { fixture } from './sharedFixtures'
import { sanitary } from './sanitary'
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
        roughness: c === glass ? 0.09 : c === brass ? 0.28 : 0.65,
        metalness: c === glass ? 0.58 : c === brass ? 0.87 : 0.01,
      }),
    )
  return materials.get(c)!
}
type Finish = string | T.Material
const glow = new T.MeshStandardMaterial({
  color: '#fff6dc',
  emissive: '#ffdda4',
  emissiveIntensity: 1.7,
})
const brass = '#bd9351',
  dark = '#292722',
  cream = '#f5ebda',
  wood = '#9a623a',
  soil = '#453122',
  glass = '#b0c6c9'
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
  grad.addColorStop(0.6, 'rgba(60,34,14,.32)')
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
  m.userData.contact = true
  m.raycast = () => {}
  m.rotation.x = -Math.PI / 2
  m.scale.set(w * 1.48, d * 1.48, 1)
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
const customMats = new Map<string, T.Material>()
function partFinish(p: Pick<Part, 'material' | 'color'>, tint?: string) {
  const c = tint || p.color || palette[p.material]
  switch (p.material) {
    case 'oak':
    case 'walnut':
      return textured('timber', c)
    case 'fabric':
      return textured('cloth', c)
    case 'leather':
      return textured('leather', c)
    case 'stone':
      return textured('cement', c)
    case 'paint':
      return textured('paint', c)
    default: {
      const key = p.material + c
      if (!customMats.has(key))
        customMats.set(
          key,
          new T.MeshStandardMaterial({
            color: c,
            roughness: p.material === 'ceramic' ? 0.19 : 0.3,
            metalness: p.material === 'ceramic' ? 0 : 0.86,
          }),
        )
      return customMats.get(key)!
    }
  }
}
export function furniture(
  i: Item,
  tint?: string,
  model?: T.Object3D,
  recipe?: Recipe,
) {
  const p = i.prefab,
    base = presets[p] || presets.cabinet,
    c = tint || base[3],
    g = new T.Group(),
    root = new T.Group()
  if (!recipe && !model) recipe = fixture(p)
  function surface(m: Finish) {
    if (typeof m !== 'string') return m
    if (m === wood || m === '#e0b37c') return textured('timber', m)
    if (
      ['sofa', 'lounge', 'bed', 'rug'].includes(p) &&
      m !== dark &&
      m !== brass
    ) {
      if (p === 'rug' && i.sizeWHD[1] > 0.09) return paint(m)
      return textured('cloth', m)
    }
    if (m === c) {
      if (['wash', 'barberChair', 'vintage'].includes(p))
        return textured('leather', m)
      if (
        [
          'cabinet',
          'closet',
          'tea',
          'desk',
          'mirror',
          'shelf',
          'divider',
          'chair',
          'office',
          'table',
        ].includes(p)
      )
        return textured('timber', m)
    }
    return m
  }
  const B = (
    w: number,
    h: number,
    d: number,
    m: Finish,
    x: number,
    y: number,
    z: number,
    r = 0,
  ) =>
    box(
      g,
      w,
      h,
      d,
      surface(m),
      x,
      y,
      z,
      recipe ||
        ![
          'cabinet',
          'closet',
          'desk',
          'reception',
          'divider',
          'mirror',
          'plinth',
          'canvasArt',
          'lowTable',
        ].includes(p)
        ? r
        : 0,
    )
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
      surface(m),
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
      surface(m),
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
    const row = bottleRow(n)
    row.position.set(x, y, z)
    g.add(row)
  }
  if (recipe) {
    for (const part of recipe.parts) {
      const [w, h, d] = part.size,
        [x, b, z] = part.at,
        y = b + h / 2
      const m = partFinish(
        part,
        part.material === recipe.parts[0].material ? tint : undefined,
      )
      if (part.shape === 'box' && part.material === 'mirror') {
        const panel = B(w, h, d, m, x, y, z)
        // Reflection uses the local -Z face. Recipes face +Z.
        panel.rotation.y = Math.PI
        panel.userData.mirror = true
        panel.userData.mirrorFaceZ = -0.5
      } else if (part.shape === 'box') B(w, h, d, m, x, y, z, part.radius)
      else if (part.shape === 'sphere') S(w / 2, h / 2, d / 2, m, x, y, z)
      else C(w / 2, h, m, x, y, z).scale.z = d / 2
    }
  } else if (model) {
    const clone = model.clone()
    clone.traverse((m) => {
      if (m instanceof T.Mesh) {
        m.castShadow = m.receiveShadow = true
        if (tint) {
          if (m.userData.cloth) m.material = textured('cloth', tint)
          else if (m.userData.upholstery) m.material = textured('leather', tint)
          else if (
            i.model ||
            !['vintage', 'barberChair', 'shellSeat', 'velvet'].includes(p)
          )
            m.material = paint(tint)
        }
      }
    })
    g.add(clone)
  } else
    switch (p) {
      case 'toilet':
      case 'squatPan':
        sanitary(
          g,
          p === 'toilet',
          partFinish({ material: 'ceramic', color: c }),
          B,
        )
        break
      case 'ceilingDisc':
        C(0.19, 0.026, dark, 0, 0.078, 0)
        C(0.21, 0.035, c, 0, 0.051, 0)
        C(0.207, 0.005, brass, 0, 0.032, 0)
        C(0.198, 0.027, glow, 0, 0.016, 0, 0.19)
        break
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
        shape(g, arch(0.493, 2.024), glass, 0, 0.486, -0.162).userData.mirror =
          true
        for (const a of pair) {
          B(0.045, 1.23, 0.048, '#fff6d4', a * 0.492, 1.31, -0.12, 0.02)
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
      case 'reception': {
        B(3.95, 0.95, 0.88, textured('timber', '#4c3228'), 0, 0.54, 0, 0.04)
        B(4.1, 0.065, 0.96, brass, 0, 0.14, 0, 0.028)
        B(4.2, 0.84, 0.47, textured('tile', c), 0, 0.61, 0.29, 0.06)
        B(4.24, 0.06, 1.05, textured('cement', '#e6dbcd'), 0, 1.04, 0.01, 0.025)
        for (const a of pair) {
          B(0.36, 0.035, 0.23, dark, a * 1.12, 1.09, -0.24)
          B(0.05, 0.19, 0.045, brass, a * 1.12, 1.16, -0.24)
          B(0.51, 0.305, 0.026, dark, a * 1.12, 1.3, -0.24, 0.012).rotation.x =
            0.12
          B(0.078, 0.012, 0.22, brass, a * 0.56, 1.09, 0.23)
        }
        break
      }
      case 'rings': {
        for (let j = 0; j < 3; j++) {
          const radius = 1.26 - j * 0.28,
            y = 0.12 + j * 0.34
          for (const sign of [-1, 1]) {
            const ring = shape(
              g,
              geo('halo' + j, () => new T.TorusGeometry(radius, 0.03, 10, 88)),
              sign === 1 ? brass : glow,
              0,
              y + sign * 0.024,
              0,
            )
            ring.rotation.x = Math.PI / 2
          }
          for (let k = 0; k < 3; k++)
            C(
              0.006,
              1.54 - y,
              dark,
              Math.cos(2.094 * k + j) * radius,
              (1.54 + y) / 2,
              Math.sin(2.094 * k + j) * radius,
            )
        }
        C(0.21, 0.05, brass, 0, 1.54, 0)
        break
      }
      case 'column': {
        C(0.26, 4.6, textured('timber', c), 0, 2.3, 0)
        for (let j = 0; j < 28; j++)
          C(
            0.022,
            4.38,
            j % 4 ? c : brass,
            0.26 * Math.cos((j * Math.PI) / 14),
            2.3,
            0.26 * Math.sin((j * Math.PI) / 14),
          )
        for (const y of [0.09, 4.51]) C(0.31, 0.18, brass, 0, y, 0)
        break
      }
      case 'canvasArt': {
        B(3, 1.6, 0.052, brass, 0, 0.8, 0)
        B(2.96, 1.56, 0.02, textured('cloth', '#e5dbc6'), 0, 0.8, 0.032)
        const disk = (
          x: number,
          y: number,
          r: number,
          cl: string,
          z: number,
        ) => {
          C(r, 0.006, cl, x, y, z).rotation.x = Math.PI / 2
        }
        if (i.material === 'rust' || i.material === 'sage') {
          for (let k = 0; k < 6; k++)
            B(
              0.36,
              1.15 - 0.34 * Math.cos(k * 1.7),
              0.007,
              [c, brass, '#40463f'][k % 3],
              -0.99 + k * 0.4,
              0.8,
              0.051,
            ).rotation.z = 0.13
          disk(-0.38, 0.87, 0.47, '#cbaf82', 0.069)
        } else {
          disk(-0.56, 0.87, 0.63, c, 0.049)
          disk(0.18, 0.61, 0.47, '#2a3837', 0.056)
          disk(0.86, 1.11, 0.25, brass, 0.06)
          for (let j = 0; j < 16; j++)
            B(
              0.011,
              0.21 + 0.72 * Math.sin(j * 0.18),
              0.005,
              '#644b36',
              0.46 + j * 0.05,
              0.68,
              0.069,
            )
        }
        break
      }
      case 'plinth': {
        B(0.95, 0.78, 0.95, textured('cement', c), 0, 0.39, 0, 0.016)
        B(0.96, 0.025, 0.96, brass, 0, 0.78, 0)
        C(0.044, 0.22, brass, 0, 0.89, 0)
        for (const a of pair) {
          const loop = shape(
            g,
            geo(
              'sculpt',
              () => new T.TorusKnotGeometry(0.285, 0.068, 86, 12, 2, 3),
            ),
            a === 1 ? brass : dark,
            0,
            1.38,
            0,
          )
          loop.rotation.y = a * 0.57
          loop.scale.y = 1.16
        }
        break
      }
      case 'pendant': {
        C(0.01, 0.82, dark, 0, 0.65, 0)
        C(0.082, 0.103, brass, 0, 0.295, 0)
        C(0.069, 0.19, c, 0, 0.184, 0, 0.275)
        C(0.26, 0.018, glow, 0, 0.086, 0)
        S(0.069, 0.069, 0.069, glow, 0, 0.065, 0)
        break
      }
      case 'tree': {
        C(0.32, 0.56, textured('cement', '#c3bcb0'), 0, 0.28, 0, 0.26)
        C(0.303, 0.015, soil, 0, 0.56, 0)
        C(0.034, 1.56, wood, 0, 1.31, 0, 0.062)
        for (let j = 0; j < 13; j++) {
          const a = j * 2.4,
            r = 0.39 + 0.13 * Math.sin(j * 5),
            h = 1.36 + j * 0.083
          const v = new T.Vector3(Math.cos(a) * r, 0.47, Math.sin(a) * r)
          C(
            0.013,
            v.length(),
            wood,
            v.x / 2,
            h - 0.235,
            v.z / 2,
            0.02,
          ).quaternion.setFromUnitVectors(
            new T.Vector3(0, 1, 0),
            v.clone().normalize(),
          )
          for (let k = 0; k < 8; k++) {
            const angle = k * 2.4 + j,
              dist = 0.16 + Math.cos(j + k) * 0.09
            const leaf = shape(
              g,
              geo('leaf', () => {
                const leaf = new T.SphereGeometry(1, 10, 9),
                  pos = leaf.attributes.position
                for (let l = 0; l < pos.count; l++) {
                  const x = pos.getX(l),
                    y = pos.getY(l)
                  pos.setXYZ(
                    l,
                    0.084 * x * (1 - 0.42 * y),
                    0.249 * y,
                    0.009 * pos.getZ(l) + 0.041 * Math.abs(x) - 0.11 * y * y,
                  )
                }
                leaf.computeVertexNormals()
                return leaf
              }),
              [c, '#3f5c35', '#788744', '#354d32'][k % 4],
              v.x + Math.cos(angle) * dist,
              h + 0.11 * Math.cos(angle),
              v.z + Math.sin(angle) * dist,
            )
            leaf.rotation.set(0.7 + Math.cos(angle) * 0.45, angle, angle * 0.27)
          }
        }
        break
      }
      case 'lowTable': {
        for (const a of pair)
          C(
            0.174,
            0.304,
            textured('timber', '#554137'),
            0.46 * a,
            0.152,
            0,
            0.205,
          )
        B(1.62, 0.066, 0.8, textured('cement', c), 0, 0.333, 0, 0.032)
        B(0.39, 0.035, 0.258, '#363731', -0.24, 0.386, 0.038).rotation.y = 0.16
        B(0.29, 0.034, 0.225, cream, -0.24, 0.417, 0.04).rotation.y = -0.06
        C(0.12, 0.04, brass, 0.45, 0.389, 0, 0.09)
        break
      }
      case 'benchSeat': {
        B(2.3, 0.33, 0.72, wood, 0, 0.165, 0, 0.025)
        B(2.3, 0.16, 0.77, textured('leather', c), 0, 0.41, 0, 0.064)
        for (let j = 0; j < 14; j++)
          B(
            0.164,
            0.75,
            0.16,
            textured('leather', c),
            (j - 6.5) * 0.164,
            0.74,
            -0.32,
            0.051,
          ).rotation.x = -0.09
        break
      }
      case 'espresso':
        g.add(espresso(c))
        break
      case 'barStool': {
        for (const a of pair)
          for (const b of pair) C(0.018, 0.72, dark, 0.135 * a, 0.36, 0.135 * b)
        shape(
          g,
          geo('footRing', () => new T.TorusGeometry(0.19, 0.014, 8, 26)),
          brass,
          0,
          0.27,
          0,
        ).rotation.x = Math.PI / 2
        C(0.216, 0.085, textured('leather', c), 0, 0.738, 0)
        break
      }
      case 'velvet':
      case 'shellSeat':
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
        for (const a of pair)
          for (const b of pair)
            B(0.026, h, 0.026, dark, a * (w / 2 - 0.014), h / 2, b * 0.178)
        for (let j = 0; j < n; j++) {
          const y = 0.105 + ((h - 0.18) * j) / (n - 1)
          B(w - 0.054, 0.026, 0.38, c, 0, y, 0)
          B(w - 0.054, 0.026, 0.016, dark, 0, y - 0.026, -0.176)
          if (p === 'shelf' && j < n - 1)
            bottles(-0.53 + (j % 2) * 0.25, y + 0.013, 0.07, 8)
        }
        if (p === 'cart') bottles(-0.16, h - 0.062, 0)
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
        const chair = p === 'chair',
          thick = chair ? 0.022 : 0.032,
          leg = chair ? 0.032 : 0.052
        const dx = w / 2 - leg / 2 - 0.022,
          dz = d / 2 - leg / 2 - 0.022
        B(w, thick, d, c, 0, top - thick / 2, 0)
        for (const a of pair) {
          for (const b of pair) {
            B(leg, top - thick, leg, c, a * dx, (top - thick) / 2, b * dz)
          }
          B(leg * 0.52, 0.056, 2 * dz - leg, c, a * dx, top - thick - 0.028, 0)
          B(2 * dx - leg, 0.056, leg * 0.52, c, 0, top - thick - 0.028, a * dz)
          if (chair) {
            B(leg, h - top, leg, c, a * dx, (top + h) / 2, -dz)
            B(0.018, 0.025, 2 * dz - leg, c, a * dx, 0.21, 0)
          }
        }
        if (chair) {
          B(2 * dx - leg, 0.112, 0.021, c, 0, h - 0.061, -dz)
          B(2 * dx - leg, 0.036, 0.018, c, 0, 0.591, -dz)
        }
        if (p === 'office') {
          B(0.43, 0.49, 0.55, c, 0.41, top - 0.28, 0)
          for (let j = 0; j < 3; j++) {
            B(0.418, 0.154, 0.018, c, 0.41, top - 0.12 - 0.16 * j, 0.283)
            B(0.125, 0.009, 0.026, dark, 0.41, top - 0.09 - 0.16 * j, 0.304)
          }
        }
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
  if (i.baseM < 0.1 && p !== 'rug') {
    // Tight penumbra beneath the load-bearing surface, enabled in HQ.
    const [w, , d] = i.sizeWHD
    const spread = ['tree', 'plant'].includes(p)
      ? 0.47
      : ['barberChair', 'vintage'].includes(p)
        ? 0.76
        : 1
    const m = shape(
      root,
      geo('ground', () => new T.PlaneGeometry()),
      shadow,
      0,
      0.009,
      0,
    )
    m.scale.set(1.22 * w * spread, 1.22 * d * spread, 1)
    m.rotation.x = -Math.PI / 2
    m.castShadow = false
    m.raycast = () => {}
    m.visible = false
    m.userData.tightContact = true
  }
  return root
}
