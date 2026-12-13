import { useState } from 'preact/hooks'
import type { Point } from './core'
export function projection(p: Point[]) {
  const [a, b, c, d] = p,
    ux = b[0] - c[0],
    uy = b[1] - c[1],
    vx = d[0] - c[0],
    vy = d[1] - c[1],
    rx = a[0] - b[0] + c[0] - d[0],
    ry = a[1] - b[1] + c[1] - d[1],
    det = ux * vy - uy * vx
  for (let i = 0; i < 4; i++) {
    const x = p[i],
      y = p[(i + 1) % 4],
      z = p[(i + 2) % 4]
    if ((y[0] - x[0]) * (z[1] - y[1]) - (y[1] - x[1]) * (z[0] - y[0]) < 0.0001)
      throw Error('请按顺时针调整四角，避免交叉或重合')
  }
  const g = (rx * vy - ry * vx) / det,
    h = (ux * ry - uy * rx) / det
  return (u: number, v: number): Point =>
    [0, 1].map(
      (k) =>
        (a[k] + (b[k] * (1 + g) - a[k]) * u + (d[k] * (1 + h) - a[k]) * v) /
        (1 + g * u + h * v),
    ) as Point
}
async function warp(url: string, p: Point[], aspect: number) {
  const fn = projection(p),
    im = new Image()
  im.src = url
  await im.decode()
  const cv = document.createElement('canvas'),
    ctx = cv.getContext('2d')!,
    k = Math.min(1, 4096 / Math.max(im.width, im.height))
  const w = (cv.width = Math.round(im.width * k)),
    h = (cv.height = Math.round(im.height * k))
  ctx.drawImage(im, 0, 0, w, h)
  const source = ctx.getImageData(0, 0, w, h).data,
    W = (cv.width = Math.max(1, Math.round(1600 * Math.min(1, aspect)))),
    H = (cv.height = Math.max(1, Math.round(1600 * Math.min(1, 1 / aspect)))),
    out = ctx.createImageData(W, H)
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const [u, v] = fn(x / W, y / H),
        a = u * (w - 1),
        b = v * (h - 1),
        j = Math.floor(a),
        l = Math.floor(b),
        f = a - j,
        q = b - l
      for (let z = 0; z < 4; z++) {
        const i = 4 * (l * w + j) + z
        out.data[4 * (y * W + x) + z] =
          (1 - q) * ((1 - f) * source[i] + f * source[i + 4]) +
          q * ((1 - f) * source[i + 4 * w] + f * source[i + 4 * w + 4])
      }
    }
  ctx.putImageData(out, 0, 0)
  return new Promise<Blob>((r) => cv.toBlob((b) => r(b!), 'image/jpeg', 0.94))
}
export function Warp({
  url,
  aspect,
  apply,
}: {
  url: string
  aspect: number
  apply: (b: Blob) => void
}) {
  const [p, set] = useState<Point[]>([
      [0.1, 0.1],
      [0.9, 0.1],
      [0.9, 0.9],
      [0.1, 0.9],
    ]),
    [error, err] = useState('')
  return (
    <>
      <p>将四个点拖到照片中的墙角，从左上角开始顺时针排列。</p>
      <div class="crop">
        <img src={url} draggable={false} />
        <svg viewBox="0 0 1 1" preserveAspectRatio="none">
          <polygon
            points={p.map((a) => a.join(',')).join(' ')}
            fill="#fa682433"
            stroke="#ff7834"
            stroke-width=".006"
          />
        </svg>
        {p.map(([x, y], i) => (
          <button
            style={{ left: x * 100 + '%', top: y * 100 + '%' }}
            onPointerDown={(e) =>
              e.currentTarget.setPointerCapture(e.pointerId)
            }
            onPointerMove={(e) => {
              if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
              const b = e.currentTarget.parentElement!.getBoundingClientRect(),
                clamp = (v: number) => Math.min(0.9999, Math.max(0, v))
              set(
                p.map((v, j) =>
                  i === j
                    ? [
                        clamp((e.clientX - b.x) / b.width),
                        clamp((e.clientY - b.y) / b.height),
                      ]
                    : v,
                ),
              )
            }}
          >
            {i + 1}
          </button>
        ))}
      </div>
      <p>{error}</p>
      <button
        class="primary"
        onClick={() =>
          warp(url, p, aspect)
            .then(apply)
            .catch((e) => err(e.message))
        }
      >
        矫正并应用到墙面
      </button>
    </>
  )
}
