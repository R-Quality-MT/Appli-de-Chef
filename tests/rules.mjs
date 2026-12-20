import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing'
import { doc, setDoc, getDoc, getDocs, collection, deleteDoc } from 'firebase/firestore'
import { before, after, test } from 'node:test'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
assert.match(process.env.FIRESTORE_EMULATOR_HOST ?? '', /^(127.0.0.1|localhost):8180$/)
let env, owner, other, anon, inactive
const ingredient = {
  schema: 1,
  kind: 'ingredient',
  name: 'Poires',
  id: 'fruit',
  created: 1,
  modified: 1,
  rev: 1,
  archived: false,
  price: null,
  aisle: 'Autres',
}
const path = 'users/chef/records/fruit'
before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-toque',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  })
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore()
    for (const uid of ['chef', 'other', 'inactive'])
      await setDoc(doc(db, 'owners', uid), { active: uid !== 'inactive' })
  })
  owner = env.authenticatedContext('chef').firestore()
  other = env.authenticatedContext('other').firestore()
  inactive = env.authenticatedContext('inactive').firestore()
  anon = env.unauthenticatedContext().firestore()
})
after(async () => await env?.cleanup())
test('lecture et écriture personnelles', async () => {
  await assertSucceeds(setDoc(doc(owner, path), ingredient))
  await assertSucceeds(getDoc(doc(owner, path)))
  await assertSucceeds(getDoc(doc(owner, 'owners/chef')))
  await assertSucceeds(deleteDoc(doc(owner, path)))
})
test('isolation entre utilisateurs, anonymes et inactifs', async () => {
  for (const [db, p] of [
    [anon, path],
    [other, path],
    [inactive, 'users/inactive/records/fruit'],
    [owner, 'users/other/records/fruit'],
    [owner, 'users/chef/inconnu/fruit'],
  ]) {
    await assertFails(getDoc(doc(db, p)))
    await assertFails(setDoc(doc(db, p), ingredient))
    await assertFails(deleteDoc(doc(db, p)))
  }
})
test('aucune liste, auto-activation ou lecture croisée', async () => {
  await assertFails(getDocs(collection(owner, 'owners')))
  await assertFails(getDoc(doc(anon, 'owners/chef')))
  await assertFails(getDoc(doc(other, 'owners/chef')))
  await assertFails(setDoc(doc(inactive, 'owners/inactive'), { active: true }))
  await assertFails(setDoc(doc(owner, 'owners/chef'), { active: true }))
})
test('rejet des champs, prix et identifiants invalides', async () => {
  for (const patch of [
    { id: 'wrong' },
    { name: '' },
    { name: 'a'.repeat(121) },
    { price: { qty: '0', unit: 'g', amount: '1' } },
    { admin: true },
    { rev: -1 },
    { kind: 'other' },
  ])
    await assertFails(setDoc(doc(owner, path), { ...ingredient, ...patch }))
})

test('une coche calculée ne réécrit pas la quantité', async () => {
  const { updateDoc } = await import('firebase/firestore')
  const ref = doc(owner, 'users/chef/records/line')
  const line = {
    id: 'line',
    kind: 'item',
    name: 'Poires',
    schema: 1,
    rev: 1,
    created: 1,
    modified: 1,
    listId: 'list',
    key: 'fruit-6',
    checked: false,
    manual: false,
    verify: false,
    qty: '1',
    unit: 'pièce',
    text: '',
    aisle: 'Autres',
    sources: [{ name: 'Tarte', recipe: 'tarte', qty: '1', cost: null }],
  }
  await assertSucceeds(setDoc(ref, line))
  await assertSucceeds(updateDoc(ref, { checked: true }))
  await assertFails(updateDoc(ref, { checked: 'oui' }))
  await assertFails(updateDoc(ref, { qty: '2' }))
  await assertFails(updateDoc(ref, { listId: 'new' }))
})
test('compatibilité des sources et verrou de version sur une transaction V1', async () => {
  const { writeBatch } = await import('firebase/firestore')
  const ref = doc(owner, 'users/chef/records/list')
  const legacy = {
    schema: 1,
    kind: 'list',
    name: 'Dîner',
    id: 'list',
    created: 1,
    modified: 1,
    rev: 1,
    archived: false,
    menuId: null,
    fingerprint: '0123456789abcdef',
  }
  await assertSucceeds(setDoc(ref, legacy))
  const current = { ...legacy, recipeSource: { id: 'r', portions: 5 } }
  await assertSucceeds(setDoc(ref, current))
  await assertFails(setDoc(ref, { ...current, menuId: 'm' }))
  for (const value of [0, 1.3, 10000, '5'])
    await assertFails(setDoc(ref, { ...current, recipeSource: { id: 'r', portions: value } }))
  const state = doc(owner, 'users/chef/records/state')
  await assertSucceeds(setDoc(state, { schema: 1, count: 1, rev: 1 }))
  await assertSucceeds(setDoc(state, { schema: 1, count: 1, rev: 2, writer: 11 }))
  const batch = writeBatch(owner)
  batch.set(ref, legacy)
  batch.set(state, { schema: 1, count: 1, rev: 3 })
  await assertFails(batch.commit())
  assert.equal((await getDoc(ref)).data().recipeSource.portions, 5)
  await assertFails(deleteDoc(state))
})

