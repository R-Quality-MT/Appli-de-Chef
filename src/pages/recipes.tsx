import { Prices } from '../components/Prices'
import { RecipeList } from './shopping'
import { Sections } from '../components/Sections'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Plus,
  Copy,
  Pencil,
  Archive,
  ArchiveRestore,
  Trash2,
  SlidersHorizontal,
  Clock3,
  Users,
  ArrowRight,
} from 'lucide-react'
import {
  aisles,
  kitchenUnits,
  type Equivalence,
  units,
  profiles,
  categories,
  taste,
  freshIngredient,
  freshRecipe,
  byName,
  norm,
  decimal,
  positive,
  whole,
  base,
  put,
  remove,
  revise,
  type Ingredient,
  type Recipe,
  type Profile,
  type Menu,
  type Aisle,
  type Unit,
} from '../domain/model'
import {
  quote,
  measure,
  adjust,
  estimate,
  amount,
  filterRecipes,
  initialFilter,
  money,
} from '../domain/math'
import {
  useApp,
  Title,
  Modal,
  Choice,
  SearchBox,
  Save,
  Order,
  NumberField,
  Missing,
  useDirty,
  adjustArray,
  Price,
  safe,
  Empty,
} from '../components/ui'
function IngredientModal({
  initial,
  close,
  select,
}: {
  initial: Ingredient
  close: () => void
  select?: (i: Ingredient) => void
}) {
  const { book, commit } = useApp()
  const [d, set] = useState(initial)
  const [price, setPrice] = useState<NonNullable<Ingredient['price']>>(
    initial.price ?? { amount: '', qty: '1', unit: 'kg' },
  )
  const modifying = book.ingredients.find((x) => x.id === initial.id)
  const [started] = useState(modifying)
  const matches = book.ingredients.filter(
    (x) => x.id !== d.id && norm(d.name) && (' ' + norm(x.name)).includes(' ' + norm(d.name)),
  )
  const exists = matches.find((x) => norm(x.name) === norm(d.name))
  const dirty =
    d !== initial ||
    price.amount !== (initial.price?.amount ?? '') ||
    price.qty !== (initial.price?.qty ?? '1') ||
    price.unit !== (initial.price?.unit ?? 'kg')
  const leave = () => {
    if (!dirty || confirm('Fermer sans enregistrer cet ingrédient ?')) close()
  }
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!d.name.trim() || exists) return
    if (started && modifying?.rev !== started.rev) {
      alert('Cet ingrédient a changé. Fermez puis rouvrez sa fiche avant de modifier.')
      return
    }
    if (
      price.amount &&
      (!decimal.safeParse(price.amount).success || !positive.safeParse(price.qty).success)
    )
      return alert('Indiquez un prix positif ou nul et une référence supérieure à zéro.')
    if (d.equivalences?.some((e) => !positive.safeParse(e.qty).success))
      return alert('Indiquez une équivalence positive par unité ou retirez la ligne.')
    const item = { ...d, name: d.name.trim(), price: price.amount ? price : null }
    if (await commit(put(book, modifying ? revise(item) : item))) {
      select?.(item)
      close()
    }
  }
  return (
    <Modal title={modifying ? 'Modifier l’ingrédient' : 'Nouvel ingrédient'} close={leave}>
      <form className="stack" onSubmit={submit}>
        <label>
          Nom de l’ingrédient
          <input
            autoFocus
            required
            maxLength={120}
            value={d.name}
            onChange={(e) => set({ ...d, name: e.target.value })}
          />
        </label>
        {!!matches.length && (
          <div className="notice">
            {exists ? 'Cet ingrédient existe déjà.' : 'Correspondances dans le carnet'}
            {matches
              .sort((a, b) => Number(b === exists) - Number(a === exists))
              .slice(0, 5)
              .map((x) => (
                <div key={x.id}>
                  {select ? (
                    <button
                      type="button"
                      onClick={() => {
                        select(x)
                        close()
                      }}
                    >
                      Réutiliser {x.name}
                    </button>
                  ) : (
                    x.name
                  )}
                  {x.archived && ' (archivé)'}
                </div>
              ))}
          </div>
        )}
        <Choice
          label="Rayon"
          value={d.aisle}
          options={aisles}
          change={(aisle) => set({ ...d, aisle: aisle as Aisle })}
        />
        <div className="fields">
          <label>
            Prix (€)
            <input
              inputMode="decimal"
              placeholder="Facultatif"
              value={price.amount}
              onChange={(e) => setPrice({ ...price, amount: e.target.value })}
            />
          </label>
          <label>
            Pour
            <input
              inputMode="decimal"
              required={!!price.amount}
              value={price.qty}
              onChange={(e) => setPrice({ ...price, qty: e.target.value })}
            />
          </label>
          <Choice
            label="Unité"
            options={units.slice(0, -1)}
            value={price.unit}
            change={(unit) => setPrice({ ...price, unit: unit as typeof price.unit })}
          />
        </div>
        <small>
          Prix personnel pour cette quantité. Laissez le prix vide si vous ne le connaissez pas.
        </small>
        <Equivalences rows={d.equivalences ?? []} set={(equivalences) => set({ ...d, equivalences })} />
        <Save />
      </form>
    </Modal>
  )
}
function Equivalences({ rows, set }: { rows: Equivalence[]; set: (rows: Equivalence[]) => void }) {
  const available = kitchenUnits.filter((u) => !rows.some((e) => e.unit === u))
  const patch = (i: number, fields: Partial<Equivalence>) => set(adjustArray(rows, i, fields))
  return (
    <section className="stack smallgap">
      <h3>Équivalences de cuisine</h3>
      <small>
        Facultatif · Pour chiffrer cet ingrédient, précisez le poids ou le volume d’une unité. Les
        courses garderont l’unité de la recette.
      </small>
      {rows.map((e, i) => (
        <div key={i} className="equiv">
          <Choice
            label="Une unité"
            value={e.unit}
            options={[e.unit, ...available]}
            change={(unit) => patch(i, { unit: unit as Equivalence['unit'] })}
          />
          <label>
            Équivaut à
            <input
              required
              placeholder="Ex. 5"
              inputMode="decimal"
              value={e.qty}
              onChange={(event) => patch(i, { qty: event.target.value })}
            />
          </label>
          <Choice
            label="Mesure"
            value={e.target}
            options={['g', 'ml']}
            change={(target) => patch(i, { target: target as Equivalence['target'] })}
          />
          <button
            type="button"
            className="icon danger"
            aria-label={'Retirer ' + e.unit}
            onClick={() => {
              if (confirm('Supprimer cette équivalence ?')) set(rows.filter((_, j) => i !== j))
            }}
          >
            <Trash2 />
          </button>
        </div>
      ))}
      {!!available.length && (
        <button
          type="button"
          onClick={() => set([...rows, { unit: available[0], qty: '', target: 'g' }])}
        >
          <Plus />
          Ajouter une équivalence
        </button>
      )}
    </section>
  )
}
function LinePrice({
  part,
  ingredient,
  edit,
}: {
  part: Recipe['parts'][number]
  ingredient?: Ingredient
  edit: (x: Ingredient) => void
}) {
  if (!ingredient) return null
  const m = positive.safeParse(part.qty).success ? measure(part.qty, part.unit) : null
  const result = m && quote(ingredient, m.qty, m.unit)
  const eq = result?.equivalent
  const label = part.unit.startsWith('cuillère')
    ? part.unit.replace('cuillère', 'cuillères')
    : part.unit + 's'
  return (
    <div className="between linePrice">
      <span className={result?.cost ? 'meta' : 'warn small'}>
        {eq && m && (
          <>
            {part.qty.replace('.', ',')} {m.qty.gt(1) ? label : part.unit} ≈ {amount(eq.qty, eq.unit)}{' '}
            ·{' '}
          </>
        )}
        {result?.cost
          ? money(result.cost)
          : part.unit === taste
            ? 'Selon goût · coût non chiffré'
            : m
              ? 'Estimation partielle'
              : 'Quantité à préciser'}
      </span>
      <button type="button" className="plain" onClick={() => edit(ingredient)}>
        {result?.cost ? 'Prix et équivalences' : 'Compléter la fiche'}
      </button>
    </div>
  )
}
export function Ingredients() {
  const { book, commit, blocked } = useApp()
  const [editing, edit] = useState<Ingredient>()
  useDirty(!!editing)
  const [q, setQ] = useState(''),
    [archived, toggle] = useState(false)
  const found = book.ingredients
    .filter((x) => x.archived === archived && norm(x.name).includes(norm(q)))
    .sort(byName)
  return (
    <>
      <Title title="Ingrédients">
        <Prices edit={edit} />
        <button className="primary" disabled={blocked} onClick={() => edit(freshIngredient())}>
          <Plus />
          Nouvel ingrédient
        </button>
      </Title>
      <p>Les tarifs renseignés mettent à jour les estimations de vos recettes et menus.</p>
      <div className="row">
        <SearchBox placeholder="Rechercher un ingrédient" value={q} change={setQ} />
        <Archives active={archived} set={toggle} />
      </div>
      <Sections
        rows={found}
        section={(i) => (aisles.includes(i.aisle) ? i.aisle : 'Autres')}
        order={aisles}
        search={q}
      >
        {(i) => {
          const used = book.recipes.some((x) => x.parts.some((l) => l.ingredient === i.id))
          return (
            <div key={i.id} className="between entry">
              <div>
                <h3>{i.name}</h3>
                <small>
                  {i.aisle} ·{' '}
                  {i.price
                    ? i.price.amount.replace('.', ',') +
                      ' € pour ' +
                      i.price.qty.replace('.', ',') +
                      ' ' +
                      i.price.unit
                    : 'Non renseigné'}
                </small>
              </div>
              <div className="row tight">
                <button className="icon" disabled={blocked} title="Modifier" onClick={() => edit(i)}>
                  <Pencil />
                </button>
                <button
                  className="plain"
                  disabled={blocked}
                  onClick={() => commit(put(book, revise({ ...i, archived: !archived })))}
                >
                  {archived ? 'Restaurer' : 'Archiver'}
                </button>
                <button
                  className="icon danger"
                  title={used ? 'Utilisé dans une recette' : 'Supprimer'}
                  disabled={blocked || used}
                  onClick={() => confirm('Supprimer ' + i.name + ' ?') && commit(remove(book, i))}
                >
                  <Trash2 />
                </button>
              </div>
            </div>
          )
        }}
      </Sections>
      {!found.length && (
        <p>Aucun ingrédient {q ? 'trouvé.' : archived ? 'archivé.' : 'pour le moment.'}</p>
      )}
      {editing && <IngredientModal initial={editing} close={() => edit(undefined)} />}
    </>
  )
}
export function Archives({ active, set }: { active: boolean; set: (b: boolean) => void }) {
  return (
    <button aria-pressed={active} onClick={() => set(!active)}>
      <Archive />
      {active ? 'Voir les fiches actives' : 'Archives'}
    </button>
  )
}
function Profiles({
  value,
  set,
  filter = false,
}: {
  value: Profile[]
  set: (p: Profile[]) => void
  filter?: boolean
}) {
  function select(p: Profile) {
    const selected = value.includes(p)
    if (filter) return set(selected ? value.filter((x) => x !== p) : [...value, p])
    if (p === 'Végé' || p === 'Non précisé') return set([p])
    const next = value
      .filter((x) => x === 'Viande' || x === 'Poisson')
      .filter((x) => x !== p) as Profile[]
    if (!selected) next.push(p)
    set(next.length ? next : ['Non précisé'])
  }
  return (
    <fieldset>
      <legend>{filter ? 'Profils recherchés' : 'Profils déclarés'}</legend>
      <div className="row tight">
        {profiles.map((p) => (
          <button type="button" key={p} aria-pressed={value.includes(p)} onClick={() => select(p)}>
            {value.includes(p) && '✓ '}
            {p}
          </button>
        ))}
      </div>
    </fieldset>
  )
}
export function Tags({ r }: { r: Recipe }) {
  return (
    <div className="row tight">
      <span className="tag">{r.category}</span>
      {r.profiles.map((p) => (
        <span className="tag warm" key={p}>
          {p}
        </span>
      ))}
      {r.archived && <span className="tag">Archivée</span>}
    </div>
  )
}
export function Library({
  archived = false,
  menu,
  add,
}: {
  archived?: boolean
  menu?: Menu
  add?: (r: Recipe) => void
}) {
  const { book } = useApp()
  const [f, set] = useState(initialFilter)
  const [open, toggle] = useState(false)
  const { found, excluded } = filterRecipes(
    book.recipes.filter((r) => r.archived === archived),
    book.ingredients,
    f,
  )
  const active = !!(f.category || f.profiles.length || f.max || f.partial)
  return (
    <div className="stack">
      <div className="row">
        <SearchBox
          value={f.search}
          change={(search) => set({ ...f, search })}
          placeholder="Recette ou ingrédient"
        />
        <button type="button" onClick={() => toggle(!open)} aria-expanded={open}>
          <SlidersHorizontal />
          Filtres{active ? ' •' : ''}
        </button>
        <select
          aria-label="Trier par"
          className="compact"
          value={f.sort}
          onChange={(e) => set({ ...f, sort: e.target.value })}
        >
          <option value="name">Nom</option>
          <option value="cost">Coût par personne</option>
          <option value="recent">Modification récente</option>
        </select>
        {(open || active || f.search || f.sort !== 'name') && (
          <button type="button" className="plain" onClick={() => set(initialFilter())}>
            Réinitialiser
          </button>
        )}
      </div>
      {open && (
        <div className="panel stack">
          <div className="fields">
            <label>
              Catégorie
              <select value={f.category} onChange={(e) => set({ ...f, category: e.target.value })}>
                <option value="">Toutes</option>
                {categories.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label>
              Budget maximal (€/personne)
              <input
                inputMode="decimal"
                value={f.max}
                onChange={(e) => set({ ...f, max: e.target.value })}
              />
            </label>
          </div>
          <Profiles filter value={f.profiles} set={(profiles) => set({ ...f, profiles })} />
          <label className="check">
            <input
              type="checkbox"
              checked={f.partial}
              onChange={(e) => set({ ...f, partial: e.target.checked })}
            />
            Tarifs incomplets uniquement{f.max && ' (plafond sur le sous-total connu)'}
          </label>
        </div>
      )}
      {f.max && !decimal.safeParse(f.max).success && <p role="alert">Budget incorrect.</p>}
      {excluded > 0 && <p role="status">{excluded} fiche(s) écartée(s) pour chiffrage incomplet.</p>}
      {!found.length && (
        <Empty>
          <h3>
            {!book.recipes.length ? 'À vous de créer votre première recette' : 'Aucune recette trouvée'}
          </h3>
          {menu && !book.recipes.length && (
            <p>Enregistrez le brouillon puis créez une recette dans le carnet.</p>
          )}
        </Empty>
      )}
      <Sections
        rows={found}
        section={(x) => x.r.category}
        order={categories}
        layout="gridcards"
        search={f.search}
        flat={!!menu}
      >
        {({ r, c }) => {
          const already = menu?.dishes.some((d) => d.recipe === r.id)
          return (
            <article className="panel stack smallgap" key={r.id}>
              <Tags r={r} />
              <h3>{r.name}</h3>
              <div className="row meta">
                <Users />
                {r.servings} pers.
                {(r.prep !== null || r.cook !== null) && (
                  <>
                    <Clock3 />
                    {(r.prep ?? 0) + (r.cook ?? 0)} min
                  </>
                )}
              </div>
              <div className="between">
                <div>
                  <Price cost={c} />
                  {!!c.known && <small>{c.text(r.servings)} / pers.</small>}
                </div>
                {menu ? (
                  <button type="button" onClick={() => add?.(r)}>
                    {already ? 'Modifier les portions' : 'Ajouter'}
                  </button>
                ) : (
                  <Link aria-label={'Voir ' + r.name} className="btn" to={'/recettes/' + r.id}>
                    Voir <ArrowRight />
                  </Link>
                )}
              </div>
            </article>
          )
        }}
      </Sections>
    </div>
  )
}
export function Recipes() {
  const [archived, set] = useState(false)
  return (
    <>
      <Title title="Recettes">
        <Archives active={archived} set={set} />
        <Link className="btn primary" to="/recettes/nouvelle">
          <Plus />
          Nouvelle recette
        </Link>
      </Title>
      {archived && <h2>Recettes archivées</h2>}
      <Library archived={archived} />
    </>
  )
}
export function RecipeEditor({ id }: { id?: string }) {
  const { book, commit } = useApp(),
    nav = useNavigate()
  const current = book.recipes.find((x) => x.id === id)
  const [original] = useState(() => current ?? freshRecipe())
  const [r, set] = useState(original),
    [modal, edit] = useState<number>()
  const [pricing, editPricing] = useState<Ingredient>()
  const bypass = useDirty(r !== original || modal !== undefined || !!pricing)
  if (id && !current && r === original) return <Missing />
  const changed = id && current?.rev !== original.rev
  const setParts = (parts: Recipe['parts']) => set({ ...r, parts })
  const patch = (i: number, p: Partial<Recipe['parts'][number]>) => setParts(adjustArray(r.parts, i, p))
  async function save(e: FormEvent) {
    e.preventDefault()
    if (
      !r.name.trim() ||
      !r.parts.length ||
      !whole.safeParse(r.servings).success ||
      r.parts.some((p) => !p.ingredient || (p.unit !== taste && !positive.safeParse(p.qty).success))
    )
      return alert(
        'Saisissez un nom, des portions entières et au moins un ingrédient avec une quantité positive ou selon goût.',
      )
    const next = { ...r, name: r.name.trim(), steps: r.steps.map((s) => s.trim()).filter(Boolean) }
    const target = changed
      ? { ...next, ...base(), name: next.name.slice(0, 110) + ' (copie)' }
      : id
        ? revise(next)
        : next
    if (await commit(put(book, target))) {
      bypass()
      nav('/recettes/' + target.id, { replace: true })
    }
  }
  const ings = [...book.ingredients].sort(byName)
  return (
    <>
      <Title title={id ? 'Modifier la recette' : 'Nouvelle recette'} back={['/recettes', 'Recettes']} />
      <form onSubmit={save} className="stack">
        <div className="panel stack">
          <label>
            Nom de la recette
            <input
              required
              maxLength={120}
              placeholder="Ex. Tarte fine aux pommes"
              value={r.name}
              onChange={(e) => set({ ...r, name: e.target.value })}
            />
          </label>
          <div className="fields">
            <NumberField
              label="Portions de base"
              value={r.servings}
              change={(servings) => set({ ...r, servings })}
            />
            <Choice
              label="Catégorie"
              value={r.category}
              options={categories}
              change={(category) => set({ ...r, category: category as Recipe['category'] })}
            />
          </div>
          <Profiles value={r.profiles} set={(profiles) => set({ ...r, profiles })} />
          <small>Les profils sont déclaratifs et ne garantissent pas la composition du plat.</small>
          <div className="fields">
            {(['prep', 'cook'] as const).map((k) => (
              <NumberField
                key={k}
                label={(k === 'prep' ? 'Préparation' : 'Cuisson') + ' (min)'}
                min={0}
                optional
                value={r[k]}
                change={(n) => set({ ...r, [k]: Number.isNaN(n) ? null : n })}
              />
            ))}
          </div>
        </div>
        <section className="panel stack">
          <h2>Ingrédients</h2>
          {r.parts.map((p, i) => (
            <div className="entry part" key={i}>
              <label>
                Ingrédient {i + 1}
                <select
                  required
                  value={p.ingredient}
                  onChange={(e) =>
                    e.target.value === '+' ? edit(i) : patch(i, { ingredient: e.target.value })
                  }
                >
                  <option value="">Sélectionner</option>
                  <option value="+">+ Créer un ingrédient</option>
                  {ings
                    .filter((x) => !x.archived || x.id === p.ingredient)
                    .map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Quantité
                <input
                  inputMode="decimal"
                  required
                  disabled={p.unit === taste}
                  value={p.qty}
                  onChange={(e) => patch(i, { qty: e.target.value })}
                />
              </label>
              <Choice
                label="Unité"
                options={units}
                value={p.unit}
                change={(unit) => patch(i, { unit: unit as Unit, qty: unit === taste ? '' : p.qty })}
              />
              <Order a={r.parts} i={i} set={setParts} />
              <LinePrice
                part={p}
                ingredient={ings.find((x) => x.id === p.ingredient)}
                edit={editPricing}
              />
            </div>
          ))}
          <div className="row">
            <button
              type="button"
              onClick={() => setParts([...r.parts, { ingredient: '', qty: '', unit: 'g' }])}
            >
              <Plus />
              Ajouter un ingrédient
            </button>
            <button type="button" className="plain" onClick={() => edit(r.parts.length)}>
              Créer un ingrédient
            </button>
          </div>
        </section>
        <div className="panel stack">
          <h2>Préparation</h2>
          {r.steps.map((s, i) => (
            <div className="row" key={i}>
              <label className="grow">
                Étape {i + 1}
                <textarea
                  maxLength={1500}
                  value={s}
                  onChange={(e) =>
                    set({ ...r, steps: r.steps.map((v, j) => (j === i ? e.target.value : v)) })
                  }
                />
              </label>
              <Order a={r.steps} i={i} set={(steps) => set({ ...r, steps })} />
            </div>
          ))}
          <div>
            <button type="button" onClick={() => set({ ...r, steps: [...r.steps, ''] })}>
              <Plus />
              Ajouter une étape
            </button>
          </div>
          <label>
            Notes
            <textarea
              value={r.notes}
              maxLength={3000}
              onChange={(e) => set({ ...r, notes: e.target.value })}
            />
          </label>
        </div>
        {changed && (
          <div className="notice">
            La recette a changé.{' '}
            <button type="button" onClick={() => location.reload()}>
              Recharger
            </button>
          </div>
        )}
        <Save label={changed ? 'Enregistrer une copie' : 'Enregistrer la recette'} />
      </form>
      {pricing && <IngredientModal initial={pricing} close={() => editPricing(undefined)} />}
      {modal !== undefined && (
        <IngredientModal
          initial={freshIngredient()}
          close={() => edit(undefined)}
          select={(x) =>
            modal === r.parts.length
              ? setParts([...r.parts, { ingredient: x.id, qty: '', unit: x.price?.unit ?? 'g' }])
              : patch(modal, { ingredient: x.id })
          }
        />
      )}
    </>
  )
}
export function RecordActions({ entity: e }: { entity: Recipe | Menu }) {
  const { book, commit, blocked } = useApp(),
    nav = useNavigate()
  const isMenu = e.kind === 'menu',
    path = isMenu ? '/menus' : '/recettes'
  const used = !isMenu && book.menus.some((m) => m.dishes.some((d) => d.recipe === e.id))
  async function copy() {
    const c = { ...e, ...base(), archived: false, name: e.name.slice(0, 110) + ' (copie)' }
    if (await commit(put(book, c))) nav(path + '/' + c.id)
  }
  return (
    <div className="row">
      <Link className="btn primary" to={path + '/' + e.id + '/modifier'}>
        <Pencil />
        Modifier
      </Link>
      <button disabled={blocked} onClick={copy}>
        <Copy />
        Dupliquer
      </button>
      <button
        disabled={blocked}
        onClick={() => commit(put(book, revise({ ...e, archived: !e.archived })))}
      >
        {e.archived ? (
          <>
            <ArchiveRestore />
            Restaurer
          </>
        ) : (
          <>
            <Archive />
            Archiver
          </>
        )}
      </button>
      <button
        className="danger"
        disabled={blocked || used}
        onClick={async () => {
          if (
            confirm(
              'Supprimer définitivement « ' +
                e.name +
                ' » ?' +
                (isMenu ? ' Les listes seront conservées.' : ''),
            ) &&
            (await commit(remove(book, e)))
          )
            nav(path)
        }}
      >
        <Trash2 />
        Supprimer
      </button>
      {used && <small>Suppression impossible tant que la recette figure dans un menu.</small>}
    </div>
  )
}
export function RecipeDetail({ id }: { id?: string }) {
  const { book } = useApp(),
    r = book.recipes.find((x) => x.id === id)
  const [n, set] = useState(r?.servings ?? 1)
  if (!r) return <Missing />
  const lines = adjust(r, safe(n), book.ingredients),
    c = estimate(lines)
  return (
    <>
      <Title title={r.name} back={['/recettes', 'Recettes']} />
      <div className="between">
        <Tags r={r} />
        <RecipeList recipe={r} portions={n} />
      </div>
      <p>
        Base de {r.servings} pers. {r.prep !== null && ' · Préparation ' + r.prep + ' min'}
        {r.cook !== null && ' · Cuisson ' + r.cook + ' min'}
      </p>
      <section className="panel stack">
        <div className="between">
          <h2>Ingrédients</h2>
          <NumberField label="Aperçu en portions" value={n} change={set} />
        </div>
        {whole.safeParse(n).success ? (
          <>
            {lines.map((l, i) => (
              <div className="between entry" key={i}>
                <strong>{l.ingredient.name}</strong>
                <span>
                  {amount(l.qty, l.unit)} · {l.cost ? money(l.cost) : 'Prix à compléter'}
                </span>
              </div>
            ))}
            <div className="between">
              <Price cost={c} />
              {!!c.known && <strong>{c.text(n)} / pers.</strong>}
            </div>
          </>
        ) : (
          <p>Indiquez un nombre entier positif.</p>
        )}
      </section>
      {!!r.steps.length && (
        <section className="panel stack">
          <h2>Préparation</h2>
          {r.steps.map((s, i) => (
            <p key={i}>
              {i + 1}. {s}
            </p>
          ))}
        </section>
      )}
      {r.notes && (
        <section className="panel stack">
          <h2>Notes</h2>
          <p className="whitespace-pre-wrap">{r.notes}</p>
        </section>
      )}
      <RecordActions entity={r} />
    </>
  )
}
