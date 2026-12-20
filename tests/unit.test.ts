import { expect, test } from 'vitest'
import F from 'fraction.js'
import { examples } from '../src/demo/examples'
import {
  all,
  canonical,
  group,
  parseBackup,
  serialize,
  restored,
  remove,
  validate,
  norm,
  taste,
  base,
  positive,
  whole,
  type Item,
  type Unit,
} from '../src/domain/model'
import {
  generate,
  estimate,
  meals,
  money,
  initialFilter,
  filterRecipes,
  amount,
  quantity,
  adjust,
  measure,
  snapshot,
} from '../src/domain/math'
import { changes } from '../src/storage/store'
test('réveillon, coûts et arrondi au centime', () => {
  const b = examples(),
    m = b.menus[0],
    dishes = meals(m, b)
  expect(dishes.map((d) => d.cost.text())).toEqual(['9,20 €', '4,50 €'])
  const c = estimate(dishes.flatMap((d) => d.parts))
  expect([c.text(), c.text(4), money(new F(15).sub(c.total))]).toEqual(['13,70 €', '3,43 €', '1,30 €'])
  const s = generate(m, b, 'new')
  expect(s.book.items.map(quantity)).toEqual(['600 g', '250 g', '300 ml'])
  expect(s.book.items[1].sources.map((s) => s.qty)).toEqual(['100', '150'])
  expect(validate(s.book)).toEqual(s.book)
  expect(generate(m, s.book, 'new').list.id).toBe(s.list.id)
})
test('actualisation sans mutation, portions personnalisées et coches', () => {
  const b = examples(),
    m = b.menus[0]
  const { list, book } = generate(m, b, 'new')
  const manual: Item = {
    ...base(),
    kind: 'item',
    name: 'Pain',
    listId: list.id,
    key: 'pain',
    manual: true,
    qty: '0',
    text: 'une miche',
    unit: 'pièce',
    sources: [],
    aisle: 'Autres',
    checked: true,
    verify: false,
  }
  book.items.forEach((i) => (i.checked = true))
  book.items.push(manual)
  m.guests = 6
  const before = canonical(book),
    p = snapshot(m, book, list)
  expect(canonical(book)).toBe(before)
  expect(p.changed.length).toBe(2)
  expect(p.items.map(quantity)).toEqual(['900 g', '300 g', '300 ml', 'une miche'])
  expect(p.items.map((i) => i.checked)).toEqual([false, false, true, true])
  expect(p.items[1].verify).toBe(true)
  expect(meals(m, b).map((d) => d.portions)).toEqual([6, 6])
  expect(estimate(meals(m, b).flatMap((d) => d.parts)).text()).toBe('18,30 €')
  const result = generate(m, book, 'refresh')
  expect(validate(result.book).lists.map((l) => l.archived)).toEqual([true, false])
  expect(generate(m, result.book, 'refresh').book).toBe(result.book)
  expect(result.book.items.filter((i) => i.listId === list.id).every((i) => i.checked)).toBe(true)
  expect(remove(result.book, m).lists.every((l) => l.menuId === null)).toBe(true)
})
test('prix seul et baisse préservent les coches, note sans incidence', () => {
  const b = examples(),
    m = b.menus[0],
    { book, list } = generate(m, b, 'new')
  book.items.forEach((i) => (i.checked = true))
  b.recipes[0].notes = 'Mémo'
  expect(snapshot(m, book, list).list.fingerprint).toBe(list.fingerprint)
  b.ingredients[0].price!.amount = '13'
  expect(snapshot(m, book, list).list.fingerprint).not.toBe(list.fingerprint)
  m.guests = 2
  expect(snapshot(m, book, list).items.every((i) => i.checked)).toBe(true)
})
test('familles, unités incompatibles, selon goût et cumul de pièces', () => {
  const b = examples(),
    m = b.menus[0],
    r = b.recipes[0]
  r.servings = 4
  m.dishes = m.dishes.slice(0, 1)
  function part(qty: string, unit: Unit) {
    return { qty, unit, ingredient: b.ingredients[0].id }
  }
  r.parts = [
    part('500', 'g'),
    part('1', 'kg'),
    part('25', 'cl'),
    part('250', 'ml'),
    part('', 'selon goût'),
    part('', taste),
    part('0,3', 'pièce'),
    part('0.8', 'pièce'),
    part('1', 'cuillère à café'),
  ]
  const a = snapshot(m, b).items
  expect(a.map(quantity)).toEqual(['1,5 kg', '500 ml', 'selon goût', '1,1 pièce', '1 cuillère à café'])
  expect(new F(a[3].qty).ceil().toFraction()).toBe('2')
  expect(a[2].sources).toHaveLength(1)
  expect(a[1].sources[0].cost).toBeNull()
  expect(estimate(adjust(r, 4, b.ingredients)).partial).toBe(true)
  expect(amount(measure('0,01', 'mg').qty, 'g')).toBe('< 0,001 g')
})
test('zéro explicite, absent, fractions, arrondis et filtres', () => {
  const b = examples(),
    r = b.recipes[3]
  const c = estimate(adjust(r, 4, b.ingredients))
  expect(c.partial).toBe(true)
  expect(c.text()).toBe('0,75 €')
  b.ingredients[5].price = { amount: '0', qty: '1', unit: 'pièce' }
  expect(estimate(adjust(r, 4, b.ingredients)).partial).toBe(false)
  b.ingredients[5].price = null
  expect(money(new F('1.005'))).toBe('1,01 €')
  expect(money(new F('1/3').mul(3))).toBe('1,00 €')
  expect(estimate([{ cost: null }]).text()).toBe('Non renseigné')
  expect(norm(' CrÈme   Épaisse ')).toBe('creme epaisse')
  const f = initialFilter()
  f.search = 'NOISETTES'
  f.max = '4,6'
  f.profiles = ['Viande', 'Poisson']
  f.category = 'Plat'
  expect(filterRecipes(b.recipes, b.ingredients, f).found.map((x) => x.r.name)).toEqual([
    'Ballotine aux noisettes',
  ])
  expect(filterRecipes(b.recipes, b.ingredients, { ...initialFilter(), max: '5' }).excluded).toBe(1)
})
test('entrées et doublons invalides', () => {
  for (const v of ['0', '-1', '1/2', '1.2.3', '', null, 'Infinity', '1e9'])
    expect(positive.safeParse(v).success).toBe(false)
  for (const v of [0, 1.1, -1, Infinity, NaN]) expect(whole.safeParse(v).success).toBe(false)
  const b = examples()
  b.ingredients[0].name = ' creme '
  expect(() => validate(b)).toThrow()
  b.ingredients[0].name = 'Autre'
  b.recipes[0].profiles = ['Végé', 'Viande']
  expect(() => validate(b)).toThrow()
})
test('sauvegarde, identifiants isolés et rejet avant remplacement', () => {
  const b = examples(),
    { book } = generate(b.menus[0], b, 'new')
  book.items[1].checked = true
  const text = serialize(book)
  expect(parseBackup(text)).toEqual(book)
  const next = restored(parseBackup(text))
  expect(validate(next).items[1].checked).toBe(true)
  expect(next.items[1].id).not.toBe(book.items[1].id)
  expect(generate(next.menus[0], next, 'refresh').book).toBe(next)
  for (const bad of [
    text.slice(0, 500),
    text.replace('"version":2', '"version":3'),
    text.replace('"data":', '"owners":[], "data":'),
    text.replace('"qty":"300"', '"qty":"-1"'),
    text.replace('"id":"', '"id":"../'),
  ])
    expect(() => parseBackup(bad)).toThrow()
  const invalid = group(all(book).slice(1))
  expect(() => changes({ book, revision: 1 }, invalid, true)).toThrow()
  expect(JSON.parse(serialize(book)).data).toEqual(book)
})
test('lecture V1, liste de recette indépendante du menu homonyme et détachement', async () => {
  const { fromRecipe, activeFor } = await import('../src/domain/math')
  const b = examples(),
    m = b.menus[0],
    r = b.recipes[0]
  m.name = r.name
  const old = generate(m, b, 'new')
  old.book.items[0].checked = true
  const archived = generate(m, old.book, 'restart')
  const v1 = JSON.stringify({
    format: 'toque-toque',
    version: 1,
    date: new Date().toISOString(),
    data: archived.book,
  })
  const original = parseBackup(v1)
  const five = fromRecipe(r, 5)
  const { book, list } = generate(five, original, 'new')
  expect(list.recipeSource).toEqual({ id: r.id, portions: 5 })
  expect(book.menus).toEqual(b.menus)
  expect(book.items.find((x) => x.listId === list.id && x.name === 'Volaille')?.qty).toBe('750')
  expect(activeFor(book, m)?.id).toBe(archived.list.id)
  expect(generate(five, book, 'new').list.id).toBe(list.id)
  expect(r.servings).toBe(2)
  book.items.forEach((i) => (i.checked = true))
  const update = generate(fromRecipe(r, 6), book, 'refresh')
  expect(
    update.book.items.filter((i) => i.listId === update.list.id).every((i) => !i.checked && i.verify),
  ).toBe(true)
  expect(update.book.items.filter((i) => i.listId === list.id).every((i) => i.checked)).toBe(true)
  expect(parseBackup(serialize(update.book))).toEqual(update.book)
  const detached = remove(remove(update.book, m), r)
  expect(validate(detached).lists.every((l) => !l.menuId && !l.recipeSource?.id)).toBe(true)
  expect(detached.items[0].checked).toBe(true)
  expect(detached.ingredients.some((i) => i.price === null)).toBe(true)
})