test('équivalences facultatives et positives', async () => {
  const write = (equivalences) => setDoc(doc(owner, path), { ...ingredient, equivalences })
  const row = { unit: 'gousse', target: 'g', qty: '5,5' }
  await assertSucceeds(write([row]))
  for (const fields of [{ unit: 'l' }, { target: 'kg' }, { qty: '0,0' }, { qty: -1 }, { secret: 1 }]) {
    await assertFails(write([row, { ...row, ...fields }]))
  }
  await assertFails(write(Array(10).fill(row)))
})

test('menu ancien et quarante descriptions destinées aux invités', async () => {
  const ref = doc(owner, 'users/chef/records/menu')
  const menu = {
    schema: 1,
    kind: 'menu',
    id: 'menu',
    created: 1,
    modified: 1,
    rev: 1,
    archived: false,
    name: 'Fête',
    guests: 2,
    date: '',
    budget: '',
    description: '',
    dishes: [{ recipe: 'r', portions: null }],
  }
  await assertSucceeds(setDoc(ref, menu))
  const dishes = Array.from({ length: 40 }, (_, i) => ({
    recipe: 'r' + i,
    portions: null,
    description: 'À table',
  }))
  await assertSucceeds(setDoc(ref, { ...menu, dishes }))
  dishes[39].description = 'x'.repeat(181)
  await assertFails(setDoc(ref, { ...menu, dishes }))
})

test('provenance des prix, contrôle des URL, montants et traces', async () => {
  const offer = {
    ingredient: 'Poires',
    product: 'Poires',
    retailer: 'Carrefour',
    amount: '2,40',
    qty: '400',
    unit: 'g',
    currency: 'EUR',
    date: '2026-01-01',
    location: 'national',
    store: '',
    source: 'https://www.carrefour.fr/test-fictif',
    kind: 'standard',
    verified: true,
  }
  const log = { batch: 'lot', rev: 1, previous: null, offer }
  const write = (lastPrice) =>
    setDoc(doc(owner, path), {
      ...ingredient,
      lastPrice: {
        ...lastPrice,
        previous: lastPrice.previous ?? { amount: '5', unit: 'g', qty: '500' },
      },
      price: { amount: '7', unit: 'g', qty: '500' },
      equivalences: [
        'pièce',
        'sachet',
        'boîte',
        'botte',
        'gousse',
        'tranche',
        'cuillère à café',
        'cuillère à soupe',
        'pincée',
      ].map((unit) => ({ unit, target: 'g', qty: '5' })),
    })
  await assertSucceeds(write(log))
  for (const fields of [
    { verified: false },
    { amount: '0' },
    { source: 'javascript:alert(1)' },
    { kind: 'promo' },
    { extra: 'secret' },
  ])
    await assertFails(write({ ...log, offer: { ...offer, ...fields } }))
  await assertFails(write({ ...log, previous: { qty: '0', unit: 'g', amount: '0' } }))
})
