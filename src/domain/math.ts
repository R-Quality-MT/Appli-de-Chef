import F from 'fraction.js'
import {
  base,
  units,
  taste,
  norm,
  whole,
  decimal,
  byName,
  recent,
  num,
  canonical,
  revise,
  put,
  type Book,
  type Ingredient,
  type Unit,
  type Item,
  type List,
  type Menu,
  type Recipe,
  type Profile,
} from './model'
const factors: Partial<Record<Unit, [Unit, string]>> = {
  mg: ['g', '0.001'],
  kg: ['g', '1000'],
  cl: ['ml', '10'],
  l: ['ml', '1000'],
}
export function measure(s: string, unit: Unit) {
  const [u, k] = factors[unit] ?? [unit, '1']
  return { unit: u, qty: unit === taste ? new F(0) : num(s).mul(k) }
}
export function money(value: F) {
  const n = value.abs().mul(100).add('1/2').floor().n
  return (
    (value.s < 0n && n ? '−' : '') +
    (n / 100n).toLocaleString('fr-FR') +
    ',' +
    String(n % 100n).padStart(2, '0') +
    ' €'
  )
}
export function amount(value: F, unit: Unit) {
  if (unit === taste) return taste
  const scale = (unit === 'g' || unit === 'ml') && value.gte(1000)
  const q = scale ? value.div(1000) : value
  return (
    (q.gt(0) && q.lt('1/1000')
      ? '< 0,001'
      : q.valueOf().toLocaleString('fr-FR', { maximumFractionDigits: 3 })) +
    ' ' +
    (scale ? (unit === 'g' ? 'kg' : 'l') : unit)
  )
}
export function quantity(i: Item) {
  return i.manual ? i.text : amount(new F(i.qty), i.unit)
}
// Ne convertir que pour le coût. La clé de courses reste celle de l’unité de cuisine.
export function quote(ingredient: Ingredient, qty: F, unit: Unit) {
  const { price, equivalences = [] } = ingredient
  const ref = price && measure(price.qty, price.unit)
  const eq = equivalences.find((e) => e.unit === unit)
  const equivalent = eq ? { qty: qty.mul(num(eq.qty)), unit: eq.target } : null
  if (!price || !ref || unit === taste) return { cost: null, equivalent, used: null }
  if (ref.unit === unit) return { cost: qty.mul(num(price.amount)).div(ref.qty), equivalent, used: null }
  const inverse = equivalences.find((e) => e.unit === ref.unit)
  const left = equivalent ?? { qty, unit }
  const right = inverse ? { qty: ref.qty.mul(num(inverse.qty)), unit: inverse.target } : ref
  if (left.unit !== right.unit) return { cost: null, equivalent, used: null }
  return {
    cost: left.qty.mul(num(price.amount)).div(right.qty),
    equivalent,
    used: [eq ?? null, inverse ?? null],
  }
}
export function adjust(r: Recipe, servings: number, ings: Ingredient[]) {
  return r.parts.map((p) => {
    const ingredient = ings.find((x) => x.id === p.ingredient)!
    const m = measure(p.qty, p.unit),
      qty = m.qty.mul(servings).div(r.servings)
    const pricing = quote(ingredient, qty, m.unit)
    return {
      ingredient,
      unit: m.unit,
      qty,
      ...pricing,
      key: ingredient.id + '-' + units.indexOf(m.unit),
    }
  })
}
export function estimate(lines: { cost: F | null }[]) {
  let total = new F(0),
    known = 0
  for (const x of lines)
    if (x.cost !== null) {
      known++
      total = total.add(x.cost)
    }
  return {
    total,
    known,
    partial: known < lines.length,
    text: (n = 1) => (known ? money(total.div(n)) : 'Non renseigné'),
  }
}
export const costOf = (r: Recipe, ings: Ingredient[]) => estimate(adjust(r, r.servings, ings))
export const initialFilter = () => ({
  search: '',
  category: '',
  profiles: [] as Profile[],
  max: '',
  partial: false,
  sort: 'name',
})
export function filterRecipes(rs: Recipe[], ings: Ingredient[], f: ReturnType<typeof initialFilter>) {
  let excluded = 0
  const found = rs
    .map((r) => ({ r, c: costOf(r, ings) }))
    .filter(({ r, c }) => {
      const q = norm(f.search)
      if (
        !norm(r.name).includes(q) &&
        !r.parts.some((p) => norm(ings.find((i) => i.id === p.ingredient)!.name).includes(q))
      )
        return false
      if (
        (f.category && r.category !== f.category) ||
        (f.profiles.length && !r.profiles.some((p) => f.profiles.includes(p)))
      )
        return false
      if (f.partial && !c.partial) return false
      if (f.max) {
        if (!decimal.safeParse(f.max).success) return false
        if (c.partial && !f.partial) {
          excluded++
          return false
        }
        if (c.total.div(r.servings).gt(num(f.max))) return false
      }
      return true
    })
    .sort((a, b) =>
      f.sort === 'recent'
        ? recent(a.r, b.r)
        : f.sort === 'cost'
          ? Number(!a.c.known) - Number(!b.c.known) ||
            a.c.total.div(a.r.servings).compare(b.c.total.div(b.r.servings))
          : byName(a.r, b.r),
    )
  return { found, excluded }
}
// L’empreinte porte sur les entrées utiles. Une note de préparation n’affecte pas les courses.
function fingerprint(data: unknown) {
  let a = 2166136261,
    b = 5381
  for (const c of canonical(data)) {
    a = Math.imul(a ^ c.charCodeAt(0), 16777619)
    b = Math.imul(b, 33) ^ c.charCodeAt(0)
  }
  return [a, b].map((n) => (n >>> 0).toString(16).padStart(8, '0')).join('')
}
export function meals(menu: Menu, b: Book) {
  return menu.dishes.map((d) => {
    const r = b.recipes.find((x) => x.id === d.recipe)!
    const portions = d.portions ?? menu.guests
    const parts = adjust(r, portions, b.ingredients)
    return { r, parts, portions, cost: estimate(parts) }
  })
}
export function fromRecipe(recipe: Recipe, portions: number) {
  if (!whole.safeParse(portions).success) throw Error('Nombre de portions invalide.')
  return { kind: 'recipe' as const, id: recipe.id, name: recipe.name, recipe, portions }
}
type Source = Menu | ReturnType<typeof fromRecipe>
export function activeFor(b: Book, m: Source) {
  return b.lists.find(
    (l) => !l.archived && (m.kind === 'menu' ? l.menuId === m.id : l.recipeSource?.id === m.id),
  )
}
export function snapshot(m: Source, b: Book, old?: List) {
  const dishes =
    m.kind === 'menu'
      ? meals(m, b)
      : [{ r: m.recipe, parts: adjust(m.recipe, m.portions, b.ingredients), portions: m.portions }]
  const list: List = {
    ...base(),
    name: m.name,
    ...(m.kind === 'menu'
      ? { menuId: m.id }
      : { menuId: null, recipeSource: { id: m.id, portions: m.portions } }),
    kind: 'list',
    archived: false,
    fingerprint: fingerprint([
      m.name,
      dishes.map(({ r, parts, portions }) => [
        r.id,
        r.name,
        portions,
        parts.map((p) => [
          p.key,
          p.ingredient.name,
          p.ingredient.aisle,
          p.qty.toFraction(),
          p.ingredient.price,
          ...(p.used ? [p.used] : []),
        ]),
      ]),
    ]),
  }
  const previous = b.items.filter((i) => i.listId === old?.id)
  const grouped = new Map<string, Item>()
  for (const { r, parts } of dishes)
    for (const { key, ingredient, qty, unit, cost } of parts) {
      const row: Item = grouped.get(key) ?? {
        ...base(),
        kind: 'item',
        key,
        listId: list.id,
        name: ingredient.name,
        aisle: ingredient.aisle,
        qty: '0',
        unit,
        manual: false,
        text: '',
        checked: false,
        verify: false,
        sources: [],
      }
      row.qty = new F(row.qty).add(qty).toFraction()
      const source = row.sources.find((x) => x.recipe === r.id)
      if (source) {
        source.qty = new F(source.qty).add(qty).toFraction()
        source.cost = source.cost !== null && cost !== null ? cost.add(source.cost).toFraction() : null
      } else
        row.sources.push({
          recipe: r.id,
          name: r.name,
          qty: qty.toFraction(),
          cost: cost?.toFraction() ?? null,
        })
      grouped.set(key, row)
    }
  const added: Item[] = [],
    changed: { from: Item; to: Item }[] = [],
    removed = previous.filter((i) => !i.manual && !grouped.has(i.key))
  for (const i of grouped.values()) {
    const before = previous.find((x) => x.key === i.key)
    if (!before) {
      added.push(i)
      continue
    }
    const increased = new F(i.qty).gt(before.qty)
    i.verify = increased || (before.verify && !before.checked)
    i.checked = before.checked && !increased
    if (
      before.qty !== i.qty ||
      before.name !== i.name ||
      before.aisle !== i.aisle ||
      canonical(before.sources) !== canonical(i.sources)
    )
      changed.push({ from: before, to: i })
  }
  const items = [
    ...grouped.values(),
    ...previous.filter((x) => x.manual).map((i) => ({ ...i, ...base(), listId: list.id })),
  ]
  return { items, list, added, changed, removed }
}
export function generate(m: Source, b: Book, mode: 'new' | 'refresh' | 'restart') {
  if (m.kind === 'menu' && !m.dishes.length) throw Error('Ajoutez une recette au menu.')
  const active = activeFor(b, m)
  if (active && mode === 'new') return { book: b, list: active }
  const s = snapshot(m, b, mode === 'refresh' ? active : undefined)
  if (active && mode === 'refresh' && active.fingerprint === s.list.fingerprint)
    return { book: b, list: active }
  const next = active ? put(b, revise({ ...active, archived: true })) : b
  return {
    book: { ...next, lists: [...next.lists, s.list], items: [...next.items, ...s.items] },
    list: s.list,
  }
}
