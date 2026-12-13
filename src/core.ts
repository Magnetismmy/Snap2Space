import { Ajv2020 } from 'ajv/dist/2020.js'
import schema from '../docs/scene.schema.json' with { type: 'json' }
export type Point = [number, number]
export type Size = [number, number, number]
export type Item = {
  id: string
  prefab: string
  positionXZ: Point
  baseM: number
  yawDeg: number
  sizeWHD: Size
  material?: string
  model?: string
  locked?: boolean
}
export type Wall = {
  id: string
  startXZ: Point
  material: string
  locked?: boolean
}
export type Opening = {
  id: string
  wallId: string
  kind: 'door' | 'window'
  centerM: number
  widthM: number
  heightM: number
  sillM: number
  locked?: boolean
}
export type Mat = { id: string; preset: string; color: string; photo?: string }
export type Scene = {
  version: '0.1'
  roomId: string
  variantId: string
  revision: number
  name: string
  brief: string
  sources: { file: string; kind: string }[]
  room: {
    heightM: number
    thicknessM: number
    floor: string
    ceiling: string
    walls: Wall[]
  }
  openings: Opening[]
  materials: Mat[]
  items: Item[]
  notes: {
    id: string
    targetId: string
    author: 'user' | 'agent'
    text: string
    status: string
  }[]
}
export const uid = () =>
  's' + crypto.getRandomValues(new Uint32Array(2)).join('')
