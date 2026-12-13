import { doorSpec } from '../skills/snap2space/scripts/doors.mjs'
import { doorIssues } from './core'
import { useState } from 'preact/hooks'
import {
  ArrowRight,
  Check,
  ChevronRight,
  Copy,
  DoorOpen,
  Lock,
  Unlock,
  Maximize2,
  PanelTop,
  Plus,
  RotateCw,
  ScanLine,
  Send,
  Trash2,
  X,
  Camera,
  ArrowLeftRight,
  ClipboardList,
} from 'lucide-preact'
import {
  edges,
  round,
  calibrate,
  stats,
  uid,
  overlap,
  type Scene,
  type Mat,
  type Opening,
  type Size,
} from './core'
import { library, colors, matNames } from './catalog'
import { swatch } from './finishes'
import { splitWall } from './surfaces'

const preview = colors.map((m) => swatch(m.preset, m.color))
export function Field({
  label,
  value,
  min = 0,
  max,
  step = 0.01,
  change,
}: {
  label: string
  value: number
  min?: number
  max: number
  step?: number
  change: (v: number) => void
}) {
  return (
    <label class="field">
      <span>{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => change(+e.currentTarget.value)}
      />
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={round(value)}
        onChange={(e) => {
          const el = e.currentTarget
          change(+el.value)
          el.value = String(value)
        }}
      />
    </label>
  )
}
type Props = {
  s: Scene
  id: string
  pick: (id: string) => void
  commit: (s: Scene, unlock?: string) => void
  note: boolean
  notes: (t: boolean) => void
  open: (t: string) => void
  thumbs: Record<string, string>
  replace: (t: boolean) => void
  copy: () => void
  del: () => void
  photo: () => void
  assets: Map<string, string>
}
export function applyMat(s: Scene, id: string, m: Mat) {
  if (
    !s.materials.find(
      (i) => i.id === m.id && JSON.stringify(i) === JSON.stringify(m),
    )
  ) {
    if (s.materials.some((i) => i.id === m.id)) m = { ...m, id: uid() }
    s.materials.push(m)
  }
  const target =
    s.items.find((i) => i.id === id) || s.room.walls.find((w) => w.id === id)
  if (target) target.material = m.id
  else if (id === 'floor' || id === 'ceiling') s.room[id] = m.id
}
export function Panel({
  s,
  id,
  pick,
  commit,
  note,
  notes,
  open,
  thumbs,
  replace,
  copy,
  del,
  photo,
  assets,
}: Props) {
  const presets = library(s)
  const conflicts = doorIssues(s)
  const issue = conflicts.find((x) => x.id === id)

  const item = s.items.find((i) => i.id === id),
    l = edges(s).find((k) => k.wall.id === id),
    hole = s.openings.find((o) => o.id === id),
    obj = item || hole || l?.wall
  const [text, setText] = useState(''),
    b = stats(s),
    surface = id === 'floor' || id === 'ceiling',
    has = obj || surface
  const spec = hole?.kind === 'door' ? doorSpec(hole) : null
  const typeNames = {
    single: '单开门',
    double: '双开门',
    sliding: '推拉门',
    roller: '卷帘门',
    passage: '仅门洞',
  }
  const amountKey = spec?.linear ? 'openPercent' : 'angleDeg'
  const title = item
    ? presets[item.prefab]?.[0] || '外部模型'
    : hole
      ? hole.kind === 'door'
        ? typeNames[spec!.type]
        : '窗户'
      : l
        ? '墙面 ' + (l.i + 1)
        : id === 'floor'
          ? '地面'
          : '天花板'
  const edit = (fn: (t: Scene) => void) => {
    try {
      const t = structuredClone(s)
      fn(t)
      commit(t)
    } catch (e) {
      alert((e as Error).message)
    }
  }
  const counts = Array.from(new Set(s.items.map((i) => i.prefab)))
  const mat = (name: string) => s.materials.find((i) => i.id === name)!
  const finish = mat(
    item?.material || l?.wall.material || (surface ? s.room[id] : ''),
  )
  const change = (key: string, v: any) =>
    edit((t) =>
      Object.assign(
        [...t.items, ...t.room.walls, ...t.openings].find((o) => o.id === id)!,
        { [key]: v },
      ),
    )
  const pending = s.notes.filter((n) => n.status === 'pending').length
  function addOpening(kind: 'door' | 'window') {
    if (!l) return
    const o: Opening = {
      id: uid(),
      kind,
      wallId: id,
      widthM: kind === 'door' ? 0.93 : 1.3,
      heightM: Math.min(s.room.heightM, kind === 'door' ? 2.15 : 1.4),
      sillM: kind === 'door' ? 0 : 0.85,
      centerM: l.len / 2,
      ...(kind === 'door' ? { doorType: 'single' as const, angleDeg: 75 } : {}),
    }
    let fallback: Opening | undefined
    for (let j = 0; j <= 100; j++) {
      const x = l.len * (0.5 + Math.ceil(j / 2) * (j % 2 ? 1 : -1) * 0.01)
      if (
        x >= o.widthM / 2 &&
        x <= l.len - o.widthM / 2 &&
        !l.holes.some(
          (h) => Math.abs(x - h.centerM) < (h.widthM + o.widthM) / 2,
        )
      ) {
        o.centerM = round(x)
        if (kind === 'door') {
          fallback ??= { ...o }
          const test = { ...s, openings: [...s.openings, o] }
          if (doorIssues(test).at(-1)?.blocked) {
            o.hinge = 'right'
            if (doorIssues(test).at(-1)?.blocked) {
              o.hinge = 'left'
              continue
            }
          }
        }
        edit((t) => t.openings.push(o))
        pick(o.id)
        return
      }
    }
    if (fallback) {
      const door = fallback
      edit((t) => t.openings.push(door))
      pick(door.id)
      return
    }
    alert('墙面剩余空间不足')
  }
  return (
    <aside class="right">
      <nav class="tabs">
        <button class={!note ? 'chosen' : ''} onClick={() => notes(false)}>
          {has ? '对象属性' : '空间概览'}
        </button>
        <button class={note ? 'chosen' : ''} onClick={() => notes(true)}>
          修改意见 {pending > 0 && <small>{pending}</small>}
        </button>
      </nav>
      <div class="scroll">
        {note ? (
          <section class="notes">
            <h3>Agent 备忘</h3>
            <p>
              保存到工程目录后，下次调用 Snap2Space Skill 时，Agent
              会读取待处理意见。
            </p>
            <div class="writer">
              <textarea
                placeholder="例如，把前台向左移一点…"
                value={text}
                onInput={(e) => setText(e.currentTarget.value)}
              />
              <div class="row">
                <span>{has ? title : '整个空间'}</span>
                <button
                  class="primary"
                  disabled={!text.trim()}
                  onClick={() => {
                    edit((t) =>
                      t.notes.push({
                        id: uid(),
                        author: 'user',
                        text: text.trim(),
                        targetId: has ? id : s.roomId,
                        status: 'pending',
                      }),
                    )
                    setText('')
                  }}
                >
                  <Send />
                  保存意见
                </button>
              </div>
            </div>
            {[...s.notes].reverse().map((n) => (
              <article>
                <div class="row">
                  <b>
                    {n.author === 'agent'
                      ? 'Agent 备注'
                      : n.status === 'pending'
                        ? '待处理'
                        : n.status === 'accepted'
                          ? '已采纳'
                          : '已关闭'}
                  </b>
                  {n.author === 'user' && (
                    <button
                      title="切换处理状态"
                      onClick={() =>
                        edit(
                          (t) =>
                            (t.notes.find((o) => o.id === n.id)!.status =
                              n.status === 'pending' ? 'dismissed' : 'pending'),
                        )
                      }
                    >
                      <Check />
                    </button>
                  )}
                </div>
                {n.text}
                {n.targetId !== s.roomId && (
                  <button class="link" onClick={() => pick(n.targetId)}>
                    查看对象 <ArrowRight />
                  </button>
                )}
              </article>
            ))}
            <button class="wide" onClick={() => open('agent')}>
              <ScanLine />
              读取 Agent 提案
            </button>
          </section>
        ) : has ? (
          <>
            <section>
              <div class="row">
                <h3>{title}</h3>
                <div class="line">
                  {obj && (
                    <button
                      title={obj.locked ? '解锁' : '锁定'}
                      onClick={() => {
                        const t = structuredClone(s)
                        ;[...t.items, ...t.openings, ...t.room.walls].find(
                          (o) => o.id === id,
                        )!.locked = !obj.locked
                        commit(t, id)
                      }}
                    >
                      {obj.locked ? <Lock /> : <Unlock />}
                    </button>
                  )}
                  <button title="退出选择" onClick={() => pick('')}>
                    <X />
                  </button>
                </div>
              </div>
              {obj?.locked && <p>已锁定，解锁后可编辑。</p>}
              {item && (
                <>
                  <img class="hero" src={thumbs[item.prefab]} />
                  <div class="line actions">
                    <button onClick={copy}>
                      <Copy />
                      复制
                    </button>
                    <button onClick={() => replace(true)}>
                      <ArrowLeftRight />
                      替换
                    </button>
                    <button onClick={del}>
                      <Trash2 />
                      删除
                    </button>
                  </div>
                </>
              )}
              {hole && (
                <>
                  {spec && (
                    <div class="doorOptions">
                      <label>
                        门型
                        <select
                          value={spec.type}
                          disabled={hole.locked}
                          onChange={(e) =>
                            change('doorType', e.currentTarget.value)
                          }
                        >
                          {Object.entries(typeNames).map(([k, v]) => (
                            <option value={k}>{v}</option>
                          ))}
                        </select>
                      </label>
                      {spec.type !== 'passage' && (
                        <>
                          <div class="actions line">
                            <button
                              class={
                                spec.amount === (spec.linear ? 100 : 90)
                                  ? 'on'
                                  : ''
                              }
                              disabled={hole.locked}
                              onClick={() =>
                                change(amountKey, spec.linear ? 100 : 90)
                              }
                            >
                              开门
                            </button>
                            <button
                              class={spec.amount === 0 ? 'on' : ''}
                              disabled={hole.locked}
                              onClick={() => change(amountKey, 0)}
                            >
                              关门
                            </button>
                          </div>
                          <Field
                            label={spec.linear ? '开度 %' : '开度 °'}
                            value={spec.amount}
                            step={1}
                            max={spec.linear ? 100 : 90}
                            change={(v) => change(amountKey, v)}
                          />
                          {spec.type === 'sliding' && (
                            <>
                              <label>
                                收拢位置
                                <select
                                  value={hole.slideTo || 'left'}
                                  disabled={hole.locked}
                                  onChange={(e) =>
                                    change('slideTo', e.currentTarget.value)
                                  }
                                >
                                  <option value="left">左侧</option>
                                  <option value="right">右侧</option>
                                </select>
                              </label>
                              <p>
                                双轨双扇，完全打开时两扇重叠，通行宽度约{' '}
                                {round(
                                  Math.max(0, (hole.widthM - 0.1) / 2 - 0.01),
                                )}{' '}
                                m。
                              </p>
                            </>
                          )}
                          {spec.type === 'roller' && (
                            <p>
                              向上收卷，顶部卷箱占用部分高度。全开净高约{' '}
                              {round(
                                Math.max(
                                  0,
                                  hole.heightM -
                                    0.095 -
                                    Math.min(0.19, hole.heightM * 0.18),
                                ),
                              )}{' '}
                              m。
                            </p>
                          )}
                          {!spec.linear && (
                            <label>
                              开向
                              <select
                                value={hole.swing || 'in'}
                                disabled={hole.locked}
                                onChange={(e) =>
                                  change('swing', e.currentTarget.value)
                                }
                              >
                                <option value="in">向内开</option>
                                <option value="out">向外开</option>
                              </select>
                            </label>
                          )}
                          {spec.type === 'single' && (
                            <label>
                              铰链位置
                              <select
                                value={hole.hinge || 'left'}
                                disabled={hole.locked}
                                onChange={(e) =>
                                  change('hinge', e.currentTarget.value)
                                }
                              >
                                <option value="left">左侧</option>
                                <option value="right">右侧</option>
                              </select>
                            </label>
                          )}
                          {spec.type !== 'roller' && (
                            <label>
                              门扇材质
                              <select
                                value={spec.finish}
                                disabled={hole.locked}
                                onChange={(e) =>
                                  change('doorFinish', e.currentTarget.value)
                                }
                              >
                                <option value="oak">橡木</option>
                                <option value="walnut">胡桃木</option>
                                <option value="white">白漆</option>
                                <option value="glass">玻璃</option>
                              </select>
                            </label>
                          )}
                        </>
                      )}
                      <Field
                        label="净空 m"
                        value={spec.depth}
                        min={0.3}
                        max={2}
                        step={0.05}
                        change={(v) => change('clearanceM', v)}
                      />
                      <p>
                        平面图虚线框为室内通道。
                        {spec.leaves.length > 0 &&
                          '扇区始终按完全打开预留，左右以室内面向门为准。'}
                        {spec.out && '外开侧请另行核对相邻空间。'}
                      </p>
                      {issue?.blocked && (
                        <div class="warn" role="status">
                          {issue.wall && '开启范围碰到墙体。'}
                          {issue.other && '与另一扇门开合范围重叠。'}
                          {issue.items.length > 0 &&
                            '以下家具占用门前净空或开门范围：'}
                          {issue.items.map((i) => (
                            <button class="link" onClick={() => pick(i.id)}>
                              {presets[i.prefab]?.[0] || i.prefab}
                              <ChevronRight />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                  <p>拖动门窗或橙色控制点，调整位置和大小。</p>
                  {(['centerM', 'widthM', 'heightM', 'sillM'] as const).map(
                    (k, j) => (
                      <Field
                        label={['中心距', '宽度', '高度', '离地'][j]}
                        value={hole[k]}
                        max={
                          j < 2
                            ? edges(s).find((l) => l.wall.id === hole.wallId)!
                                .len
                            : s.room.heightM
                        }
                        change={(v) => change(k, v)}
                      />
                    ),
                  )}
                  <button class="wide" onClick={() => pick(hole.wallId)}>
                    选择所在墙面
                  </button>
                  <button class="wide" onClick={del}>
                    <Trash2 />
                    删除门窗
                  </button>
                </>
              )}
              {item && (
                <>
                  <div class="row">
                    <h4>尺寸与位置 · m</h4>
                    <button
                      title="旋转 90°"
                      onClick={() => change('yawDeg', (item.yawDeg + 90) % 360)}
                    >
                      <RotateCw />
                    </button>
                  </div>
                  <Field
                    label="旋转 °"
                    value={item.yawDeg}
                    min={-180}
                    max={360}
                    step={1}
                    change={(v) => change('yawDeg', v)}
                  />
                  {item.sizeWHD.map((a, j) => (
                    <Field
                      label={['宽度', '高度', '深度'][j]}
                      min={0.01}
                      value={a}
                      max={Math.max(4, a)}
                      change={(v) => {
                        const size: Size = [...item.sizeWHD]
                        size[j] = v
                        change('sizeWHD', size)
                      }}
                    />
                  ))}
                  <Field
                    label="离地"
                    value={item.baseM}
                    max={s.room.heightM}
                    change={(v) => change('baseM', v)}
                  />
                  {conflicts
                    .filter((c) => c.items.includes(item))
                    .map((c) => (
                      <button class="wide warn" onClick={() => pick(c.id)}>
                        占用开门空间 · 查看门
                        <ChevronRight />
                      </button>
                    ))}
                  {s.items.some((j) => j !== item && overlap(item, j)) && (
                    <p class="warn">与其他家具占地重叠，请检查摆放。</p>
                  )}
                </>
              )}
              {l && (
                <>
                  <p>墙长 {round(l.len)} m · 拖动墙面调整位置</p>
                  <div class="line actions">
                    <button onClick={() => addOpening('door')}>
                      <DoorOpen />
                      加门
                    </button>
                    <button onClick={() => addOpening('window')}>
                      <PanelTop />
                      加窗
                    </button>
                  </div>
                  <button
                    class="wide"
                    onClick={() => edit((t) => splitWall(t, l))}
                  >
                    <Plus />
                    增加轮廓点
                  </button>
                  <button
                    class="wide"
                    onClick={() => {
                      const value = prompt(
                        '此墙的实测长度（米），整个房间和家具将同比缩放',
                        String(round(l.len)),
                      )
                      if (value) edit((t) => calibrate(t, +value / l.len))
                    }}
                  >
                    <Maximize2 />
                    校准全屋比例
                  </button>
                  {l.holes.map((o) => (
                    <button class="wide" onClick={() => pick(o.id)}>
                      {o.kind === 'door' ? '门' : '窗'} · {round(o.widthM)} ×{' '}
                      {round(o.heightM)} m<ChevronRight />
                    </button>
                  ))}
                </>
              )}
            </section>
            {!hole && (
              <section>
                <h3>{item ? '家具颜色' : '表面材质'}</h3>
                <div class="swatches">
                  {colors.map((m, j) => (
                    <button
                      class={finish?.id === m.id ? 'picked' : ''}
                      onClick={() => edit((t) => applyMat(t, id, m))}
                    >
                      <i
                        style={{ backgroundImage: 'url(' + preview[j] + ')' }}
                      />
                      {matNames[j]}
                    </button>
                  ))}
                </div>
                <label class="wide">
                  <input
                    type="color"
                    value={finish?.color || '#c89769'}
                    onChange={(e) =>
                      edit((t) =>
                        applyMat(t, id, {
                          id: uid(),
                          color: e.currentTarget.value,
                          preset: 'paint',
                        }),
                      )
                    }
                  />
                  自定义颜色
                </label>
                {l && (
                  <button class="wide" onClick={photo}>
                    <Camera />
                    从照片裁剪墙面
                  </button>
                )}
              </section>
            )}
          </>
        ) : (
          <>
            <section>
              <div class="row">
                <h3>房间信息</h3>
                <button
                  title="编辑房间"
                  class="link"
                  onClick={() => open('room')}
                >
                  编辑
                  <ChevronRight />
                </button>
              </div>
              <div class="metrics">
                <div>
                  地面面积
                  <strong>
                    {b.area.toFixed(1)} <small>m²</small>
                  </strong>
                </div>
                <div>
                  净墙面积
                  <strong>
                    {b.wall.toFixed(1)} <small>m²</small>
                  </strong>
                </div>
              </div>
              <div class="row muted">
                <span>层高 {s.room.heightM} m</span>
                <span>
                  {round(b.w)} × {round(b.d)} m
                </span>
              </div>
            </section>
            <section>
              {conflicts.length > 0 && (
                <div class="doorList">
                  <h3>
                    门与通道 <small>{conflicts.length}</small>
                  </h3>
                  {conflicts.map((d, index) => {
                    const door = s.openings.find((o) => o.id === d.id)!,
                      v = doorSpec(door)
                    return (
                      <button
                        class={'wide ' + (d.blocked ? 'warn' : '')}
                        onClick={() => pick(d.id)}
                      >
                        <DoorOpen />门 {index + 1} · {typeNames[v.type]}{' '}
                        {d.blocked
                          ? '净空冲突'
                          : v.type !== 'passage'
                            ? v.amount + (v.linear ? '%' : '°')
                            : ''}
                        <ChevronRight />
                      </button>
                    )
                  })}
                </div>
              )}
              <h3>空间材质</h3>
              <div class="samples">
                {[s.room.walls[0].id, 'floor', 'ceiling'].map((target, j) => {
                  const m = mat(
                      [s.room.walls[0].material, s.room.floor, s.room.ceiling][
                        j
                      ],
                    ),
                    idx = colors.findIndex((a) => a.id === m.id)
                  return (
                    <button onClick={() => pick(target)}>
                      <i
                        style={{
                          backgroundColor: m.color,
                          backgroundImage:
                            'url(' +
                            (m.photo ? assets.get(m.photo) : preview[idx]) +
                            ')',
                        }}
                      />
                      {['墙面', '地面', '天花板'][j]}
                    </button>
                  )
                })}
              </div>
            </section>
            <section>
              <div class="row">
                <h3>
                  家具清单 <small>{s.items.length}</small>
                </h3>
                <button title="导出清单" onClick={() => open('list')}>
                  <ClipboardList />
                </button>
              </div>
              {counts.map((k) => (
                <button
                  class="inventory"
                  onClick={() => pick(s.items.find((i) => i.prefab === k)!.id)}
                >
                  <img src={thumbs[k]} />
                  {presets[k]?.[0] || k}
                  <span>× {s.items.filter((i) => i.prefab === k).length}</span>
                </button>
              ))}
              {!counts.length && <p>从左侧模型库添加家具。</p>}
            </section>
          </>
        )}
      </div>
    </aside>
  )
}
