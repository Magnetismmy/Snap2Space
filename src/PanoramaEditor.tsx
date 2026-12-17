import { useRef, useState } from 'preact/hooks'
import type { ComponentChildren } from 'preact'
import type { Panorama } from './core'
import { Minus, Plus, Trash2, Undo2 } from 'lucide-preact'

type Corner = Panorama['corners'][number]
const clamp = (v: number) =>
  Math.round(Math.min(1.08, Math.max(-0.08, v)) * 100000) / 100000
export function PanoramaEditor({
  url,
  initial,
  apply,
  cancel,
  batchActions,
}: {
  url: string
  initial?: Panorama
  apply: (v: Panorama) => void
  cancel: () => void
  batchActions?: (value: Panorama, valid: boolean) => ComponentChildren
}) {
  const [lines, setLines] = useState<Corner[]>(initial?.corners || []),
    [selected, pick] = useState(-1),
    [rect, setRect] = useState(initial?.rectangular ?? true),
    [height, setHeight] = useState(initial?.cameraHeightM?.toString() || ''),
    [zoom, setZoom] = useState(1),
    [size, setSize] = useState<[number, number]>(),
    [undo, remember] = useState<Corner[][]>([])
  const image = useRef<HTMLImageElement>(null),
    drag = useRef<{
      id: number
      i: number
      part: keyof Corner
      start: number
      value: number
    }>()
  const valid = !height || (+height > 0 && +height <= 30)
  function change(next: Corner[], index: number) {
    remember([...undo.slice(-49), lines])
    setLines(next)
    pick(index)
  }
  function pos(e: MouseEvent, part: keyof Corner) {
    const r = image.current!.getBoundingClientRect()
    return part === 'x'
      ? (e.clientX - r.left) / r.width
      : (e.clientY - r.top) / r.height
  }
  const active = lines[selected]
  const value: Panorama = {
    rectangular: rect,
    corners: [...lines].sort((a, b) => a.x - b.x),
    ...(height ? { cameraHeightM: +height } : {}),
  }
  return (
    <>
      <p>
        点图添加墙角线，拖到两墙交界附近即可。上下圆点可标墙顶和墙脚，看不清就留空。允许延伸到画外
        8%。
      </p>
      <div class="panoTools">
        <button
          disabled={zoom <= 1}
          onClick={() => setZoom(zoom - 1)}
          title="缩小"
        >
          <Minus />
        </button>
        <b>{zoom}×</b>
        <button
          disabled={zoom >= 6}
          onClick={() => setZoom(zoom + 1)}
          title="放大"
        >
          <Plus />
        </button>
        <button
          disabled={!undo.length}
          onClick={() => {
            setLines(undo.at(-1)!)
            remember(undo.slice(0, -1))
            pick(-1)
          }}
        >
          <Undo2 />
          撤销
        </button>
        <button
          disabled={!active}
          onClick={() =>
            change(
              lines.filter((_, i) => i !== selected),
              -1,
            )
          }
        >
          <Trash2 />
          删除选中
        </button>
        <button
          disabled={!active}
          onClick={() =>
            change(
              lines.map((q, i) => (i === selected ? { x: q.x } : q)),
              selected,
            )
          }
        >
          清除端点
        </button>
      </div>
      <div class="panoScroll">
        <div
          class="panoBoard"
          style={{
            width: zoom * 100 + '%',
            aspectRatio: size ? size.join(' / ') : '3 / 1',
          }}
          onClick={(e) => {
            if (!size || (e.target as Element).closest('[data-part]')) return
            const x = clamp(pos(e, 'x'))
            change([...lines, { x }], lines.length)
          }}
          onPointerMove={(e) => {
            const d = drag.current
            if (!d || e.pointerId !== d.id) return
            const delta = pos(e, d.part) - d.start
            if (Math.abs(delta) < 0.0001) return
            let value = clamp(d.value + delta)
            const q = lines[d.i]
            if (d.part === 'top')
              value = Math.min(value, (q.bottom ?? 1.08) - 0.005)
            if (d.part === 'bottom')
              value = Math.max(value, (q.top ?? -0.08) + 0.005)
            setLines(
              lines.map((v, i) =>
                i === d.i ? { ...v, [d.part]: clamp(value) } : v,
              ),
            )
          }}
          onLostPointerCapture={() => {
            drag.current = undefined
          }}
          onPointerCancel={() => {
            drag.current = undefined
          }}
        >
          <div class="panoFrame">
            <img
              ref={image}
              src={url}
              draggable={false}
              onLoad={(e) =>
                setSize([
                  e.currentTarget.naturalWidth,
                  e.currentTarget.naturalHeight,
                ])
              }
            />
            {lines.map((q, i) => {
              const top = q.top ?? Math.min(0, (q.bottom ?? 1) - 0.01),
                end = q.bottom ?? Math.max(1, (q.top ?? 0) + 0.01)
              return (
                <div
                  class={'panoMark ' + (i === selected ? 'chosen' : '')}
                  style={{
                    left: q.x * 100 + '%',
                    top: top * 100 + '%',
                    height: (end - top) * 100 + '%',
                  }}
                >
                  {(['x', 'top', 'bottom'] as const).map((part) => (
                    <button
                      data-part={part}
                      class={q[part] === undefined ? 'unset' : ''}
                      aria-label={
                        '墙角 ' +
                        (i + 1) +
                        ' ' +
                        { x: '竖线', top: '墙顶', bottom: '墙脚' }[part]
                      }
                      onPointerDown={(e) => {
                        e.stopPropagation()
                        e.currentTarget.setPointerCapture(e.pointerId)
                        pick(i)
                        remember([...undo.slice(-49), lines])
                        drag.current = {
                          id: e.pointerId,
                          i,
                          part,
                          start: pos(e, part),
                          value: q[part] ?? (part === 'top' ? top : end),
                        }
                      }}
                      onClick={(e) => {
                        e.stopPropagation()
                        pick(i)
                      }}
                    >
                      {part === 'x' && <span>{i + 1}</span>}
                    </button>
                  ))}
                </div>
              )
            })}
          </div>
        </div>
      </div>
      <div class="panoTools">
        <b>{lines.length} 条墙角线</b>
        <label>
          <input
            type="checkbox"
            checked={rect}
            onChange={(e) => setRect(e.currentTarget.checked)}
          />
          按矩形估算
        </label>
        <label>
          镜头离地{' '}
          <input
            type="number"
            step=".01"
            min=".01"
            max="30"
            placeholder="选填"
            value={height}
            onInput={(e) => setHeight(e.currentTarget.value)}
          />{' '}
          米
        </label>
      </div>
      <p>
        {active
          ? '已选第 ' +
            (selected + 1) +
            ' 条 · 墙顶' +
            (active.top === undefined ? '未标' : '已标') +
            ' · 墙脚' +
            (active.bottom === undefined ? '未标' : '已标') +
            '。 '
          : ''}
        空心圆表示未知。只标可确认的转角，凹墙或庭院请取消矩形。
        {!valid && '镜头高度应大于 0 且不超过 30 米。'}
      </p>
      {batchActions ? (
        batchActions(value, valid)
      ) : (
        <div class="line actions">
          <button onClick={cancel}>取消</button>
          <button
            class="primary"
            disabled={!valid || !size}
            onClick={() => apply(value)}
          >
            保存标注
          </button>
        </div>
      )}
    </>
  )
}
