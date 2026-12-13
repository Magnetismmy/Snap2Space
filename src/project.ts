import { placed, type Placement } from './layout'
import { protectedScene } from './showcase'
import { zipSync, unzipSync, strToU8 } from 'fflate'
import { validate, locks, type Scene } from './core'
import catalog from '../skills/snap2space/references/catalog.json?raw'
import example from '../skills/snap2space/references/bench.json?raw'
import recipe from '../skills/snap2space/scripts/recipe.mjs?raw'
import doorHelper from '../skills/snap2space/scripts/doors.mjs?raw'
import cli from '../skills/snap2space/scripts/furniture.mjs?raw'
import skill from '../skills/snap2space/SKILL.md?raw'
import schema from '../docs/scene.schema.json?raw'
export type Project = {
  scenes: Scene[]
  layout?: Placement[]
  current: number
  files: Record<string, Blob>
}
export type Proposal = {
  baseRevision: number
  scene: Scene
  summary: string
  addressedNoteIds: string[]
}
export const path = (s: Scene) => 'rooms/' + s.roomId + '/' + s.variantId + '/'
export function checkProposal(p: Proposal, s: Scene) {
  if (protectedScene(s)) throw Error('请先复制只读方案')
  if (s.sceneLocked) throw Error('场景已锁定，请先解锁或复制方案')
  if (
    !!p.scene.sceneLocked !== !!s.sceneLocked ||
    p.baseRevision !== s.revision ||
    p.scene.roomId !== s.roomId ||
    p.scene.variantId !== s.variantId
  )
    throw Error('提案版本或方案不匹配，请基于最新工程重新生成')
  if (!Array.isArray(p.addressedNoteIds) || typeof p.summary !== 'string')
    throw Error('缺少意见编号或变更说明')
  validate(p.scene)
  locks(s, p.scene)
  if (
    JSON.stringify(s.notes.filter((n) => n.author === 'user')) !==
    JSON.stringify(p.scene.notes.filter((n) => n.author === 'user'))
  )
    throw Error('候选方案不能篡改用户意见')
  return p
}
const DB = new Promise<IDBDatabase>((resolve, reject) => {
  const r = indexedDB.open('snap2space', 1)
  r.onupgradeneeded = () => r.result.createObjectStore('draft')
  r.onsuccess = () => resolve(r.result)
  r.onerror = () => reject(r.error)
})
export async function cache(p?: Project): Promise<Project | undefined> {
  const db = await DB
  return new Promise((resolve, reject) => {
    const t = db.transaction('draft', p ? 'readwrite' : 'readonly'),
      store = t.objectStore('draft'),
      req = p ? store.put(p, 'latest') : store.get('latest')
    t.oncomplete = () => resolve(p || req.result)
    t.onabort = () => reject(t.error)
  })
}
const json = (v: unknown) => JSON.stringify(v, null, 2)
export function contents(p: Project) {
  const files: Record<string, string | Blob> = { ...p.files }
  files['project.json'] = json({
    version: '0.1',
    current: p.current,
    layout: p.layout,
    scenes: p.scenes.map((s) => ({
      roomId: s.roomId,
      variantId: s.variantId,
      name: s.name,
      revision: s.revision,
    })),
  })
  for (const s of p.scenes) files[path(s) + 'scene.json'] = json(s)
  files['skills/snap2space/SKILL.md'] = skill
  files['skills/snap2space/references/catalog.json'] = catalog
  files['skills/snap2space/references/bench.json'] = example
  files['skills/snap2space/scripts/recipe.mjs'] = recipe
  files['skills/snap2space/scripts/furniture.mjs'] = cli
  files['skills/snap2space/scripts/doors.mjs'] = doorHelper
  files['skills/snap2space/references/scene.schema.json'] = schema
  return files
}
async function handle(
  root: FileSystemDirectoryHandle,
  key: string,
  create = false,
) {
  const parts = key.split('/'),
    name = parts.pop()!
  for (const part of parts)
    root = await root.getDirectoryHandle(part, { create })
  return root.getFileHandle(name, { create })
}
export async function save(root: FileSystemDirectoryHandle, p: Project) {
  const files = contents(p)
  for (const key of Object.keys(files)
    .filter((k) => k !== 'project.json')
    .concat('project.json')) {
    const f = await handle(root, key, true),
      data = files[key]
    if (data instanceof Blob && (await f.getFile()).size === data.size) continue
    if (key.endsWith('scene.json')) {
      const [, room, variant] = key.split('/')
      await proposalDir(root, room, variant, true)
    }
    const w = await f.createWritable()
    await w.write(data)
    await w.close()
  }
}
async function proposalDir(
  root: FileSystemDirectoryHandle,
  room: string,
  variant: string,
  create = false,
) {
  let dir = root
  for (const name of ['rooms', room, variant, 'proposals'])
    dir = await dir.getDirectoryHandle(name, { create })
  return dir
}
export async function proposals(root: FileSystemDirectoryHandle, s: Scene) {
  const dir = await proposalDir(root, s.roomId, s.variantId)
  const list: File[] = []
  for await (const f of dir.values())
    if (f.kind === 'file' && f.name.endsWith('.json'))
      list.push(await f.getFile())
  for (const file of list.sort((a, b) => b.lastModified - a.lastModified)) {
    const p = JSON.parse(await file.text())
    if (p.baseRevision === s.revision) return checkProposal(p, s)
  }
  throw Error('未发现匹配当前修订号的提案')
}
export async function packed(p: Project) {
  const bytes: Record<string, Uint8Array> = {}
  for (const [k, v] of Object.entries(contents(p)))
    bytes[k] =
      typeof v === 'string' ? strToU8(v) : new Uint8Array(await v.arrayBuffer())
  return new Blob([zipSync(bytes, { level: 1 }) as Uint8Array<ArrayBuffer>], {
    type: 'application/zip',
  })
}
export async function readProject(
  root: FileSystemDirectoryHandle | File,
): Promise<Project> {
  const zip =
    root instanceof File
      ? unzipSync(new Uint8Array(await root.arrayBuffer()), {
          filter: (f) => f.originalSize < 300e6,
        })
      : null
  const get = async (k: string) => {
    if (zip) {
      if (!zip[k]) throw Error('工程包缺少 ' + k)
      return new Blob([zip[k] as Uint8Array<ArrayBuffer>])
    }
    return (await handle(root as FileSystemDirectoryHandle, k)).getFile()
  }
  const index = JSON.parse(await (await get('project.json')).text())
  const p: Project = { scenes: [], current: index.current, files: {} }
  for (const entry of index.scenes) {
    if (
      ![entry.roomId, entry.variantId].every((k) => /^[a-zA-Z][\w-]*$/.test(k))
    )
      throw Error('目录名称无效')
    const s = validate(
      JSON.parse(await (await get(path(entry) + 'scene.json')).text()),
    )
    if (path(s) !== path(entry) || p.scenes.some((t) => path(t) === path(s)))
      throw Error('索引与场景不一致')
    p.scenes.push(s)
    for (const key of [
      ...s.sources.map((i) => i.file),
      ...s.items.map((i) => i.model),
      ...s.materials.map((i) => i.photo),
    ])
      if (key && !p.files[key]) {
        try {
          p.files[key] = await get(key)
        } catch {
          /* material fallback */
        }
      }
  }
  if (index.layout !== undefined) {
    if (
      !Array.isArray(index.layout) ||
      index.layout.length > p.scenes.length ||
      new Set(index.layout.map((l: Placement) => l.roomId)).size !==
        index.layout.length
    )
      throw Error('无效的拼接布局')
    placed(p.scenes, index.layout)
    p.layout = index.layout
  }
  if (!p.scenes[p.current]) throw Error('工程没有活动方案')
  return p
}
export function download(data: Blob | string, name: string) {
  const a = document.createElement('a')
  a.download = name
  a.href = typeof data === 'string' ? data : URL.createObjectURL(data)
  a.click()
  if (data instanceof Blob) setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
export function input(accept: string, multi = false) {
  return new Promise<File[]>((resolve) => {
    const el = document.createElement('input')
    el.type = 'file'
    el.accept = accept
    el.multiple = multi
    el.onchange = () => resolve(Array.from(el.files || []))
    el.oncancel = () => resolve([])
    el.click()
  })
}
