import { render } from 'preact'
import { useState, useEffect, useMemo, useRef } from 'preact/hooks'
import {
  Armchair,
  Images,
  Combine,
  Info,
  Sparkles,
  LockKeyhole,
  LockKeyholeOpen,
  Box,
  Camera,
  Check,
  ChevronDown,
  ChevronRight,
  CloudCheck,
  Copy,
  Download,
  Expand,
  FolderOpen,
  Footprints,
  ImagePlus,
  Layers,
  LayoutGrid,
  Map,
  Maximize,
  Minus,
  Mouse,
  PackagePlus,
  Plus,
  Redo2,
  ScanLine,
  Search,
  Settings2,
  Undo2,
  Upload,
  X,
  ArrowUp,
  ArrowLeft,
  ArrowRight,
  ArrowDown,
  FileJson,
  Home,
} from 'lucide-preact'
import { exhibit, exhibits, protectedScene, type Exhibit } from './showcase'
import { Assembly } from './Assembly'
import { placed, placement, dock, type Placement } from './layout'
import { SceneImport } from './SceneImport'
import { About } from './About'
import { LightPanel } from './LightPanel'
import { Engine, type Mode } from './engine'
import {
  doorIssues,
  type Scene,
  uid,
  round,
  stats,
  edges,
  validate,
  locks,
  place,
} from './core'
import { measure, type Recipe } from '../skills/snap2space/scripts/recipe.mjs'
import { item, room, library } from './catalog'
import {
  type Project,
  type Proposal,
  cache,
  save,
  proposals,
  packed,
  readProject,
  input,
  download,
  checkProposal,
} from './project'
import { Plan } from './plan'
import { Panel, applyMat, Field } from './panel'
import { PanoramaEditor } from './PanoramaEditor'
import { PhotoReview, type PendingPhoto } from './PhotoReview'
import {
  FolderLink,
  directoryMode,
  duplicateRoom,
  importPhotos,
  supportedPhoto,
} from './folder'
import { linkedDirectory } from './project'
import { Warp } from './warp'
import './style.css'

