import { registerActive } from './tools/active-project.mjs'
import { bundleValidator, entry } from './tools/bundle-validator.mjs'

export default {
  plugins: [
    {
      name: 'snap2space-export-validator',
      enforce: 'pre',
      config() {
        return {
          server: {
            fs: {
              deny: [
                '.env',
                '.env.*',
                '*.{crt,pem}',
                '**/.git/**',
                '**/snap2space-current.local',
              ],
            },
          },
        }
      },
      configureServer: registerActive,
      configurePreviewServer: registerActive,
      load(id) {
        if (!id.endsWith('/' + entry + '?raw')) return
        const script = bundleValidator((file) => this.addWatchFile(file))
        return 'export default ' + JSON.stringify(script)
      },
    },
  ],
}