test('équivalences propres au produit, référence directe, volume et arrondi final', () => {
  const b = examples(),
    i = b.ingredients[0],
    r = b.recipes[0]
  i.price = { qty: '1', amount: '8', unit: 'kg' }
  r.parts = [{ ingredient: i.id, qty: '3', unit: 'gousse' }]
  const cost = (n = 2) => estimate(adjust(r, n, b.ingredients))
  expect(cost().partial).toBe(true)
  i.equivalences = [{ unit: 'gousse', qty: '5,0', target: 'g' }]
  expect(cost().total.equals('0.12')).toBe(true)
  expect(cost(4).total.equals('0.24')).toBe(true)
  r.parts.push({ ingredient: i.id, qty: '15', unit: 'g' })
  const { book, list } = generate(b.menus[0], b, 'new')
  expect(book.items.filter((x) => x.key.startsWith(i.id))).toHaveLength(2)
  book.items.forEach((x) => (x.checked = true))
  i.equivalences[0].qty = '6'
  const snap = snapshot(b.menus[0], book, list)
  expect(snap.changed).toHaveLength(1)
  expect(snap.changed[0].to.checked).toBe(true)
  expect(snap.changed[0].to.unit).toBe('gousse')
  expect(snap.list.fingerprint).not.toBe(list.fingerprint)
  i.price = { qty: '1', amount: '2', unit: 'kg' }
  r.parts = [{ ingredient: i.id, qty: '2', unit: 'cuillère à soupe' }]
  i.equivalences = [{ unit: 'cuillère à soupe', qty: '12', target: 'g' }]
  expect(cost().total.equals('0.048')).toBe(true)
  expect(cost().text()).toBe('0,05 €')
  const j = b.ingredients[1]
  j.price = i.price
  j.equivalences = [{ unit: 'cuillère à soupe', qty: '10', target: 'g' }]
  r.parts.push({ ...r.parts[0], ingredient: j.id })
  expect(cost().total.equals('0.088')).toBe(true)
  j.price = { qty: '1', amount: '2', unit: 'l' }
  expect(cost().partial).toBe(true)
  j.equivalences[0].target = 'ml'
  expect(cost().total.equals('0.088')).toBe(true)
  j.price = { qty: '1', amount: '0', unit: 'cuillère à soupe' }
  expect(cost().partial).toBe(false)
  expect(cost().total.equals('0.048')).toBe(true)
  validate(b)
  j.equivalences.push(j.equivalences[0])
  expect(() => validate(b)).toThrow()
  j.equivalences = [{ unit: 'pièce', qty: '0', target: 'g' }]
  expect(() => validate(b)).toThrow()
})