export const round = (v: number) => Math.round(v * 1000) / 1000
export const rad = (v: number) => (v * Math.PI) / 180
export const add = (a: Point, b: Point, k = 1): Point => [
  a[0] + k * b[0],
  a[1] + k * b[1],
]
export const diff = (a: Point, b: Point) => add(a, b, -1)
export const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1]
const cross = (a: Point, b: Point) => a[0] * b[1] - a[1] * b[0]
export function edges(s: Scene) {
  const w = s.room.walls
  return w.map((wall, i) => {
    const a = wall.startXZ,
      b = w[(i + 1) % w.length].startXZ,
      d = diff(b, a),
      len = Math.hypot(...d),
      u: Point = [d[0] / len, d[1] / len],
      n: Point = [-u[1], u[0]]
    return {
      wall,
      a,
      b,
      len,
      u,
      n,
      i,
      holes: s.openings.filter((h) => h.wallId === wall.id),
    }
  })
}
export type Edge = ReturnType<typeof edges>[0]
export function stats(s: Scene) {
  const e = edges(s),
    x = e.map((l) => l.a[0]),
    z = e.map((l) => l.a[1]),
    minX = Math.min(...x),
    minZ = Math.min(...z),
    w = Math.max(...x) - minX,
    d = Math.max(...z) - minZ
  return {
    minX,
    minZ,
    w,
    d,
    cx: minX + w / 2,
    cz: minZ + d / 2,
    area: round(e.reduce((a, l) => a + cross(l.a, l.b) / 2, 0)),
    wall: round(
      e.reduce((a, l) => a + l.len * s.room.heightM, 0) -
        s.openings.reduce((a, h) => a + h.widthM * h.heightM, 0),
    ),
  }
}
export function inside(p: Point, e: Edge[]) {
  let hit = false
  for (const { a, b } of e) {
    const q = diff(p, a),
      r = diff(b, a)
    if (Math.abs(cross(q, r)) < 1e-6 && dot(q, diff(p, b)) < 1e-6) return true
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < a[0] + (r[0] * q[1]) / r[1])
      hit = !hit
  }
  return hit
}
function intersects(a: Point, b: Point, c: Point, d: Point, strict = false) {
  const r = diff(b, a),
    t = diff(d, c),
    det = cross(r, t),
    q = diff(c, a)
  if (Math.abs(det) < 1e-8)
    return (
      !strict &&
      Math.abs(cross(q, r)) < 1e-8 &&
      Math.min(dot(q, r), dot(diff(d, a), r)) <= dot(r, r) &&
      Math.max(dot(q, r), dot(diff(d, a), r)) >= 0
    )
  const x = cross(q, t) / det,
    y = cross(q, r) / det,
    k = strict ? 1e-6 : -1e-6
  return Math.min(x, y) >= k && Math.max(x, y) <= 1 - k
}
export function corners(i: Item) {
  const [w, , d] = i.sizeWHD,
    a = rad(i.yawDeg),
    c = Math.cos(a),
    s = Math.sin(a)
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([x, z]) =>
    add(i.positionXZ, [
      (x * w * c + z * d * s) / 2,
      (z * d * c - x * w * s) / 2,
    ]),
  )
}
export function fits(i: Item, e: Edge[]) {
  const c = corners(i)
  return c.every(
    (p, k) =>
      inside(p, e) &&
      !e.some((l) => intersects(p, c[(k + 1) % 4], l.a, l.b, true)),
  )
}
export function overlap(a: Item, b: Item) {
  if (
    a.baseM >= b.baseM + b.sizeWHD[1] ||
    b.baseM >= a.baseM + a.sizeWHD[1] ||
    [a.prefab, b.prefab].includes('rug')
  )
    return false
  const x = corners(a),
    y = corners(b)
  return [a, b].every((i) =>
    [0, 90].every((o) => {
      const t = rad(i.yawDeg + o),
        axis: Point = [Math.cos(t), -Math.sin(t)],
        p = x.map((v) => dot(v, axis)),
        q = y.map((v) => dot(v, axis))
      return (
        Math.max(...p) > Math.min(...q) + 0.001 &&
        Math.max(...q) > Math.min(...p) + 0.001
      )
    }),
  )
}
export function place(s: Scene, i: Item) {
  const { cx, cz, w, d } = stats(s),
    e = edges(s)
  for (let k = 0; k < 2500; k++) {
    const r = Math.sqrt(k) / 54,
      a = k * 2.4
    i.positionXZ = [
      round(cx + w * r * Math.cos(a)),
      round(cz + d * r * Math.sin(a)),
    ]
    if (fits(i, e) && !s.items.some((j) => overlap(i, j))) return true
  }
  return false
}
export function moveWall(s: Scene, index: number, offset: number) {
  const es = edges(s),
    l = es[index],
    n = es.length
  for (const [j, p, t] of [
    [(index + n - 1) % n, l.a, index],
    [(index + 1) % n, l.b, (index + 1) % n],
  ] as const) {
    const u = es[j].u,
      k = dot(l.n, u)
    if (Math.abs(k) < 1e-6) throw Error('相邻墙平行，请先移动端点')
    s.room.walls[t].startXZ = add(p, u, offset / k).map(round) as Point
  }
  for (const edge of edges(s))
    for (const h of edge.holes)
      h.centerM = Math.max(
        h.widthM / 2,
        Math.min(h.centerM, edge.len - h.widthM / 2),
      )
}
export function calibrate(s: Scene, k: number) {
  if (!(k > 0)) throw Error('请提供有效长度')
  const scale = (v: number) => round(v * k)
  for (const l of s.room.walls) l.startXZ = l.startXZ.map(scale) as Point
  s.room.heightM = scale(s.room.heightM)
  s.room.thicknessM = scale(s.room.thicknessM)
  for (const h of s.openings)
    for (const p of ['centerM', 'sillM', 'widthM', 'heightM'] as const)
      h[p] = scale(h[p])
  for (const i of s.items) {
    i.positionXZ = i.positionXZ.map(scale) as Point
    i.sizeWHD = i.sizeWHD.map(scale) as Size
    i.baseM = scale(i.baseM)
  }
}
const check = new Ajv2020({ strict: false }).compile(schema)
export function validate(s: Scene) {
  if (!check(s))
    throw Error(
      '工程格式错误 ' +
        check.errors?.[0].instancePath +
        ' ' +
        check.errors?.[0].message,
    )
  const all = [
    ...s.items,
    ...s.openings,
    ...s.room.walls,
    ...s.notes,
    ...s.materials,
  ]
    .map((i) => i.id)
    .concat(s.roomId, 'floor', 'ceiling')
  if (new Set(all).size !== all.length)
    throw Error('对象 ID 重复或占用了保留名称')
  const e = edges(s),
    b = stats(s)
  if (
    b.area <= 0 ||
    b.w > 200 ||
    b.d > 200 ||
    s.room.heightM > 30 ||
    s.room.thicknessM > 3
  )
    throw Error('请检查轮廓方向或房间尺寸')
  const mats = new Set(s.materials.map((m) => m.id))
  if (
    [
      s.room.floor,
      s.room.ceiling,
      ...s.room.walls.map((w) => w.material),
      ...s.items.map((i) => i.material),
    ].some((m) => m && !mats.has(m))
  )
    throw Error('缺少材质')
  for (const l of e) {
    if (
      l.len < 0.1 ||
      e.some(
        (t) =>
          Math.abs(t.i - l.i) > 1 &&
          Math.abs(t.i - l.i) < e.length - 1 &&
          intersects(l.a, l.b, t.a, t.b),
      )
    )
      throw Error('墙体过短或轮廓自交')
    for (const h of l.holes) {
      if (
        h.centerM < h.widthM / 2 - 0.0001 ||
        h.centerM + h.widthM / 2 > l.len + 0.0001 ||
        h.sillM + h.heightM > s.room.heightM + 0.0001
      )
        throw Error('门窗超出墙面')
      if (
        l.holes.some(
          (t) =>
            t !== h &&
            Math.abs(t.centerM - h.centerM) <
              (t.widthM + h.widthM) / 2 - 1e-6 &&
            t.sillM < h.sillM + h.heightM &&
            h.sillM < t.sillM + t.heightM,
        )
      )
        throw Error('门窗重叠')
    }
  }
  if (s.openings.some((h) => !e.some((l) => l.wall.id === h.wallId)))
    throw Error('门窗缺少所属墙')
  for (const i of s.items)
    if (!fits(i, e) || i.baseM + i.sizeWHD[1] > s.room.heightM + 0.001)
      throw Error('家具超出房间，请调整位置或尺寸')
  return s
}
export function locks(old: Scene, s: Scene, allowUnlock = '') {
  const objects = (a: Scene) => [...a.items, ...a.openings, ...a.room.walls]
  const fingerprint = (a: Scene, id: string) => {
    const o = objects(a).find((t) => t.id === id),
      l = edges(a).find(
        (t) => t.wall.id === id || t.holes.some((h) => h.id === id),
      )
    return JSON.stringify([
      o,
      l?.a,
      l?.b,
      o && 'material' in o
        ? a.materials.find((m) => m.id === o.material)
        : null,
    ])
  }
  for (const o of objects(old))
    if (
      o.locked &&
      o.id !== allowUnlock &&
      fingerprint(old, o.id) !== fingerprint(s, o.id)
    )
      throw Error('涉及锁定对象，请先解锁')
}
