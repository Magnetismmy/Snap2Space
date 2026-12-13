import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// Batch repeated details by finish. Clones share both buffers and materials.
class Parts {
  batches = new Map<T.Material, T.BufferGeometry[]>()
  add(
    geom: T.BufferGeometry,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    rx = 0,
    rz = 0,
  ) {
    const list = this.batches.get(m) ?? []
    list.push(geom.rotateX(rx).rotateZ(rz).translate(x, y, z))
    this.batches.set(m, list)
  }
  build() {
    const group = new T.Group()
    for (const [m, list] of this.batches) {
      const mesh = new T.Mesh(mergeGeometries(list), m)
      mesh.castShadow = mesh.receiveShadow = true
      group.add(mesh)
    }
    return group
  }
}
const finish = (color: string, roughness: number, metalness = 0) =>
  new T.MeshStandardMaterial({ color, roughness, metalness })
const chrome = finish('#eef2f5', 0.14, 1),
  black = finish('#17191b', 0.32),
  enamel = finish('#f9f7ec', 0.18),
  ink = finish('#393126', 0.55)
function brushed() {
  const bytes = new Uint8Array(128 * 128 * 4)
  for (let i = 0; i < 128 * 128; i++) {
    const row = i >> 7
    const n = Math.sin(row * 83.31) * 0.08 + Math.sin(i * 574.23) * 0.024
    bytes.set([240 + n * 143, 198 + n * 500, 240 + n * 143, 255], 4 * i)
  }
  const map = new T.DataTexture(bytes, 128, 128)
  map.magFilter = T.LinearFilter
  map.generateMipmaps = true
  map.minFilter = T.LinearMipmapLinearFilter
  map.needsUpdate = true
  return map
}
const grain = brushed()
const steel = new T.MeshStandardMaterial({
  color: '#e2e6e9',
  roughness: 0.31,
  metalness: 1,
  roughnessMap: grain,
})
let machine: T.Group
export function espresso(color: string) {
  if (!machine) machine = buildMachine()
  const g = machine.clone()
  if (color !== '#bbc0bd') {
    let panel = panels.get(color)
    if (!panel) {
      panel = finish(color, 0.3, 0.42)
      panels.set(color, panel)
    }
    for (const mesh of g.children)
      if (mesh instanceof T.Mesh && mesh.material === steel)
        mesh.material = panel
  }
  return g
}
const panels = new Map<string, T.Material>()
function buildMachine() {
  const p = new Parts()
  const box = (
    w: number,
    h: number,
    d: number,
    m: T.Material,
    x: number,
    y: number,
    z: number,
  ) => p.add(new T.BoxGeometry(w, h, d), m, x, y, z)
  const cyl = (
    r: number,
    h: number,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    rx = 0,
  ) => p.add(new T.CylinderGeometry(r, r, h, 24), m, x, y, z, rx)
  const front = Math.PI / 2
  const led = new T.MeshStandardMaterial({
    emissive: 0xf8b056,
    color: 0xffefd1,
  })
  // Folded sheet panels, recessed splashback and slotted drip tray.
  box(0.77, 0.363, 0.185, steel, 0, 0.235, -0.153)
  box(0.73, 0.222, 0.009, chrome, 0, 0.194, -0.057)
  box(0.792, 0.046, 0.478, steel, 0, 0.061, -0.008)
  box(0.745, 0.007, 0.27, black, 0, 0.086, 0.089)
  for (let j = -27; j <= 27; j++)
    box(0.008, 0.005, 0.26, chrome, j * 0.0135, 0.092, 0.089)
  box(0.79, 0.138, 0.401, steel, 0, 0.393, -0.046)
  box(0.795, 0.009, 0.408, black, 0, 0.465, -0.046)
  box(0.8, 0.013, 0.415, chrome, 0, 0.476, -0.046)
  box(0.786, 0.067, 0.008, black, 0, 0.399, 0.158)
  box(0.79, 0.009, 0.014, chrome, 0, 0.328, 0.152)
  box(0.75, 0.007, 0.012, chrome, 0, 0.505, -0.233)
  for (const a of [-1, 1]) {
    for (const z of [-0.195, 0.169]) cyl(0.029, 0.04, black, a * 0.345, 0.02, z)
    box(0.013, 0.385, 0.275, steel, a * 0.39, 0.236, -0.106)
    box(0.012, 0.024, 0.395, steel, a * 0.389, 0.494, -0.046)
    const x = a * 0.158
    for (let j = -2; j <= 2; j++) {
      box(0.03, 0.025, 0.009, chrome, x + j * 0.039, 0.401, 0.164)
      box(
        0.019,
        0.003,
        0.002,
        j === 0 ? led : black,
        x + j * 0.039,
        0.401,
        0.169,
      )
    }
    cyl(0.059, 0.038, chrome, x, 0.306, 0.065)
    cyl(0.05, 0.012, black, x, 0.281, 0.065)
    cyl(0.055, 0.022, chrome, x, 0.264, 0.065)
    cyl(0.038, 0.017, steel, x, 0.245, 0.065)
    for (const k of [-1, 1])
      cyl(0.006, 0.021, chrome, x + k * 0.016, 0.228, 0.065)
    cyl(0.012, 0.069, chrome, x, 0.26, 0.136, front)
    cyl(0.018, 0.134, black, x, 0.26, 0.237, front)
    cyl(0.019, 0.006, chrome, x, 0.26, 0.173, front)
    cyl(0.032, 0.022, chrome, a * 0.326, 0.399, 0.171, front)
    cyl(0.028, 0.036, black, a * 0.326, 0.399, 0.198, front)
    box(0.003, 0.017, 0.002, enamel, a * 0.326, 0.412, 0.217)
    cyl(0.015, 0.044, chrome, a * 0.328, 0.309, 0.078)
    const path = new T.CatmullRomCurve3([
      new T.Vector3(a * 0.328, 0.3, 0.078),
      new T.Vector3(a * 0.35, 0.254, 0.09),
      new T.Vector3(a * 0.369, 0.221, 0.137),
      new T.Vector3(a * 0.37, 0.146, 0.146),
    ])
    p.add(new T.TubeGeometry(path, 14, 0.006, 10, false), chrome, 0, 0, 0)
    cyl(0.009, 0.022, steel, a * 0.37, 0.148, 0.146)
    // Hollow porcelain demitasse with a loop handle.
    p.add(
      lathe([
        [0, 0],
        [0.029, 0],
        [0.045, 0.058],
        [0.045, 0.066],
        [0.041, 0.066],
        [0.038, 0.047],
        [0.026, 0.006],
        [0, 0.006],
      ]),
      enamel,
      x,
      0.095,
      0.069,
    )
    p.add(
      new T.TorusGeometry(0.016, 0.004, 8, 24),
      enamel,
      x + a * 0.048,
      0.131,
      0.069,
    )
  }
  cyl(0.034, 0.017, chrome, 0, 0.397, 0.17, front)
  cyl(0.029, 0.004, enamel, 0, 0.397, 0.18, front)
  p.add(
    new T.BoxGeometry(0.003, 0.027, 0.002),
    black,
    -0.006,
    0.403,
    0.183,
    0,
    0.72,
  )
  for (let j = -4; j <= 4; j++)
    p.add(
      new T.BoxGeometry(0.0016, 0.005, 0.002),
      black,
      0.022 * Math.sin(j * 0.51),
      0.397 + 0.022 * Math.cos(j * 0.51),
      0.183,
      0,
      -j * 0.51,
    )
  return p.build()
}
function lathe(profile: number[][]) {
  return new T.LatheGeometry(
    profile.map(([x, y]) => new T.Vector2(x, y)),
    24,
  )
}
const rows = new Map<number, T.Group>()
export function bottles(n: number) {
  if (!rows.has(n)) {
    const p = new Parts()
    const glass = ['#462515', '#22342b', '#834a20', '#31332c'].map((c) =>
      finish(c, 0.17),
    )
    for (let k = 0; k < n; k++) {
      const x = k * 0.088,
        h = [0.132, 0.157, 0.177, 0.143][k % 4],
        r = k % 2 ? 0.03 : 0.034
      p.add(
        lathe([
          [0, 0],
          [r - 0.003, 0],
          [r, 0.004],
          [r, h - 0.018],
          [r - 0.002, h - 0.012],
          [0.014, h],
          [0.012, h + 0.004],
          [0.012, h + 0.03],
          [0, h + 0.03],
        ]),
        glass[k % 4],
        x,
        0,
        0,
      )
      p.add(
        new T.CylinderGeometry(0.014, 0.014, 0.021, 20),
        black,
        x,
        h + 0.026,
        0,
      )
      p.add(
        new T.CylinderGeometry(r + 0.0006, r + 0.0006, 0.062, 24),
        enamel,
        x,
        h * 0.45,
        0,
      )
      for (let j = 0; j < 3; j++)
        p.add(
          new T.BoxGeometry(j ? 0.019 : 0.028, j ? 0.0015 : 0.006, 0.002),
          ink,
          x,
          h * 0.45 + 0.01 - j * 0.008,
          r + 0.001,
        )
    }
    rows.set(n, p.build())
  }
  return rows.get(n)!.clone()
}