import {
  analyze,
  applyPrices,
  undoPrices,
  compare,
  indexOffers,
  type Result,
} from '../src/domain/prices'
import { readOffers } from '../src/domain/provider'
import type { Offer, Ingredient } from '../src/domain/model'
const simulated: Offer = {
  ingredient: 'Volaille',
  product: 'Volaille Carrefour',
  retailer: 'Carrefour',
  amount: '2,40',
  qty: '400',
  unit: 'g',
  currency: 'EUR',
  date: new Date().toISOString().slice(0, 10),
  location: 'national',
  store: '',
  source: 'https://www.carrefour.fr/test-fictif',
  kind: 'standard',
  verified: true,
}
const review = (i: Ingredient, ...rows: unknown[]) =>
  compare(i, indexOffers(rows), '', new AbortController().signal)
test('prix simulés, quantité comparable, prix manquant, nul et à la pièce', async () => {
  const i = examples().ingredients[0]
  i.price = { qty: '250', unit: 'g', amount: '1,40' }
  const r = await review(i, simulated, simulated)
  expect(r.proposal?.price).toEqual({ qty: '250', unit: 'g', amount: '1.5' })
  expect(r.proposal?.rate).toEqual('6,00 € / kg')
  expect(r.proposal?.warning).toBe('')
  i.price.amount = '0'
  expect((await review(i, simulated)).proposal?.warning).toContain('nul')
  i.price.amount = '1'
  expect((await review(i, simulated)).proposal?.warning).toContain('30')
  i.price.amount = '1.5'
  expect((await review(i, simulated)).proposal?.unchanged).toBe(true)
  i.price = null
  expect((await review(i, simulated)).proposal?.price).toEqual({ qty: '1', unit: 'kg', amount: '6' })
  expect((await review(i, { ...simulated, qty: '30', unit: 'cl' })).proposal?.price).toEqual({
    qty: '1',
    unit: 'l',
    amount: '8',
  })
  const pieces = { ...simulated, qty: '2', unit: 'pièce' }
  expect((await review(i, pieces)).proposal?.price).toEqual({ qty: '1', unit: 'pièce', amount: '1.2' })
  i.price = { unit: 'pièce', qty: '1', amount: '2' }
  expect((await review(i, simulated)).proposal).toBeUndefined()
})
test('un relevé invérifiable ou contradictoire ne donne jamais de tarif', async () => {
  const i = examples().ingredients[0]
  for (const patch of [
    { date: '2001-01-01' },
    { date: '2999-01-01' },
    { product: 'Volaille bio' },
    { product: 'Bouillon de volaille' },
    { verified: false },
    { kind: 'promotion' },
    { source: '' },
    { source: 'https://www.carrefour.fr.example.org/test' },
    { source: 'javascript:alert(1)' },
    { kind: 'premium' },
    { amount: '0' },
    { unit: 'ml' },
    { currency: 'USD' },
    { location: 'local', store: 'Paris' },
  ])
    expect((await review(i, { ...simulated, ...patch })).proposal).toBeUndefined()
  expect((await review(i, simulated, { ...simulated, amount: '3' })).proposal).toBeUndefined()
  expect((await review(i)).reason).toBe('Introuvable')
  await expect(readOffers(undefined, new AbortController().signal)).rejects.toThrow('Aucun fournisseur')
})
test('sélection locale simulée limitée aux produits candidats', async () => {
  const i = examples().ingredients[0],
    signal = new AbortController().signal
  const other = { ...simulated, product: 'Carrefour Volaille', source: simulated.source + '-2' }
  const data = indexOffers([simulated, other])
  expect((await compare(i, data, '', signal)).offer).toBeUndefined()
  expect((await compare(i, data, '', signal, async () => 42)).offer).toBeUndefined()
  expect((await compare(i, data, '', signal, async () => 1)).offer).toEqual(other)
  expect(
    (
      await compare(i, data, '', signal, async () => {
        throw Error('quota')
      })
    ).offer,
  ).toBeUndefined()
})
test('arrêt partiel, reprise, prix concurrent et annulation sans écraser un changement récent', async () => {
  const b = examples(),
    original = serialize(b),
    ctrl = new AbortController(),
    rows: Result[] = []
  const catalog = indexOffers([simulated])
  await analyze(b.ingredients, catalog, '', ctrl.signal, (r) => {
    rows.push(r)
    ctrl.abort()
  })
  expect(rows).toHaveLength(1)
  await analyze(b.ingredients.slice(1), catalog, '', new AbortController().signal, (r) => rows.push(r))
  expect(rows).toHaveLength(b.ingredients.length)
  expect(parseBackup(original)).toEqual(b)
  const changed = structuredClone(b)
  changed.ingredients[0].price!.qty = '500'
  expect(applyPrices(changed, [rows[0]]).skipped).toEqual(['Volaille'])
  changed.ingredients[0].price = { ...b.ingredients[0].price!, amount: '17' }
  expect(applyPrices(changed, [rows[0]]).saved).toHaveLength(0)
  const source = generate(b.menus[0], b, 'new').book
  source.items[0].checked = true
  const { next, saved } = applyPrices(source, [rows[0]])
  expect(saved).toHaveLength(1)
  expect(next.items).toEqual(source.items)
  expect(next.ingredients[0].price!.amount).toBe('6')
  const batch = next.ingredients[0].lastPrice!.batch
  const restored = undoPrices(parseBackup(serialize(next)), batch)
  expect(restored.next.ingredients[0].price).toEqual(b.ingredients[0].price)
  next.ingredients[0].rev++
  expect(undoPrices(next, batch).skipped).toEqual(['Volaille'])
})
