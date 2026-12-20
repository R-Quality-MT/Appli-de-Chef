import { test, expect, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
async function example(page: Page) {
  await page.goto('/')
  await page.getByText('Charger les exemples').click()
  await page.getByText('Réveillon de Noël').click()
  await expect(page.getByText('3,43 €')).toBeVisible()
  await page.getByText('Générer ma liste').click()
  await expect(page.getByText('Disponible hors connexion')).toBeVisible()
}
async function fit(page: Page) {
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0)
}
for (const width of [360, 1440]) {
  test(
    'Création, édition, filtre, menu, courses hors ligne à ' + width + ' px',
    async ({ page, context }) => {
      await page.setViewportSize({ width, height: 850 })
      await page.goto('/')
      await page.getByText('Nouvelle recette').click()
      await page.getByLabel('Nom de la recette').fill('Tarte')
      await page.getByRole('button', { name: 'Créer un ingrédient' }).click()
      await page.getByLabel('Nom de l’ingrédient').fill('Pêches')
      await page.getByLabel('Prix (€)').fill('5,20')
      await page.getByRole('dialog').getByText('Enregistrer').click()
      await page.getByLabel('Quantité').fill('1')
      await fit(page)
      await page.getByText('Enregistrer la recette').click()
      await page.getByText('Modifier', { exact: true }).click()
      await page.getByLabel('Nom de la recette').fill('Tarte d’été')
      await page.getByText('Enregistrer la recette').click()
      await page.getByRole('heading', { name: 'Tarte d’été' }).waitFor()
      await page.getByRole('link', { name: 'Recettes', exact: true }).first().click()
      await page.getByPlaceholder('Recette ou ingrédient').fill('peches')
      await page.getByText('Filtres').click()
      await page.getByLabel('Budget maximal').fill('1,30')
      await expect(page.getByText('Tarte d’été')).toBeVisible()
      await fit(page)
      await page.getByRole('link', { name: 'Menus', exact: true }).click()
      await page.getByText('Créer un menu').click()
      await page.getByLabel('Nom du menu').fill('Déjeuner')
      await page.getByText('Ajouter une recette').click()
      await page.getByText('Ajouter', { exact: true }).click()
      await page.getByLabel('Portions').fill('6')
      await page.getByLabel('Convives').fill('5')
      await expect(page.getByLabel('Portions')).toHaveValue('6')
      await fit(page)
      await page.getByText('Enregistrer le menu').click()
      await page.getByText('Générer ma liste').click()
      await expect(page.getByText('1,5 kg')).toBeVisible()
      await page.getByText('Disponible hors connexion').waitFor()
      await page.getByText('Pêches', { exact: true }).click()
      await expect(page.getByText('Tout est coché !')).toBeVisible()
      await context.setOffline(true)
      await page.reload()
      await expect(page.getByRole('checkbox')).toBeChecked()
      await page.getByRole('checkbox').click()
      await expect(page.getByText('0 / 1 cochés')).toBeVisible()
      await page.reload()
      await expect(page.getByRole('checkbox')).not.toBeChecked()
      await fit(page)
    },
  )
}
test('Aperçu, annulation et actualisation des courses', async ({ page }) => {
  await example(page)
  await page.getByText('Noisettes', { exact: true }).click()
  await page.getByText('Crème', { exact: true }).click()
  await page.getByRole('button', { name: 'Ajouter un article' }).click()
  await page.getByLabel('Nom de l’article').fill('Bougies')
  await page.getByText('Enregistrer', { exact: true }).click()
  await page.getByText('Bougies', { exact: true }).click()
  const url = page.url()
  await page.getByRole('link', { name: 'Menus', exact: true }).click()
  await page.getByText('Réveillon de Noël').click()
  await page.getByText('Modifier', { exact: true }).click()
  await page.getByLabel('Convives').fill('6')
  await expect(page.getByText('18,30 €')).toBeVisible()
  await page.getByText('Enregistrer le menu').click()
  await page.getByText('Reprendre mes courses').click()
  await page.getByText('Mettre à jour').click()
  await page.getByRole('dialog').getByText('Annuler').click()
  await expect(page.getByText('250 g')).toBeVisible()
  await page.getByText('Mettre à jour').click()
  await page.getByText('Confirmer la mise à jour').click()
  await expect(page.getByText('300 g', { exact: true })).toBeVisible()
  await expect(page.getByRole('checkbox', { name: /Noisettes/ })).not.toBeChecked()
  await expect(page.getByRole('checkbox', { name: /Bougies/ })).toBeChecked()
  await expect(page.getByRole('checkbox', { name: /Crème/ })).toBeChecked()
  await expect(page.getByText('Mettre à jour')).toHaveCount(0)
  await page.goto(url)
  await expect(page.getByText(/Cette liste a été remplacée/)).toBeVisible()
})
test('Import, annulation, erreur et restauration', async ({ page }) => {
  await example(page)
  await page.getByText('Noisettes', { exact: true }).click()
  await page.getByText('Réglages').click()
  const download = page.waitForEvent('download')
  await page.getByText('Exporter le carnet').click()
  const buffer = readFileSync(await (await download).path())
  const file = page.locator('input[type=file]')
  await file.setInputFiles({
    name: 'invalid.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{'),
  })
  await expect(page.getByText(/corrompu/)).toBeVisible()
  const valid = { name: 'test.json', mimeType: 'application/json', buffer }
  await file.setInputFiles(valid)
  await page.getByText('Annuler').first().click()
  page.once('dialog', (d) => d.accept())
  await page.getByText('Réinitialiser la démo').click()
  await expect(page.getByText(/0 recette\(s\)/)).toBeVisible()
  await file.setInputFiles(valid)
  await page.getByText('Confirmer le remplacement').click()
  await page.getByRole('link', { name: 'Accueil' }).click()
  await page.getByText('Reprendre mes courses').last().click()
  await expect(page.getByRole('checkbox', { name: /Noisettes/ })).toBeChecked()
})
test('Aucune page ne déborde de 360 à 1440 px', async ({ page }) => {
  await example(page)
  for (const path of [
    page.url(),
    '/',
    '/recettes',
    '/menus',
    '/courses',
    '/ingredients',
    '/reglages',
    '/recettes/nouvelle',
    '/menus/nouveau',
  ]) {
    await page.goto(path)
    await page.locator('h1').first().waitFor()
    for (const width of [360, 390, 590, 768, 801, 960, 1024, 1440]) {
      await page.setViewportSize({ width, height: 800 })
      await fit(page)
    }
  }
})
test('Interruption du remplacement pendant la transaction IndexedDB', async ({ page }) => {
  await example(page)
  await page.getByText('Réglages').click()
  const download = page.waitForEvent('download')
  await page.getByText('Exporter le carnet').click()
  const data = JSON.parse(readFileSync(await (await download).path(), 'utf8'))
  data.data = { ingredients: [], recipes: [], menus: [], lists: [], items: [] }
  await page.locator('input[type=file]').setInputFiles({
    name: 'vide.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(data)),
  })
  await page.evaluate(() => {
    const original = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (...args: Parameters<typeof original>) {
      const result = original.apply(this, args)
      if (this.name === 'records' && args[1] === 'state') {
        IDBObjectStore.prototype.put = original
        this.transaction.abort()
      }
      return result
    }
  })
  const interrupted = page.waitForEvent('dialog')
  await page.getByText('Confirmer le remplacement').click()
  await (await interrupted).accept()
  await page.reload()
  await expect(page.getByText(/4 recette\(s\)/)).toBeVisible()
  await expect(page.getByText(/3 article\(s\)/)).toBeVisible()
})
test('Les coches restent annulables, la démo se restaure sans doublon', async ({ page }) => {
  await example(page)
  await page.getByText('Noisettes', { exact: true }).click()
  await page.getByRole('button', { name: 'Annuler' }).click()
  await expect(page.getByText('0 / 3 cochés')).toBeVisible()
  await page.getByLabel('D’où vient cette quantité ? Noisettes').click()
  await expect(page.getByText(/Ballotine aux noisettes · 100 g/)).toBeVisible()
  await page.getByText('Réglages').click()
  const download = page.waitForEvent('download')
  await page.getByText('Exporter le carnet').click()
  const path = await (await download).path()
  for (let n = 0; n < 2; n++) {
    await page.locator('input[type=file]').setInputFiles(path)
    const replace = page.getByText('Confirmer le remplacement')
    if (n === 1) {
      await expect(replace).toBeDisabled()
      await page.getByRole('dialog').getByText('Exporter le carnet').click()
    }
    await replace.click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByText(/1 liste\(s\), 3 article\(s\)/)).toBeVisible()
  }
})
test('Rayons, repli, recherche accentuée, changement de rayon et archives', async ({ page }) => {
  await page.goto('/ingredients')
  await expect(page.getByText('Aucun ingrédient pour le moment.')).toBeVisible()
  await page.getByText('Nouvel ingrédient').click()
  const dlg = page.getByRole('dialog')
  await dlg.getByLabel('Nom de l’ingrédient').fill('Pêches')
  await dlg.getByLabel('Rayon').selectOption('Fruits et légumes')
  await dlg.getByText('Enregistrer').click()
  await page.getByText('Tout replier').click()
  const p = page.getByText('Pêches', { exact: true })
  await expect(p).toHaveCount(0)
  const search = page.getByRole('searchbox')
  await search.fill('peché')
  await expect(p).toBeVisible()
  await search.clear()
  await expect(p).toHaveCount(0)
  await page.getByText('Tout ouvrir').click()
  await page.getByTitle('Modifier', { exact: true }).click()
  await dlg.getByLabel('Rayon').selectOption('Épicerie')
  await dlg.getByText('Enregistrer').click()
  await expect(page.getByRole('button', { name: /Épicerie 1/ })).toBeVisible()
  await expect(p).toHaveCount(1)
  await page.getByText('Archiver', { exact: true }).click()
  await page.getByText('Archives', { exact: true }).click()
  await page.getByText('Restaurer').click()
  await expect(p).toHaveCount(0)
})
test('Catégories après filtrage, y compris les tarifs incomplets', async ({ page }) => {
  await page.goto('/')
  await page.getByText('Charger les exemples').click()
  await page.getByText('Réveillon de Noël').waitFor()
  await page.goto('/recettes')
  await expect(page.locator('.section-toggle')).toHaveText([/Plat.*2/, /Dessert.*2/])
  await page.getByText('Filtres').click()
  await page.getByText('Végé', { exact: true }).filter({ visible: true }).first().click()
  await page.getByRole('searchbox').fill('creme')
  await page.getByLabel('Budget maximal').fill('1')
  await expect(page.locator('.section-toggle')).toHaveText([/Dessert.*1/])
  await expect(page.getByText(/1 fiche.*écartée/)).toBeVisible()
  await page.getByLabel(/Tarifs incomplets uniquement/).check()
  await expect(page.getByText('Poires rôties à la crème')).toBeVisible()
})
test('Courses directement depuis la recette, reprise et actualisation', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/')
  await page.getByText('Charger les exemples').click()
  await page.getByText('Réveillon de Noël').waitFor()
  await page.goto('/recettes')
  await page.getByLabel('Voir Ballotine aux noisettes').click()
  const url = page.url()
  await page.getByLabel('Aperçu en portions').fill('5')
  await page.getByText('Générer ma liste de courses').click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText('750 g')).toBeVisible()
  await dialog.getByText('Annuler').click()
  await page.getByText('Générer ma liste de courses').click()
  await dialog.getByText('Générer ma liste', { exact: true }).click()
  await expect(page.getByText('Recette · 5 portions')).toBeVisible()
  const list = page.url()
  await page.getByText('Volaille', { exact: true }).click()
  await expect(page.getByText('1 / 2 cochés')).toBeVisible()
  await page.goto(url)
  await page.getByText('Générer ma liste de courses').click()
  await dialog.getByText('Reprendre mes courses').click()
  await expect(page).toHaveURL(list)
  await page.getByText('Ajuster ou actualiser').click()
  await dialog.getByLabel('Portions à préparer').fill('6')
  await dialog.getByText('Confirmer la mise à jour').click()
  await expect(page.getByText('Recette · 6 portions')).toBeVisible()
  await expect(page.getByRole('checkbox', { name: /Volaille/ })).not.toBeChecked()
  await fit(page)
})

test('compléter une équivalence dans une recette sans perdre la saisie', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/')
  await page.getByText('Nouvelle recette').click()
  await page.getByLabel('Nom de la recette').fill('Aïoli')
  await page.getByRole('button', { name: 'Créer un ingrédient' }).click()
  await page.getByLabel('Nom de l’ingrédient').fill('Ail')
  await page.getByLabel('Prix (€)').fill('8')
  const dialog = page.getByRole('dialog')
  await dialog.getByText('Enregistrer').click()
  await page.getByLabel('Quantité').fill('3')
  await page.getByLabel('Unité').selectOption('gousse')
  await page.getByText('Compléter la fiche').click()
  await dialog.getByText('Ajouter une équivalence').click()
  await dialog.getByLabel('Une unité').selectOption('gousse')
  await dialog.getByLabel('Équivaut à').fill('5,0')
  expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
  await dialog.getByText('Enregistrer').click()
  await expect(page.getByText(/3 gousses ≈ 15 g · 0,12/)).toBeVisible()
  await expect(page.getByLabel('Nom de la recette')).toHaveValue('Aïoli')
  await fit(page)
  await page.getByText('Enregistrer la recette').click()
  await expect(page.getByRole('heading', { name: 'Aïoli' })).toBeVisible()
})
