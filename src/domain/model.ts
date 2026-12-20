import { z } from 'zod'
import F from 'fraction.js'

export const aisles = [
  'Fruits et légumes',
  'Boucherie',
  'Poissonnerie',
  'Crèmerie et œufs',
  'Boulangerie',
  'Épicerie',
  'Surgelés',
  'Boissons',
  'Autres',
] as const
export const taste = 'selon goût'
export const units = [
  'mg',
  'g',
  'kg',
  'ml',
  'cl',
  'l',
  'pièce',
  'sachet',
  'boîte',
  'botte',
  'gousse',
  'tranche',
  'cuillère à café',
  'cuillère à soupe',
  'pincée',
  taste,
] as const
export const categories = [
  'Apéritif',
  'Boisson',
  'Entrée',
  'Plat',
  'Accompagnement',
  'Fromage',
  'Dessert',
  'Autre',
] as const
export const profiles = ['Viande', 'Poisson', 'Végé', 'Non précisé'] as const
export type Unit = (typeof units)[number]
export type Aisle = (typeof aisles)[number]
export type Profile = (typeof profiles)[number]
export const norm = (s: string) =>
  s.normalize('NFD').replace(/\p{M}/gu, '').trim().replace(/\s+/g, ' ').toLowerCase()
export const id = (): string => crypto.randomUUID()
export function base() {
  const now = Date.now()
  return { id: id(), schema: 1 as const, created: now, modified: now, rev: 1 }
}
export function revise<T extends ReturnType<typeof base>>(t: T): T {
  return { ...t, modified: Date.now(), rev: t.rev + 1 }
}
export const num = (s: string) => new F(s.replace(',', '.'))
export const decimal = z.string().regex(/^\d{1,9}([,.]\d{1,6})?$/)
export const positive = decimal.refine((s) => Number(s.replace(',', '.')) > 0)
export const whole = z.int().min(1).max(9999)
const date = z.int().positive().max(8640000000000000)
const uid = z.string().regex(/^[a-zA-Z0-9-]{1,64}$/)
const name = z.string().trim().min(1).max(120)
const meta = { id: uid, schema: z.literal(1), rev: z.int().positive(), created: date, modified: date }
const named = { ...meta, name, archived: z.boolean() }
export const kitchenUnits = [
  'pièce',
  'sachet',
  'boîte',
  'botte',
  'gousse',
  'tranche',
  'cuillère à café',
  'cuillère à soupe',
  'pincée',
] as const
const equivalence = z.strictObject({
  unit: z.enum(kitchenUnits),
  qty: positive,
  target: z.enum(['g', 'ml']),
})
export type Equivalence = z.infer<typeof equivalence>
const tariff = z.strictObject({ amount: decimal, qty: positive, unit: z.enum(units).exclude([taste]) })
const retailers = {
  Intermarché: 'intermarche.com',
  Carrefour: 'carrefour.fr',
  'E.Leclerc': 'e.leclerc',
  Auchan: 'auchan.fr',
  'Coopérative U': 'coursesu.com',
}
export const offerSchema = z
  .strictObject({
    ingredient: name,
    product: z.string().trim().min(1).max(180),
    retailer: z.enum(Object.keys(retailers) as [keyof typeof retailers, ...(keyof typeof retailers)[]]),
    qty: positive,
    unit: z.enum(['g', 'kg', 'ml', 'cl', 'l', 'pièce']),
    amount: positive,
    currency: z.literal('EUR'),
    date: z.iso.date(),
    store: z.string().max(120),
    location: z.enum(['local', 'national', 'non localisé']),
    source: z.url().max(500),
    kind: z.enum(['standard', 'économique', 'distributeur']),
    verified: z.literal(true),
  })
  .refine((o) => {
    try {
      const u = new URL(o.source),
        domain = retailers[o.retailer]
      return (
        u.protocol === 'https:' &&
        !u.username &&
        !u.password &&
        !u.port &&
        (u.hostname === domain || u.hostname === 'www.' + domain) &&
        u.pathname.length > 2 &&
        !u.search &&
        !u.hash &&
        !/recherche|search/i.test(u.pathname) &&
        (o.location === 'local' ? o.store.trim().length > 0 : o.store === '')
      )
    } catch {
      return false
    }
  })
