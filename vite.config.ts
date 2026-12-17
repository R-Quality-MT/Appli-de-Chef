import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'

export default defineConfig(({ command, mode, isPreview }) => {
  const env = loadEnv(mode, process.cwd())
  const keys = ['API_KEY', 'AUTH_DOMAIN', 'PROJECT_ID', 'APP_ID']
  const [apiKey, authDomain, projectId, appId] = keys.map((k) => env['VITE_FIREBASE_' + k]?.trim() || '')
  const demo =
    mode === 'demo' ||
    (command === 'serve' && !isPreview && ![apiKey, authDomain, projectId, appId].some(Boolean))
  const emulator = mode === 'emulator'
  if (!demo && !isPreview && !emulator) {
    const valid = [
      /^AIza[\w-]{35}$/.test(apiKey),
      authDomain === projectId + '.firebaseapp.com',
      /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(projectId) && !projectId.startsWith('demo-'),
      /^1:\d+:web:[a-f0-9]+$/i.test(appId),
    ]
    if (valid.includes(false))
      throw Error(
        'Configuration Firebase absente, de démo ou invalide. Corrigez ' +
          keys
            .filter((_, i) => !valid[i])
            .map((k) => 'VITE_FIREBASE_' + k)
            .join(', ') +
          ' dans .env.local. Démo locale avec npm run build:demo.',
      )
  }
  const config = demo
    ? null
    : emulator
      ? {
          apiKey: 'fake-key',
          projectId: 'demo-toque',
          authDomain: 'demo-toque.firebaseapp.com',
          appId: '1:123:web:abc',
        }
      : { apiKey, authDomain, projectId, appId }
  const outDir = demo ? 'dist-demo' : emulator ? 'dist-emulator' : 'dist'
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'offline-shell',
        apply: 'build',
        closeBundle() {
          const files = readdirSync(outDir, { recursive: true, withFileTypes: true })
            .filter((x) => x.isFile() && x.name !== 'sw.js' && x.name !== '.target.json')
            .map((x) => join(x.parentPath, x.name).slice(outDir.length).replaceAll('\\', '/'))
            .sort()
          const sw = readFileSync('scripts/sw.js', 'utf8')
          const hash = createHash('sha256').update(sw)
          for (const path of files) hash.update(path).update(readFileSync(outDir + path))
          const version = hash.digest('hex')
          writeFileSync(
            outDir + '/sw.js',
            'const version=' + JSON.stringify(version) + ', files=' + JSON.stringify(files) + ';\n' + sw,
          )
          writeFileSync(
            outDir + '/.target.json',
            JSON.stringify({
              production: !demo && !emulator,
              projectId: config?.projectId,
              version,
              files,
            }),
          )
        },
      },
    ],
    define: { __FIREBASE__: JSON.stringify(config), __EMULATOR__: JSON.stringify(emulator) },
    build: { outDir, chunkSizeWarningLimit: 850 },
    preview: { port: 4173 },
  }
})
