// No dependencies. The agent CLI and browser import exactly this validator.
export const palette = {
  oak: '#cca06e',
  walnut: '#775035',
  fabric: '#c5b9a5',
  leather: '#915438',
  steel: '#a3a7ac',
  brass: '#b39051',
  paint: '#eeece6',
  stone: '#bcb8b0',
  ceramic: '#ecebe4',
  mirror: '#c9d3d4',
}
const shapes = ['box', 'cylinder', 'sphere']
function object(v, keys, path) {
  if (!v || typeof v !== 'object' || Array.isArray(v))
    throw Error(path + ' 必须是对象')
  for (const k of Object.keys(v))
    if (!keys.includes(k))
      throw Error(path + '.' + k + ' 未知字段。只允许 ' + keys.join(', '))
}
function vec(v, path) {
  if (!Array.isArray(v) || v.length !== 3 || !v.every(Number.isFinite))
    throw Error(path + ' 需要三个数值，单位为米')
}
export function measure(recipe) {
  object(recipe, ['id', 'name', 'parts'], 'recipe')
  if (
    typeof recipe.id !== 'string' ||
    !/^custom_[a-z0-9_]{1,40}$/.test(recipe.id)
  )
    throw Error('id 使用 custom_ 前缀和小写英文，例如 custom_bench')
  if (
    typeof recipe.name !== 'string' ||
    !recipe.name.trim() ||
    recipe.name.length > 32 ||
    /^[=+@-]/.test(recipe.name.trim())
  )
    throw Error('name 需要 1–32 字的家具名')
  if (
    !Array.isArray(recipe.parts) ||
    recipe.parts.length < 1 ||
    recipe.parts.length > 64
  )
    throw Error('parts 需要 1–64 个部件')
  const lo = [Infinity, Infinity, Infinity],
    hi = [-Infinity, -Infinity, -Infinity]
  for (const [i, p] of recipe.parts.entries()) {
    const path = 'parts[' + i + ']'
    object(p, ['shape', 'size', 'at', 'material', 'color', 'radius'], path)
    if (!shapes.includes(p.shape))
      throw Error(path + '.shape 只能是 box、cylinder 或 sphere')
    if (typeof p.material !== 'string' || !Object.hasOwn(palette, p.material))
      throw Error(path + '.material 必须是 ' + Object.keys(palette).join(', '))
    vec(p.size, path + '.size')
    vec(p.at, path + '.at')
    if (
      p.size.some((n) => n < 0.001 || n > 12) ||
      p.at.some((n) => Math.abs(n) > 12)
    )
      throw Error(path + ' 请使用米制，单件尺寸 0.001–12 m，例如 80 cm 写 0.8')
    if (p.at[1] < 0) throw Error(path + '.at[1] 是底面高度，不能为负')
    if (
      p.color !== undefined &&
      (typeof p.color !== 'string' || !/^#[a-fA-F0-9]{6}$/.test(p.color))
    )
      throw Error(path + '.color 应为 #RRGGBB')
    if (
      p.radius !== undefined &&
      (p.shape !== 'box' ||
        !Number.isFinite(p.radius) ||
        p.radius < 0 ||
        p.radius > Math.min(...p.size) / 2)
    )
      throw Error(path + '.radius 仅供 box 圆角使用，不能超过最短边的一半')
    for (let a = 0; a < 3; a++) {
      const min = p.at[a] - (a === 1 ? 0 : p.size[a] / 2)
      lo[a] = Math.min(lo[a], min)
      hi[a] = Math.max(hi[a], min + p.size[a])
    }
  }
  if (lo[1] !== 0) throw Error('至少一个部件的 at[1] 应为 0，让家具落地')
  const size = hi.map((n, i) => Number((n - lo[i]).toFixed(6)))
  if (size.some((n) => n > 12))
    throw Error('家具整体超过 12 m，请检查单位和部件位置')
  return size
}
