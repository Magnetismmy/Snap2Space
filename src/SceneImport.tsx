import { useState } from 'preact/hooks'
import {
  FileJson,
  FolderOpen,
  ClipboardPaste,
  Upload,
  ArrowRight,
} from 'lucide-preact'
import { input } from './project'

export function SceneImport({
  read,
  load,
  folder,
  latest,
  count,
}: {
  read: (text: string) => void
  load: (file: File) => Promise<void>
  folder?: string
  latest: () => Promise<void>
  count: number
}) {
  const [text, setText] = useState(''),
    [paste, setPaste] = useState(false),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [over, setOver] = useState(false)
  async function attempt(fn: () => void | Promise<void>) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await fn()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <p>
        完整场景会作为新房间打开。Agent 提案会先预览，确认后才修改当前方案。
      </p>
      <button
        class={'jsonDrop' + (over ? ' over' : '')}
        disabled={busy}
        onDragOver={(e) => {
          e.preventDefault()
          setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setOver(false)
          const files = e.dataTransfer?.files
          if (files?.length === 1) void attempt(() => load(files[0]))
          else setError('请一次拖入一个 JSON 或 ZIP 文件')
        }}
        onClick={() =>
          attempt(async () => {
            const [f] = await input('.json,.zip')
            if (f) await load(f)
          })
        }
      >
        <Upload />
        <strong>选择文件或拖到这里</strong>
        <span>场景 JSON · Agent 提案 JSON · 完整工程 ZIP</span>
      </button>
      <small class="importHint">
        打开 ZIP 会切换整个工程，请先备份当前草稿。
      </small>
      {folder && (
        <button class="menu" disabled={busy} onClick={() => attempt(latest)}>
          <FolderOpen />
          {count > 1
            ? '选择提案 · ' + count + ' 份'
            : count
              ? '预览新提案'
              : '检查 ' + folder + ' 的提案'}
          <ArrowRight />
        </button>
      )}
      <button
        class="menu"
        disabled={busy}
        aria-expanded={paste}
        onClick={() => {
          setPaste(!paste)
          setError('')
        }}
      >
        <ClipboardPaste />
        粘贴 JSON 文本
      </button>
      {paste && (
        <div class="jsonPaste">
          <textarea
            aria-label="场景或提案 JSON"
            placeholder="在这里粘贴 Agent 生成的 JSON 内容"
            rows={6}
            value={text}
            onInput={(e) => {
              setText(e.currentTarget.value)
              setError('')
            }}
            spellcheck={false}
          />
          <button
            class="primary"
            disabled={!text.trim() || busy}
            onClick={() => attempt(() => read(text))}
          >
            <FileJson />
            识别并导入
          </button>
        </div>
      )}
      {error && (
        <p class="importError" role="alert">
          {error}
        </p>
      )}
    </>
  )
}