export type Offer = z.infer<typeof offerSchema>
const ing = z.strictObject({
  equivalences: z
    .array(equivalence)
    .max(kitchenUnits.length)
    .refine((a) => unique(a.map((e) => e.unit)))
    .optional(),
  ...named,
  kind: z.literal('ingredient'),
  aisle: z
    .string()
    .max(120)
    .optional()
    .transform((x) => aisles.find((a) => a === x) ?? 'Autres'),
  price: tariff.nullable(),
  lastPrice: z
    .strictObject({
      batch: uid,
      rev: z.int().positive(),
      previous: tariff.nullable(),
      offer: offerSchema,
    })
    .optional(),
})
const recipe = z.strictObject({
  ...named,
  kind: z.literal('recipe'),
  servings: whole,
  category: z.enum(categories),
  profiles: z
    .array(z.enum(profiles))
    .min(1)
    .max(2)
    .refine((p) => p.length === 1 || (p.includes('Poisson') && p.includes('Viande'))),
  prep: z.int().min(0).max(9999).nullable(),
  cook: z.int().min(0).max(9999).nullable(),
  steps: z.array(z.string().max(1500)).max(40),
  notes: z.string().max(3000),
  parts: z
    .array(
      z
        .strictObject({ ingredient: uid, qty: z.string(), unit: z.enum(units) })
        .refine((l) => (l.unit === taste ? l.qty === '' : positive.safeParse(l.qty).success)),
    )
    .min(1)
    .max(60),
})
const menu = z.strictObject({
  ...named,
  kind: z.literal('menu'),
  description: z.string().max(500),
  date: z.union([z.literal(''), z.iso.date()]),
  guests: whole,
  budget: z.union([z.literal(''), decimal]),
  dishes: z
    .array(
      z.strictObject({
        recipe: uid,
        portions: whole.nullable(),
        description: z.string().max(180).optional(),
      }),
    )
    .max(40),
})
const list = z.strictObject({
  ...named,
  kind: z.literal('list'),
  menuId: uid.nullable(),
  recipeSource: z.strictObject({ id: uid.nullable(), portions: whole }).optional(),
  fingerprint: z.string().regex(/^[a-f0-9]{16}$/),
})
const rational = z
  .string()
  .max(300)
  .regex(/^(0|[1-9]\d*)(\/[1-9]\d*)?$/)
