import { zones, blocks } from './doors.mjs'
// Run from the extracted project root. Never modifies the saved scene.
import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { measure } from './recipe.mjs'
const read = (file) =>
  JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
function run() {
  const [file, flag] = process.argv.slice(2)
  if (!file || (flag && !['--propose', '--check'].includes(flag)))
    throw Error(
      'node skills/snap2space/scripts/furniture.mjs furniture.json [--propose]',
    )
  const recipe = read(file),
    sizeWHD = measure(recipe)
  if (flag !== '--propose') {
    console.log(JSON.stringify({ ok: true, id: recipe.id, sizeWHD }))
    return
  }
  const idx = read('project.json'),
    entry = idx.scenes[idx.current]
  if (
    !entry ||
    ![entry.roomId, entry.variantId].every(
      (k) => typeof k === 'string' && /^[A-Za-z][a-zA-Z0-9_-]*$/.test(k),
    )
  )
    throw Error('无效的项目索引')
  const dir = path.join('rooms', entry.roomId, entry.variantId),
    src = path.join(dir, 'scene.json')
  if (entry.roomId.startsWith('showcase_') && entry.variantId === 'A')
    throw Error('样板方案 A 只读，请在网页复制为 B 后重试')
  const original = fs.readFileSync(src, 'utf8'),
    scene = JSON.parse(original)
  if (
    scene.roomId !== entry.roomId ||
    scene.variantId !== entry.variantId ||
    scene.revision !== entry.revision
  )
    throw Error('工程刚刚变化，请等待同步并重试')
  if (scene.sceneLocked)
    throw Error('场景已锁定，请在网页解锁或复制后编辑')
  if (
    scene.variantId === 'A' &&
    scene.revision === 1 &&
    scene.name === '木序理发工作室' &&
    scene.notes.some(
      (n) => n.author === 'agent' && n.text.startsWith('演示空间按 8 × 6 米'),
    )
  )
    throw Error('旧版样板方案 A 只读，请先复制')
  scene.recipes ??= []
  const old = scene.recipes.find((r) => r.id === recipe.id)
  if (old && JSON.stringify(old) !== JSON.stringify(recipe))
    throw Error('同名家具配方已存在，请换新 id')
  if (!old) scene.recipes.push(recipe)
  if (scene.recipes.length > 32) throw Error('配方数量超过 32')
  const [w, h, d] = sizeWHD,
    points = scene.room.walls.map((l) => l.startXZ)
  if (h > scene.room.heightM) throw Error('家具超过层高')
  const xs = points.map((p) => p[0]),
    zs = points.map((p) => p[1]),
    minX = Math.min(...xs),
    maxX = Math.max(...xs),
    minZ = Math.min(...zs),
    maxZ = Math.max(...zs)
  // Conservative AABBs for rotated furniture. Reserve the entrance to each door.
  const obstacles = scene.items
    .filter((i) => i.prefab !== 'rug' && i.baseM < h)
    .map((i) => {
      const t = (i.yawDeg * Math.PI) / 180,
        c = Math.abs(Math.cos(t)),
        s = Math.abs(Math.sin(t)),
        [a, , b] = i.sizeWHD
      return [...i.positionXZ, (c * a + s * b) / 2, (s * a + c * b) / 2]
    })
  const walls = points.map(([x, z], i) => {
    const [u, v] = points[(i + 1) % points.length],
      dx = u - x,
      dz = v - z
    return { x, z, u, v, dx, dz }
  })
  const reserved = zones(scene)
  function fits(x, z) {
    if (
      reserved.some((zone) =>
        blocks(zone, { positionXZ: [x, z], sizeWHD, yawDeg: 0, baseM: 0 }),
      )
    )
      return false
    if (
      obstacles.some(
        ([a, b, r, t]) =>
          Math.abs(x - a) < r + w / 2 + 0.025 &&
          Math.abs(z - b) < t + d / 2 + 0.025,
      )
    )
      return false
    let inside = false
    for (const l of walls) {
      if (l.z > z !== l.v > z && x < l.x + (l.dx * (z - l.z)) / l.dz)
        inside = !inside
      // Clip each wall segment against the candidate footprint.
      let lo = 0,
        hi = 1
      for (const [q, delta, r] of [
        [l.x - x, l.dx, w / 2 + 0.005],
        [l.z - z, l.dz, d / 2 + 0.005],
      ]) {
        if (!delta) {
          if (Math.abs(q) > r) lo = 2
          continue
        }
        const a = (-r - q) / delta,
          b = (r - q) / delta
        lo = Math.max(lo, Math.min(a, b))
        hi = Math.min(hi, Math.max(a, b))
      }
      if (lo <= hi) return false
    }
    return inside
  }
  let positionXZ
  for (let j = 0; j < 6000; j++) {
    const a = j * 2.399963,
      r = Math.sqrt(j / 6000) * 0.7
    const x = +((maxX + minX) / 2 + Math.cos(a) * r * (maxX - minX)).toFixed(3)
    const z = +((maxZ + minZ) / 2 + Math.sin(a) * r * (maxZ - minZ)).toFixed(3)
    if (fits(x, z)) {
      positionXZ = [x, z]
      break
    }
  }
  if (!positionXZ)
    throw Error('没有找到可用空位，缩小尺寸或在网页模型库手动导入配方')
  const id = 's' + randomUUID()
  scene.items.push({
    id,
    prefab: recipe.id,
    positionXZ,
    sizeWHD,
    baseM: 0,
    yawDeg: 0,
  })
  const proposal = {
    baseRevision: scene.revision,
    summary: '添加 ' + recipe.name + ' · ' + sizeWHD.join(' × ') + ' m',
    addressedNoteIds: [],
    scene,
  }
  if (fs.readFileSync(src, 'utf8') !== original)
    throw Error('工程已修改，请重试')
  const target = path.join(dir, 'proposals', id + '.json')
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.writeFileSync(target, JSON.stringify(proposal, null, 2), { flag: 'wx' })
  console.log(JSON.stringify({ ok: true, target, positionXZ, sizeWHD }))
}
try {
  run()
} catch (e) {
  console.error(JSON.stringify({ ok: false, error: e.message }))
  process.exitCode = 1
}
