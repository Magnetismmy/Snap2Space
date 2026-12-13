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
  Save,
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
import { Warp } from './warp'
import './style.css'

const demo = () => ({
  current: 0,
  files: {},
  scenes: [exhibit('hotel')],
})
const titles: Record<string, string> = {
  gallery: '样板空间',
  about: '关于该项目',
  join: '房间拼接',
  locked: '样板方案 A 只读',
  room: '房间设置',
  new: '新建空间',
  files: '项目与房间',
  export: '导出与分享',
  source: '导入空间素材',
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
  const ids = (s: Scene) =>
    new globalThis.Map(all(s).map((o) => [o.id, JSON.stringify(o)]))
  const before = ids(a),
    after = ids(b),
    diff = [...new Set([...before.keys(), ...after.keys()])].filter(
      (id) => before.get(id) !== after.get(id),
    )
  return (
    diff
      .slice(0, 8)
      .map((k) => {
        const obj = [...all(b), ...all(a)].find((o) => o.id === k)!
        return (
          (!before.has(k) ? '新增' : !after.has(k) ? '删除' : '修改') +
          ('prefab' in obj
            ? library(b)[obj.prefab]?.[0] ||
              library(a)[obj.prefab]?.[0] ||
              obj.prefab
            : 'kind' in obj
              ? '门窗'
              : '墙面') +
          ' ' +
          k.slice(-4)
        )
      })
      .join('、') + (diff.length > 8 ? '…' : '')
  )
}
const supported = !!window.showDirectoryPicker
function App({ initial }: { initial: Project }) {
  const [p, setP] = useState(initial),
    [id, setId] = useState(''),
    [mode, modeTo] = useState<Mode>('orbit'),
    [combined, combine] = useState(false),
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
    [root, bind] = useState<FileSystemDirectoryHandle>(),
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
  const base = p.scenes[p.current],
    s = candidate?.scene || base,
    sample = protectedScene(base),
    readonly = sample || combined || !!base.sceneLocked,
    assembled = useMemo(
      () => (combined && p.layout ? placed(p.scenes, p.layout) : undefined),
      [combined, p.scenes, p.layout],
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
    setP({ ...p, layout })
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
        : { ...item('cabinet'), prefab: key, sizeWHD: library(t)[key][2] }
    if (['light', 'pendant', 'rings'].includes(key))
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
  useEffect(() => {
    let stale = false
    setStatus('保存中')
    writing.current = writing.current
      .then(async () => {
        if (stale) return
        try {
          await cache(p)
        } catch (e) {
          if (!root) throw e
        }
        if (root) await save(root, p)
        if (!stale) setStatus(root ? '已同步目录' : '已自动保存')
      })
      .catch((e) => {
        setStatus('保存失败')
        tell(errorText(e))
      })
    return () => {
      stale = true
    }
  }, [p, root])
  async function directory(read = false) {
    const r = await showDirectoryPicker({ mode: 'readwrite' })
    if (read) {
      const q = await readProject(r)
      bind(r)
      reset(q)
    } else {
      for await (const k of r.keys())
        if (['project.json', 'rooms', 'assets', 'skills'].includes(k))
          throw Error('请选择空目录。已有工程请使用打开目录')
      await save(r, p)
      bind(r)
      close()
      tell('已关联 ' + r.name + '，后续修改自动同步')
    }
  }
  async function importFile() {
    const [f] = await input('.json,.zip')
    if (!f) return
    if (f.name.endsWith('.zip')) {
      const q = await readProject(f)
      bind(undefined)
      reset(q)
    } else addScene(validate(JSON.parse(await f.text())))
  }
  async function upload(files: File[], wall = false) {
    const t = structuredClone(s),
      blobs = { ...p.files }
    for (const f of files) {
      if (!/^image\/(png|jpeg|webp|avif|bmp|gif)$/i.test(f.type)) continue
      const file = 'assets/' + uid() + '.' + f.type.split('/')[1]
      blobs[file] = f
      t.sources.push({ file, kind: 'photo' })
    }
    if (t.sources.length === s.sources.length) return
    if (commit(t, '', blobs) && wall) {
      setCrop(t.sources.at(-1)!.file)
      open('crop')
    }
  }
  async function proposal(local: boolean) {
    let q: Proposal
    if (local && root) {
      await writing.current
      q = await proposals(root, base)
    } else {
      const [f] = await input('.json')
      if (!f) return
      q = checkProposal(JSON.parse(await f.text()), base)
    }
    preview(q)
    switchMode('orbit')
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
            {combined ? '整体预览 · ' + assembled?.length + ' 间' : s.name}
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
        <span class="saved">
          <CloudCheck />
          {status}
        </span>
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
          onClick={() => open(readonly ? 'locked' : 'source')}
        >
          <ImagePlus />
          导入素材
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
      <div class="stage">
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
            {doorIssues(s).some((d) => d.blocked) && (
              <p class="warn">存在开门空间冲突，请在平面图中检查。</p>
            )}
            {candidate.summary}
            <div>
              家具 {base.items.length} → {s.items.length} · 门窗{' '}
              {base.openings.length} → {s.openings.length}
            </div>
            <div>{changed(base, s)}</div>
            <div class="line">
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
          <div class={'modal ' + modal}>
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
                key={p.scenes.length + JSON.stringify(p.layout)}
                project={p}
                save={saveLayout}
                examples={pairExample}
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
            {modal === 'files' && (
              <>
                {p.scenes.map((a, j) => (
                  <button
                    class="menu"
                    onClick={() => reset({ ...p, current: j })}
                  >
                    <Home />
                    {a.name} · 方案 {a.variantId}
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
                {supported && (
                  <>
                    <button
                      class="menu"
                      onClick={() => run(() => directory(true))}
                    >
                      <FolderOpen />
                      打开已有项目目录
                    </button>
                    <button class="menu" onClick={() => run(() => directory())}>
                      <Save />
                      {root ? '另存到新目录' : '保存到本机目录'}
                    </button>
                  </>
                )}
                <p>
                  {root
                    ? '正在同步到 ' + root.name
                    : '当前草稿保存在此浏览器。打开其他工程前，请先导出 ZIP 或同步到目录。'}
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
                    另存到本机目录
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
            {(modal === 'source' || modal === 'photo') && (
              <>
                <p>
                  {s.name} · 方案 {s.variantId}　
                  {modal === 'photo'
                    ? '选择图片进行透视矫正'
                    : '素材按当前房间和方案保存'}
                </p>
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
                        await input('image/*', modal === 'source'),
                        modal === 'photo',
                      ),
                    )
                  }
                >
                  <ImagePlus />
                  点击选择或拖入图片
                </button>
                <div class="sources">
                  {s.sources.map((src, i) => (
                    <div>
                      <img
                        src={assets.get(src.file)}
                        onClick={() => {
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
                              t.sources[i].kind = e.currentTarget.value
                              commit(t)
                            }}
                          >
                            {['photo', 'plan', 'sketch', 'reference'].map(
                              (k, j) => (
                                <option value={k}>
                                  {['实拍', '户型图', '草图', '参考图'][j]}
                                </option>
                              ),
                            )}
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
                    </div>
                  ))}
                </div>
                {modal === 'source' && (
                  <>
                    <textarea
                      placeholder="可选要求，例如保留窗边的休息区…"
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
                        关联空目录并保存
                      </button>
                    )}
                    <button class="primary" onClick={() => open('agent')}>
                      查看 Agent 协作步骤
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
                <p>1. 保存到本机目录，或导出 ZIP 并解压。</p>
                <p>2. 在外部 Agent 中选中该工程目录，发送下方指令。</p>
                <pre>
                  请读取
                  skills/snap2space/SKILL.md，基于当前方案分析房间素材和待处理意见，生成候选提案。
                </pre>
                <p>3. 回到网页读取提案并预览。当前修订号为 {base.revision}。</p>
                {root ? (
                  <button
                    class="menu"
                    onClick={() => run(() => proposal(true))}
                  >
                    <ScanLine />从 {root.name} 读取提案
                  </button>
                ) : (
                  supported && (
                    <button class="menu" onClick={() => run(() => directory())}>
                      <FolderOpen />
                      关联空目录并保存
                    </button>
                  )
                )}
                <button class="menu" onClick={() => run(() => proposal(false))}>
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
cache()
  .catch(() => undefined)
  .then((p) =>
    render(<App initial={p || demo()} />, document.getElementById('app')!),
  )
