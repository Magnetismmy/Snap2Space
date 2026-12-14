import { useRef, useState } from 'preact/hooks'
import { RotateCw, Trash2, Plus, Link2, Box, Save } from 'lucide-preact'
import { edges, stats, round, type Scene, type Point } from './core'
import {
  type Placement,
  bounds,
  bridges,
  conflict,
  dock,
  doors,
  placed,
  placement,
  matches,
} from './layout'
import type { Project } from './project'

export function Assembly({
  project,
  level,
  setLevel,
  save,
  examples,
}: {
  project: Project
  level: number
  setLevel: (n: number) => void
  save: (items: Placement[], preview: boolean) => void
  examples: () => void
}) {
  const original = project.floors?.[level]?.layout ?? project.layout
  const [layout, set] = useState<Placement[]>(() =>
    original?.length
      ? structuredClone(original)
      : [placement(project.scenes[project.current])],
  )
  const [selected, select] = useState(0),
    [ref, anchor] = useState(0),
    [door, choose] = useState(0),
    [other, target] = useState(0)
  const drag = useRef<{
    x: number
    z: number
    start: Point
    ctm: DOMMatrix
  } | null>(null)
  const rooms = placed(project.scenes, layout),
    b = bounds(rooms),
    paths = bridges(rooms),
    problem = conflict(rooms)
  const [candidate, setCandidate] = useState('')
  const elsewhere = new Set(
    project.floors?.flatMap((f, i) =>
      i === level ? [] : f.layout.map((t) => t.roomId),
    ),
  )
  const remaining = project.scenes
    .map((s, j) => ({ s, j }))
    .filter(
      ({ s }) =>
        !elsewhere.has(s.roomId) && !layout.some((p) => p.roomId === s.roomId),
    )
  const next = remaining.find((r) => String(r.j) === candidate) || remaining[0]
  const chosen = rooms[selected]
  const base = project.scenes.find((s) => matches(layout[selected], s))!
  function change(m: Partial<Placement>) {
    set((prev) => prev.map((p, j) => (j === selected ? { ...p, ...m } : p)))
  }
  function focus(j: number) {
    select(j)
    anchor(j === 0 ? 1 : 0)
    choose(0)
    target(0)
  }
  const reference = ref === selected ? (selected === 0 ? 1 : 0) : ref
  const label = (s: Scene) => s.name + ' · ' + s.variantId
  function append(s: Scene) {
    const f = stats(s),
      x =
        b.minX +
        b.w +
        f.w / 2 +
        Math.max(...rooms.map((t) => t.room.thicknessM)) +
        s.room.thicknessM
    set([...layout, placement(s, round(x), round(b.cz))])
    focus(layout.length)
    setCandidate('')
  }
  const choices = project.scenes.filter((s) => s.roomId === chosen.roomId)
  const doorsMenu = (s: Scene) =>
    doors(s).map((o, j) => (
      <option value={j}>
        墙 {o.e.i + 1} · 门 {j + 1} / {o.h.widthM}m
      </option>
    ))
  const pad = Math.max(b.w, b.d) * 0.12
  const vb = [b.minX - pad, b.minZ - pad, b.w + 2 * pad, b.d + 2 * pad].join(
    ' ',
  )
  const fixed = useRef(vb)
  if (!drag.current) fixed.current = vb
  return (
    <>
      {project.floors && (
        <>
          <div class="uploadMode">
            {project.floors.map((f, i) => (
              <button
                class={i === level ? 'selected' : ''}
                onClick={() => {
                  if (
                    i !== level &&
                    (JSON.stringify(original) === JSON.stringify(layout) ||
                      confirm('放弃本层未保存的拼接调整并切换楼层？'))
                  )
                    setLevel(i)
                }}
              >
                {f.name} · {f.layout.length} 间
              </button>
            ))}
          </div>
          <p>{project.floors[level].description}</p>
          {remaining.length > 0 && (
            <small>
              未拼接 · {remaining.map((r) => r.s.name.slice(0, 2)).join('、')}
              　只在确认位置后加入。
            </small>
          )}
        </>
      )}
      <div class="joinTop line">
        <select
          aria-label="待拼接房间"
          value={next?.j}
          onChange={(e) => setCandidate(e.currentTarget.value)}
          disabled={!next}
        >
          {!next && <option>没有其他独立房间</option>}
          {remaining.map(({ s, j }) => (
            <option value={j}>{label(s)}</option>
          ))}
        </select>
        <button disabled={!next} onClick={() => next && append(next.s)}>
          <Plus />
          加入房间
        </button>
        {rooms.length === 1 && !project.floors && (
          <button onClick={examples}>载入大堂＋艺廊</button>
        )}
      </div>
      <svg
        class="assembly"
        viewBox={fixed.current}
        onPointerMove={(e) => {
          const d = drag.current
          if (!d) return
          const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(d.ctm)
          let x = d.x + p.x - d.start[0],
            z = d.z + p.y - d.start[1]
          const f = stats(chosen)
          rooms.forEach((r, j) => {
            if (j === selected) return
            const b = stats(r),
              gap = r.room.thicknessM + chosen.room.thicknessM
            for (const k of [
              b.cx,
              b.minX - f.w / 2 - gap,
              b.minX + b.w + f.w / 2 + gap,
            ])
              if (Math.abs(x - k) < 0.18) x = k
            for (const k of [
              b.cz,
              b.minZ - f.d / 2 - gap,
              b.minZ + b.d + f.d / 2 + gap,
            ])
              if (Math.abs(z - k) < 0.18) z = k
          })
          change({ x: round(x), z: round(z) })
        }}
        onLostPointerCapture={() => {
          drag.current = null
          set((prev) => [...prev])
        }}
      >
        {rooms.map((s, j) => {
          const e = edges(s),
            f = stats(s)
          return (
            <g
              key={s.roomId}
              style={{ cursor: 'grab' }}
              onPointerDown={(ev) => {
                const svg = ev.currentTarget.ownerSVGElement!,
                  ctm = svg.getScreenCTM()!.inverse(),
                  p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(ctm)
                focus(j)
                drag.current = { ...layout[j], start: [p.x, p.y], ctm }
                svg.setPointerCapture(ev.pointerId)
              }}
            >
              <polygon
                points={e.map((l) => l.a.join(',')).join(' ')}
                fill={j === selected ? '#ffe4d1' : '#fefdf9'}
                stroke={j === selected ? '#e97636' : '#82776a'}
                stroke-width={s.room.thicknessM}
              />
              {s.items.map((i) => (
                <rect
                  transform={
                    'translate(' +
                    i.positionXZ.join(' ') +
                    ') rotate(' +
                    -i.yawDeg +
                    ')'
                  }
                  width={i.sizeWHD[0]}
                  height={i.sizeWHD[2]}
                  x={-i.sizeWHD[0] / 2}
                  y={-i.sizeWHD[2] / 2}
                  fill="#98826533"
                />
              ))}
              {doors(s).map((o) => (
                <line
                  x1={o.center[0] - (o.e.u[0] * o.h.widthM) / 2}
                  x2={o.center[0] + (o.e.u[0] * o.h.widthM) / 2}
                  y1={o.center[1] - (o.e.u[1] * o.h.widthM) / 2}
                  y2={o.center[1] + (o.e.u[1] * o.h.widthM) / 2}
                  stroke="#27a381"
                  stroke-width=".24"
                />
              ))}
              <text
                x={f.cx}
                y={f.cz}
                font-size={Math.min(0.65, f.w / 5.5)}
                text-anchor="middle"
                fill="#493b31"
              >
                {project.floors ? (
                  <>
                    <tspan x={f.cx} dy="-.15em" font-weight="bold">
                      {s.name.split(' ')[0].slice(0, 6)}
                    </tspan>
                    <tspan
                      x={f.cx}
                      dy="1.35em"
                      font-size={Math.min(0.48, f.w / 8)}
                    >
                      {s.name.replace(/^\S+\s+/, '').slice(0, 7)}
                    </tspan>
                  </>
                ) : (
                  s.name.slice(0, 9) + ' · ' + s.variantId
                )}
              </text>
            </g>
          )
        })}
        {paths.map((b) => (
          <circle
            cx={b.center[0]}
            cy={b.center[1]}
            r=".24"
            fill="#118767"
            pointer-events="none"
          />
        ))}
      </svg>
      <div class="joinTop line">
        <select
          aria-label="选中房间"
          value={selected}
          onChange={(e) => focus(+e.currentTarget.value)}
        >
          {rooms.map((r, j) => (
            <option value={j}>{label(r)}</option>
          ))}
        </select>
        {choices.length > 1 && (
          <select
            value={chosen.variantId}
            onChange={(e) => {
              change({ variantId: e.currentTarget.value })
              target(0)
            }}
          >
            {choices.map((v) => (
              <option value={v.variantId}>方案 {v.variantId}</option>
            ))}
          </select>
        )}
        <button
          onClick={() => change({ angle: (layout[selected].angle + 90) % 360 })}
        >
          <RotateCw />
          旋转
        </button>
        <button
          disabled={rooms.length === 1}
          onClick={() => {
            set(layout.filter((_, j) => j !== selected))
            focus(0)
          }}
        >
          <Trash2 />
          移出
        </button>
      </div>
      {rooms.length > 1 && (
        <div class="joinTop line">
          <span>将选中房间的</span>
          <select
            aria-label="当前门洞"
            value={other}
            onChange={(e) => target(+e.currentTarget.value)}
          >
            {doorsMenu(chosen)}
          </select>
          <span>接到</span>
          <select
            aria-label="目标房间"
            value={reference}
            onChange={(e) => {
              anchor(+e.currentTarget.value)
              choose(0)
            }}
          >
            {rooms.map(
              (r, j) => j !== selected && <option value={j}>{r.name}</option>,
            )}
          </select>
          <select
            aria-label="目标门洞"
            value={door}
            onChange={(e) => choose(+e.currentTarget.value)}
          >
            {doorsMenu(rooms[reference])}
          </select>
          <button
            disabled={!doors(rooms[reference])[door] || !doors(base)[other]}
            onClick={() => change(dock(rooms[reference], base, door, other))}
          >
            <Link2 />
            对接门洞
          </button>
        </div>
      )}
      <p class={problem ? 'warn' : ''}>
        {problem ||
          '拖动摆放，绿色标记为门洞，圆点为可通行连接。拼接不改变原房间。'}{' '}
        · 已连通 {paths.length} 处
      </p>
      <div class="line">
        <button
          class="outline"
          disabled={!!problem}
          onClick={() => save(layout, false)}
        >
          <Save />
          保存布局
        </button>
        <button
          class="primary"
          disabled={!!problem || (!project.floors && rooms.length < 2)}
          onClick={() => save(layout, true)}
        >
          <Box />
          整体预览
        </button>
      </div>
    </>
  )
}