const demo = () => ({
  current: 0,
  files: {},
  scenes: [exhibit('hotel')],
})
const titles: Record<string, string> = {
  importScene: '导入场景',
  gallery: '样板空间',
  about: '关于该项目',
  join: '房间拼接',
  locked: '样板方案 A 只读',
  room: '房间设置',
  new: '新建空间',
  files: '项目与房间',
  emptyFolder: '空目录 · 选择工程内容',
  export: '导出与分享',
  source: '导入空间素材',
  panorama: '全景墙角标注',
  batch: '批量建房 · 一图一间',
  reviewPhotos: '导入前检查',
  agent: 'Agent 修改提案',
  crop: '四点透视矫正',
  list: '面积与家具清单',
  photo: '选择墙面照片',
  variants: '管理方案',
}
const modes = [
  ['orbit', '3D 鸟瞰', Box],
  ['plan', '平面图', Map],
  ['walk', '漫游', Footprints],
] as const
const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e))
function changed(a: Scene, b: Scene) {
  const all = (s: Scene) => [...s.room.walls, ...s.openings, ...s.items]
  const index = (s: Scene) => new globalThis.Map(all(s).map((o) => [o.id, o]))
  const before = index(a),
    after = index(b)
  const names = { ...library(a), ...library(b) }
  return [...new Set([...before.keys(), ...after.keys()])]
    .filter(
      (id) => JSON.stringify(before.get(id)) !== JSON.stringify(after.get(id)),
    )
    .map((id) => {
      const obj = after.get(id) ?? before.get(id)!
      const action = !before.has(id) ? '新增' : !after.has(id) ? '删除' : '修改'
      const label =
        'prefab' in obj
          ? names[obj.prefab]?.[0] || obj.prefab
          : 'kind' in obj
            ? '门窗'
            : '墙面'
      return action + label + ' ' + id.slice(-4)
    })
    .join('、')
}
const supported = !!window.showDirectoryPicker
function App({
  initial,
  link,
  restore,
}: {
  initial: Project
  link?: FolderLink
  restore?: FileSystemDirectoryHandle
}) {
  const [p, setP] = useState(initial),
    [id, setId] = useState(''),
    [mode, modeTo] = useState<Mode>('orbit'),
    [combined, combine] = useState(false),
    [level, setLevel] = useState(0),
    [walkingRoom, walkRoom] = useState(0),
    [hq, setHQ] = useState(() => localStorage.getItem('s2s-hq') === '1'),
    [modal, open] = useState(''),
    [msg, toast] = useState(''),
    [category, cat] = useState('全部'),
    [filter, search] = useState(''),
    [note, notes] = useState(false),
    [replacing, replace] = useState(false),
    [thumbs, setThumbs] = useState<Record<string, string>>({}),
    [status, setStatus] = useState('保存中'),
    [folder, bind] = useState<FolderLink | undefined>(link),
    [emptyFolder, setEmptyFolder] = useState<FileSystemDirectoryHandle>(),
    [creating, setCreating] = useState(false),
    [reconnect, setReconnect] = useState(restore),
    [separate, setSeparate] = useState(false),
    [isPano, setPano] = useState(false),
    [pendingPhotos, setPendingPhotos] = useState<File[]>([]),
    [mark, setMark] = useState(0),
    [incoming, setIncoming] = useState<File[]>([]),
    [found, showFound] = useState<{ file: File; summary: string }[]>([]),
    [conflict, setConflict] = useState(false),
    [pathHint, setPathHint] = useState(
      link ? localStorage.getItem('s2s-path-' + link.root.name) || '' : '',
    ),
    [registered, setRegistered] = useState(false),
    [candidate, preview] = useState<Proposal>(),
    [crop, setCrop] = useState(''),
    [zoom, setZoom] = useState(1),
    [mobile, mobileTo] = useState(''),
    [name, setName] = useState(''),
    [shape, setShape] = useState('rect')
  const engine = useRef<Engine>(),
    view = useRef<HTMLDivElement>(null),
    past = useRef<Scene[]>([]),
    future = useRef<Scene[]>([]),
    timer = useRef<number>(),
    writing = useRef(Promise.resolve())
  const root = folder?.root
  const arrival = useRef<string>()
  const base = p.scenes[p.current],
    s = candidate?.scene || base,
    sample = protectedScene(base),
    readonly = sample || combined || !!base.sceneLocked,
    floorLayout = p.floors?.[level]?.layout ?? p.layout,
    assembled = useMemo(
      () =>
        combined && floorLayout ? placed(p.scenes, floorLayout) : undefined,
      [combined, p.scenes, floorLayout],
    ),
    presets = useMemo(() => library(s), [s.recipes]),
    assets = useMemo(
      () =>
        new globalThis.Map(
          Object.entries(p.files).map(([k, f]) => [k, URL.createObjectURL(f)]),
        ),
      [p.files],
    )
  const current = useRef({ commit, pick, del, history, close })
  current.current = { commit, pick, del, history, close }
  function tell(t: string) {
    toast(t)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => toast(''), 3400)
  }
  function run(fn: () => Promise<void>) {
    fn().catch((e) => {
      if (e.name !== 'AbortError') tell(errorText(e))
    })
  }
  function saveLayout(layout: Placement[], view: boolean) {
    const floors = p.floors?.map((f, i) =>
      i === level
        ? {
            ...f,
            layout,
            landingRoomId: layout.some((t) => t.roomId === f.landingRoomId)
              ? f.landingRoomId
              : undefined,
          }
        : f,
    )
    setP({ ...p, floors, layout: floors?.[0].layout ?? layout })
    combine(view)
    switchMode('orbit')
    requestAnimationFrame(() => engine.current?.home())
  }
  function pairExample() {
    const scenes = [...p.scenes]
    const load = (k: Exhibit) => {
      const found = scenes.find(
        (s) => s.roomId === 'showcase_' + k && s.variantId === 'A',
      )
      if (found) return found
      const value = exhibit(k)
      scenes.push(value)
      return value
    }
    const a = load('hotel'),
      b = load('gallery')
    const pa = placement(a)
    const layout = [pa, dock(placed(scenes, [pa])[0], b, 1, 0)]
    reset({ ...p, scenes, current: scenes.indexOf(a), layout })
    open('join')
  }
  function showSample(key: Exhibit) {
    const index = p.scenes.findIndex(
      (x) => x.roomId === 'showcase_' + key && x.variantId === 'A',
    )
    if (index >= 0) reset({ ...p, current: index })
    else addScene(exhibit(key))
  }
  function close() {
    if (creating) return
    setPendingPhotos([])
    setEmptyFolder(undefined)
    open('')
    mobileTo('')
  }
  function pick(k: string) {
    setId(k)
    notes(false)
    replace(false)
  }
  function switchMode(m: Mode) {
    engine.current?.keys.clear()
    modeTo(m)
    setZoom(1)
    close()
    pick('')
  }
  function update(t: Scene, files?: Project['files']) {
    const scenes = p.scenes.slice()
    scenes[p.current] = t
    setP({ ...p, scenes, files: files || p.files })
  }
  function commit(
    t: Scene,
    unlock = '',
    files?: Project['files'],
    accept = false,
  ) {
    try {
      if (combined) return false
      if (readonly) {
        open('locked')
        return false
      }
      if (candidate && !accept) throw Error('请先接受或放弃 Agent 提案')
      validate(t)
      locks(base, t, unlock)
      const prior = doorIssues(base)
      if (
        doorIssues(t).some(
          (z) =>
            z.blocked &&
            !prior.some(
              (a) =>
                a.id === z.id && a.blocked && a.items.length >= z.items.length,
            ),
        )
      )
        tell('开门空间有冲突，切到平面图查看红色区域')
      past.current = [...past.current.slice(-59), base]
      future.current = []
      update({ ...t, revision: base.revision + 1 }, files)
      return true
    } catch (e) {
      tell(errorText(e))
      return false
    }
  }
  function history(redo = false) {
    if (readonly || candidate) return
    const value = (redo ? future : past).current.pop()
    if (!value) return
    ;(redo ? past : future).current.push(base)
    update({ ...value, revision: base.revision + 1 })
    pick('')
  }
  function reset(q: Project) {
    const index =
      q.floors?.findIndex((f) =>
        f.layout.some((t) => t.roomId === q.scenes[q.current].roomId),
      ) ?? -1
    setLevel(index < 0 ? 0 : index)
    combine(false)
    cat('全部')
    search('')
    past.current = []
    future.current = []
    setP(q)
    preview(undefined)
    switchMode('orbit')
    requestAnimationFrame(() => engine.current?.home())
  }
  function beginUpload(batch = false) {
    setSeparate(batch)
    setPano(false)
    open(batch ? 'batch' : 'source')
  }
  function addScene(t: Scene) {
    validate(t)
    if (
      p.scenes.some((a) => a.roomId === t.roomId && a.variantId === t.variantId)
    ) {
      const old = t.roomId
      t.roomId = uid()
      for (const n of t.notes) if (n.targetId === old) n.targetId = t.roomId
    }
    reset({ ...p, current: p.scenes.length, scenes: [...p.scenes, t] })
  }
  function toggleSceneLock() {
    if (sample || combined || candidate) return
    const t = { ...base, revision: base.revision + 1 }
    if (t.sceneLocked) delete t.sceneLocked
    else t.sceneLocked = true
    update(t)
    close()
    tell(t.sceneLocked ? '场景已锁定，可游览或复制后编辑' : '场景已解锁')
  }
  function clone() {
    const t = structuredClone(s)
    let k = 1
    do {
      t.variantId = k < 26 ? String.fromCharCode(65 + k) : 'V' + k
      k++
    } while (
      p.scenes.some((a) => a.roomId === t.roomId && a.variantId === t.variantId)
    )
    delete t.sceneLocked
    t.revision = 1
    addScene(t)
    tell('已复制到方案 ' + t.variantId)
  }
  function add(
    key: string,
    model?: string,
    file?: Blob,
    duplicate = false,
    recipe?: Recipe,
  ) {
    if (combined) return
    if (readonly) {
      open('locked')
      return
    }
    const t = structuredClone(s),
      old = t.items.find((i) => i.id === id)
    if (recipe) {
      measure(recipe)
      const prev = t.recipes?.find((r) => r.id === recipe.id)
      if (prev && JSON.stringify(prev) !== JSON.stringify(recipe))
        throw Error('同名配方已存在，请更换 id')
      if (!prev) (t.recipes ??= []).push(recipe)
    }
    const it =
      duplicate && old
        ? { ...old, id: uid(), locked: false }
        : recipe || key.startsWith('custom_')
          ? { ...item('cabinet'), prefab: key, sizeWHD: library(t)[key][2] }
          : item(key)
    if (['light', 'pendant', 'rings', 'spotTrack', 'ceilingDisc'].includes(key))
      it.baseM = Math.max(0, t.room.heightM - it.sizeWHD[1])
    if (model) it.model = model
    if (replacing && old && !duplicate) {
      Object.assign(it, {
        positionXZ: old.positionXZ,
        yawDeg: old.yawDeg,
        id: old.id,
        baseM: old.baseM,
      })
      t.items.splice(t.items.indexOf(old), 1)
    }
    const initialWidth = it.sizeWHD[0]
    if ((!replacing || !old || duplicate) && !place(t, it)) {
      tell('缩小后仍无可用空位，请检查门前预留和已有家具')
      return
    }
    t.items.push(it)
    if (
      commit(t, '', file && model ? { ...p.files, [model]: file } : undefined)
    ) {
      pick(it.id)
      close()
      if (it.sizeWHD[0] < initialWidth)
        tell(
          '空间有限，已等比缩至原尺寸的 ' +
            Math.round((it.sizeWHD[0] / initialWidth) * 100) +
            '%，可在属性中调整',
        )
    }
  }
  function del() {
    if (
      !s.items.some((i) => i.id === id) &&
      !s.openings.some((i) => i.id === id)
    )
      return
    const t = structuredClone(s)
    t.items = t.items.filter((i) => i.id !== id)
    t.openings = t.openings.filter((i) => i.id !== id)
    if (commit(t)) pick('')
  }
  useEffect(() => {
    const e = new Engine(
      view.current!,
      (k) => current.current.pick(k),
      (t) => current.current.commit(t),
      tell,
      setThumbs,
    )
    engine.current = e
    e.onRoomChange = walkRoom
    function keys(ev: KeyboardEvent) {
      if (/INPUT|SELECT|TEXTAREA/.test((ev.target as HTMLElement)?.tagName))
        return
      if (ev.key === 'Escape') {
        current.current.close()
        current.current.pick('')
      }
      if (document.querySelector('.backdrop')) return
      if (ev.key === 'Delete') current.current.del()
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z') {
        ev.preventDefault()
        current.current.history(ev.shiftKey)
      }
    }
    window.addEventListener('keydown', keys)
  }, [])
  useEffect(() => {
    if (engine.current) {
      engine.current.readOnly = readonly || !!candidate
      engine.current.assembly = assembled
      engine.current.update(assembled?.[0] || s, id, mode, assets)
      if (arrival.current) {
        const target = assembled?.find((t) => t.roomId === arrival.current)
        arrival.current = undefined
        if (target && mode === 'walk') engine.current.startAt(target)
      }
    }
  }, [s, id, mode, assets, assembled, readonly])
  useEffect(() => {
    const enabled = engine.current?.setQuality(hq) ?? false
    if (enabled !== hq) setHQ(enabled)
    localStorage.setItem('s2s-hq', enabled ? '1' : '0')
  }, [hq])
  useEffect(
    () => () => assets.forEach((url) => URL.revokeObjectURL(url)),
    [assets],
  )
  const latest = useRef({ p, folder, modal, candidate })
  latest.current = { p, folder, modal, candidate }
  useEffect(() => {
    let stale = false
    setStatus('保存中')
    writing.current = writing.current
      .then(async () => {
        if (stale) return
        if (folder) {
          try {
            await folder.write(p)
          } catch (e) {
            if (!stale) {
              setConflict(true)
              setStatus('同步暂停')
              tell(errorText(e))
            }
            await cache(p)
            return
          }
        }
        try {
          await cache(p, root ?? (p === initial ? reconnect : undefined))
        } catch (e) {
          if (!folder) throw e
        }
        if (!stale) {
          setConflict(false)
          setStatus(
            folder ? '已同步目录' : reconnect ? '等待重连' : '已自动保存',
          )
        }
      })
      .catch((e) => {
        if (!stale) {
          setStatus('保存失败')
          tell(errorText(e))
        }
      })
    return () => {
      stale = true
    }
  }, [p, folder, reconnect])
  useEffect(() => {
    if (!['127.0.0.1', 'localhost'].includes(location.hostname)) return
    if (
      status === '保存中' ||
      (!folder && !registered && !reconnect) ||
      (folder && folder.project !== p && !conflict)
    )
      return
    const abort = new AbortController()
    const active = folder && status === '已同步目录'
    fetch('/__snap2space/active', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: abort.signal,
      body: JSON.stringify(
        active
          ? {
              folder: folder.root.name,
              directory: pathHint.trim(),
              roomId: base.roomId,
              variantId: base.variantId,
              revision: base.revision,
            }
          : { folder: null },
      ),
    })
      .then((r) => {
        if (!abort.signal.aborted) setRegistered(!!active && r.ok)
      })
      .catch(() => {
        if (!abort.signal.aborted) setRegistered(false)
      })
    return () => abort.abort()
  }, [folder, base, status, pathHint, conflict, p])
  useEffect(() => {
    showFound([])
    setIncoming([])
    if (!folder) return
    let stopped = false,
      running = false
    async function poll() {
      if (!folder || stopped || running || document.hidden) return
      running = true
      try {
        await writing.current
        if (stopped) return
        const candidates = await folder.candidates(base)
        const incomingFiles = await folder.incoming()
        if (stopped) return
        setIncoming((old) =>
          old.length === incomingFiles.length &&
          old.every(
            (f, i) =>
              f.name === incomingFiles[i].name &&
              f.lastModified === incomingFiles[i].lastModified &&
              f.size === incomingFiles[i].size,
          )
            ? old
            : incomingFiles,
        )
        showFound((old) =>
          old.length === candidates.length &&
          old.every(
            (a, i) =>
              a.file.name === candidates[i].file.name &&
              a.file.lastModified === candidates[i].file.lastModified &&
              a.file.size === candidates[i].file.size,
          )
            ? old
            : candidates,
        )
        if (folder.project !== p || stopped) return
        if (!(await folder.changed())) {
          if (!stopped)
            setStatus((old) =>
              old === '等待读取目录' || old === '有磁盘更新'
                ? '已同步目录'
                : old,
            )
          return
        }
        if (
          latest.current.candidate ||
          (latest.current.modal &&
            !['source', 'agent', 'files', 'importScene'].includes(
              latest.current.modal,
            )) ||
          document.activeElement?.matches('input,textarea,select')
        ) {
          setStatus('有磁盘更新')
          return
        }
        if (
          stopped ||
          latest.current.p !== p ||
          latest.current.folder !== folder
        )
          return
        const modalBefore = latest.current.modal
        const fresh = await FolderLink.connect(folder.root, undefined, false)
        if (
          stopped ||
          latest.current.p !== p ||
          latest.current.folder !== folder ||
          latest.current.candidate ||
          latest.current.modal !== modalBefore ||
          document.activeElement?.matches('input,textarea,select')
        )
          return
        const keep = latest.current.modal
        bind(fresh)
        reset(fresh.project)
        if (
          keep === 'files' ||
          keep === 'agent' ||
          (keep === 'source' &&
            !protectedScene(fresh.project.scenes[fresh.project.current]) &&
            !fresh.project.scenes[fresh.project.current].sceneLocked)
        )
          open(keep)
        tell('已从目录更新工程和素材')
      } catch {
        if (!stopped) setStatus('等待读取目录')
      } finally {
        running = false
      }
    }
    void poll()
    const timer = window.setInterval(poll, 2800)
    window.addEventListener('focus', poll)
    document.addEventListener('visibilitychange', poll)
    return () => {
      stopped = true
      clearInterval(timer)
      window.removeEventListener('focus', poll)
      document.removeEventListener('visibilitychange', poll)
    }
  }, [p, folder])
  async function directory(handle?: FileSystemDirectoryHandle) {
    const r = handle ?? (await showDirectoryPicker({ mode: 'readwrite' }))
    if (
      handle &&
      (await r.requestPermission({ mode: 'readwrite' })) !== 'granted'
    )
      throw Error('未获得目录权限')
    await writing.current
    const mode = await directoryMode(r)
    if (mode === 'create') {
      if (handle) throw Error('原目录中未找到工程，请重新选择目录')
      setEmptyFolder(r)
      open('emptyFolder')
      return
    }
    if (
      (conflict || reconnect) &&
      !confirm('读取磁盘工程会替换当前浏览器草稿。已导出需要保留的内容吗？')
    )
      return
    await switchDirectory(r)
  }
  async function createProject(blank: boolean) {
    if (!emptyFolder || creating) return
    if (
      blank &&
      (!folder ||
        conflict ||
        folder.project !== p ||
        status !== '已同步目录') &&
      !confirm(
        '新建会替换当前浏览器草稿。需要保留的内容请先另存或导出 ZIP。继续新建吗？',
      )
    )
      return
    setCreating(true)
    try {
      await switchDirectory(
        emptyFolder,
        blank ? { scenes: [room('新空间')], current: 0, files: {} } : p,
      )
    } finally {
      setCreating(false)
    }
  }
  async function switchDirectory(r: FileSystemDirectoryHandle, seed?: Project) {
    await writing.current
    if (latest.current.p !== p) throw Error('草稿已变化，请重新选择目录')
    const next = await FolderLink.connect(r, seed)
    if (latest.current.p !== p) throw Error('草稿已变化，请重新选择目录')
    setReconnect(undefined)
    bind(next)
    setConflict(false)
    setPathHint(localStorage.getItem('s2s-path-' + r.name) || '')
    reset(next.project)
    tell(
      (!seed
        ? '已打开并绑定 '
        : seed === p
          ? '已另存并绑定 '
          : '已新建并绑定 ') + r.name,
    )
  }
  function showProposal(q: Proposal) {
    toast('')
    preview(q)
    switchMode('orbit')
  }
  function readJSON(text: string) {
    let data
    try {
      const raw = text
        .trim()
        .replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i, '$1')
      data = JSON.parse(raw)
    } catch {
      throw Error('JSON 格式有误，请检查括号、引号和逗号，去掉说明文字。')
    }
    if (!data || typeof data !== 'object' || Array.isArray(data))
      throw Error('需要完整的场景或提案 JSON 对象')
    if ('baseRevision' in data || 'scene' in data) {
      if (!data.scene || typeof data.scene !== 'object')
        throw Error('提案缺少完整的 scene 场景')
      if (combined) throw Error('请退出整体预览，打开生成提案时的房间和方案')
      const target = p.scenes.find(
        (t) =>
          t.roomId === data.scene.roomId &&
          t.variantId === data.scene.variantId,
      )
      if (!target)
        throw Error(
          '找不到提案的原方案，请先打开生成提案时的项目目录或完整 ZIP',
        )
      if (target !== base)
        throw Error(
          '请先切换到「' +
            target.name +
            '」方案 ' +
            target.variantId +
            '，再导入这份提案',
        )
      if (data.baseRevision !== base.revision)
        throw Error('提案版本与当前方案不符，请让 Agent 读取最新工程后重新生成')
      showProposal(checkProposal(data, base))
      return
    }
    if (Array.isArray(data.scenes))
      throw Error(
        '这是项目索引。请从项目菜单打开已有项目目录，或导入完整工程 ZIP',
      )
    if (Array.isArray(data.parts))
      throw Error('这是家具配方，请从左侧家具库右上角导入')
    if (!data.room)
      throw Error('未找到房间信息，请使用完整 SceneJSON 或 Agent 提案')
    const scene = validate(data)
    addScene(scene)
    tell('已添加房间「' + scene.name + '」')
  }
  async function loadFile(f: File) {
    if (/\.zip$/i.test(f.name)) {
      const q = await readProject(f)
      bind(undefined)
      setReconnect(undefined)
      setPathHint('')
      reset(q)
    } else if (/\.json$/i.test(f.name)) readJSON(await f.text())
    else throw Error('请选择 JSON 或 ZIP 文件')
  }
  async function importFile() {
    const [f] = await input('.json,.zip')
    if (f) await loadFile(f)
  }
  async function upload(files: File[], wall = false) {
    if (!files.length) return
    const batch = !wall && separate
    if (!batch && (readonly || candidate))
      throw Error('当前方案不可编辑，请先复制房间')
    const images = await Promise.all(
      (wall ? files.slice(0, 1) : files).map(async (f) =>
        incoming.includes(f)
          ? new File([await f.arrayBuffer()], f.name, { type: f.type })
          : f,
      ),
    )
    if (p !== latest.current.p) throw Error('房间已变化，请重新选择素材')
    if (batch || (!wall && isPano && images.length > 1)) {
      const valid = images.filter(supportedPhoto)
      if (!valid.length) throw Error('请选择支持的图片文件')
      if (valid.length !== images.length)
        tell('已跳过不支持的文件 ' + (images.length - valid.length) + ' 个')
      setPendingPhotos(valid)
      open('reviewPhotos')
      return
    }
    const q = importPhotos(p, images, false, !wall && isPano)
    const t = q.scenes[q.current]
    if (commit(t, '', q.files)) {
      if (wall) {
        setCrop(t.sources.at(-1)!.file)
        open('crop')
      } else if (isPano && t.sources.length === s.sources.length + 1) {
        setMark(s.sources.length)
        open('panorama')
      }
    }
  }
  function finishPhotos(photos: PendingPhoto[]) {
    const q = importPhotos(
      p,
      photos.map((x) => x.file),
      separate,
      isPano,
      photos.map((x) => x.panorama),
    )
    if (separate) {
      reset(q)
      tell(
        '已新建 ' + photos.length + ' 间，当前显示第一间。点左上角房间名切换。',
      )
    } else if (!commit(q.scenes[q.current], '', q.files)) return
    setPendingPhotos([])
    beginUpload()
  }
  async function latestProposal() {
    if (!root) return
    if (combined) throw Error('请先退出整体预览，打开目标方案')
    await writing.current
    if (found.length > 1) {
      open('agent')
      return
    }
    showProposal(await proposals(root, base))
  }
  function accept() {
    if (!candidate) return
    const t = structuredClone(candidate.scene)
    for (const n of t.notes)
      if (candidate.addressedNoteIds.includes(n.id) && n.status === 'pending')
        n.status = 'accepted'
    if (commit(t, '', undefined, true)) {
      preview(undefined)
      pick('')
      tell('提案已应用，可撤销')
    }
  }
  const changeZoom = (factor: number) =>
    mode === 'plan'
      ? setZoom((z) => Math.max(0.5, Math.min(3, z * factor)))
      : engine.current?.scale(factor)
  const variants = p.scenes.filter((a) => a.roomId === s.roomId)
  const results = Object.keys(presets)
    .sort(
      (a, b) =>
        Number(b.startsWith('custom_')) - Number(a.startsWith('custom_')),
    )
    .filter(
      (k) =>
        (category === '全部' || presets[k][1] === category) &&
        presets[k][0].includes(filter),
    )
  const b = stats(s),
    list = [
      ['名称', '数量 / 面积'],
      ['地面', b.area + ' m²'],
      ['净墙面', b.wall + ' m²'],
      ...Array.from(new Set(s.items.map((i) => i.prefab))).map((k) => [
        presets[k]?.[0] || k,
        String(s.items.filter((i) => i.prefab === k).length),
      ]),
    ]
  const agentPrompt =
    (root
      ? pathHint
        ? '工程目录 ' + pathHint + '。'
        : '工程文件夹 ' +
          root.name +
          '。' +
          (registered
            ? '在 Snap2Space 源码目录运行 node tools/current-project.mjs 定位。'
            : '')
      : '在解压后的工程目录中操作。') +
    '请读取 skills/snap2space/SKILL.md，针对 rooms/' +
    base.roomId +
    '/' +
    base.variantId +
    '/scene.json 第 ' +
    base.revision +
    ' 版分析素材、全景标注和待处理意见，生成候选提案。'
  const fileName = combined ? 'Snap2Space-整体预览' : s.name + '-' + s.variantId
  function shot() {
    if (mode === 'plan') {
      tell('请先切换到 3D 鸟瞰或漫游')
      return
    }
    download(engine.current!.shot(), fileName + '.png')
    close()
  }
  return (
    <main
      class={
        'app ' +
        (mobile ? 'mobile-' + mobile : '') +
        (candidate ? ' reviewing' : '') +
        (combined ? ' combined' : '')
      }
    >
      <header>
        <button class="brand" title="关于该项目" onClick={() => open('about')}>
          <svg width="32" height="34" viewBox="0 0 36 36" fill="none">
            <path d="M18 1 34 10 18 19 2 10Z" fill="#ff8b46" />
            <path d="M2 14 16 22 16 35 2 27Z" fill="#fa6423" />
            <path d="M20 22 34 14 34 27 20 35Z" fill="#d94c18" />
          </svg>
          <strong>
            Snap<span>2</span>Space
          </strong>
        </button>
        <button class="project" onClick={() => open('files')}>
          <span>
            {combined
              ? (p.floors?.[level]?.name ?? '整体预览') +
                ' · ' +
                assembled?.length +
                ' 间'
              : s.name}
          </span>
          <ChevronDown />
        </button>
        <div class="variant line">
          <button onClick={() => open('variants')}>
            <Layers />
            方案 {s.variantId}
            {readonly && <LockKeyhole />}
            <ChevronDown />
          </button>
          <button title="复制为新方案" onClick={clone}>
            <Copy />
          </button>
        </div>
        {!combined && (
          <button
            class="sceneLock"
            aria-pressed={readonly}
            disabled={!!candidate}
            title={
              sample ? '样板方案 A 只读' : readonly ? '解锁场景' : '锁定场景'
            }
            onClick={() => (sample ? open('locked') : toggleSceneLock())}
          >
            {readonly ? <LockKeyhole /> : <LockKeyholeOpen />}
            <span>{readonly ? '已锁定' : '锁定场景'}</span>
          </button>
        )}
        <div class="grow" />
        <button
          class="libraryLink"
          title="样板空间"
          onClick={() => open('gallery')}
        >
          <Images />
          <span>样板空间</span>
        </button>
        <button class="joinLink" title="房间拼接" onClick={() => open('join')}>
          <Combine />
          <span>拼接</span>
        </button>
        <button
          class="saved"
          title={root?.name || '项目与房间'}
          onClick={() => open('files')}
        >
          <CloudCheck />
          {status}
        </button>
        {found.length > 0 && !candidate && !combined && (
          <button class="newProposals" onClick={() => open('agent')}>
            提案 {found.length}
          </button>
        )}
        <div class="history line">
          <button
            title="撤销"
            disabled={readonly || !past.current.length}
            onClick={() => history()}
          >
            <Undo2 />
          </button>
          <button
            title="重做"
            disabled={readonly || !future.current.length}
            onClick={() => history(true)}
          >
            <Redo2 />
          </button>
        </div>
        <button
          class="source outline"
          onClick={() => (readonly ? beginUpload(true) : beginUpload())}
        >
          <ImagePlus />
          导入素材
        </button>
        <button
          class="importSceneBtn"
          title="导入场景 JSON、Agent 提案或工程 ZIP"
          onClick={() => open('importScene')}
        >
          <FileJson />
          <span>导入场景</span>
        </button>
        <button class="primary" onClick={() => open('export')}>
          <Download />
          <span>导出</span>
          <ChevronDown />
        </button>
      </header>
      {!combined && (
        <aside class="left">
          <div class="row">
            <h2>{replacing ? '替换家具' : '模型库'}</h2>
            <button
              title={
                replacing ? '取消替换' : '导入家具配方 JSON、GLB 或内嵌 glTF'
              }
              onClick={() =>
                readonly
                  ? open('locked')
                  : replacing
                    ? replace(false)
                    : run(async () => {
                        const [f] = await input('.json,.glb,.gltf')
                        if (f?.name.toLowerCase().endsWith('.json')) {
                          const r = JSON.parse(await f.text())
                          measure(r)
                          add(r.id, undefined, undefined, false, r)
                          return
                        }
                        if (f)
                          add(
                            'cabinet',
                            'assets/' + uid() + '.' + f.name.split('.').pop(),
                            f,
                          )
                      })
              }
            >
              {replacing ? <X /> : <PackagePlus />}
            </button>
          </div>
          <label class="search">
            <Search />
            <input
              placeholder="搜索家具、装饰…"
              value={filter}
              onInput={(e) => search(e.currentTarget.value)}
            />
            {filter && (
              <button onClick={() => search('')}>
                <X />
              </button>
            )}
          </label>
          <div class="cats">
            {[
              '全部',
              '商用',
              '休闲',
              '装饰',
              '家居',
              ...(s.recipes?.length ? ['自定义'] : []),
            ].map((k) => (
              <button class={k === category ? 'on' : ''} onClick={() => cat(k)}>
                {k}
              </button>
            ))}
          </div>
          <div class="scroll cards">
            {results.map((k) => (
              <button
                class="card"
                title={'添加' + presets[k][0]}
                onClick={() => add(k)}
              >
                <div>
                  <img src={thumbs[k]} />
                  <span>
                    <Plus />
                  </span>
                </div>
                {presets[k][0]}
              </button>
            ))}
            {!results.length && <p>没有匹配的组件</p>}
          </div>
        </aside>
      )}
      <div
        class="stage"
        onDragOver={(e) => {
          if (e.dataTransfer?.types.includes('Files')) e.preventDefault()
        }}
        onDrop={(e) => {
          e.preventDefault()
          if (candidate || modal) return
          const files = e.dataTransfer?.files
          if (files?.length !== 1 || !/\.json$/i.test(files[0].name)) {
            tell('请拖入一个 JSON 文件。工程 ZIP 请用顶部「导入场景」')
            return
          }
          run(() => loadFile(files[0]))
        }}
      >
        {mode !== 'plan' && (
          <button
            class={'hq ' + (hq ? 'enabled' : '')}
            aria-pressed={hq}
            title="高画质 · 间接光、环境遮蔽与接触阴影"
            onClick={() => setHQ(!hq)}
          >
            <Sparkles />
            <span>高画质</span>
          </button>
        )}
        <div ref={view} class={'view ' + (mode === 'plan' ? 'hide' : '')} />
        {mode === 'plan' && (
          <Plan
            s={s}
            active={id}
            pick={pick}
            commit={commit}
            zoom={zoom}
            readOnly={readonly || !!candidate}
          />
        )}
        <div class="modes line">
          {modes
            .filter(([k]) => !combined || k !== 'plan')
            .map(([k, t, I]) => (
              <button
                class={mode === k ? 'on' : ''}
                onClick={() => switchMode(k)}
              >
                <I />
                {t}
              </button>
            ))}
        </div>
        {mode !== 'plan' && !candidate && (
          <LightPanel
            value={assembled?.[0].lighting || s.lighting}
            key={s.roomId + s.variantId + combined + readonly}
            temporary={readonly}
            apply={(lighting) =>
              readonly
                ? engine.current?.previewLight(lighting)
                : commit({ ...s, lighting })
            }
            preview={(v) => engine.current?.previewLight(v)}
          />
        )}
        <div class="tools line">
          <button title="缩小" onClick={() => changeZoom(0.85)}>
            <Minus />
          </button>
          <button
            title="适应视图"
            onClick={() => {
              engine.current?.home()
              setZoom(1)
            }}
          >
            <Maximize />
          </button>
          <button title="放大" onClick={() => changeZoom(1 / 0.85)}>
            <Plus />
          </button>
        </div>
        {combined ? (
          <div class="assemblyTools line">
            {mode === 'walk' &&
              p.floors?.[level].landingRoomId &&
              assembled?.[walkingRoom]?.roomId ===
                p.floors[level].landingRoomId &&
              [level - 1, level + 1].map((i) => {
                const next = p.floors?.[i]
                return (
                  next?.landingRoomId && (
                    <button
                      class="primary"
                      onClick={() => {
                        arrival.current = next.landingRoomId
                        setLevel(i)
                      }}
                    >
                      {i > level ? '上楼' : '下楼'} · {next.name}
                    </button>
                  )
                )
              })}
            {p.floors && (
              <select
                aria-label="切换楼层"
                value={level}
                onChange={(e) => {
                  setLevel(+e.currentTarget.value)
                  walkRoom(0)
                }}
              >
                {p.floors.map((f, i) => (
                  <option value={i}>{f.name}</option>
                ))}
              </select>
            )}
            <button onClick={() => open('join')}>调整拼接</button>
            {mode === 'walk' && (
              <select
                aria-label="切换起点"
                value={walkingRoom}
                onChange={(e) =>
                  engine.current?.startAt(assembled![+e.currentTarget.value])
                }
              >
                {assembled?.map((a, j) => (
                  <option value={j}>{a.name}</option>
                ))}
              </select>
            )}
            <button
              onClick={() => {
                combine(false)
                switchMode('orbit')
                requestAnimationFrame(() => engine.current?.home())
              }}
            >
              退出拼接
            </button>
          </div>
        ) : readonly ? (
          <button class="hint protectedHint" onClick={clone}>
            <Copy />
            复制后编辑
          </button>
        ) : (
          <div class="hint">
            <Mouse />
            {mode === 'walk'
              ? 'WASD 移动 · 拖动环视 · 点击门开关'
              : mode === 'plan'
                ? '拖动顶点、墙面或家具'
                : '拖动旋转 · 滚轮缩放 · 右键平移'}
          </div>
        )}
        <div class="tools rightTools line">
          <button
            title="当前视角高清截图"
            disabled={mode === 'plan'}
            onClick={shot}
          >
            <Camera />
          </button>
          <button
            title="全屏"
            onClick={() =>
              run(async () => {
                if (document.fullscreenElement) await document.exitFullscreen()
                else await document.documentElement.requestFullscreen()
              })
            }
          >
            <Expand />
          </button>
        </div>
        {mode === 'walk' && (
          <div class="pad">
            {(
              [
                ['KeyW', ArrowUp],
                ['KeyA', ArrowLeft],
                ['KeyS', ArrowDown],
                ['KeyD', ArrowRight],
              ] as const
            ).map(([key, I]) => (
              <button
                onPointerDown={(ev) => {
                  ev.currentTarget.setPointerCapture(ev.pointerId)
                  engine.current?.keys.add(key)
                }}
                onLostPointerCapture={() => engine.current?.keys.delete(key)}
              >
                <I />
              </button>
            ))}
          </div>
        )}
        {candidate && (
          <div class="review">
            <b>候选预览</b>
            <div
              class="reviewBody"
              role="region"
              aria-label="提案详情"
              tabIndex={0}
            >
              {doorIssues(s).some((d) => d.blocked) && (
                <p class="warn">存在开门空间冲突，请在平面图中检查。</p>
              )}
              <div class="reviewSummary">{candidate.summary}</div>
              <div>
                家具 {base.items.length} → {s.items.length} · 门窗{' '}
                {base.openings.length} → {s.openings.length}
              </div>
              <div>{changed(base, s)}</div>
            </div>
            <div class="line reviewActions">
              <button
                onClick={() => {
                  preview(undefined)
                  pick('')
                }}
              >
                放弃
              </button>
              <button class="primary" onClick={accept}>
                接受提案
              </button>
            </div>
          </div>
        )}
      </div>
      {!combined && (
        <Panel
          key={s.roomId + s.variantId}
          s={s}
          id={id}
          pick={pick}
          commit={commit}
          note={note}
          notes={notes}
          open={(t) => open(readonly && t !== 'list' ? 'locked' : t)}
          thumbs={thumbs}
          replace={(t) => {
            replace(t)
            mobileTo('left')
            cat('全部')
            search('')
          }}
          copy={() => add('', undefined, undefined, true)}
          del={del}
          photo={() => open('photo')}
          assets={assets}
        />
      )}
      {!combined && (
        <div class="mobileBtns">
          <button onClick={() => mobileTo(mobile === 'left' ? '' : 'left')}>
            <LayoutGrid />
          </button>
          <button onClick={() => mobileTo(mobile === 'right' ? '' : 'right')}>
            <Settings2 />
          </button>
        </div>
      )}
      {mobile && <div class="shade" onClick={close} />}
      {msg && <div class="toast">{msg}</div>}

      {modal && (
        <div
          class="backdrop"
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) close()
          }}
        >
          <div
            class={
              'modal ' + modal + (modal === 'reviewPhotos' ? ' panorama' : '')
            }
          >
            <div class="row">
              <h2>
                {modal === 'locked' && !sample ? '场景已锁定' : titles[modal]}
              </h2>
              <button onClick={close}>
                <X />
              </button>
            </div>
            {modal === 'join' && (
              <Assembly
                key={
                  p.scenes.length + ':' + level + JSON.stringify(floorLayout)
                }
                project={p}
                level={level}
                setLevel={setLevel}
                save={saveLayout}
                examples={pairExample}
              />
            )}
            {modal === 'importScene' && (
              <SceneImport
                read={readJSON}
                load={loadFile}
                folder={combined ? undefined : root?.name}
                latest={latestProposal}
                count={found.length}
              />
            )}
            {modal === 'locked' && (
              <>
                {sample ? (
                  <p>
                    样板空间的方案 A
                    会保留原始布局。复制后可编辑家具、墙面和灯光。
                  </p>
                ) : (
                  <>
                    <p>当前方案受保护。要保留原方案，可复制后再编辑。</p>
                    <button onClick={toggleSceneLock}>解锁场景</button>
                  </>
                )}
                <button class="primary" onClick={clone}>
                  <Copy />
                  复制并编辑
                </button>
              </>
            )}
            {modal === 'about' && <About />}
            {modal === 'gallery' && (
              <>
                <p>选择空间进入游览。方案 A 只读，复制后可自由试装。</p>
                <div class="exhibits">
                  {(Object.keys(exhibits) as Exhibit[]).map((k) => (
                    <button data-sample={k} onClick={() => showSample(k)}>
                      <img alt="" src={'/samples/' + k + '.webp'} />
                      <small>{exhibits[k][1]}</small>
                      <b>{exhibits[k][0]}</b>
                      <span>{exhibits[k][2]}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
            {modal === 'emptyFolder' && emptyFolder && (
              <>
                <p>
                  「{emptyFolder.name}
                  」是空目录。确认后，后续编辑将自动保存到这里。
                </p>
                <button
                  class="menu"
                  disabled={creating}
                  onClick={() => run(() => createProject(true))}
                >
                  <Plus />
                  新建空白工程
                </button>
                <p>从一个空房间开始，不带入当前工程的房间、素材和布局。</p>
                <button
                  class="menu"
                  disabled={creating}
                  onClick={() => run(() => createProject(false))}
                >
                  <Copy />
                  另存当前工程
                </button>
                <p>将当前工程的房间、方案、素材和布局保存到此目录。</p>
                <button class="menu" disabled={creating} onClick={close}>
                  {creating ? '正在写入…' : '取消'}
                </button>
              </>
            )}
            {modal === 'files' && (
              <>
                {p.floors && (
                  <div class="uploadMode">
                    {p.floors.map((f, i) => (
                      <button
                        class={combined && level === i ? 'selected' : ''}
                        onClick={() => {
                          setLevel(i)
                          walkRoom(0)
                          combine(true)
                          switchMode('orbit')
                        }}
                      >
                        {f.name} · {f.layout.length} 间
                      </button>
                    ))}
                  </div>
                )}
                {supported && (
                  <>
                    <button
                      class="menu folderAction"
                      onClick={() => run(() => directory())}
                    >
                      <FolderOpen />
                      {root ? '切换工程目录' : '选择工程目录'}
                    </button>
                    <p>
                      已有工程自动打开。选空目录可新建空白工程或另存当前工程。绑定后自动刷新素材和提案。
                    </p>
                    {reconnect && (
                      <button
                        class="menu"
                        onClick={() => run(() => directory(reconnect))}
                      >
                        重新连接 {reconnect.name}
                      </button>
                    )}
                    {folder && (
                      <>
                        <div class="folderInfo">
                          <b>
                            {root?.name} · {status}
                          </b>
                          {conflict && (
                            <>
                              <p>
                                本地编辑已保留，自动写入暂停。请先导出
                                ZIP，再读取磁盘版本。
                              </p>
                              <button onClick={() => open('export')}>
                                导出草稿
                              </button>
                              <button
                                onClick={() => run(() => directory(root))}
                              >
                                读取磁盘版本
                              </button>
                            </>
                          )}
                          <details>
                            <summary>
                              Agent 定位
                              {registered ? ' · 已登记' : '与目录路径'}
                            </summary>
                            <p>
                              常用目录 Snap2Space-Private
                              下可自动查找。其他位置请粘贴完整工程路径。
                            </p>
                            <input
                              class="text"
                              aria-label="工程绝对路径"
                              placeholder="工程绝对路径（可选）"
                              value={pathHint}
                              onChange={(e) => {
                                const value = e.currentTarget.value
                                  .trim()
                                  .replace(/^"|"$/g, '')
                                  .replace(/[\\/]+$/, '')
                                if (
                                  value &&
                                  value.split(/[\\/]/).at(-1) !==
                                    folder.root.name
                                ) {
                                  tell('路径末尾应为 ' + folder.root.name)
                                  return
                                }
                                localStorage.setItem(
                                  's2s-path-' + folder.root.name,
                                  value,
                                )
                                setPathHint(value)
                              }}
                            />
                          </details>
                        </div>
                      </>
                    )}
                  </>
                )}
                {incoming.length > 0 && (
                  <button class="menu" onClick={() => beginUpload(readonly)}>
                    目录图片 · {incoming.length} 张可导入
                  </button>
                )}
                <button class="menu" onClick={() => beginUpload(true)}>
                  <Images />
                  批量建房 · 一图一间
                </button>
                <button
                  class="menu"
                  disabled={!!candidate || combined}
                  onClick={() => addScene(duplicateRoom(base))}
                >
                  <Copy />
                  复制为独立房间
                </button>
                {!readonly && (
                  <button class="menu" onClick={() => beginUpload()}>
                    <ImagePlus />
                    当前房间素材 · {s.sources.length}
                  </button>
                )}
                <button class="menu" onClick={() => open('agent')}>
                  <ScanLine />
                  Agent 提案 · {found.length}
                </button>
                {p.scenes.map((a, j) => (
                  <button
                    class="menu"
                    onClick={() => reset({ ...p, current: j })}
                  >
                    <Home />
                    {a.name} · 方案 {a.variantId}
                    {p.floors && (
                      <small>
                        {p.floors.find((f) =>
                          f.layout.some((t) => t.roomId === a.roomId),
                        )?.name ?? '未拼接'}
                      </small>
                    )}
                    {j === p.current && <Check />}
                  </button>
                ))}
                <button
                  class="menu"
                  onClick={() => {
                    setName('')
                    open('new')
                  }}
                >
                  <Plus />
                  新建独立房间
                </button>
                <button class="menu" onClick={() => run(importFile)}>
                  <Upload />
                  导入 SceneJSON 或工程 ZIP
                </button>
                <p>
                  {root
                    ? '绑定中 · ' + root.name
                    : '浏览器草稿仅存本机，切换工程前请先保存。'}
                </p>
                <button class="menu" onClick={() => open('gallery')}>
                  <Box />
                  样板空间
                </button>
                <button class="menu" onClick={() => open('join')}>
                  <Combine />
                  房间拼接
                </button>
                <button class="menu" onClick={() => open('about')}>
                  <Info />
                  关于该项目
                </button>
              </>
            )}
            {modal === 'variants' && (
              <>
                {variants.map((a) => (
                  <button
                    class="menu"
                    onClick={() =>
                      reset({ ...p, current: p.scenes.indexOf(a) })
                    }
                  >
                    <Layers />
                    方案 {a.variantId}
                    {s.variantId === a.variantId && <Check />}
                  </button>
                ))}
                <button class="menu" onClick={clone}>
                  <Copy />
                  复制当前方案
                </button>
              </>
            )}
            {modal === 'new' && (
              <>
                <input
                  class="text"
                  placeholder="输入房间名称"
                  value={name}
                  onInput={(e) => setName(e.currentTarget.value)}
                />
                <div class="line actions">
                  {['rect', 'L'].map((v, j) => (
                    <button
                      class={shape === v ? 'on' : ''}
                      onClick={() => setShape(v)}
                    >
                      {['矩形', 'L 型'][j]}
                    </button>
                  ))}
                </div>
                <p>
                  创建后可以在平面图中拖动墙体、增加顶点，或导入素材供 Agent
                  建模。
                </p>
                <button
                  class="primary"
                  onClick={() => addScene(room(name.trim() || '新空间', shape))}
                >
                  创建空间
                </button>
              </>
            )}
            {modal === 'room' && (
              <>
                <Plan s={s} active={id} pick={pick} commit={commit} mini />
                <input
                  class="text"
                  value={s.name}
                  onChange={(e) =>
                    commit({ ...s, name: e.currentTarget.value })
                  }
                />
                <Field
                  label="层高 m"
                  min={1.8}
                  max={8}
                  value={s.room.heightM}
                  change={(v) =>
                    commit({ ...s, room: { ...s.room, heightM: v } })
                  }
                />
                <Field
                  label="墙厚 m"
                  min={0.04}
                  max={0.6}
                  value={s.room.thicknessM}
                  change={(v) =>
                    commit({ ...s, room: { ...s.room, thicknessM: v } })
                  }
                />
                <button class="menu" onClick={() => switchMode('plan')}>
                  <Map />
                  进入平面图调整轮廓
                </button>
                {edges(s).map((l) => (
                  <button
                    class="menu"
                    onClick={() => {
                      pick(l.wall.id)
                      close()
                    }}
                  >
                    <Layers />
                    墙面 {l.i + 1} · {round(l.len)} m · {l.holes.length} 个门窗
                    <ChevronRight />
                  </button>
                ))}
              </>
            )}
            {modal === 'export' && (
              <>
                <button class="menu" onClick={shot}>
                  <Camera />
                  高清截图 · PNG
                </button>
                <button
                  class="menu"
                  disabled={combined}
                  onClick={() => {
                    download(
                      new Blob([JSON.stringify(s, null, 2)]),
                      fileName + '.json',
                    )
                    close()
                  }}
                >
                  <FileJson />
                  当前方案 · SceneJSON
                </button>
                <button
                  class="menu"
                  onClick={() =>
                    run(async () => {
                      download(await packed(p), s.name + '.zip')
                      close()
                    })
                  }
                >
                  <Download />
                  完整项目 · ZIP 含素材
                </button>
                <button
                  class="menu"
                  disabled={combined}
                  onClick={() => open('list')}
                >
                  <Armchair />
                  面积与家具清单
                </button>
                {supported && (
                  <button class="menu" onClick={() => run(() => directory())}>
                    <FolderOpen />
                    选择工程目录
                  </button>
                )}
                <p>
                  单独 JSON
                  只含当前房间与素材路径。拼接布局或跨设备游览请导出完整 ZIP。
                </p>
              </>
            )}
            {modal === 'list' && (
              <>
                {list.map(([k, v]) => (
                  <div class="row menu">
                    <span>{k}</span>
                    <span>{v}</span>
                  </div>
                ))}
                <p>面积为估算值，净墙面积已扣除门窗洞口。</p>
                <button
                  class="primary"
                  onClick={() =>
                    download(
                      new Blob([
                        '\uFEFF' + list.map((a) => a.join(',')).join('\r\n'),
                      ]),
                      fileName + '.csv',
                    )
                  }
                >
                  导出 CSV
                </button>
              </>
            )}
            {modal === 'reviewPhotos' && pendingPhotos.length > 0 && (
              <PhotoReview
                files={pendingPhotos}
                panoramic={isPano}
                separate={separate}
                cancel={() => {
                  setPendingPhotos([])
                  open(separate ? 'batch' : 'source')
                }}
                finish={(photos) => run(async () => finishPhotos(photos))}
              />
            )}
            {modal === 'panorama' && s.sources[mark] && (
              <PanoramaEditor
                url={assets.get(s.sources[mark].file)!}
                initial={s.sources[mark].panorama}
                cancel={() => open('source')}
                apply={(panorama) => {
                  const t = structuredClone(s)
                  t.sources[mark] = {
                    ...t.sources[mark],
                    kind: 'panorama',
                    panorama,
                  }
                  if (commit(t)) open('source')
                }}
              />
            )}
            {(modal === 'source' || modal === 'photo' || modal === 'batch') && (
              <>
                {modal !== 'photo' && (
                  <>
                    <div class="uploadMode">
                      <button
                        disabled={readonly}
                        class={!separate ? 'selected' : ''}
                        onClick={() => {
                          setSeparate(false)
                          open('source')
                        }}
                      >
                        加入当前房间
                      </button>
                      <button
                        class={separate ? 'selected' : ''}
                        onClick={() => {
                          setSeparate(true)
                          open('batch')
                        }}
                      >
                        一图一间
                      </button>
                    </div>
                    <div class="uploadMode">
                      <button
                        class={!isPano ? 'selected' : ''}
                        onClick={() => setPano(false)}
                      >
                        普通照片
                      </button>
                      <button
                        class={isPano ? 'selected' : ''}
                        onClick={() => setPano(true)}
                      >
                        全景照片
                      </button>
                    </div>
                    <p>
                      {separate
                        ? '先预览，确认后每张图建一间，按文件名命名。原房间不变。'
                        : '多张图片将用于同一个房间。'}
                      {isPano ? '全景可逐张标注墙角，切换时自动暂存。' : ''}
                    </p>
                    {readonly && (
                      <p>当前房间只读。要给它添加素材，请先复制为独立房间。</p>
                    )}
                  </>
                )}
                {modal !== 'batch' && (
                  <p>
                    {s.name} · 方案 {s.variantId}　
                    {modal === 'photo'
                      ? '选择图片进行透视矫正'
                      : '素材按当前房间和方案保存'}
                  </p>
                )}
                {modal === 'source' && (
                  <details class="captureGuide">
                    <summary>
                      怎么拍更准？门口拍一张，对角回拍，再补两侧
                    </summary>
                    <ol>
                      <li>
                        <b>拍全房间。</b>手机横拍，优先用
                        1×，镜头保持水平。先从门口拍到对面墙，再走到对角回拍入口，尽量拍到墙角和地面交界。
                      </li>
                      <li>
                        <b>让照片能接起来。</b>
                        再从两侧各拍一张，相邻照片里保留同一扇窗、柜子或墙角。先拍全景，再补局部。
                      </li>
                      <li>
                        <b>补拍转角。</b>
                        门廊、凹位和隔断从两边斜拍，带上两侧墙边和地面。有镜子时，拍进镜框，避免把倒影当成另一间房。
                      </li>
                      <li>
                        <b>写一个实测尺寸。</b>
                        在下方要求中注明位置，例如“双窗这面墙长 3.8
                        米”。只有一张照片时，补充镜头背后的门和墙。
                      </li>
                    </ol>
                  </details>
                )}
                <button
                  class="drop"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault()
                    run(() =>
                      upload(
                        Array.from(e.dataTransfer!.files),
                        modal === 'photo',
                      ),
                    )
                  }}
                  onClick={() =>
                    run(async () =>
                      upload(
                        await input('image/*', modal !== 'photo'),
                        modal === 'photo',
                      ),
                    )
                  }
                >
                  <ImagePlus />
                  点击选择或拖入图片
                </button>
                {root && modal !== 'photo' && (
                  <details class="captureGuide">
                    <summary>目录图片 · {incoming.length} 张可选</summary>
                    <p>
                      把图片放入 {root.name}
                      /inbox，列表自动刷新。点文件名按上方模式导入。原文件留在目录中。
                    </p>
                    {incoming.length > 1 && (
                      <button
                        class="menu"
                        onClick={() => run(() => upload(incoming))}
                      >
                        全部导入 · {incoming.length} 张
                      </button>
                    )}
                    {incoming.map((f) => (
                      <button
                        class="menu"
                        onClick={() => run(() => upload([f]))}
                      >
                        {f.name}
                      </button>
                    ))}
                  </details>
                )}
                {modal !== 'batch' && (
                  <div class="sources">
                    {s.sources.map((src, i) => (
                      <div>
                        <img
                          alt={'素材 ' + (i + 1)}
                          src={assets.get(src.file)}
                          onClick={() => {
                            if (modal === 'source' && src.kind === 'panorama') {
                              setMark(i)
                              open('panorama')
                            }
                            if (modal === 'photo') {
                              setCrop(src.file)
                              open('crop')
                            }
                          }}
                        />
                        {modal === 'source' ? (
                          <div class="line">
                            <select
                              value={src.kind}
                              onChange={(e) => {
                                const t = structuredClone(s)
                                if (
                                  t.sources[i].panorama &&
                                  !confirm('切换类型会移除墙角标注，继续吗？')
                                ) {
                                  e.currentTarget.value = src.kind
                                  return
                                }
                                delete t.sources[i].panorama
                                t.sources[i].kind = e.currentTarget.value
                                commit(t)
                              }}
                            >
                              {[
                                'photo',
                                'panorama',
                                'plan',
                                'sketch',
                                'reference',
                              ].map((k, j) => (
                                <option value={k}>
                                  {
                                    [
                                      '实拍',
                                      '全景照片',
                                      '户型图',
                                      '草图',
                                      '参考图',
                                    ][j]
                                  }
                                </option>
                              ))}
                            </select>
                            <button
                              onClick={() => {
                                const t = structuredClone(s)
                                t.sources.splice(i, 1)
                                commit(t)
                              }}
                            >
                              <X />
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => {
                              setCrop(src.file)
                              open('crop')
                            }}
                          >
                            选择此图
                          </button>
                        )}
                        {modal === 'source' && src.kind === 'panorama' && (
                          <button
                            class="markCorners"
                            disabled={!assets.has(src.file)}
                            onClick={() => {
                              setMark(i)
                              open('panorama')
                            }}
                          >
                            标注墙角 · {src.panorama?.corners.length ?? 0}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
                {modal === 'source' && (
                  <>
                    <textarea
                      placeholder="补充实测尺寸、入口位置或布置要求，例如双窗这面墙长 3.8 米…"
                      value={s.brief}
                      onChange={(e) =>
                        commit({ ...s, brief: e.currentTarget.value })
                      }
                    />
                    <p>
                      在外部视觉 Agent 中调用项目目录内的 Snap2Space
                      Skill，读取图片、要求和待处理意见。网页不会向模型发送素材。
                    </p>
                    {supported && !root && (
                      <button
                        class="menu"
                        onClick={() => run(() => directory())}
                      >
                        <FolderOpen />
                        选择工程目录
                      </button>
                    )}
                    <button class="primary" onClick={() => open('agent')}>
                      查看 Agent 协作步骤
                    </button>
                    <button class="menu" onClick={() => open('importScene')}>
                      <FileJson />
                      已有 JSON？导入场景
                    </button>
                  </>
                )}
              </>
            )}
            {modal === 'crop' && (
              <Warp
                url={assets.get(crop)!}
                aspect={
                  edges(s).find((k) => k.wall.id === id)!.len / s.room.heightM
                }
                apply={(blob) => {
                  const t = structuredClone(s),
                    file = 'assets/' + uid() + '.jpg'
                  applyMat(t, id, {
                    id: uid(),
                    color: '#dfdad1',
                    preset: 'photo',
                    photo: file,
                  })
                  if (commit(t, '', { ...p.files, [file]: blob })) close()
                }}
              />
            )}
            {modal === 'agent' && (
              <>
                {found.length > 0 && (
                  <div class="proposalList">
                    <b>可预览的提案 · {found.length}</b>
                    {found.map(({ file, summary }) => (
                      <button
                        class="menu"
                        onClick={() =>
                          run(async () => readJSON(await file.text()))
                        }
                      >
                        {summary}
                        <ChevronRight />
                      </button>
                    ))}
                  </div>
                )}
                <p>
                  {root
                    ? '已绑定 ' + root.name + '，新提案会自动列出，点击预览。'
                    : '选择工程目录，或导出 ZIP 并解压。'}
                </p>
                <p>
                  复制给 Agent · {base.name} · {base.variantId} · 第{' '}
                  {base.revision} 版
                </p>
                <pre>{agentPrompt}</pre>
                <button
                  class="menu"
                  onClick={() =>
                    run(async () => {
                      await navigator.clipboard.writeText(agentPrompt)
                      tell('已复制当前方案指令')
                    })
                  }
                >
                  <Copy />
                  复制指令
                </button>
                {!root && supported && (
                  <button class="menu" onClick={() => run(() => directory())}>
                    <FolderOpen />
                    选择工程目录
                  </button>
                )}
                <button
                  class="menu"
                  onClick={() =>
                    run(async () => {
                      const [file] = await input('.json')
                      if (file) readJSON(await file.text())
                    })
                  }
                >
                  <Upload />
                  手动导入提案 JSON
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </main>
  )
}
async function start() {
  const [p, root] = await Promise.all([
    cache().catch(() => undefined),
    linkedDirectory().catch(() => undefined),
  ])
  let link: FolderLink | undefined
  if (root) {
    try {
      if ((await root.queryPermission({ mode: 'readwrite' })) === 'granted')
        link = await FolderLink.connect(root)
    } catch {
      /* keep local draft and offer reconnect */
    }
  }
  render(
    <App
      initial={link?.project || p || demo()}
      link={link}
      restore={link ? undefined : root}
    />,
    document.getElementById('app')!,
  )
}
void start()
