import {
  id,
  norm,
  canonical,
  num,
  positive,
  offerSchema,
  revise,
  type Ingredient,
  type Book,
  type Offer,
} from './model'
import { measure, money } from './math'
type Price = NonNullable<Ingredient['price']>
export const describe = (p: Ingredient['price']) =>
  p ? p.amount.replace('.', ',') + ' € pour ' + p.qty + ' ' + p.unit : 'Non renseigné'
function convert(old: Ingredient['price'], offer: Offer) {
  const amount = measure(offer.qty, offer.unit)
  const unit = amount.unit === 'g' ? 'kg' : amount.unit === 'ml' ? 'l' : 'pièce'
  const ref = old ?? { unit, qty: '1' }
  const target = measure(ref.qty, ref.unit)
  if (target.unit !== amount.unit) return
  const ratio = num(offer.amount).div(amount.qty)
  const exact = ratio.mul(target.qty)
  // Arrondir seulement le tarif à enregistrer, à deux décimales ou six pour les petites références.
  const scale = exact.lt('0.01') ? 1000000n : 100n
  const result = exact.mul(scale).add('1/2').floor().div(scale)
  const value = result.toString()
  if (!positive.safeParse(value).success) return
  const price: Price = { ...ref, amount: value }
  const rate = money(ratio.mul(measure('1', unit).qty)) + ' / ' + unit
  const current = old && num(old.amount)
  const variation = current?.gt(0) ? result.sub(current).div(current).mul(100) : null
  return {
    price,
    rate,
    delta: variation?.valueOf(),
    warning: current?.equals(0)
      ? 'Prix actuel nul'
      : variation?.abs().gt(30)
        ? 'Écart supérieur à 30 %'
        : '',
    unchanged: !!current?.equals(result),
  }
}
export type Result = {
  item: Ingredient
  reason: string
  offer?: Offer
  proposal?: NonNullable<ReturnType<typeof convert>>
  ai?: boolean
}
type Selector = (ingredient: string, products: string[], signal: AbortSignal) => Promise<number>
function matches(name: string, product: string) {
  const key = (s: string) =>
    norm(s)
      .replace(/(\d)\s+%/g, '$1%')
      .replace(/[^a-z0-9%,]+/g, ' ')
      .trim()
  const wanted = key(name),
    actual = key(product)
  // Un intitulé contenu dans un autre produit (lait / chocolat au lait) ne suffit pas.
  const plain = actual
    .replace(/^(carrefour|intermarche|auchan|marque repere|paturage|u) /, '')
    .replace(/ (carrefour|intermarche|auchan|marque repere|paturage|u)$/, '')
  return (
    plain === wanted && !/(premium|promo|fidelite|offert|gratuit|lot de|gourmet|remise)/.test(actual)
  )
}
const day = 86400000
function recent(offer: Offer) {
  const age = Date.now() - Date.parse(offer.date)
  return age >= 0 && age < 7 * day
}
export function indexOffers(data: unknown) {
  if (!Array.isArray(data) || data.length > 5000) throw Error('Catalogue invalide ou trop volumineux.')
  const map = new Map<string, unknown[]>()
  for (const o of data) {
    if (typeof o?.ingredient !== 'string') continue
    const key = norm(o.ingredient),
      values = map.get(key) ?? []
    values.push(o)
    map.set(key, values)
  }
  return map
}
export async function compare(
  item: Ingredient,
  catalog: ReturnType<typeof indexOffers>,
  place: string,
  signal: AbortSignal,
  select?: Selector,
): Promise<Result> {
  const entries = catalog.get(norm(item.name)) ?? []
  const zone = norm(place)
  const offers = new Map<string, Offer>()
  let reason = 'Introuvable'
  for (const entry of entries) {
    const check = offerSchema.safeParse(entry)
    if (!check.success) {
      reason = 'Source, tarif ou conditions de vente non vérifiables'
      continue
    }
    const o = check.data
    if (!recent(o)) {
      reason = 'Date du relevé hors des sept derniers jours'
      continue
    }
    if (!matches(item.name, o.product)) {
      reason = 'Produit ou caractéristiques différents'
      continue
    }
    if (o.location === 'local' && (!zone || !norm(o.store).includes(zone))) {
      reason = 'Magasin différent ou non précisé'
      continue
    }
    if (!convert(item.price, o)) {
      reason = 'Unité ou quantité de référence incompatible'
      continue
    }
    const key = o.source + ' ' + o.store
    if (offers.has(key) && canonical(offers.get(key)) !== canonical(o))
      return { item, reason: 'Relevés contradictoires pour cette référence' }
    offers.set(key, o)
  }
  if (!offers.size) return { item, reason }
  function score(o: Offer) {
    return (
      (['Intermarché', 'Carrefour'].includes(o.retailer) ? 0 : 16) +
      (o.location === 'local' ? 0 : o.location === 'national' ? 4 : 8) +
      (o.kind === 'standard' ? 1 : 0)
    )
  }
  const sorted = [...offers.values()].sort((a, b) => score(a) - score(b) || b.date.localeCompare(a.date))
  const choices = sorted.filter((o) => score(o) === score(sorted[0]) && o.date === sorted[0].date)
  let i = 0
  const ai = choices.length > 1 && !!select
  if (choices.length > 1) {
    if (!select || choices.length > 8) return { item, reason: 'Plusieurs références possibles' }
    try {
      i = await select(
        item.name,
        choices.map((o) => o.product),
        signal,
      )
    } catch {
      i = -1
    }
    if (!Number.isInteger(i) || !choices[i])
      return { item, reason: 'Référence ambiguë ou IA indisponible' }
  }
  const offer = choices[i]
  return { item, offer, proposal: convert(item.price, offer), ai, reason: '' }
}
export async function analyze(
  items: Ingredient[],
  offers: ReturnType<typeof indexOffers>,
  place: string,
  signal: AbortSignal,
  push: (row: Result) => void,
  select?: Selector,
) {
  for (const [index, item] of items.entries()) {
    if (index % 5 === 0) await new Promise((resolve) => setTimeout(resolve, 30))
    if (signal.aborted) break
    const row = await compare(item, offers, place, signal, select)
    if (signal.aborted) break
    push(row)
  }
}
export function applyPrices(book: Book, chosen: Result[]) {
  const batch = id(),
    saved: string[] = [],
    skipped: string[] = []
  const updates = new Map<string, Ingredient>()
  for (const { item, offer, proposal } of chosen) {
    const live = book.ingredients.find((x) => x.id === item.id)
    if (
      !live ||
      live.archived ||
      live.rev !== item.rev ||
      live.name !== item.name ||
      canonical(live.price) !== canonical(item.price) ||
      !offer ||
      !recent(offer) ||
      !proposal ||
      proposal.unchanged
    ) {
      skipped.push(item.name)
      continue
    }
    if (updates.has(live.id)) continue
    const next = revise({ ...live, price: proposal.price })
    next.lastPrice = { batch, previous: live.price, rev: next.rev, offer }
    updates.set(live.id, next)
    saved.push(live.name + ' · ' + describe(live.price) + ' → ' + describe(next.price))
  }
  const ingredients = book.ingredients.map((i) => {
    if (updates.has(i.id)) return updates.get(i.id)!
    if (!updates.size || !i.lastPrice) return i
    const clean = revise(i)
    delete clean.lastPrice
    return clean
  })
  return { next: { ...book, ingredients }, saved, skipped }
}
export function undoPrices(book: Book, batch: string) {
  const saved: string[] = [],
    skipped: string[] = []
  const ingredients = book.ingredients.map((i) => {
    const log = i.lastPrice
    if (!log || log.batch !== batch) return i
    if (i.rev !== log.rev || canonical(i.price) !== canonical(convert(log.previous, log.offer)?.price)) {
      skipped.push(i.name)
      return i
    }
    const next = revise({ ...i, price: log.previous })
    delete next.lastPrice
    saved.push(i.name + ' · ' + describe(i.price) + ' → ' + describe(next.price))
    return next
  })
  return { next: { ...book, ingredients }, saved, skipped }
}
