import { finishKind, textured } from './finishes'
import * as T from 'three'
import { doorLeaf } from './door'
import { doorIssues } from './core'
import { box, shape } from './furniture'
import { edges, stats, type Mat, type Scene, type Edge } from './core'
const cache = new Map<string, T.MeshStandardMaterial>()
export function finish(m: Mat, assets: Map<string, string>) {
  const photo = m.photo && assets.get(m.photo)
  if (!photo) return textured(finishKind(m.preset), m.color)
  if (!cache.has(photo)) {
    const map = new T.TextureLoader().load(photo, () =>
      window.dispatchEvent(new Event('s2s-texture')),
    )
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    cache.set(
      photo,
      new T.MeshStandardMaterial({ map, roughness: 0.8, side: T.DoubleSide }),
    )
  }
  return cache.get(photo)!
}
// Shared corner occlusion for the wall panels. The second UV set spans
// the entire wall, so opening boundaries do not introduce artificial seams.
let corner: T.CanvasTexture | undefined
function wallOcclusion() {
  if (corner) return corner
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const x = c.getContext('2d')!,
    im = x.createImageData(256, 256)
  for (let j = 0; j < 256; j++)
    for (let i = 0; i < 256; i++) {
      const k = (j * 256 + i) * 4
      im.data[k] =
        255 *
        (1 - 0.38 * Math.exp(-Math.min(i, 255 - i) * 0.17)) *
        (1 - 0.55 * Math.exp(-(255 - j) * 0.086) - 0.29 * Math.exp(-j * 0.085))
      im.data[k + 3] = 255
    }
  x.putImageData(im, 0, 0)
  corner = new T.CanvasTexture(c)
  corner.channel = 1
  return corner
}
export function buildRoom(
  s: Scene,
  assets: Map<string, string>,
  selected: string,
) {
  const group = new T.Group(),
    es = edges(s),
    b = stats(s),
    h = s.room.heightM,
    t = s.room.thicknessM
  const get = (id: string) => s.materials.find((m) => m.id === id)!
  const mat = (id: string) => finish(get(id), assets)
  const outline = new T.Shape(es.map((e) => new T.Vector2(e.a[0], -e.a[1])))
  const floor = shape(
    group,
    new T.ShapeGeometry(outline),
    mat(s.room.floor),
    0,
    0,
    0,
  )
  floor.rotation.x = -Math.PI / 2
  floor.userData = { id: 'floor', own: true }
  const slab = shape(
    group,
    new T.ExtrudeGeometry(outline, { depth: 0.18, bevelEnabled: false }),
    '#a78e76',
    0,
    -0.185,
    0,
  )
  slab.rotation.x = -Math.PI / 2
  slab.userData = { id: 'floor', own: true }
  const ceiling = shape(
    group,
    new T.ShapeGeometry(outline),
    mat(s.room.ceiling),
    0,
    h,
    0,
  )
  ceiling.rotation.x = -Math.PI / 2
  ceiling.material.side = T.DoubleSide
  ceiling.castShadow = false
  ceiling.userData = { id: 'ceiling', own: true }
  const backdrop = shape(
    group,
    new T.PlaneGeometry(b.w + 4, b.d + 4),
    new T.ShadowMaterial({ opacity: 0.17 }),
    b.cx,
    -0.205,
    b.cz,
  )
  backdrop.rotation.x = -Math.PI / 2
  backdrop.castShadow = false
  backdrop.raycast = () => {}
  backdrop.userData = { own: true, disposable: true }
  const glazing: T.MeshBasicMaterial[] = []
  const conflict =
    selected && doorIssues(s).some((i) => i.id === selected && i.blocked)
  const walls = es.map((e) => {
    const wall = new T.Group()
    group.add(wall)
    wall.position.set(e.a[0], 0, e.a[1])
    wall.rotation.y = -Math.atan2(e.u[1], e.u[0])
    wall.userData.id = e.wall.id
    const id = e.wall.material,
      m = mat(id),
      interior = m.clone(),
      photo = get(id).photo,
      active = selected === e.wall.id
    interior.aoMap = wallOcclusion()
    wall.userData.finish = interior
    const points = [
      0,
      e.len,
      ...e.holes.flatMap((o) => [
        o.centerM - o.widthM / 2,
        o.centerM + o.widthM / 2,
      ]),
    ].sort((a, b) => a - b)
    function segment(a: number, r: number, y: number, top: number) {
      if (top - y < 0.00001 || r - a < 0.00001) return
      const w = r - a,
        d = top - y,
        mid = (a + r) / 2
      const mesh = box(wall, w, d, t, interior, mid, y + d / 2, -t / 2)
      mesh.geometry = mesh.geometry.clone()
      mesh.userData.own = true
      const uv = mesh.geometry.attributes.uv
      const occlusion = new T.BufferAttribute(new Float32Array(uv.count * 2), 2)
      mesh.geometry.setAttribute('uv1', occlusion)
      for (let i = 0; i < uv.count; i++)
        occlusion.setXY(
          i,
          (a + uv.getX(i) * w) / e.len,
          (y + uv.getY(i) * d) / h,
        )
      for (let i = 0; i < uv.count; i++)
        uv.setXY(
          i,
          (a + uv.getX(i) * w) / (photo ? e.len : 1),
          (y + uv.getY(i) * d) / (photo ? h : 1),
        )
      if (y === 0) box(wall, w, 0.093, 0.025, '#91775e', mid, 0.047, 0.013)
      if (top === h)
        box(
          wall,
          w,
          0.025,
          t + 0.005,
          active ? '#f57430' : '#d3bfa6',
          mid,
          h,
          -t / 2,
        )
    }
    for (let j = 1; j < points.length; j++) {
      const a = points[j - 1],
        r = points[j],
        mid = (a + r) / 2
      let y = 0
      for (const o of e.holes
        .filter((o) => Math.abs(mid - o.centerM) < o.widthM / 2)
        .sort((a, b) => a.sillM - b.sillM)) {
        segment(a, r, y, o.sillM)
        y = o.sillM + o.heightM
      }
      segment(a, r, y, h)
    }
    box(wall, t, h, t, m, -t / 2, h / 2, -t / 2)
    const selectedFrame = new T.Group()
    group.add(selectedFrame)
    selectedFrame.position.copy(wall.position)
    selectedFrame.rotation.copy(wall.rotation)
    for (const o of e.holes) {
      const frame = new T.Group()
      frame.userData.id = o.id
      if (selected === o.id) selectedFrame.add(frame)
      else wall.add(frame)
      frame.position.set(
        o.centerM,
        o.sillM,
        -t * (o.kind === 'door' ? 0.5 : 0.37),
      )
      const c = selected === o.id ? '#ff772b' : '#393732',
        w = o.widthM,
        y = o.heightM
      for (const a of [-1, 1])
        box(frame, 0.05, y, t, c, a * (w / 2 - 0.025), y / 2, 0)
      box(frame, w, 0.052, t, c, 0, y - 0.026, 0)
      if (o.kind === 'window') {
        box(frame, w, 0.058, t + 0.12, '#cbb699', 0, 0.014, 0.03)
        box(frame, w, 0.03, 0.045, c, 0, y * 0.71, 0)
        for (const a of [-1, 1])
          box(frame, 0.033, y, 0.06, c, (a * w) / 6, y / 2, 0)
        const pane = box(
          frame,
          w,
          y,
          0.008,
          new T.MeshBasicMaterial({
            color: '#f1f8ff',
            transparent: true,
            opacity: 0.91,
            depthWrite: false,
          }),
          0,
          y / 2,
          -0.05,
        )
        glazing.push(pane.material as T.MeshBasicMaterial)
        pane.castShadow = false
        pane.userData.disposable = true
      } else {
        doorLeaf(frame, o, t, selected === o.id, !!conflict)
        const m = box(
          frame,
          w,
          y,
          0.015,
          new T.MeshBasicMaterial({
            transparent: true,
            opacity: 0,
            depthWrite: false,
          }),
          0,
          y / 2,
          0,
        )
        m.castShadow = false
        m.userData.disposable = true
      }
      if (selected === o.id)
        for (const axis of ['width', 'height']) {
          const knob = box(
            frame,
            0.155,
            0.155,
            0.15,
            '#ff732d',
            axis === 'width' ? w / 2 : 0,
            axis === 'height' ? y : y / 2,
            0.13,
            0.028,
          )
          knob.userData = { id: o.id, axis }
        }
    }
    const cut = new T.Group()
    cut.userData.id = e.wall.id
    group.add(cut)
    cut.position.copy(wall.position)
    cut.rotation.copy(wall.rotation)
    for (const o of e.holes)
      if (o.kind === 'door') {
        const sill = box(
          cut,
          o.widthM,
          0.028,
          t + 0.065,
          selected === o.id ? '#ff8834' : '#997655',
          o.centerM,
          0.012,
          -t / 2,
        )
        sill.userData.id = o.id
      }
    for (let j = 1; j < points.length; j++) {
      const a = points[j - 1],
        r = points[j],
        mid = (a + r) / 2
      if (
        !e.holes.some(
          (o) => !o.sillM && Math.abs(mid - o.centerM) < o.widthM / 2,
        )
      )
        box(
          cut,
          r - a,
          0.29,
          t,
          active ? '#ff8941' : '#e2d3bf',
          mid,
          -0.04,
          -t / 2,
        )
    }
    return { wall, cut, e }
  })
  return {
    group,
    ceiling,
    openSky: !!s.room.openSky,
    walls,
    b,
    glazing,
    shadow: backdrop.material as T.ShadowMaterial,
  }
}
export function splitWall(s: Scene, l: Edge) {
  if (l.holes.length) throw Error('请先移除此墙的门窗')
  s.room.walls.splice(l.i + 1, 0, {
    ...l.wall,
    id: 'w' + Date.now(),
    startXZ: [(l.a[0] + l.b[0]) / 2, (l.a[1] + l.b[1]) / 2],
  })
}
