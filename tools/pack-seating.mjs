// Read the upstream glTF and .bin pairs in the directory supplied as argv[2].
// Keep geometry only. Positions use signed 16-bit normalized coordinates,
// normals use signed 8-bit. Both attributes have 4-byte aligned strides.
import fs from 'node:fs'
import path from 'node:path'
import { gzipSync } from 'node:zlib'
for (const [name, out] of [
  ['GlamVelvetSofa', 'velvet'],
  ['SheenChair', 'shellSeat'],
]) {
  const base = path.join(process.argv[2], name)
  const a = JSON.parse(fs.readFileSync(base + '.gltf')),
    bin = fs.readFileSync(base + '.bin')
  if (bin.length !== a.buffers[0].byteLength) throw Error('Truncated buffer')
  const ext = ['KHR_mesh_quantization']
  const doc = {
    asset: {
      version: '2.0',
      copyright:
        'Wayfair, LLC. Eric Chadwick. ' +
        (out === 'velvet'
          ? '2021 CC BY 4.0 https://creativecommons.org/licenses/by/4.0/'
          : '2020 CC0 1.0') +
        ' Adapted geometry. ' +
        name,
    },
    scene: 0,
    scenes: [{ nodes: [0, 1, 2] }],
    nodes: [],
    meshes: [],
    extensionsRequired: ext,
    extensionsUsed: ext,
    bufferViews: [],
    accessors: [],
    buffers: [],
  }
  const segments = []
  let size = 0
  for (const [m, g] of a.meshes.slice(0, 3).entries()) {
    const p = g.primitives[0]
    function attr(id, kind) {
      const info = a.accessors[id],
        v = a.bufferViews[info.bufferView],
        start = (v.byteOffset || 0) + (info.byteOffset || 0)
      const index = kind === 'indices',
        pos = kind === 'position',
        stride = index ? 2 : pos ? 8 : 4
      const data = Buffer.alloc(Math.ceil((info.count * stride) / 4) * 4)
      const n = doc.accessors.length,
        acc = {
          bufferView: n,
          componentType: index ? 5123 : pos ? 5122 : 5120,
          count: info.count,
          type: info.type,
        }
      if (!index) acc.normalized = true
      if (pos) {
        acc.min = info.min.map((t) => Math.round(t * 16383.5))
        acc.max = info.max.map((t) => Math.round(t * 16383.5))
      }
      for (let j = 0; j < info.count; j++) {
        const offset = start + j * (v.byteStride || (index ? 2 : 12))
        if (index) data.writeUInt16LE(bin.readUInt16LE(offset), j * 2)
        else
          for (let k = 0; k < 3; k++) {
            const f = bin.readFloatLE(offset + 4 * k)
            if (pos) data.writeInt16LE(Math.round(f * 16383.5), j * 8 + k * 2)
            else data.writeInt8(Math.round(f * 127), j * 4 + k)
          }
      }
      doc.accessors.push(acc)
      doc.bufferViews.push({
        buffer: 0,
        byteOffset: size,
        byteLength: data.length,
        ...(index ? {} : { byteStride: stride }),
      })
      segments.push(data)
      size += data.length
      return n
    }
    doc.nodes.push({ mesh: m, name: a.nodes[m].name, scale: [2, 2, 2] })
    doc.meshes.push({
      primitives: [
        {
          attributes: {
            POSITION: attr(p.attributes.POSITION, 'position'),
            NORMAL: attr(p.attributes.NORMAL, 'normal'),
          },
          indices: attr(p.indices, 'indices'),
        },
      ],
    })
  }
  doc.buffers = [{ byteLength: size }]
  let json = JSON.stringify(doc)
  while (json.length % 4) json += ' '
  function words(...nums) {
    const b = Buffer.alloc(nums.length * 4)
    nums.forEach((n, i) => b.writeUInt32LE(n, i * 4))
    return b
  }
  const glb = Buffer.concat([
    words(0x46546c67, 2, 28 + json.length + size, json.length, 0x4e4f534a),
    Buffer.from(json),
    words(size, 0x004e4942),
    ...segments,
  ])
  fs.writeFileSync('public/' + out + '.mesh', gzipSync(glb, { level: 9 }))
}
