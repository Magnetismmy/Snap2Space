import * as T from 'three'
import { box } from './furniture'
import { textured } from './finishes'
import { type Opening, rad } from './core'
import { doorSpec } from '../skills/snap2space/scripts/doors.mjs'

const steel = new T.MeshStandardMaterial({
  color: '#9d9c96',
  metalness: 0.69,
  roughness: 0.45,
})
const brass = new T.MeshStandardMaterial({
  color: '#c3a169',
  metalness: 0.84,
  roughness: 0.27,
})
const black = new T.MeshStandardMaterial({
  color: '#322e2a',
  metalness: 0.58,
  roughness: 0.38,
})
const pane = new T.MeshStandardMaterial({
  color: '#a0c8d2',
  opacity: 0.26,
  transparent: true,
  roughness: 0.09,
  metalness: 0.28,
  depthWrite: false,
})
export function doorLeaf(
  frame: T.Group,
  o: Opening,
  t: number,
  selected: boolean,
  blocked: boolean,
) {
  const spec = doorSpec(o),
    w = o.widthM,
    h = o.heightM
  const side = spec.out ? -1 : 1,
    glass = spec.finish === 'glass'
  const finish = glass
    ? black
    : spec.finish === 'white'
      ? textured('paint', '#f5f1e7')
      : textured('timber', spec.finish === 'oak' ? '#c59969' : '#785035')
  const pivots: { leaf: T.Group; sign: number }[] = []
  function shade(points: [number, number][]) {
    const s = new T.Shape(points.map(([x, z]) => new T.Vector2(x, -z)))
    const mark = new T.Mesh(
      new T.ShapeGeometry(s),
      new T.MeshBasicMaterial({
        color: blocked ? '#df3626' : '#e9a23e',
        transparent: true,
        opacity: 0.26,
        depthWrite: false,
        side: T.DoubleSide,
      }),
    )
    mark.rotation.x = -Math.PI / 2
    mark.position.set(-w / 2, 0.016 - o.sillM, t / 2)
    mark.raycast = () => {}
    mark.userData = { own: true, disposable: true }
    frame.add(mark)
  }
  if (selected)
    shade([
      [0, 0],
      [w, 0],
      [w, spec.depth],
      [0, spec.depth],
    ])
  if (spec.type === 'sliding' || spec.type === 'roller') {
    // A track stays inside the wall. The rolling curtain packs into the head
    // box, so its bottom edge rises but its slat spacing does not stretch.
    if (w < 0.15 || h < 0.25) return
    const clear = w - 0.1,
      rail = h - 0.055
    let percent = spec.amount
    const update: (f: number) => void =
      spec.type === 'sliding' ? slide() : roll()
    function slide() {
      const dir = o.slideTo === 'right' ? 1 : -1
      const width = clear / 2 + 0.009
      const mesh = new T.Group()
      for (const level of [0.014, rail - 0.014])
        box(frame, clear, 0.028, 0.093, black, 0, level, 0)
      for (const fixed of [true, false]) {
        const leaf = fixed ? new T.Group() : mesh
        frame.add(leaf)
        leaf.position.set(
          ((fixed ? dir : -dir) * clear) / 4,
          rail / 2,
          fixed ? -0.024 : 0.024,
        )
        box(
          leaf,
          width,
          rail - 0.045,
          0.017,
          glass ? pane : finish,
          0,
          0,
          0,
        ).castShadow = !glass
        for (const a of [-1, 1]) {
          box(
            leaf,
            0.035,
            rail - 0.035,
            0.034,
            black,
            ((width - 0.035) * a) / 2,
            0,
            0,
          )
          box(leaf, width, 0.044, 0.035, black, 0, a * (rail / 2 - 0.04), 0)
        }
        if (!fixed)
          box(
            leaf,
            0.022,
            Math.min(0.31, rail * 0.6),
            0.033,
            brass,
            -dir * (width / 2 - 0.052),
            0,
            0.03,
            0.007,
          )
      }
      return (f: number) => {
        mesh.position.x = (dir * clear * (f - 0.5)) / 2
      }
    }
    function roll() {
      const curtain = new T.Group(),
        housing = Math.min(0.19, h * 0.18),
        limit = rail - housing
      frame.add(curtain)
      box(
        frame,
        clear,
        housing,
        Math.max(t, 0.18),
        steel,
        0,
        rail - housing / 2,
        0,
        0.018,
      )
      for (const a of [-1, 1])
        box(
          frame,
          0.036,
          limit,
          0.083,
          steel,
          a * (clear / 2 - 0.012),
          limit / 2,
          0,
        )
      const n = Math.min(96, Math.max(2, Math.ceil(limit / 0.074))),
        step = limit / n
      const slats = Array.from({ length: n }, (_, k) =>
        box(
          curtain,
          clear - 0.015,
          step - 0.002,
          0.036,
          steel,
          0,
          limit - (k + 0.5) * step,
          0,
          0.006,
        ),
      )
      const bar = box(frame, clear, 0.037, 0.062, black, 0, 0.02, 0)
      return (f: number) => {
        const bottom = f * (limit - 0.04)
        bar.position.y = bottom + 0.02
        slats.forEach((slat, k) => {
          const top = limit - k * step,
            h = Math.min(step, top - bottom)
          slat.visible = h > 0.001
          if (slat.visible) {
            slat.scale.y = h / step
            slat.position.y = top - h / 2
          }
        })
      }
    }
    const set = (value: number) => {
      percent = value
      update(value / 100)
    }
    set(percent)
    frame.userData.door = {
      o,
      set,
      next: () => (percent > 0 ? 0 : 100),
      field: 'openPercent',
    }
    return
  }
  for (const { pivot, sign } of spec.leaves) {
    const leaf = new T.Group(),
      jamb = Math.min(0.05, spec.span * 0.09)
    const length = spec.span - jamb * (spec.leaves.length === 1 ? 2 : 1) - 0.004
    const height = h - 0.065
    if (length < 0.015 || height < 0.04) continue
    leaf.position.set(pivot - w / 2 + sign * jamb, 0.009, (side * t) / 2)
    frame.add(leaf)
    pivots.push({ leaf, sign })
    const centre = (sign * length) / 2
    if (glass) {
      box(leaf, length, height, 0.012, pane, centre, height / 2, 0).castShadow =
        false
      for (const a of [-1, 1]) {
        box(
          leaf,
          0.045,
          height,
          0.043,
          black,
          centre + (a * (length - 0.045)) / 2,
          height / 2,
          0,
        )
        box(
          leaf,
          length,
          0.065,
          0.044,
          black,
          centre,
          height / 2 + (a * (height - 0.065)) / 2,
          0,
        )
      }
    } else {
      box(leaf, length, height, 0.043, finish, centre, height / 2, 0, 0.005)
      if (length > 0.3 && height > 0.6)
        for (const f of [-1, 1]) {
          box(
            leaf,
            length - 0.17,
            height - 0.22,
            0.012,
            finish,
            centre,
            height / 2,
            f * 0.024,
            0.005,
          )
        }
    }
    if (length > 0.27 && height > 0.45) {
      const x = sign * (length - (glass ? 0.085 : 0.105)),
        y = Math.min(0.99, height * 0.53)
      for (const f of [-1, 1]) {
        box(
          leaf,
          0.048,
          glass ? 0.52 : 0.135,
          0.02,
          glass ? black : brass,
          x,
          y,
          f * 0.037,
          0.007,
        )
        for (const a of glass ? [-0.208, 0.208] : [0])
          box(leaf, 0.026, 0.027, 0.052, brass, x, y + a, f * 0.057, 0.005)
        box(
          leaf,
          glass ? 0.029 : 0.155,
          glass ? 0.475 : 0.029,
          0.03,
          brass,
          x - (glass ? 0 : sign * 0.054),
          y,
          f * 0.085,
          0.008,
        )
      }
    }
    if (selected) {
      const a = spec.out ? -t : 0
      shade([
        [pivot, a],
        ...Array.from({ length: 25 }, (_, k): [number, number] => [
          pivot + sign * spec.span * Math.cos((k * Math.PI) / 48),
          a + side * spec.span * Math.sin((k * Math.PI) / 48),
        ]),
      ])
    }
  }
  let angle = spec.angle
  function set(degrees: number) {
    angle = degrees
    for (const { leaf, sign } of pivots)
      leaf.rotation.y = -side * sign * rad(degrees)
  }
  set(angle)
  if (pivots.length)
    frame.userData.door = {
      o,
      set,
      next: () => (angle > 0 ? 0 : 90),
      field: 'angleDeg',
    }
}
export type Swing = {
  o: Opening
  field: 'openPercent' | 'angleDeg'
  set: (angle: number) => void
  next: () => number
}
