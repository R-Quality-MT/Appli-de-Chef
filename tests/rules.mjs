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
