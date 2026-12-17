import { useEffect, useMemo, useState } from 'preact/hooks'
import type { Panorama } from './core'
import { PanoramaEditor } from './PanoramaEditor'

export type PendingPhoto = { file: File; panorama?: Panorama }

export function PhotoReview({
  files,
  panoramic,
  separate,
  cancel,
  finish,
}: {
  files: File[]
  panoramic: boolean
  separate: boolean
  cancel: () => void
  finish: (photos: PendingPhoto[]) => void
}) {
  const [photos, setPhotos] = useState<PendingPhoto[]>(() =>
    files.map((file) => ({ file })),
  )
  const [index, setIndex] = useState(0)
  const photo = photos[index]
  const url = useMemo(() => URL.createObjectURL(photo.file), [photo.file])
  useEffect(() => () => URL.revokeObjectURL(url), [url])
  const count = photos.length

  function actions(value?: Panorama, valid = true) {
    const updated = photos.slice()
    if (value) updated[index] = { file: photo.file, panorama: value }
    const marked = updated.filter((p) => p.panorama?.corners.length).length
    function go(i: number) {
      setPhotos(updated)
      setIndex(i)
    }
    return (
      <div class="reviewBar">
        <button onClick={cancel}>取消导入</button>
        <button disabled={!index || !valid} onClick={() => go(index - 1)}>
          上一张
        </button>
        <select
          aria-label="切换待导入图片"
          value={index}
          disabled={!valid}
          onChange={(e) => go(Number(e.currentTarget.value))}
        >
          {updated.map((p, i) => (
            <option value={i}>
              {i + 1} · {p.file.name}
              {p.panorama?.corners.length ? ' ✓' : ''}
            </option>
          ))}
        </select>
        <button
          disabled={index === count - 1 || !valid}
          onClick={() => go(index + 1)}
        >
          下一张
        </button>
        {count > 1 && (
          <button
            onClick={() => {
              setPhotos(photos.filter((_, i) => i !== index))
              setIndex(Math.min(index, count - 2))
            }}
          >
            移除此图
          </button>
        )}
        {panoramic && (
          <span>
            已标 {marked}/{count}
          </span>
        )}
        <button
          class="primary"
          disabled={!valid}
          onClick={() => finish(updated)}
        >
          {separate ? '确认创建 ' + count + ' 间' : '确认导入 ' + count + ' 张'}
        </button>
      </div>
    )
  }
  return (
    <>
      <div class="reviewHeading">
        <b>
          {index + 1} / {count}
        </b>
        <strong>{photo.file.name}</strong>
        <span>{separate ? '一图一间' : '加入当前房间'}</span>
      </div>
      <p>
        {panoramic
          ? '建议逐张标注墙角，可跳过。切图时自动暂存，确认后一起导入。'
          : '逐张检查图片，确认后按文件名创建房间。'}
      </p>
      {panoramic ? (
        <PanoramaEditor
          key={url}
          url={url}
          initial={photo.panorama}
          cancel={cancel}
          apply={() => {}}
          batchActions={actions}
        />
      ) : (
        <>
          <img class="reviewPhoto" src={url} alt={photo.file.name} />
          {actions()}
        </>
      )}
    </>
  )
}
