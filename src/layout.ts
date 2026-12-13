import {
  type Scene,
  type Point,
  stats,
  edges,
  inside,
  dot,
  diff,
  add,
  round,
  rad,
  intersects,
  type Edge,
} from './core.ts'
export type Placement = {
  roomId: string
  variantId: string
  x: number
  z: number
  angle: number
}
export const matches = (p: Placement, s: Scene) =>
  s.roomId === p.roomId && p.variantId === s.variantId
export function placement(s: Scene, x = 0, z = 0): Placement {
  return { roomId: s.roomId, variantId: s.variantId, x, z, angle: 0 }
}
export function transform(s: Scene, p: Placement): Scene {
  const b = stats(s),
    c = Math.cos(rad(p.angle)),
    a = Math.sin(rad(p.angle))
  const move = ([x, z]: Point): Point => [
    round(p.x + (x - b.cx) * c + (z - b.cz) * a),
    round(p.z - (x - b.cx) * a + (z - b.cz) * c),
  ]
  return {
    ...s,
    room: {
      ...s.room,
      walls: s.room.walls.map((l) => ({ ...l, startXZ: move(l.startXZ) })),
    },
    items: s.items.map((i) => ({
      ...i,
      positionXZ: move(i.positionXZ),
      yawDeg: i.yawDeg + p.angle,
    })),
  }
}
export function placed(scenes: Scene[], layout: Placement[]) {
  return layout.map((p) => {
    if (
      !p ||
      ![p.x, p.z, p.angle].every(
        (n) => Number.isFinite(n) && Math.abs(n) < 10000,
      )
    )
      throw Error('拼接位置无效')
    const s = scenes.find((s) => matches(p, s))
    if (!s) throw Error('拼接引用的房间不存在')
    return transform(s, p)
  })
}
export function bounds(scenes: Scene[]) {
  const b = scenes.map(stats),
    minX = Math.min(...b.map((s) => s.minX)),
    minZ = Math.min(...b.map((s) => s.minZ))
  const w = Math.max(...b.map((s) => s.minX + s.w)) - minX,
    d = Math.max(...b.map((s) => s.minZ + s.d)) - minZ
  return { minX, minZ, w, d, cx: minX + w / 2, cz: minZ + d / 2 }
}
export const doors = (s: Scene) =>
  edges(s).flatMap((e) =>
    e.holes
      .filter((h) => h.kind === 'door' && h.sillM <= 0.04 && h.heightM >= 1.65)
      .map((h) => ({ e, h, center: add(e.a, e.u, h.centerM) })),
  )
export function dock(anchor: Scene, s: Scene, ref: number, target: number) {
  const a = doors(anchor)[ref],
    b = doors(s)[target]
  if (!a || !b) throw Error('两边都需要落地门洞')
  const angle =
    ((Math.atan2(b.e.u[1], b.e.u[0]) - Math.atan2(-a.e.u[1], -a.e.u[0])) *
      180) /
    Math.PI
  const p = { ...placement(s), angle: round((angle + 360) % 360) }
  const dest = add(
    a.center,
    a.e.n,
    -(anchor.room.thicknessM + s.room.thicknessM),
  )
  const [x, z] = diff(dest, doors(transform(s, p))[target].center)
  return { ...p, x: round(x), z: round(z) }
}
function distance(p: Point, e: Edge) {
  return Math.hypot(
    ...diff(
      p,
      add(e.a, e.u, Math.max(0, Math.min(e.len, dot(e.u, diff(p, e.a))))),
    ),
  )
}
export function conflict(rooms: Scene[]) {
  for (let j = 1; j < rooms.length; j++)
    for (const left of rooms.slice(0, j)) {
      const right = rooms[j],
        a = edges(left),
        b = edges(right),
        gap = left.room.thicknessM + right.room.thicknessM - 0.004
      if (
        inside(a[0].a, b) ||
        inside(b[0].a, a) ||
        a.some((l) =>
          b.some(
            (r) =>
              intersects(l.a, l.b, r.a, r.b) ||
              distance(l.a, r) < gap ||
              distance(r.a, l) < gap,
          ),
        )
      )
        return left.name + ' 和 ' + right.name + ' 重叠，请拉开墙体或对接门洞'
    }
  return ''
}
export function bridges(rooms: Scene[]) {
  const result: {
    center: Point
    u: Point
    n: Point
    width: number
    depth: number
  }[] = []
  for (let j = 1; j < rooms.length; j++)
    for (const left of rooms.slice(0, j)) {
      const right = rooms[j]
      for (const a of doors(left))
        for (const b of doors(right)) {
          const delta = diff(b.center, a.center),
            depth = -dot(delta, a.e.n)
          if (
            dot(a.e.n, b.e.n) > -0.99999 ||
            Math.abs(dot(delta, a.e.u)) > 0.012 ||
            Math.abs(depth - left.room.thicknessM - right.room.thicknessM) >
              0.012
          )
            continue
          const width = Math.min(a.h.widthM, b.h.widthM) - 0.12
          if (width > 0.16)
            result.push({
              center: add(a.center, a.e.n, -depth / 2),
              u: a.e.u,
              n: a.e.n,
              width,
              depth,
            })
        }
    }
  return result
}
export function walkArea(rooms: Scene[]) {
  const paths = bridges(rooms),
    all = rooms.map(edges)
  return (p: Point) =>
    all.some((e) => inside(p, e)) ||
    paths.some(
      (b) =>
        Math.abs(dot(diff(p, b.center), b.u)) < b.width / 2 &&
        Math.abs(dot(diff(p, b.center), b.n)) <= b.depth / 2 + 0.004,
    )
}
