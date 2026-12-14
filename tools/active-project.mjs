import { writeFileSync } from 'node:fs'
// Only local Vite may update a fixed, ignored pointer. Never open a client path.
export function registerActive(server) {
  server.middlewares.use('/__snap2space/active', (req, res) => {
    const host = req.headers.host || ''
    if (
      req.method !== 'POST' ||
      !/^(localhost|127\.0\.0\.1):\d+$/.test(host) ||
      req.headers.origin !== 'http://' + host ||
      req.headers['content-type'] !== 'application/json' ||
      !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(
        req.socket.remoteAddress,
      )
    ) {
      res.writeHead(403).end()
      return
    }
    let body = ''
    req.setEncoding('utf8')
    req.on('data', (chunk) => {
      if (body.length < 4096) body += chunk
    })
    req.on('end', () => {
      try {
        if (body.length > 4096) throw Error()
        const { folder, directory, roomId, variantId, revision } =
          JSON.parse(body)
        const data = { updatedAt: new Date().toISOString() }
        if (folder !== null) {
          if (
            typeof folder !== 'string' ||
            /[\\/]/.test(folder) ||
            typeof directory !== 'string' ||
            ![roomId, variantId].every(
              (id) => typeof id === 'string' && /^[A-Za-z][\w-]*$/.test(id),
            ) ||
            !Number.isInteger(revision)
          )
            throw Error()
          Object.assign(data, {
            folder,
            directory,
            roomId,
            variantId,
            revision,
          })
        }
        writeFileSync(
          new URL('../snap2space-current.local', import.meta.url),
          JSON.stringify(data, null, 2),
        )
        res.writeHead(204).end()
      } catch {
        res.writeHead(400).end()
      }
    })
  })
}
