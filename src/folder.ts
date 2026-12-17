import {
  installTools,
  path,
  proposalFiles,
  readProject,
  save,
  type Project,
} from './project'
import { uid, validate, type Scene, type Panorama } from './core'
import { room } from './catalog'

export function duplicateRoom(s: Scene) {
  const t = structuredClone(s)
  t.roomId = uid()
  t.variantId = 'A'
  t.name += ' 副本'
  delete t.sceneLocked
  t.revision = 1
  for (const n of t.notes) if (n.targetId === s.roomId) n.targetId = t.roomId
  return validate(t)
}
export const supportedPhoto = (f: File) =>
  /^image\/(png|jpeg|webp|avif|bmp|gif)$/i.test(f.type)

export function importPhotos(
  p: Project,
  files: File[],
  separate: boolean,
  panorama: boolean,
  annotations: (Panorama | undefined)[] = [],
) {
  const next = { ...p, scenes: p.scenes.slice(), files: { ...p.files } }
  const current = structuredClone(p.scenes[p.current])
  const used = new Set(p.scenes.map((s) => s.name))
  for (const [i, f] of files.entries()) {
    if (!supportedPhoto(f)) continue
    const file = 'assets/' + uid() + '.' + f.type.split('/')[1]
    next.files[file] = f
    const label = f.name.replace(/\.[^.]+$/, '').trim() || '新空间'
    let name = label
    for (let i = 2; used.has(name); i++) name = label + ' ' + i
    const t = separate ? room(name) : current
    t.sources.push({
      file,
      kind: panorama ? 'panorama' : 'photo',
      ...(panorama && annotations[i] ? { panorama: annotations[i] } : {}),
    })
    if (separate) {
      next.scenes.push(validate(t))
      used.add(name)
    }
  }
  if (separate) {
    if (next.scenes.length === p.scenes.length)
      throw Error('请选择支持的图片文件')
    next.current = p.scenes.length
  } else {
    if (current.sources.length === p.scenes[p.current].sources.length)
      throw Error('请选择支持的图片文件')
    next.scenes[p.current] = current
  }
  return next
}
export async function directoryMode(root: FileSystemDirectoryHandle) {
  let populated = false
  for await (const name of root.keys()) {
    if (name === 'project.json') return 'open'
    populated = true
  }
  if (populated)
    throw Error(
      '此目录有其他文件。请选择含 project.json 的工程目录，或选空目录新建或另存工程。',
    )
  return 'create'
}
async function fingerprint(root: FileSystemDirectoryHandle, p: Project) {
  const keys = [
    'project.json',
    ...p.scenes.map((s) => path(s) + 'scene.json'),
    ...new Set(
      p.scenes
        .flatMap((s) => [
          ...s.sources.map((o) => o.file),
          ...s.items.map((o) => o.model),
          ...s.materials.map((o) => o.photo),
        ])
        .filter((k): k is string => !!k),
    ),
  ]
  return JSON.stringify(
    await Promise.all(
      keys.map(async (key) => {
        let dir = root
        const parts = key.split('/'),
          name = parts.pop()!
        try {
          for (const sub of parts) dir = await dir.getDirectoryHandle(sub)
          const f = await (await dir.getFileHandle(name)).getFile()
          return [
            key,
            f.size,
            f.lastModified,
            key.endsWith('.json') ? await f.text() : null,
          ]
        } catch (e) {
          if (e instanceof DOMException && e.name === 'NotFoundError')
            return [key, null]
          throw e
        }
      }),
    ),
  )
}
export class FolderLink {
  private signature = ''
  private synced?: Project
  private constructor(readonly root: FileSystemDirectoryHandle) {}
  static async connect(
    root: FileSystemDirectoryHandle,
    seed?: Project,
    upgrade = true,
  ) {
    const link = new FolderLink(root)
    if (seed) {
      if ((await directoryMode(root)) !== 'create')
        throw Error('目录已存在工程')
      await save(root, seed)
      link.synced = seed
      link.signature = await fingerprint(root, seed)
    } else {
      const p = await link.read()
      if (upgrade) await installTools(root, p) // Refresh only bundled Agent tools on existing projects.
    }
    if (upgrade) await root.getDirectoryHandle('inbox', { create: true })
    return link
  }
  get project() {
    return this.synced!
  }
  async read() {
    const p = await readProject(this.root)
    const sig = await fingerprint(this.root, p)
    const entries = JSON.parse(sig) as [string, number, number, string][]
    const idx = JSON.parse(entries[0][3])
    if (
      idx.current !== p.current ||
      JSON.stringify(idx.floors) !== JSON.stringify(p.floors) ||
      JSON.stringify(idx.floors?.[0].layout ?? idx.layout) !==
        JSON.stringify(p.layout) ||
      idx.scenes.length !== p.scenes.length ||
      p.scenes.some(
        (s, i) =>
          path(s) !== path(idx.scenes[i]) ||
          JSON.stringify(JSON.parse(entries[i + 1][3])) !== JSON.stringify(s),
      )
    )
      throw Error('目录还在更新，请稍后重试')
    this.synced = p
    this.signature = sig
    return p
  }
  async changed() {
    return (await fingerprint(this.root, this.project)) !== this.signature
  }
  async write(p: Project) {
    if (p === this.synced) return
    if (await this.changed())
      throw Error('磁盘也有更新，已暂停写入。请先导出草稿，再读取磁盘版本。')
    await save(this.root, p, this.synced)
    this.synced = p
    this.signature = await fingerprint(this.root, p)
  }
  async incoming() {
    const result: File[] = []
    for (const name of ['inbox', 'assets']) {
      try {
        const dir = await this.root.getDirectoryHandle(name)
        for await (const f of dir.values()) {
          if (
            f.kind !== 'file' ||
            !/[.](png|jpe?g|webp|avif|bmp|gif)$/i.test(f.name)
          )
            continue
          if (
            name === 'assets' &&
            (this.project.files['assets/' + f.name] || /^s\d+\./.test(f.name))
          )
            continue
          result.push(await f.getFile())
        }
      } catch (e) {
        if (!(e instanceof DOMException && e.name === 'NotFoundError')) throw e
      }
    }
    return result.sort((a, b) =>
      a.name.localeCompare(b.name, 'zh-CN', { numeric: true }),
    )
  }
  private seen = new Map<string, { stamp: string; summary: string }>()
  async candidates(s: Scene) {
    const list = []
    try {
      for (const f of await proposalFiles(this.root, s)) {
        const key = path(s) + f.name,
          stamp = [s.revision, f.lastModified, f.size].join(':')
        let row = this.seen.get(key)
        if (row?.stamp !== stamp) {
          try {
            const v = JSON.parse(await f.text())
            row = {
              stamp,
              summary:
                v?.baseRevision === s.revision &&
                v.scene?.roomId === s.roomId &&
                v.scene.variantId === s.variantId
                  ? String(v.summary || f.name)
                  : '',
            }
            this.seen.set(key, row)
          } catch {
            continue
          }
        }
        if (row.summary) list.push({ file: f, summary: row.summary })
      }
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'NotFoundError')) throw e
    }
    return list
  }
}
