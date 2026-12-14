import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { fileURLToPath } from 'node:url'
const repo = fileURLToPath(new URL('../', import.meta.url))
const read = (p) =>
  JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, ''))
const note = path.join(repo, 'snap2space-current.local')
function locate() {
  if (!fs.existsSync(note))
    throw Error('未登记目录，请先在本机工作台选择工程目录')
  const a = read(note)
  if (
    !a.folder ||
    !a.roomId ||
    /[\\/]/.test(a.folder) ||
    ['.', '..'].includes(a.folder)
  )
    throw Error('当前未绑定工程')
  const candidates = a.directory
    ? [a.directory]
    : [
        path.join(os.homedir(), 'Snap2Space-Private', a.folder),
        path.join(repo, a.folder),
        path.join(repo, '建模测试', a.folder),
      ]
  const hits = candidates.filter((dir) => {
    if (!path.isAbsolute(dir) || path.basename(dir) !== a.folder) return false
    try {
      const index = read(path.join(dir, 'project.json')),
        s = index.scenes[index.current]
      return ['roomId', 'variantId', 'revision'].every((k) => s[k] === a[k])
    } catch {
      return false
    }
  })
  if (hits.length !== 1)
    throw Error(
      '无法唯一确定目录 ' +
        a.folder +
        '，请在网页的项目菜单补充绝对路径，并核对当前方案',
    )
  return {
    ...a,
    directory: hits[0],
    scene: path.join(hits[0], 'rooms', a.roomId, a.variantId, 'scene.json'),
  }
}
try {
  console.log(JSON.stringify(locate(), null, 2))
} catch (e) {
  console.error(e.message)
  process.exitCode = 1
}
