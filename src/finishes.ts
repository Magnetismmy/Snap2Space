import * as T from 'three'

// One deterministic, periodic noise field shared by all surfaces. No network assets.
export type Grain =
  | 'wood'
  | 'timber'
  | 'paint'
  | 'paper'
  | 'cement'
  | 'slat'
  | 'tile'
  | 'cloth'
  | 'leather'
const configs: Record<Grain, [number, number, number]> = {
  // metres per repeat, base roughness, bump strength
  wood: [2.6, 0.53, 0.006],
  timber: [1, 0.49, 0.003],
  paint: [1.25, 0.92, 0.0015],
  paper: [1.5, 0.91, 0.003],
  cement: [2.6, 0.83, 0.006],
  slat: [2.6, 0.65, 0.017],
  tile: [2.6, 0.34, 0.005],
  cloth: [1, 0.95, 0.005],
  leather: [1, 0.54, 0.003],
}
const N = 512,
  mask = N - 1
let seed = 4711
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5
const noise = Float32Array.from({ length: N * N }, random)
const at = (x: number, y: number) => (y & mask) * N + (x & mask)
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (x: number) => x * x * (3 - 2 * x)
function field(x: number, y: number, step: number) {
  const u = x % step,
    v = y % step,
    a = x - u,
    b = y - v,
    s = smooth(u / step)
  return mix(
    mix(noise[at(a, b)], noise[at(a + step, b)], s),
    mix(noise[at(a, b + step)], noise[at(a + step, b + step)], s),
    smooth(v / step),
  )
}
const clouds = new Float32Array(N * N)
for (let y = 0; y < N; y++)
  for (let x = 0; x < N; x++) {
    let v = 0
    for (let step = 2; step <= 128; step *= 2) v = v * 0.74 + field(x, y, step)
    clouds[at(x, y)] = v
  }
function generate(style: Grain) {
  const board = style === 'wood',
    timber = board || style === 'timber'
  const size = timber || style === 'tile' ? N : 256
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!,
    image = ctx.createImageData(size, size)
  // Red stores height for bump mapping, green modulates roughness.
  const detail = new Uint8ClampedArray(size * size * 4)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = 4 * (y * size + x),
        a = at((x * N) / size, (y * N) / size),
        n = noise[a],
        cloud = clouds[a]
      let value = 238,
        height = 125,
        rough = 235
      if (timber) {
        const row = board ? y >> 5 : 0,
          px = (x + row * 113) & 511,
          plank = noise[at(px >> 8, row)]
        const v =
          (y + row * 37 + cloud * 3 + 2 * Math.sin((x * Math.PI) / 128)) & 511
        const fibre = noise[at(x >> 6, v)] * 29 + noise[at(x >> 4, v)] * 13
        const grain = Math.sin(v * 0.46 + 3 * cloud + plank * 5) * 8 + fibre
        const join = board && ((y & 31) === 0 || (px & 255) === 0)
        value = join ? 149 : 225 + grain + plank * 41 + cloud * 12 + n * 12
        height = join ? 35 : 155 + grain * 0.92 + n * 16
        rough = join ? 255 : 216 + grain + cloud * 25
      } else if (style === 'tile') {
        const grout = x % 128 === 0 || y % 128 === 0
        const vein = Math.pow(Math.max(0, 1 - Math.abs(cloud + 0.12) * 9), 3)
        value = grout
          ? 157
          : 241 + cloud * 18 + n * 9 - vein * 19 + noise[at(x >> 7, y >> 7)] * 8
        height = grout ? 25 : 170 + n * 6 + cloud * 5
        rough = grout ? 255 : 199 + cloud * 32 + n * 18
      } else if (style === 'slat') {
        value = x % 8 < 2 ? 111 : x % 8 === 2 ? 247 : 214 + cloud * 28 + n * 19
        height = x % 8 < 2 ? 32 : 180 + cloud * 12
      } else if (style === 'cloth' || style === 'paper') {
        const thread = (x & 1 ? 1 : -1) * (y & 2 ? 1 : -1)
        value = 225 + thread * 14 + cloud * 15 + n * 48 + noise[at(7, y)] * 15
        height = 118 + thread * 43 + n * 87
      } else if (style === 'leather') {
        value = 232 + cloud * 14 + n * 27
        rough = 194 + cloud * 32 + n * 78
        height = 120 + cloud * 40 + n * 102
      } else {
        const plaster = style === 'paint'
        value = plaster ? 248 + cloud * 6 + n * 12 : 230 + cloud * 36 + n * 24
        height = 122 + n * 82 + cloud * (plaster ? 13 : 66)
        rough = 228 + cloud * 32 + n * 19
      }
      image.data[i] = image.data[i + 1] = image.data[i + 2] = value
      image.data[i + 3] = 255
      detail[i] = height
      detail[i + 1] = rough
      detail[i + 3] = 255
    }
  ctx.putImageData(image, 0, 0)
  const map = new T.CanvasTexture(canvas),
    packed = new T.DataTexture(new Uint8Array(detail.buffer), size, size)
  map.colorSpace = T.SRGBColorSpace
  packed.flipY = true
  packed.generateMipmaps = true
  packed.magFilter = T.LinearFilter
  packed.minFilter = T.LinearMipmapLinearFilter
  packed.needsUpdate = true
  for (const t of [map, packed]) {
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.anisotropy = 4
    t.repeat.setScalar(1 / configs[style][0])
  }
  return { map, packed }
}
const patterns = new Map<Grain, ReturnType<typeof generate>>()
function pattern(style: Grain) {
  if (!patterns.has(style)) patterns.set(style, generate(style))
  return patterns.get(style)!
}
const finishes = new Map<string, T.MeshStandardMaterial>()
export function finishKind(preset: string): Grain {
  return Object.hasOwn(configs, preset) ? (preset as Grain) : 'paint'
}
export function textured(style: Grain, color: string) {
  const key = style + color
  if (!finishes.has(key)) {
    const { map, packed } = pattern(style),
      [, roughness, bumpScale] = configs[style]
    finishes.set(
      key,
      new T.MeshStandardMaterial({
        color,
        map,
        bumpMap: packed,
        bumpScale,
        roughness,
        roughnessMap: packed,
        side: T.DoubleSide,
      }),
    )
  }
  return finishes.get(key)!
}
export function swatch(preset: string, color: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 96
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = color
  ctx.fillRect(0, 0, 128, 96)
  ctx.globalCompositeOperation = 'multiply'
  ctx.drawImage(pattern(finishKind(preset)).map.image, 0, 0, 128, 96)
  return canvas.toDataURL()
}

// Sculta exports metre-space positions and normals but no UVs. Project along
// the dominant normal for each face so leather grain also covers vertical pads.
export function leatherUV(g: T.BufferGeometry) {
  if (g.attributes.uv) return
  const { position: p, normal: n } = g.attributes,
    uv = new T.BufferAttribute(new Float32Array(p.count * 2), 2)
  for (let i = 0; i < p.count; i++) {
    const x = Math.abs(n.getX(i)),
      y = Math.abs(n.getY(i)),
      z = Math.abs(n.getZ(i))
    uv.setXY(
      i,
      (x > y && x > z ? p.getZ(i) : p.getX(i)) * 2,
      (y > x && y > z ? p.getZ(i) : p.getY(i)) * 2,
    )
  }
  g.setAttribute('uv', uv)
}
