import { test, expect } from '@playwright/test'
import { examples } from '../src/demo/examples'
import { serialize } from '../src/domain/model'

test('Deux appareils, cache privé, écritures hors ligne, remplacement et révocation', async ({
  browser,
  page,
  context,
  request,
}) => {
  test.setTimeout(110000)
  expect(process.env.FIRESTORE_EMULATOR_HOST).toMatch(/^(localhost|127\.0\.0\.1):8180$/)
  expect(process.env.FIREBASE_AUTH_EMULATOR_HOST).toMatch(/^(localhost|127\.0\.0\.1):9199$/)
  page.on('pageerror', (e) => console.log(e.message))
  page.on('dialog', async (d) => {
    console.log('Dialogue', d.message())
    await d.accept()
  })
  await page.goto('/')
  await page.getByRole('checkbox').check()
  await page.getByText('Continuer avec Google').click()
  await expect(page.getByText('Accès non activé')).toBeVisible({ timeout: 15000 })
  const uid = await page.locator('code').innerText()
  const saved = await context.storageState()
  async function activate(active: boolean) {
    const response = await request.patch(
      'http://127.0.0.1:8180/v1/projects/demo-toque/databases/(default)/documents/owners/' + uid,
      {
        headers: { Authorization: 'Bearer owner' },
        data: { fields: { active: { booleanValue: active } } },
      },
    )
    expect(response.ok()).toBe(true)
  }
  await activate(true)
  await page.getByText('Réglages').click()
  await expect(page.getByText('Synchronisé', { exact: true })).toBeVisible()
  await page.locator('input[type=file]').setInputFiles({
    name: 'demo.json',
    mimeType: 'application/json',
    buffer: Buffer.from(serialize(examples())),
  })
  await page.getByText('Confirmer le remplacement').click()
  await page.getByRole('link', { name: 'Menus', exact: true }).click()
  await page.getByText('Réveillon de Noël').click()
  await page.getByText('Générer ma liste').click()
  await expect(page.getByText('Disponible hors connexion')).toBeVisible({ timeout: 12000 })
  const old = page.url()
  const phone = await browser.newContext({ storageState: saved, viewport: { width: 390, height: 844 } })
  const p = await phone.newPage()
  await p.goto(old)
  await expect(p.getByText('Disponible hors connexion')).toBeVisible({ timeout: 12000 })
  await phone.setOffline(true)
  await p.reload()
  await expect(p.getByText('Disponible hors connexion')).toBeVisible({ timeout: 15000 })
  await p.getByText('Crème', { exact: true }).click()
  await expect(p.getByText(/Modifications en attente/)).toBeVisible()
  await page.getByText('Noisettes', { exact: true }).click()
  await p.reload()
  await expect(p.getByRole('checkbox', { name: /Crème/ })).toBeChecked({ timeout: 15000 })
  await phone.setOffline(false)
  await expect(page.getByText('2 / 3 cochés')).toBeVisible({ timeout: 20000 })
  await expect(p.getByText('2 / 3 cochés')).toBeVisible({ timeout: 20000 })
  // La dernière écriture acceptée gagne sur une même ligne.
  await page.getByText('Noisettes', { exact: true }).click()
  await expect(p.getByText('1 / 3 cochés')).toBeVisible()
  await p.getByText('Noisettes', { exact: true }).click()
  await expect(page.getByText('2 / 3 cochés')).toBeVisible()
  await phone.setOffline(true)
  await p.getByText('Volaille', { exact: true }).click()
  await page.getByRole('link', { name: 'Menus', exact: true }).click()
  await page.getByText('Réveillon de Noël').click()
  await page.getByText('Modifier', { exact: true }).click()
  await page.getByLabel('Convives').fill('6')
  await page.getByText('Enregistrer le menu').click()
  await page.getByText('Mettre à jour').click()
  await page.getByText('Confirmer la mise à jour').click()
  await expect(page.getByText('1 / 3 cochés')).toBeVisible()
  await phone.setOffline(false)
  await expect(p.getByText(/Cette liste a été remplacée/)).toBeVisible({ timeout: 20000 })
  await expect(p.getByText('3 / 3 cochés')).toBeVisible()
  await expect(page.getByText('1 / 3 cochés')).toBeVisible()
  await page.getByRole('link', { name: 'Recettes', exact: true }).first().click()
  await page.getByLabel('Voir Ballotine aux noisettes').click()
  await page.getByLabel('Aperçu en portions').fill('5')
  await page.getByText('Générer ma liste de courses').click()
  await page.getByRole('dialog').getByText('Générer ma liste', { exact: true }).click()
  await expect(page.getByText('Recette · 5 portions')).toBeVisible()
  await p.goto(page.url())
  await expect(p.getByText('750 g')).toBeVisible()
  await expect(p.getByText('Disponible hors connexion')).toBeVisible()
  await phone.setOffline(true)
  await p.getByText('Volaille', { exact: true }).click()
  await expect(p.getByText(/Modifications en attente/)).toBeVisible()
  await phone.setOffline(false)
  await expect(page.getByText('1 / 2 cochés')).toBeVisible({ timeout: 20000 })
  await activate(false)
  await expect(page.getByText('Accès non activé')).toBeVisible({ timeout: 10000 })
  await expect(page.getByText('Réveillon de Noël')).toHaveCount(0)
  await phone.close()
  await page.getByText('Déconnexion').click()
  await expect(page.getByText('Continuer avec Google')).toBeVisible()
  expect(
    await page.evaluate(async () =>
      (await indexedDB.databases()).some((db) => db.name?.startsWith('firestore/')),
    ),
  ).toBe(false)
  await page.getByText('Continuer avec Google').click()
  await expect(page.getByText('Accès non activé')).toBeVisible()
  expect(await page.locator('code').innerText()).not.toBe(uid)
  await expect(page.getByText('Réveillon de Noël')).toHaveCount(0)
})
