import * as T from 'three'

// Sections run up the outside, over the lip, then down into the bowl.
// Each section has its own centre and superellipse exponent so the waste
// outlet can sit off centre without stretching the rim.
type Section = [
  y: number,
  rx: number,
  rz: number,
  z: number,
  exponent?: number,
  occlusion?: number,
]
function shell(rows: Section[], ring = false) {
  const n = 64,
    vertices: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  for (const [y, w, d, z, e = 2.3, shade = 1] of rows) {
    for (let j = 0; j < n; j++) {
      const a = (j * 2 * Math.PI) / n,
        x = Math.cos(a),
        t = Math.sin(a)
      const k = (Math.abs(x) ** e + Math.abs(t) ** e) ** (-1 / e)
      vertices.push(w * x * k, y, z + d * t * k)
      colors.push(shade, shade, shade)
    }
  }
  const end = (rows.length - 1) * n
  for (let i = 0; i < rows.length; i++) {
    const next = (i + 1) % rows.length
    if (!next && !ring) break
    for (let j = 0; j < n; j++) {
      const a = i * n + j,
        b = i * n + ((j + 1) % n),
        c = next * n + j,
        d = next * n + ((j + 1) % n)
      indices.push(a, c, b, b, c, d)
    }
  }
  if (!ring) {
    const bottom = vertices.length / 3,
      last = rows[rows.length - 1]
    vertices.push(0, rows[0][0], rows[0][3], 0, last[0], last[3])
    const shade = last[5] ?? 1
    colors.push(1, 1, 1, shade, shade, shade)
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n
      indices.push(bottom, j, k, bottom + 1, end + k, end + j)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

const bowl = shell([
  [0, 0.123, 0.226, -0.084, 3],
  [0.005, 0.132, 0.235, -0.084, 3],
  [0.014, 0.135, 0.238, -0.084, 3],
  [0.04, 0.134, 0.237, -0.084, 3],
  [0.113, 0.13, 0.239, -0.082, 3],
  [0.16, 0.133, 0.246, -0.075, 3],
  [0.187, 0.139, 0.263, -0.057, 2.8],
  [0.215, 0.15, 0.291, -0.029, 2.6],
  [0.25, 0.168, 0.317, -0.003, 2.5],
  [0.296, 0.181, 0.33, 0.01, 2.5],
  [0.35, 0.186, 0.335, 0.015, 2.5],
  [0.383, 0.186, 0.335, 0.015, 2.5],
  [0.393, 0.184, 0.333, 0.015, 2.5],
  [0.398, 0.177, 0.326, 0.015, 2.5],
  [0.399, 0.153, 0.214, 0.096],
  [0.397, 0.144, 0.196, 0.101],
  [0.391, 0.14, 0.19, 0.101],
  [0.375, 0.141, 0.19, 0.101, 2.3, 0.65],
  [0.36, 0.148, 0.196, 0.101, 2.3, 0.26],
  [0.334, 0.145, 0.192, 0.101, 2.3, 0.52],
  [0.291, 0.126, 0.166, 0.095, 2.3, 0.49],
  [0.26, 0.097, 0.125, 0.07, 2.3, 0.35],
  [0.244, 0.075, 0.09, 0.046, 2.3, 0.23],
  [0.23, 0.058, 0.066, 0.025, 2.3, 0.15],
  [0.212, 0.05, 0.055, 0.018],
  [0.194, 0.047, 0.049, 0.018],
])
const seat = shell(
  [
    [0.409, 0.163, 0.209, 0.114],
    [0.411, 0.172, 0.22, 0.114],
    [0.417, 0.177, 0.225, 0.114],
    [0.429, 0.177, 0.225, 0.114],
    [0.437, 0.17, 0.218, 0.114],
    [0.44, 0.149, 0.196, 0.114],
    [0.437, 0.13, 0.169, 0.114],
    [0.431, 0.119, 0.159, 0.114],
    [0.425, 0.117, 0.157, 0.114],
    [0.416, 0.12, 0.16, 0.114],
    [0.41, 0.129, 0.169, 0.114],
  ],
  true,
)
const lid = shell([
  [0, 0.162, 0.202, 0],
  [0.002, 0.177, 0.218, 0],
  [0.007, 0.18, 0.221, 0],
  [0.015, 0.176, 0.217, 0],
  [0.02, 0.157, 0.196, 0],
  [0.023, 0.105, 0.13, 0],
])
const tank = shell([
  [0.364, 0.158, 0.077, -0.257, 4],
  [0.394, 0.171, 0.088, -0.257, 4],
  [0.428, 0.174, 0.089, -0.257, 4],
  [0.697, 0.187, 0.093, -0.257, 4],
  [0.712, 0.185, 0.092, -0.257, 4],
  [0.716, 0.18, 0.088, -0.257, 4],
])
const cover = shell([
  [0.718, 0.181, 0.088, -0.257, 4],
  [0.721, 0.189, 0.093, -0.257, 4],
  [0.733, 0.19, 0.093, -0.257, 4],
  [0.74, 0.186, 0.089, -0.257, 4],
  [0.743, 0.178, 0.084, -0.257, 4],
])
const pan = shell([
  [0, 0.206, 0.298, 0, 6],
  [0.006, 0.217, 0.307, 0, 6],
  [0.022, 0.22, 0.31, 0, 6],
  [0.074, 0.22, 0.31, 0, 6],
  [0.086, 0.217, 0.307, 0, 6],
  [0.09, 0.208, 0.298, 0, 6],
  [0.09, 0.194, 0.284, 0, 6],
  [0.086, 0.187, 0.275, 0, 6, 0.73],
  [0.086, 0.125, 0.249, 0.008, 3, 0.73],
  [0.089, 0.117, 0.246, 0.008, 2.8],
  [0.09, 0.111, 0.241, 0.008, 2.8],
  [0.085, 0.105, 0.235, 0.008, 2.8],
  [0.07, 0.1, 0.224, 0.005, 2.7, 0.74],
  [0.054, 0.094, 0.205, -0.002, 2.6, 0.61],
  [0.042, 0.087, 0.173, -0.023, 2.3, 0.56],
  [0.035, 0.077, 0.122, -0.072, 2.3, 0.47],
  [0.031, 0.063, 0.079, -0.115, 2.3, 0.35],
  [0.026, 0.054, 0.056, -0.137, 2, 0.2],
  [0.012, 0.047, 0.047, -0.137, 2, 0.07],
  [0.005, 0.045, 0.045, -0.137, 2],
])
const chrome = new T.MeshStandardMaterial({
  color: '#b6c2c8',
  metalness: 0.86,
  roughness: 0.21,
})
const water = new T.MeshStandardMaterial({ color: '#48686c', roughness: 0.09 })
const shaded = new WeakMap<T.Material, T.Material>()
const plastic = new T.MeshStandardMaterial({
  color: '#f9f8f3',
  roughness: 0.29,
})
const disk = new T.CylinderGeometry(1, 1, 1, 48)
type Box = (
  w: number,
  h: number,
  d: number,
  m: T.Material | string,
  x: number,
  y: number,
  z: number,
  r?: number,
) => T.Mesh
export function sanitary(
  group: T.Group,
  seated: boolean,
  glaze: T.Material,
  box: Box,
) {
  let porcelain = shaded.get(glaze)
  if (!porcelain) {
    porcelain = glaze.clone()
    porcelain.vertexColors = true
    shaded.set(glaze, porcelain)
  }
  function add(geometry: T.BufferGeometry, material: T.Material) {
    const mesh = new T.Mesh(geometry, material)
    mesh.castShadow = mesh.receiveShadow = true
    group.add(mesh)
    return mesh
  }
  function oval(
    m: T.Material,
    rx: number,
    h: number,
    rz: number,
    x: number,
    y: number,
    z: number,
  ) {
    const v = add(disk, m)
    v.scale.set(rx, h, rz)
    v.position.set(x, y, z)
    return v
  }
  if (!seated) {
    add(pan, porcelain)
    oval(water, 0.048, 0.003, 0.048, 0, 0.013, -0.137)
    for (const sign of [-1, 1]) {
      for (let j = -6; j <= 6; j++)
        box(
          0.063 - 0.00055 * j * j,
          0.008,
          0.012,
          glaze,
          sign * 0.159,
          0.089,
          j * 0.032,
          0.004,
        )
    }
    box(0.244, 0.044, 0.055, glaze, 0, 0.104, -0.268, 0.021)
    box(0.095, 0.009, 0.007, '#758387', 0, 0.097, -0.24, 0.003)
    return
  }
  for (const piece of [bowl, tank, cover]) add(piece, porcelain)
  add(seat, plastic)
  const raised = add(lid, plastic)
  raised.rotation.x = -Math.PI / 2 - 0.058
  raised.position.set(0, 0.645, -0.125)
  oval(water, 0.066, 0.004, 0.08, 0, 0.238, 0.039)
  oval(chrome, 0.035, 0.005, 0.035, 0, 0.745, -0.257)
  oval(plastic, 0.03, 0.004, 0.03, 0, 0.748, -0.257)
  box(0.002, 0.001, 0.056, chrome, 0.007, 0.75, -0.257)
  for (const sign of [-1, 1]) {
    oval(chrome, 0.022, 0.024, 0.022, sign * 0.087, 0.41, -0.103)
    oval(chrome, 0.013, 0.057, 0.013, sign * 0.087, 0.425, -0.103).rotation.z =
      Math.PI / 2
    box(0.028, 0.02, 0.05, plastic, sign * 0.086, 0.424, -0.093, 0.008)
    box(0.025, 0.011, 0.04, plastic, sign * 0.137, 0.404, 0.19, 0.005)
    box(
      0.022,
      0.04,
      0.009,
      '#deded7',
      sign * 0.115,
      0.735,
      -0.126,
      0.004,
    ).rotation.x = -0.058
  }
}
