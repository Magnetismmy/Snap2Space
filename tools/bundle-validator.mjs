import { buildSync } from 'esbuild'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = fileURLToPath(new URL('../', import.meta.url))
export const entry = 'skills/snap2space/scripts/validate.mjs'
export function bundleValidator(watch) {
  const result = buildSync({
    absWorkingDir: root,
    entryPoints: [entry],
    bundle: true,
    write: false,
    platform: 'node',
    format: 'esm',
    target: 'node22',
    minify: true,
    metafile: true,
  })
  if (watch)
    for (const file of Object.keys(result.metafile.inputs))
      watch(path.resolve(root, file))
  return result.outputFiles[0].text
}
