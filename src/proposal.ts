import { protectedScene } from './showcase.ts'
import { validate, locks, type Scene } from './core.ts'
export type Proposal = {
  baseRevision: number
  scene: Scene
  summary: string
  addressedNoteIds: string[]
}
export function checkProposal(p: Proposal, s: Scene) {
  if (protectedScene(s)) throw Error('请先复制只读方案')
  if (s.sceneLocked) throw Error('场景已锁定，请先解锁或复制方案')
  if (
    !!p.scene.sceneLocked !== !!s.sceneLocked ||
    p.baseRevision !== s.revision ||
    p.scene.revision !== s.revision ||
    p.scene.roomId !== s.roomId ||
    p.scene.variantId !== s.variantId
  )
    throw Error('提案版本或方案不匹配，请基于最新工程重新生成')
  if (!Array.isArray(p.addressedNoteIds) || typeof p.summary !== 'string')
    throw Error('缺少意见编号或变更说明')
  const annotation = (src: Scene['sources'][number]) =>
    src.panorama &&
    JSON.stringify([
      src.panorama.rectangular,
      src.panorama.cameraHeightM,
      src.panorama.corners.map((v) => [v.x, v.top, v.bottom]),
    ])
  for (const src of s.sources) {
    if (
      src.kind === 'panorama' &&
      !p.scene.sources.some(
        (x) =>
          x.file === src.file &&
          x.kind === src.kind &&
          annotation(x) === annotation(src),
      )
    )
      throw Error('提案须保留原全景照片及墙角标注')
  }
  validate(p.scene)
  locks(s, p.scene)
  if (
    JSON.stringify(s.notes.filter((n) => n.author === 'user')) !==
    JSON.stringify(p.scene.notes.filter((n) => n.author === 'user'))
  )
    throw Error('候选方案不能篡改用户意见')
  return p
}
