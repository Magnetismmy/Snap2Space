import catalog from '../skills/snap2space/references/catalog.json' with { type: 'json' }
import {
  add,
  diff,
  dot,
  edges,
  rad,
  round,
  type Item,
  type Scene,
  type Point,
  type Edge,
} from './core.ts'

export function frontSpec(item: Item) {
  if (item.model || !Object.hasOwn(catalog, item.prefab)) return
  const spec = catalog[item.prefab as keyof typeof catalog]
  if (spec.front === '+Z') return spec
}

const pairs: Record<string, { targets: string[]; range: number }> = {
  sofa: { targets: ['tea', 'lowTable'], range: 2.5 },
  velvet: { targets: ['tea', 'lowTable'], range: 2.5 },
  lounge: { targets: ['tea', 'lowTable'], range: 2 },
  shellSeat: { targets: ['tea', 'lowTable'], range: 2 },
  chair: { targets: ['table', 'office'], range: 1.8 },
  barberChair: { targets: ['mirror'], range: 2.6 },
  vintage: { targets: ['mirror'], range: 2.6 },
}

// Cast from the middle of the actual front edge, not the item's center.
// A passage through the wall has no solid surface to face.
function frontWall(i: Item, forward: Point, walls: Edge[], clearance: number) {
  const origin = add(i.positionXZ, forward, i.sizeWHD[2] / 2)
  let hit: { wall: string; gap: number } | undefined
  for (const e of walls) {
    const approach = -dot(e.n, forward)
    if (approach < 0.5) continue
    const gap = dot(diff(origin, e.a), e.n) / approach
    if (gap < -0.001 || gap >= clearance - 0.001 || (hit && gap >= hit.gap))
      continue
    const along = dot(diff(add(origin, forward, gap), e.a), e.u)
    if (along < 0 || along > e.len) continue
    if (
      e.holes.some(
        (h) =>
          h.kind === 'door' &&
          h.doorType === 'passage' &&
          Math.abs(along - h.centerM) < h.widthM / 2 &&
          i.baseM + i.sizeWHD[1] <= h.heightM,
      )
    )
      continue
    hit = { wall: e.wall.id, gap: round(Math.max(0, gap)) }
  }
  return hit
}

export function facingIssues(s: Scene) {
  const walls = edges(s)
  const warnings: string[] = []
  for (const i of s.items) {
    const spec = frontSpec(i)
    if (!spec) continue
    const a = rad(i.yawDeg)
    const f: Point = [Math.sin(a), Math.cos(a)]
    const hit = frontWall(i, f, walls, spec.frontClearanceM)
    if (hit) {
      const reverse: Point = [-f[0], -f[1]]
      const tip = frontWall(i, reverse, walls, spec.frontClearanceM)
        ? '请调整位置'
        : '请核对是否应转至 ' +
          round((((i.yawDeg + 180) % 360) + 360) % 360) +
          '°'
      warnings.push(
        i.id +
          '（' +
          spec.name +
          '）正面朝墙 ' +
          hit.wall +
          '，间距 ' +
          hit.gap +
          ' m，建议预留 ' +
          spec.frontClearanceM +
          ' m。' +
          tip,
      )
    }
    const pair = pairs[i.prefab]
    if (!pair) continue
    // Multiple tables/stations can share a room. A plausible forward target
    // takes precedence over a closer one behind the seat.
    let behind: Item | undefined,
      nearest = Infinity
    for (const other of s.items) {
      if (other.model || !pair.targets.includes(other.prefab)) continue
      const delta = diff(other.positionXZ, i.positionXZ)
      const distance = Math.hypot(...delta)
      if (distance > pair.range || distance < 0.001) continue
      const cos = dot(delta, f) / distance
      if (cos >= 0.5) {
        behind = undefined
        break
      }
      if (cos <= -0.7 && distance < nearest) {
        behind = other
        nearest = distance
      }
    }
    if (behind)
      warnings.push(
        i.id +
          '（' +
          spec.name +
          '）背向附近的 ' +
          behind.id +
          '（' +
          catalog[behind.prefab as keyof typeof catalog].name +
          '），请核对是否为一组',
      )
  }
  return warnings
}
