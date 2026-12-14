import { useRef, useState } from 'preact/hooks'
import {
  edges,
  stats,
  round,
  locks,
  validate,
  moveWall,
  dot,
  diff,
  type Scene,
  type Point,
} from './core'
import { DoorPlan } from './DoorPlan'
import { doorIssues } from './core'
import { doorSpec } from '../skills/snap2space/scripts/doors.mjs'
import { library } from './catalog'
import { frontSpec } from './facing'
type Props = {
  s: Scene
  active: string
  pick: (id: string) => void
  commit: (s: Scene) => void
  readOnly?: boolean
  mini?: boolean
  zoom?: number
}
export function Plan({
  s,
  active,
  pick,
  commit,
  mini,
  readOnly,
  zoom = 1,
}: Props) {
  const presets = library(s)
  const drag = useRef<{ id: string; start: Point; vertex: boolean } | null>(
      null,
    ),
    [draft, set] = useState<Scene>()
  const data = draft || s,
    e = edges(data),
    b = stats(s),
    issues = doorIssues(data),
    margin = Math.max(
      0.95,
      ...data.openings
        .filter((o) => o.kind === 'door' && o.swing === 'out')
        .map((o) => doorSpec(o).span + data.room.thicknessM + 0.18),
    ),
    w = (b.w + margin * 2) / zoom,
    h = (b.d + margin * 2) / zoom
  function point(ev: PointerEvent): Point {
    const svg = ev.currentTarget as SVGSVGElement,
      p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(
        svg.getScreenCTM()!.inverse(),
      )
    return [p.x, p.y]
  }
  return (
    <svg
      class={mini ? 'mini' : 'plan'}
      viewBox={[b.cx - w / 2, b.cz - h / 2, w, h].join(' ')}
      onPointerDown={(ev) => {
        if (mini || readOnly) return
        const el = (ev.target as Element).closest('[data-id]'),
          id = el?.getAttribute('data-id') || ''
        pick(id)
        if (!id) return
        drag.current = {
          start: point(ev),
          id,
          vertex: el!.hasAttribute('data-vertex'),
        }
        ev.currentTarget.setPointerCapture(ev.pointerId)
      }}
      onPointerMove={(ev) => {
        if (!drag.current) return
        const { id, start, vertex } = drag.current,
          delta = diff(point(ev), start),
          t = structuredClone(s),
          l = edges(t).find((k) => k.wall.id === id),
          i = t.items.find((k) => k.id === id),
          o = t.openings.find((k) => k.id === id)
        const shift = (p: Point): Point => [
          round(p[0] + delta[0]),
          round(p[1] + delta[1]),
        ]
        try {
          if (i) i.positionXZ = shift(i.positionXZ)
          else if (o)
            o.centerM = round(
              o.centerM + dot(delta, e.find((k) => k.wall.id === o.wallId)!.u),
            )
          else if (l) {
            if (vertex) l.wall.startXZ = shift(l.a)
            else moveWall(t, l.i, dot(delta, l.n))
          } else return
          locks(s, t)
          set(validate(t))
        } catch {}
      }}
      onPointerCancel={() => {
        drag.current = null
        set(undefined)
      }}
      onPointerUp={() => {
        if (draft) commit(draft)
        drag.current = null
        set(undefined)
      }}
    >
      <polygon
        points={e.map((l) => l.a.join(',')).join(' ')}
        fill="#fffdf8"
        data-id="floor"
      />
      {data.items
        .slice()
        .sort((a, b) => (a.prefab === 'rug' ? -1 : b.prefab === 'rug' ? 1 : 0))
        .map((i) => {
          const [w, , d] = i.sizeWHD
          return (
            <g
              data-id={i.id}
              transform={
                'translate(' +
                i.positionXZ.join(' ') +
                ') rotate(' +
                -i.yawDeg +
                ')'
              }
            >
              <rect
                x={-w / 2}
                y={-d / 2}
                width={w}
                height={d}
                rx={
                  ['tea', 'plant', 'light'].includes(i.prefab) ? w / 2 : 0.065
                }
                stroke={
                  issues.some((x) => x.items.includes(i))
                    ? '#c52d20'
                    : active === i.id
                      ? '#ff6a21'
                      : '#847969'
                }
                fill={
                  active === i.id
                    ? '#ffd9ba'
                    : i.prefab === 'plant'
                      ? '#afbf90'
                      : '#e6d8c6'
                }
                stroke-width=".028"
              />
              {!mini && (
                <text
                  font-size={Math.min(0.17, w / 4.6)}
                  text-anchor="middle"
                  y=".055"
                >
                  {presets[i.prefab]?.[0] || '模型'}
                </text>
              )}
            </g>
          )
        })}
      {e.map((l) => (
        <g
          transform={
            'translate(' +
            l.a.join(' ') +
            ') rotate(' +
            (Math.atan2(l.u[1], l.u[0]) * 180) / Math.PI +
            ')'
          }
        >
          <rect
            data-id={l.wall.id}
            x="0"
            y="-.075"
            width={l.len}
            height=".15"
            fill={active === l.wall.id ? '#fa7026' : '#454441'}
          />
          {!mini && (
            <text
              x={l.len / 2}
              y={-0.23}
              fill="#514c48"
              font-size=".2"
              text-anchor="middle"
              transform={
                l.u[0] < -0.01
                  ? 'rotate(180 ' + l.len / 2 + ' -.29)'
                  : undefined
              }
            >
              {l.len.toFixed(2)} m
            </text>
          )}
          {l.holes.map((o) => (
            <g
              data-id={o.id}
              data-door={o.kind === 'door' ? o.id : undefined}
              transform={'translate(' + (o.centerM - o.widthM / 2) + ' 0)'}
            >
              <rect
                width={o.widthM}
                height=".165"
                y="-.0825"
                stroke={active === o.id ? '#ff752e' : '#577980'}
                stroke-width=".025"
                fill={o.kind === 'door' ? 'white' : '#bbe2ea'}
              />
              {o.kind === 'door' && (
                <DoorPlan
                  o={o}
                  thickness={data.room.thicknessM}
                  active={active === o.id}
                  blocked={issues.some((x) => x.id === o.id && x.blocked)}
                />
              )}
            </g>
          ))}
        </g>
      ))}
      {/* Keep facing markers visible even when the front touches a wall. */}
      {!mini &&
        data.items.map((i) => {
          const front = frontSpec(i)
          if (!front) return null
          const [w, , d] = i.sizeWHD
          const offset = i.baseM > 0.5 && w > 1 ? -w / 4 : 0
          return (
            <path
              class="frontArrow"
              data-front={i.id}
              transform={`translate(${i.positionXZ.join(' ')}) rotate(${-i.yawDeg}) translate(${offset} ${d / 2}) scale(${Math.min(1, w / 0.42)})`}
              d="M-.094 -.05 L0 .072 L.094 -.05 L0 -.017 Z"
              fill={active === i.id ? '#b13d07' : '#385955'}
              stroke="#fffdf8"
              stroke-width=".015"
              stroke-linejoin="round"
              pointer-events="none"
              aria-label={'正面：' + front.frontDescription}
            />
          )
        })}
      {!mini &&
        e.map((l) => (
          <circle
            data-id={l.wall.id}
            data-vertex
            cx={l.a[0]}
            cy={l.a[1]}
            r=".114"
            fill="white"
            stroke="#ed7733"
            stroke-width=".036"
          />
        ))}
    </svg>
  )
}
