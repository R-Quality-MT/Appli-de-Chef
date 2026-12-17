import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { loadEnv } from 'vite'
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
const project = process.env.GCLOUD_PROJECT
if (!existsSync('dist/.target.json')) throw Error('dist absent. Lancez npm run build pour Firebase.')
const info = JSON.parse(readFileSync('dist/.target.json', 'utf8'))
if (
  !info.production ||
  !project ||
  project !== info.projectId ||
  project !== loadEnv('production', process.cwd()).VITE_FIREBASE_PROJECT_ID ||
  project.startsWith('demo-')
)
  throw Error('Démo ou projet incorrect. Vérifiez --project et .env.local puis recompilez.')
const published = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter((x) => x.isFile())
  .map((x) => join(x.parentPath, x.name).slice(4).replaceAll('\\', '/'))
  .sort()
if (JSON.stringify(published) !== JSON.stringify([...info.files, '/.target.json', '/sw.js'].sort()))
  throw Error('Fichier ajouté ou manquant dans dist. Relancez npm run build.')
const sw = readFileSync('scripts/sw.js', 'utf8')
const expected =
  'const version=' + JSON.stringify(info.version) + ', files=' + JSON.stringify(info.files) + ';\n' + sw
const hash = createHash('sha256').update(sw)
for (const path of info.files) hash.update(path).update(readFileSync('dist' + path))
if (hash.digest('hex') !== info.version || readFileSync('dist/sw.js', 'utf8') !== expected)
  throw Error('Compilation modifiée. Relancez npm run build.')
console.log('Compilation Firebase vérifiée pour ' + project)
