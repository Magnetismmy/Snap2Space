import * as T from 'three'
import { edges, stats, inside, add, type Scene, type Point } from './core'
export const presetsLight = {
  daylight: {
    label: '自然日光',
    kelvin: 4800,
    day: 94,
    lamps: 28,
    exposure: 100,
  },
  warm: { label: '暖光客厅', kelvin: 3000, day: 18, lamps: 82, exposure: 98 },
  shop: {
    label: '商铺中性光',
    kelvin: 4000,
    day: 46,
    lamps: 103,
    exposure: 105,
  },
  task: {
    label: '明亮工作灯',
    kelvin: 5200,
    day: 28,
    lamps: 128,
    exposure: 108,
  },
  evening: { label: '夜间氛围', kelvin: 2700, day: 0, lamps: 38, exposure: 88 },
}
export type LightSettings = {
  kelvin: number
  day: number
  lamps: number
  exposure: number
}
export function setting(k: keyof typeof presetsLight): LightSettings {
  const { kelvin, day, lamps, exposure } = presetsLight[k]
  return { kelvin, day, lamps, exposure }
}
export const defaults = setting('daylight')
export function lampColor(k: number) {
  // Approximate white balance, interpolated in linear RGB.
  const stops = [2400, 3000, 4000, 5000, 6500],
    tones = [0xffab60, 0xffc384, 0xffdcaf, 0xffebd3, 0xfffcff]
  const j = Math.max(
    1,
    stops.findIndex((x) => x >= k),
  )
  return new T.Color(tones[j - 1]).lerp(
    new T.Color(tones[j]),
    (k - stops[j - 1]) / (stops[j] - stops[j - 1]),
  )
}

// A tiny procedural room panorama for PBR reflections. Three prefilters
// it once and shares the result across metal, glass and rough surfaces.
export function interiorMap() {
  const w = 256,
    h = 128,
    pixels = new Uint16Array(w * h * 4)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const a = (x / w - 0.5) * Math.PI * 2,
        b = (y / h - 0.5) * Math.PI
      const dx = Math.cos(a),
        dz = Math.sin(a),
        side = Math.abs(dx) > Math.abs(dz)
      const u = (side ? dz : dx) / Math.max(Math.abs(dx), Math.abs(dz))
      const v = Math.tan(b) / Math.max(Math.abs(dx), Math.abs(dz))
      const pane =
        Math.abs(u) < 0.84 &&
        Math.abs(u) > 0.025 &&
        v > -0.31 &&
        v < 0.52 &&
        Math.abs(v - 0.26) > 0.014
      const sky = pane && side && dx < 0
      const strip = v > 0.86 && v < 1.07 && Math.abs(u) < 0.7
      // Dark mullions and tall shopfront panes give flat steel a legible
      // reflection even when the sun is behind the appliance.
      const storefront = !side && v > -0.36 && v < 0.63
      const glazing =
        Math.abs(u) < 0.16 || (Math.abs(u) > 0.46 && Math.abs(u) < 0.72)
      const t = storefront
        ? glazing
          ? 1.6 + v * 1.2
          : 0.065
        : sky
          ? 3.3 + v * 1.9
          : strip
            ? 5
            : v > 0.6
              ? 0.75
              : v < -0.47
                ? 0.24 + 0.08 * Math.cos(u * 17)
                : 0.47 + u * 0.16
      const rgb =
        sky || (storefront && glazing)
          ? [0.84, 0.93, 1]
          : v < -0.47
            ? [1, 0.78, 0.58]
            : [1, 0.96, 0.89]
      for (let c = 0; c < 4; c++)
        pixels[(y * w + x) * 4 + c] = T.DataUtils.toHalfFloat(
          c === 3 ? 1 : t * rgb[c],
        )
    }
  const map = new T.DataTexture(pixels, w, h, T.RGBAFormat, T.HalfFloatType)
  map.mapping = T.EquirectangularReflectionMapping
  map.needsUpdate = true
  return map
}
export class RoomLights {
  sun = new T.DirectionalLight(0xfff4e7)
  ambient = new T.HemisphereLight()
  fixtures = Array.from({ length: 4 }, () => new T.PointLight())
  pendants = Array.from({ length: 2 }, () => new T.PointLight())
  strength = 1
  constructor(privateScene: T.Scene) {
    privateScene.environment = interiorMap()
    privateScene.add(
      this.ambient,
      this.sun,
      this.sun.target,
      ...this.fixtures,
      ...this.pendants,
    )
    this.scene = privateScene
  }
  scene: T.Scene
  layout(s: Scene) {
    const { cx, cz, w, d } = stats(s),
      size = Math.max(4, w, d),
      es = edges(s),
      h = s.room.heightM
    const opening = es
      .filter((l) => l.holes.some((o) => o.kind === 'window'))
      .sort((a, b) => b.len - a.len)[0]
    const normal = opening?.n || [0.8, -0.6]
    this.sun.position.set(
      cx - size * (normal[0] + 0.35 * normal[1]),
      size * 1.03,
      cz - size * (normal[1] - 0.35 * normal[0]),
    )
    this.sun.target.position.set(cx, 0, cz)
    const fallback = add(add(es[0].a, es[0].u, es[0].len / 2), es[0].n, 0.1)
    this.strength = Math.max(
      0.12,
      Math.min(3, ((w * d) / 38) ** 0.54 * (h / 3) ** 0.85),
    )
    this.fixtures.forEach((l, j) => {
      let p: Point = [
        cx + (j % 2 ? 1 : -1) * 0.251 * w,
        cz + (j < 2 ? 1 : -1) * 0.25 * d,
      ]
      if (!inside(p, es)) {
        // Move a virtual downlight out of a concave room's missing corner.
        const start = p
        for (let k = 1; k <= 20; k++) {
          p = add(
            start,
            [fallback[0] - start[0], fallback[1] - start[1]],
            k / 20,
          )
          if (inside(p, es)) break
        }
      }
      l.position.set(p[0], h - 0.32, p[1])
      l.distance = Math.max(5, h * 2.4)
      l.decay = 1.85
    })
    const lamps = s.items.filter((i) =>
      ['light', 'lamp', 'rings', 'pendant', 'ceilingDisc'].includes(i.prefab),
    )
    this.pendants.forEach((l, k) => {
      const i = lamps[k]
      l.userData.enabled = !!i
      if (i)
        l.position.set(
          i.positionXZ[0],
          i.baseM + i.sizeWHD[1] * (i.prefab === 'lamp' ? 0.75 : 0.04),
          i.positionXZ[1],
        )
      l.distance = 3.4
      l.decay = 1.75
    })
  }
  apply(v: LightSettings, r: T.WebGLRenderer) {
    const day = v.day / 100,
      power = v.lamps / 100,
      color = lampColor(v.kelvin)
    this.sun.intensity = 2.25 * day
    this.ambient.color.set(0xe6f1ff).lerp(color, power / (day + power + 0.001))
    this.ambient.groundColor
      .copy(this.ambient.color)
      .multiply(new T.Color('#b69a81'))
    this.ambient.intensity = 0.14 + day * 0.72 + power * 0.74
    this.scene.environmentIntensity = 0.08 + day * 0.69 + power * 0.48
    this.fixtures.forEach((l) => {
      l.color.copy(color)
      l.intensity = power * 5.5 * this.strength
    })
    this.pendants.forEach((l) => {
      l.color.copy(color)
      l.intensity = l.userData.enabled ? power * 1.8 : 0
    })
    r.toneMappingExposure = v.exposure / 100
  }
}
