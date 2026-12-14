import { placed, type Placement } from './layout'
import { checkProposal, type Proposal } from './proposal'
export { checkProposal, type Proposal }
import validator from '../skills/snap2space/scripts/validate.mjs?raw'
import { zipSync, unzipSync, strToU8 } from 'fflate'
import { validate, type Scene } from './core'
import catalog from '../skills/snap2space/references/catalog.json?raw'
import example from '../skills/snap2space/references/bench.json?raw'
import recipe from '../skills/snap2space/scripts/recipe.mjs?raw'
import doorHelper from '../skills/snap2space/scripts/doors.mjs?raw'
import cli from '../skills/snap2space/scripts/furniture.mjs?raw'
import panoTool from '../skills/snap2space/scripts/pano_views.py?raw'
import assemblyGuide from '../skills/snap2space/references/assembly.md?raw'
import recipesGuide from '../skills/snap2space/references/recipes.md?raw'
import placementGuide from '../skills/snap2space/references/placement.md?raw'
import doorsGuide from '../skills/snap2space/references/doors.md?raw'
import lightingGuide from '../skills/snap2space/references/lighting.md?raw'
import photosGuide from '../skills/snap2space/references/photos.md?raw'
import panoramaGuide from '../skills/snap2space/references/panorama.md?raw'
import sceneGuide from '../skills/snap2space/references/scene.md?raw'
import skill from '../skills/snap2space/SKILL.md?raw'
import schema from '../docs/scene.schema.json?raw'
export type Project = {
  scenes: Scene[]
  layout?: Placement[]
  floors?: {
    name: string
    description: string
    layout: Placement[]
    landingRoomId?: string
  }[]
  current: number
  files: Record<string, Blob>
}
export const path = (s: Scene) => 'rooms/' + s.roomId + '/' + s.variantId + '/'
const DB = new Promise<IDBDatabase>((resolve, reject) => {
  const r = indexedDB.open('snap2space', 1)
  r.onupgradeneeded = () => r.result.createObjectStore('draft')
  r.onsuccess = () => resolve(r.result)
  r.onerror = () => reject(r.error)
})
export async function linkedDirectory(): Promise<
  FileSystemDirectoryHandle | undefined
> {
  const db = await DB
  return new Promise((resolve, reject) => {
    const query = db.transaction('draft').objectStore('draft').get('directory')
    query.onsuccess = () => resolve(query.result)
    query.onerror = () => reject(query.error)
  })
}
export async function cache(
  p?: Project,
  root?: FileSystemDirectoryHandle,
): Promise<Project | undefined> {
  const db = await DB
  return new Promise((resolve, reject) => {
    const t = db.transaction('draft', p ? 'readwrite' : 'readonly'),
      store = t.objectStore('draft'),
      req = p ? store.put(p, 'latest') : store.get('latest')
    if (p) {
      if (root) store.put(root, 'directory')
      else store.delete('directory')
    }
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
    floors: p.floors,
    scenes: p.scenes.map((s) => ({
      roomId: s.roomId,
      variantId: s.variantId,
      name: s.name,
      revision: s.revision,
    })),
  })
  for (const s of p.scenes) files[path(s) + 'scene.json'] = json(s)
  files['skills/snap2space/SKILL.md'] = skill
  files['skills/snap2space/references/assembly.md'] = assemblyGuide
  files['skills/snap2space/references/recipes.md'] = recipesGuide
  files['skills/snap2space/references/placement.md'] = placementGuide
  files['skills/snap2space/references/doors.md'] = doorsGuide
  files['skills/snap2space/references/lighting.md'] = lightingGuide
  files['skills/snap2space/references/photos.md'] = photosGuide
  files['skills/snap2space/references/panorama.md'] = panoramaGuide
  files['skills/snap2space/references/scene.md'] = sceneGuide
  files['skills/snap2space/scripts/pano_views.py'] = panoTool
  files['skills/snap2space/references/catalog.json'] = catalog
  files['skills/snap2space/references/bench.json'] = example
  files['skills/snap2space/scripts/validate.mjs'] = validator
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
async function writeFile(
  root: FileSystemDirectoryHandle,
  key: string,
  data: string | Blob,
) {
  const f = await handle(root, key, true)
  if (typeof data === 'string' && (await (await f.getFile()).text()) === data)
    return
  const w = await f.createWritable()
  await w.write(data)
  await w.close()
}
export async function installTools(
  root: FileSystemDirectoryHandle,
  p: Project,
) {
  for (const scene of p.scenes)
    await proposalDir(root, scene.roomId, scene.variantId, true)
  for (const [key, data] of Object.entries(contents(p)))
    if (key.startsWith('skills/')) await writeFile(root, key, data)
}
export async function save(
  root: FileSystemDirectoryHandle,
  p: Project,
  previous?: Project,
) {
  const old = previous && contents(previous)
  const files = contents(p)
  for (const key of Object.keys(files)
    .filter((k) => k !== 'project.json')
    .concat('project.json')) {
    if (old && old[key] === files[key]) continue
    if (key.endsWith('scene.json')) {
      const [, room, variant] = key.split('/')
      await proposalDir(root, room, variant, true)
    }
    await writeFile(root, key, files[key])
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
export async function proposalFiles(root: FileSystemDirectoryHandle, s: Scene) {
  const dir = await proposalDir(root, s.roomId, s.variantId)
  const list: File[] = []
  for await (const f of dir.values())
    if (f.kind === 'file' && f.name.endsWith('.json'))
      list.push(await f.getFile())
  return list.sort((a, b) => b.lastModified - a.lastModified)
}
export async function proposals(root: FileSystemDirectoryHandle, s: Scene) {
  for (const file of await proposalFiles(root, s)) {
    let p
    try {
      p = JSON.parse(await file.text())
    } catch {
      continue
    }
    if (p?.baseRevision === s.revision) return checkProposal(p, s)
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
    if (s.revision !== entry.revision)
      throw Error('磁盘修订号不一致，请等待工程写入完成')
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
          const blob = await get(key)
          p.files[key] = zip
            ? blob
            : new Blob([await blob.arrayBuffer()], { type: blob.type })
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
  if (index.floors !== undefined) {
    if (!Array.isArray(index.floors) || !index.floors.length)
      throw Error('缺少楼层布局')
    const seen = new Set<string>()
    for (const floor of index.floors) {
      if (
        !floor ||
        typeof floor.name !== 'string' ||
        typeof floor.description !== 'string' ||
        !Array.isArray(floor.layout) ||
        !floor.layout.length
      )
        throw Error('楼层格式错误')
      if (
        floor.landingRoomId !== undefined &&
        !floor.layout.some((t: Placement) => t.roomId === floor.landingRoomId)
      )
        throw Error('楼梯平台未包含在当前层')
      for (const s of placed(p.scenes, floor.layout)) {
        if (seen.has(s.roomId)) throw Error('同一房间不能在多处重复放置')
        seen.add(s.roomId)
      }
    }
    p.floors = index.floors
    p.layout = index.floors[0].layout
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
