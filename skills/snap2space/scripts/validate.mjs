import fs from 'node:fs'
import path from 'node:path'
import { checkProposal } from '../../../src/proposal.ts'
import { facingIssues } from '../../../src/facing.ts'
import { placed, conflict, bridges, walkArea } from '../../../src/layout.ts'
import {
  edges,
  doorIssues,
  overlap,
  corners,
  round,
  diff,
  dot,
  add,
  validate,
} from '../../../src/core.ts'

const read = (file) =>
  JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
function inspectLayout() {
  const index = read('project.json')
  const errors = [],
    warnings = [],
    seen = new Set()
  const scenes = index.scenes.map((r) => {
    if (![r.roomId, r.variantId].every((k) => /^[a-zA-Z][\w-]*$/.test(k)))
      throw Error('工程目录名错误')
    const s = validate(
      read(path.join('rooms', r.roomId, r.variantId, 'scene.json')),
    )
    if (['roomId', 'variantId', 'revision'].some((k) => r[k] !== s[k]))
      throw Error('索引版本不符 ' + r.roomId)
    return s
  })
  if (!scenes[index.current]) throw Error('当前房间不存在')
  if (
    index.floors &&
    index.layout &&
    JSON.stringify(index.floors[0]?.layout) !== JSON.stringify(index.layout)
  )
    errors.push('layout 应与首层一致')
  const levels = index.floors ?? [{ name: '单层', layout: index.layout }]
  if (!levels.length) throw Error('没有楼层')
  const floors = levels.map((f) => {
    if (!f.layout?.length) throw Error('没有可检查的拼接布局')
    const rooms = placed(scenes, f.layout),
      problem = conflict(rooms),
      walk = walkArea(rooms)
    if (problem) errors.push(f.name + ' ' + problem)
    if (f.landingRoomId && !rooms.some((s) => s.roomId === f.landingRoomId))
      errors.push('缺少楼梯平台 ' + f.name)
    const links = [],
      graph = new Map(rooms.map((s) => [s.roomId, new Set()]))
    for (const [j, s] of rooms.entries()) {
      if (seen.has(s.roomId)) errors.push('重复放置 ' + s.roomId)
      seen.add(s.roomId)
      for (const d of doorIssues(s))
        if (d.blocked) errors.push(s.roomId + ' 门区冲突 ' + d.id)
      for (const t of rooms.slice(j + 1))
        for (const b of bridges([s, t])) {
          for (let k = -20; k <= 20; k++)
            if (!walk(add(b.center, b.n, (k * (b.depth / 2 + 0.12)) / 20))) {
              errors.push(s.roomId + ' 与 ' + t.roomId + ' 门槛不连续')
              break
            }
          links.push({
            from: s.roomId,
            to: t.roomId,
            center: b.center,
            widthM: round(b.width),
          })
          graph.get(s.roomId).add(t.roomId)
          graph.get(t.roomId).add(s.roomId)
        }
    }
    const groups = [],
      visited = new Set()
    for (const id of graph.keys())
      if (!visited.has(id)) {
        const group = [id]
        visited.add(id)
        for (const key of group)
          for (const n of graph.get(key))
            if (!visited.has(n)) {
              visited.add(n)
              group.push(n)
            }
        groups.push(group)
      }
    if (groups.length > 1)
      warnings.push(f.name + ' 内有 ' + groups.length + ' 个独立区域')
    return { name: f.name, landingRoomId: f.landingRoomId, links, groups }
  })
  return {
    ok: !errors.length,
    errors,
    warnings,
    floors,
    unplaced: [
      ...new Set(scenes.map((s) => s.roomId).filter((id) => !seen.has(id))),
    ],
  }
}
function inspect(file) {
  if (!file)
    throw Error(
      '请从工程根目录运行 node skills/snap2space/scripts/validate.mjs rooms/房间ID/方案ID/proposals/提案.json',
    )
  const index = read('project.json')
  const dir = path.dirname(path.resolve(file))
  const entry = index.scenes.find(
    ({ roomId, variantId }) =>
      [roomId, variantId].every((id) => /^[a-zA-Z][\w-]*$/.test(id)) &&
      dir === path.resolve('rooms', roomId, variantId, 'proposals'),
  )
  if (!entry) throw Error('提案路径与 project.json 中的房间或方案不符')
  const base = validate(read(path.join(dir, '..', 'scene.json')))
  if (['roomId', 'variantId', 'revision'].some((k) => entry[k] !== base[k]))
    throw Error('工程索引与原场景不同步，请重新保存工程')
  const p = checkProposal(read(file), base)
  const s = p.scene
  if (s.revision !== base.revision) throw Error('候选场景必须保留原 revision')
  const pending = new Set(
    base.notes
      .filter((n) => n.author === 'user' && n.status === 'pending')
      .map((n) => n.id),
  )
  for (const id of p.addressedNoteIds)
    if (!pending.delete(id)) throw Error('意见编号无效或重复 ' + id)
  const errors = [],
    warnings = []
  for (const src of base.sources)
    if (!s.sources.some((x) => x.file === src.file && x.kind === src.kind))
      errors.push('丢失原素材 ' + src.file)
  for (const src of s.sources)
    if (!fs.existsSync(src.file)) warnings.push('找不到素材 ' + src.file)
  const es = edges(s)
  const walls = es.map((e) => {
    const holes = [...e.holes].sort((a, b) => a.centerM - b.centerM)
    // Horizontal gaps only. Stacked openings can overlap in plan.
    const gaps = []
    let end = 0
    for (const h of holes) {
      gaps.push(round(Math.max(0, h.centerM - h.widthM / 2 - end)))
      end = Math.max(end, h.centerM + h.widthM / 2)
    }
    gaps.push(round(Math.max(0, e.len - end)))
    return {
      id: e.wall.id,
      from: e.a,
      to: e.b,
      lengthM: round(e.len),
      openings: holes.map((h) => [h.id, h.kind, h.centerM, h.widthM]),
      gapsM: gaps,
      near: [],
    }
  })
  for (const [i, item] of s.items.entries()) {
    for (const other of s.items.slice(0, i))
      if (overlap(item, other))
        warnings.push('包围盒重叠 ' + item.id + ' / ' + other.id)
    const pts = corners(item)
    for (const e of es) {
      const gap = Math.min(
        ...pts.map((pt) => {
          const t = Math.max(0, Math.min(e.len, dot(diff(pt, e.a), e.u)))
          return Math.hypot(...diff(pt, add(e.a, e.u, t)))
        }),
      )
      if (gap <= 0.35) walls[e.i].near.push(item.id + '(' + item.prefab + ')')
    }
  }
  for (const d of doorIssues(s))
    if (d.blocked)
      warnings.push(
        '门区受阻 ' +
          d.id +
          ' ' +
          [
            ...d.items.map((i) => i.id),
            d.wall ? '墙体' : '',
            d.other ? '另一扇门' : '',
          ]
            .filter(Boolean)
            .join(' '),
      )
  warnings.push(...facingIssues(s))
  return {
    ok: !errors.length,
    errors,
    warnings,
    walls,
    review:
      '只检查数据和几何。请对照照片复核墙序、开口间距、家具靠墙关系及重复物体。',
  }
}
try {
  // Historical proposals may already have been applied. Never report them as
  // valid for import when the caller only asked to inspect furniture facing.
  const result =
    process.argv[2] === '--layout'
      ? inspectLayout()
      : process.argv[2] === '--facing-only'
        ? {
            mode: 'facing-only',
            warnings: facingIssues(validate(read(process.argv[3]).scene)),
          }
        : inspect(process.argv[2])
  console.log(JSON.stringify(result, null, 2))
  if (result.ok === false) process.exitCode = 1
} catch (e) {
  console.log(JSON.stringify({ ok: false, errors: [e.message] }))
  process.exitCode = 1
}
