import { createServer } from 'vite'

// The tray owns stdin. Even an unexpected tray exit releases the listener.
let server
let closing = false
async function stop() {
  if (closing) return
  closing = true
  process.stdin.pause()
  // A browser may still have a persistent HTTP connection or HMR socket.
  const timeout = setTimeout(() => process.exit(process.exitCode || 0), 2500)
  timeout.unref()
  server?.httpServer?.closeAllConnections()
  if (server) await server.close()
  process.exit(process.exitCode || 0)
}
process.stdin.on('end', stop).on('error', stop).resume()
try {
  server = await createServer({
    server: {
      host: '127.0.0.1',
      port: 5180,
      strictPort: true,
      open: false,
      // Room sync uses browser handles. Vite only needs source files.
      watch: { ignored: ['**/建模测试/**', '**/.test-results/**'] },
    },
  })
  if (!closing) await server.listen()
  if (closing) await server.close()
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
  await stop()
}
