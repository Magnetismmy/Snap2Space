import { useState, useEffect, useRef } from 'preact/hooks'
import {
  Lightbulb,
  RotateCcw,
  X,
  Sun,
  Sunset,
  Store,
  LampDesk,
  Moon,
} from 'lucide-preact'
import { defaults, presetsLight, setting, type LightSettings } from './lighting'
const icons = {
  daylight: Sun,
  warm: Sunset,
  shop: Store,
  task: LampDesk,
  evening: Moon,
}
const fields = [
  ['day', '自然光', 0, 150, 1, '%'],
  ['lamps', '室内灯', 0, 150, 1, '%'],
  ['kelvin', '灯光色温', 2400, 6500, 100, ' K'],
  ['exposure', '曝光', 50, 160, 1, '%'],
] as const
export function LightPanel({
  temporary = false,
  value = defaults,
  apply,
  preview,
}: {
  temporary?: boolean
  value?: LightSettings
  apply: (v: LightSettings) => void
  preview: (v: LightSettings) => void
}) {
  const [open, toggle] = useState(false),
    [live, setLive] = useState(value),
    host = useRef<HTMLDivElement>(null)
  useEffect(() => setLive(value), [value])
  useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => {
      if (!host.current?.contains(e.target as Node)) toggle(false)
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') toggle(false)
    }
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('keydown', escape)
    }
  }, [open])
  function set(v: LightSettings) {
    setLive(v)
    if (fields.some(([key]) => value[key] !== v[key])) apply(v)
    else preview(v)
  }
  return (
    <div class="lighting" ref={host}>
      <button
        title="光照设置"
        aria-expanded={open}
        class={open ? 'on' : ''}
        onClick={() => toggle(!open)}
      >
        <Lightbulb />
        <span>光照</span>
      </button>
      {open && (
        <div class="lightDialog" role="dialog" aria-label="光照设置">
          <div class="row">
            <h3>光照设置</h3>
            <button title="关闭光照设置" onClick={() => toggle(false)}>
              <X />
            </button>
          </div>
          <div class="lightOptions">
            {(Object.keys(icons) as Array<keyof typeof icons>).map((k) => {
              const v = setting(k),
                Icon = icons[k]
              return (
                <button
                  aria-pressed={fields.every(([f]) => live[f] === v[f])}
                  onClick={() => set(v)}
                >
                  <Icon />
                  {presetsLight[k].label}
                </button>
              )
            })}
          </div>
          {fields.map(([key, label, min, max, step, unit]) => (
            <label class={'lightSlider ' + key}>
              <span>{label}</span>
              <output>
                {live[key]}
                {unit}
              </output>
              <input
                type="range"
                min={min}
                max={max}
                step={step}
                value={live[key]}
                aria-label={label}
                onInput={(e) => {
                  const v = { ...live, [key]: +e.currentTarget.value }
                  setLive(v)
                  preview(v)
                }}
                onChange={(e) =>
                  set({ ...live, [key]: +e.currentTarget.value })
                }
                onPointerCancel={() => {
                  setLive(value)
                  preview(value)
                }}
              />
            </label>
          ))}
          <div class="row">
            <small>{temporary ? '仅预览，不保存修改' : '随当前方案保存'}</small>
            <button onClick={() => set(defaults)}>
              <RotateCcw />
              恢复默认
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