const item = z.strictObject({
  ...meta,
  kind: z.literal('item'),
  listId: uid,
  key: z.string().regex(/^[a-zA-Z0-9-]{1,72}$/),
  name,
  aisle: z.enum(aisles),
  checked: z.boolean(),
  verify: z.boolean(),
  manual: z.boolean(),
  text: z.string().max(80),
  unit: z.enum(units),
  qty: rational,
  sources: z
    .array(z.strictObject({ recipe: uid, name, qty: rational, cost: rational.nullable() }))
    .max(60),
})
export type Ingredient = z.infer<typeof ing>
export type Recipe = z.infer<typeof recipe>
export type Menu = z.infer<typeof menu>
export type List = z.infer<typeof list>
export type Item = z.infer<typeof item>
export type Entity = Ingredient | Recipe | Menu | List | Item
const book = z.strictObject({
  ingredients: z.array(ing),
  recipes: z.array(recipe),
  menus: z.array(menu),
  lists: z.array(list),
  items: z.array(item),
})
export type Book = z.infer<typeof book>
export const empty = (): Book => ({ ingredients: [], recipes: [], menus: [], lists: [], items: [] })
export const all = (b: Book): Entity[] => [
  ...b.ingredients,
  ...b.recipes,
  ...b.menus,
  ...b.lists,
  ...b.items,
]
export function group(docs: Entity[]): Book {
  const b = empty()
  for (const d of docs) (b[(d.kind + 's') as keyof Book] as Entity[]).push(d)
  return b
}
export function put(b: Book, e: Entity) {
  return group([...all(b).filter((x) => x.id !== e.id), e])
}
export function remove(b: Book, e: Entity) {
  const next = group(all(b).filter((x) => x.id !== e.id && (x.kind !== 'item' || x.listId !== e.id)))
  next.lists = next.lists.map((l) =>
    l.menuId === e.id
      ? revise({ ...l, menuId: null })
      : l.recipeSource?.id === e.id
        ? revise({ ...l, recipeSource: { ...l.recipeSource, id: null } })
        : l,
  )
  return next
}
export function canonical(v: unknown): string {
  return JSON.stringify(v, (_, val) =>
    val && typeof val === 'object' && !Array.isArray(val)
      ? Object.fromEntries(
          Object.keys(val)
            .sort()
            .map((k) => [k, val[k]]),
        )
      : val,
  )
}
function unique(a: string[]) {
  return new Set(a).size === a.length
}
export function validate(data: unknown): Book {
  const result = book.safeParse(data)
  if (!result.success) {
    const where = result.error.issues[0]?.path.join('.') || 'format'
    throw Error(
      'Données invalides (' +
        where +
        '). Vérifiez les champs obligatoires, les unités et les quantités.',
    )
  }
  const b = result.data,
    docs = all(b)
  if (docs.length > 420 || new TextEncoder().encode(JSON.stringify(b)).length > 1800000)
    throw Error('Carnet trop volumineux (420 fiches et lignes ou 1,8 Mo maximum).')
  if (
    !unique(docs.map((x) => x.id)) ||
    docs.some((x) => ['state', 'nouveau', 'nouvelle'].includes(x.id))
  )
    throw Error('Identifiants invalides ou en double.')
  if (!unique(b.ingredients.map((x) => norm(x.name))))
    throw Error('Cet ingrédient existe déjà. Réutilisez sa fiche.')
  const has = (arr: Entity[], id: string) => arr.some((x) => x.id === id)
  if (
    b.recipes.some((x) => x.parts.some((p) => !has(b.ingredients, p.ingredient))) ||
    b.menus.some(
      (m) => !unique(m.dishes.map((d) => d.recipe)) || m.dishes.some((d) => !has(b.recipes, d.recipe)),
    ) ||
    b.lists.some(
      (l) =>
        (l.menuId !== null && (!has(b.menus, l.menuId) || !!l.recipeSource)) ||
        (!!l.recipeSource?.id && !has(b.recipes, l.recipeSource.id)) ||
        !b.items.some((i) => i.listId === l.id && !i.manual),
    ) ||
    b.items.some((i) => !has(b.lists, i.listId))
  )
    throw Error('Référence manquante ou encore utilisée. Vérifiez le carnet.')
  if (
    !unique(
      b.lists.flatMap((l) =>
        l.archived
          ? []
          : l.menuId
            ? ['m:' + l.menuId]
            : l.recipeSource?.id
              ? ['r:' + l.recipeSource.id]
              : [],
      ),
    ) ||
    !unique(b.items.map((i) => i.listId + '_' + i.key))
  )
    throw Error('Liste ou article en double.')
  for (const i of b.items) {
    if (
      i.manual
        ? i.sources.length || i.qty !== '0' || i.verify || !uid.safeParse(i.key).success
        : !i.sources.length ||
          i.text ||
          !unique(i.sources.map((s) => s.recipe)) ||
          !i.key.endsWith('-' + units.indexOf(i.unit)) ||
          !uid.safeParse(i.key.slice(0, i.key.lastIndexOf('-'))).success ||
          ['mg', 'kg', 'cl', 'l'].includes(i.unit) ||
          i.sources.some((s) => (i.unit === taste ? s.qty !== '0' || s.cost !== null : s.qty === '0')) ||
          !i.sources.reduce((a, s) => a.add(s.qty), new F(0)).equals(i.qty)
    )
      throw Error('Quantité ou source de courses incorrecte.')
  }
  return b
}
export function serialize(b: Book) {
  return JSON.stringify({
    format: 'toque-toque',
    version: 2,
    date: new Date().toISOString(),
    data: validate(b),
  })
}
export function parseBackup(text: string) {
  if (new TextEncoder().encode(text).length > 2000000) throw Error('Fichier trop volumineux.')
  const result = z
    .strictObject({
      format: z.literal('toque-toque'),
      version: z.union([z.literal(1), z.literal(2)]),
      date: z.iso.datetime(),
      data: z.unknown(),
    })
    .safeParse(JSON.parse(text))
  if (!result.success) throw Error('Format ou version de sauvegarde incompatible.')
  return validate(result.data.data)
}
// Un nouvel ID empêche une écriture hors ligne antérieure à la restauration de viser une ligne restaurée.
export function restored(b: Book): Book {
  const ids = new Map(all(b).map((x) => [x.id, id()]))
  // Garder les références métier pour que les empreintes des menus restent comparables.
  return {
    ...b,
    lists: b.lists.map((l) => ({ ...l, id: ids.get(l.id)! })),
    items: b.items.map((i) => ({ ...i, id: ids.get(i.id)!, listId: ids.get(i.listId)! })),
  }
}
export const recent = (a: Entity, b: Entity) => b.modified - a.modified
export const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'fr')
export function freshIngredient(): Ingredient {
  return { ...base(), kind: 'ingredient', name: '', archived: false, price: null, aisle: 'Autres' }
}
export function freshRecipe(): Recipe {
  return {
    ...base(),
    kind: 'recipe',
    name: '',
    archived: false,
    category: 'Plat',
    servings: 4,
    profiles: ['Non précisé'],
    prep: null,
    cook: null,
    parts: [],
    steps: [],
    notes: '',
  }
}
export function freshMenu(): Menu {
  return {
    ...base(),
    kind: 'menu',
    name: '',
    archived: false,
    description: '',
    date: '',
    guests: 4,
    dishes: [],
    budget: '',
  }
}
