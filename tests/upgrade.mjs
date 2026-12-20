import http from 'node:http'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { chromium } from '@playwright/test'
// Charger les deux compilations sur la même origine pour vérifier le remplacement du cache.
const old = process.argv[2],
  next = 'dist-demo'
assert.ok(old, 'Indiquez le chemin de dist-demo de la V1.0.0.')
for (const path of [old, next]) {
  const info = JSON.parse(readFileSync(path + '/.target.json', 'utf8'))
  assert.equal(info.production, false)
  assert.equal(info.projectId, undefined)
}
let root = old
const mime = {
  html: 'text/html',
  js: 'application/javascript',
  css: 'text/css',
  ttf: 'font/ttf',
  woff2: 'font/woff2',
  svg: 'image/svg+xml',
  png: 'image/png',
  webmanifest: 'application/manifest+json',
}
const server = http.createServer((req, res) => {
  const path = new URL(req.url, 'http://127.0.0.1:4177').pathname
  const files = JSON.parse(readFileSync(root + '/.target.json')).files
  const file = files.includes(path) || path === '/sw.js' ? path : '/index.html'
  res.setHeader('content-type', mime[file.split('.').pop()] || 'text/plain')
  res.setHeader('cache-control', 'no-store')
  res.end(readFileSync(root + file))
})
server.listen(4177, '127.0.0.1')
const browser = await chromium.launch({
  executablePath: existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined,
})
try {
  const page = await browser.newPage({ locale: 'fr-FR' })
  page.setDefaultTimeout(15500)
  page.on('dialog', (d) => d.accept())
  const button = (name) => page.getByText(name, { exact: true })
  const click = async (name) => button(name).click()
  async function save() {
    const pending = page.waitForEvent('download')
    await click('Exporter le carnet')
    const json = JSON.parse(readFileSync(await (await pending).path(), 'utf8'))
    console.log(
      'Version',
      json.version,
      'coches',
      json.data.items.filter((i) => i.checked).length,
      'listes',
      json.data.lists.length,
      'prix incomplets',
      json.data.ingredients.filter((i) => !i.price).length,
    )
    return json
  }
  await page.goto('http://127.0.0.1:4177')
  await click('Charger les exemples')
  await click('Réveillon de Noël')
  await click('Générer ma liste')
  await button('Disponible hors connexion').waitFor()
  await click('Noisettes')
  await click('Crème')
  await page.getByRole('button', { name: 'Ajouter un article' }).click()
  await page.getByLabel('Nom de l’article').fill('Bougies')
  await click('Enregistrer')
  await click('Bougies')
  await page.getByRole('link', { name: 'Menus', exact: true }).click()
  await click('Réveillon de Noël')
  await click('Modifier')
  await page.getByLabel('Convives').fill('6')
  await click('Enregistrer le menu')
  await click('Mettre à jour')
  await click('Confirmer la mise à jour')
  await button('Bougies').waitFor()
  await click('Réglages')
  const v1 = await save()
  assert.equal(v1.version, 1)
  assert.equal(v1.data.lists.length, 2)
  root = next
  await page.evaluate(async () => {
    await (await navigator.serviceWorker.ready).update()
  })
  await click('Mettre à jour')
  await page.getByText(/Version 1.1.0/).waitFor()
  const v2 = await save()
  assert.equal(v2.version, 2)
  assert.deepEqual(v2.data, v1.data)
  await page.goto('http://127.0.0.1:4177/ingredients')
  await page.locator('.entry').filter({ hasText: 'Volaille' }).getByTitle('Modifier').click()
  await page.getByLabel('Prix (€)').fill('13')
  await click('Enregistrer')
  await click('Réglages')
  const edited = await save()
  assert.deepEqual(edited.data.items, v1.data.items)
  assert.deepEqual(edited.data.lists, v1.data.lists)
  assert.equal(edited.data.ingredients.find((i) => i.name === 'Volaille').price.amount, '13')
  assert.equal(edited.data.ingredients.find((i) => i.name === 'Poires').price, null)
  const list = edited.data.lists.find((l) => !l.archived)
  await page.goto('http://127.0.0.1:4177/courses/' + list.id)
  await button('Disponible hors connexion').waitFor()
  await page.context().setOffline(true)
  await page.reload()
  await button('Disponible hors connexion').waitFor()
  assert.equal(await page.getByRole('checkbox', { name: /Bougies/ }).isChecked(), true)
  assert.equal(await page.getByRole('checkbox', { name: /Crème/ }).isChecked(), true)
  console.log('Données V1 identiques et coches conservées hors ligne après la mise à jour.')
} finally {
  await browser.close()
  server.close()
}
