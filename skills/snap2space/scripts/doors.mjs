// Shared by the editor and the offline furniture helper. X is measured from
// the opening's start jamb, Z points into the room. All lengths are metres.
export function doorSpec(o) {
  const type = o.doorType ?? (o.widthM > 1.25 ? 'double' : 'single')
  const span = o.widthM / (type === 'double' ? 2 : 1)
  const linear = type === 'sliding' || type === 'roller'
  const hinges =
    type === 'passage' || linear
      ? []
      : type === 'double'
        ? [1, -1]
        : [o.hinge === 'right' ? -1 : 1]
  return {
    type,
    span,
    linear,
    amount: linear ? (o.openPercent ?? 0) : (o.angleDeg ?? 0),
    depth: o.clearanceM ?? 0.6,
    angle: o.angleDeg ?? 0,
    out: !!hinges.length && o.swing === 'out',
    finish:
      o.doorFinish ??
      (type === 'double' || type === 'sliding' ? 'glass' : 'oak'),
    leaves: hinges.map((sign) => ({ pivot: sign === 1 ? 0 : o.widthM, sign })),
  }
}
export function zones(scene) {
  const walls = scene.room.walls
  return scene.openings
    .filter((o) => o.kind === 'door')
    .map((o) => {
      const j = walls.findIndex((w) => w.id === o.wallId)
      if (j < 0) throw Error('门缺少所属墙')
      const [x, z] = walls[j].startXZ,
        [u, v] = walls[(j + 1) % walls.length].startXZ
      const len = Math.hypot(u - x, v - z),
        c = (u - x) / len,
        s = (v - z) / len
      const start = o.centerM - o.widthM / 2,
        spec = doorSpec(o)
      const point = (a, b) => [
        x + c * (start + a) - s * b,
        z + s * (start + a) + c * b,
      ]
      const access = [
        point(0, 0),
        point(o.widthM, 0),
        point(o.widthM, spec.depth),
        point(0, spec.depth),
      ]
      // Tangents bound the entire sweep, even between sampled angles.
      const arcs = spec.out
        ? []
        : spec.leaves.map(({ pivot, sign }) => {
            const pts = [point(pivot, 0), point(pivot + sign * spec.span, 0)],
              r = spec.span / Math.cos(Math.PI / 64)
            for (let i = 0; i < 16; i++) {
              const a = ((i + 0.5) * Math.PI) / 32
              pts.push(point(pivot + sign * r * Math.cos(a), r * Math.sin(a)))
            }
            pts.push(point(pivot, spec.span))
            return pts
          })
      return { door: o, access, arcs }
    })
}
export function polygonsOverlap(a, b) {
  for (const points of [a, b])
    for (let k = 0; k < points.length; k++) {
      const [x, z] = points[k],
        [u, v] = points[(k + 1) % points.length]
      const project = ([p, q]) => p * (v - z) - q * (u - x)
      const aa = a.map(project),
        bb = b.map(project)
      if (
        Math.min(...aa) >= Math.max(...bb) - 1e-8 ||
        Math.min(...bb) >= Math.max(...aa) - 1e-8
      )
        return false
    }
  return true
}
export function blocks(zone, item) {
  const { door: o, access, arcs } = zone
  const [w, h, d] = item.sizeWHD
  if (
    item.baseM >= o.sillM + o.heightM ||
    item.baseM + h <= o.sillM ||
    (item.baseM + h <= 0.025 && item.prefab === 'rug')
  )
    return false
  const a = (item.yawDeg * Math.PI) / 180,
    c = Math.cos(a),
    s = Math.sin(a),
    [x, z] = item.positionXZ
  const footprint = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([i, j]) => [
    x + (i * w * c + j * d * s) / 2,
    z + (j * d * c - i * w * s) / 2,
  ])
  return (
    polygonsOverlap(footprint, access) ||
    arcs.some((arc) => polygonsOverlap(footprint, arc))
  )
}
