import { doorSpec } from '../skills/snap2space/scripts/doors.mjs'
import type { Opening } from './core'

// Origin at the start of the opening on the interior wall face.
export function DoorPlan({
  o,
  blocked = false,
  active = false,
  thickness,
}: {
  o: Opening
  blocked?: boolean
  active?: boolean
  thickness: number
}) {
  const { type, amount, span, leaves, out, angle, depth } = doorSpec(o)
  const dir = o.slideTo === 'right' ? 1 : -1
  const color = blocked ? '#c52d20' : active ? '#ed691d' : '#33786c'
  return (
    <>
      <g pointer-events="none">
        <rect
          width={o.widthM}
          height={depth}
          fill={color}
          fill-opacity=".10"
          stroke={color}
          stroke-width=".016"
          stroke-dasharray=".07 .05"
        />
        {leaves.map(({ pivot, sign }) => (
          <g
            transform={
              'translate(' +
              pivot +
              ' ' +
              (out ? -thickness : 0) +
              ') scale(' +
              sign +
              ' ' +
              (out ? -1 : 1) +
              ')'
            }
          >
            <path
              d={
                'M0 0H' +
                span +
                ' A' +
                span +
                ' ' +
                span +
                ' 0 0 1 0 ' +
                span +
                'Z'
              }
              stroke={color}
              stroke-width=".02"
              stroke-dasharray=".055 .035"
              fill={color}
              fill-opacity={blocked ? 0.26 : 0.12}
            />
          </g>
        ))}
      </g>
      {type === 'sliding' && (
        <g
          data-track="sliding"
          transform={'translate(' + o.widthM / 2 + ' 0) scale(' + dir + ' 1)'}
        >
          <rect
            x="0"
            y="-.075"
            width={o.widthM / 2}
            height=".063"
            fill={color}
          />
          <rect
            x={(o.widthM * (amount / 100 - 1)) / 2}
            y=".01"
            width={o.widthM / 2}
            height=".063"
            fill={color}
          />
          <path
            d="M-.18 .18H.18L.10 .114 M.18 .18L.10 .246"
            stroke={color}
            stroke-width=".028"
            fill="none"
          />
        </g>
      )}
      {type === 'roller' && (
        <g data-track="roller">
          <rect
            x="0"
            y="-.068"
            width={o.widthM}
            height=".136"
            fill={color}
            fill-opacity=".27"
          />
          {[-1, 0, 1].map((a) => (
            <line
              x1="0"
              x2={o.widthM}
              y1={a * 0.05}
              y2={a * 0.05}
              stroke={color}
              stroke-width=".019"
            />
          ))}
          <text
            x={o.widthM / 2}
            y=".24"
            font-size=".145"
            text-anchor="middle"
            fill={color}
          >
            卷 {amount}%
          </text>
        </g>
      )}
      {leaves.map(({ pivot, sign }) => (
        <g
          transform={
            'translate(' +
            pivot +
            ' ' +
            (out ? -thickness : 0) +
            ') scale(' +
            sign +
            ' ' +
            (out ? -1 : 1) +
            ')'
          }
        >
          <line
            x1="0"
            y1="0"
            x2={span}
            y2="0"
            transform={'rotate(' + angle + ')'}
            stroke={color}
            stroke-width=".066"
            stroke-linecap="round"
          />
          <circle r=".064" fill={color} />
        </g>
      ))}
    </>
  )
}
