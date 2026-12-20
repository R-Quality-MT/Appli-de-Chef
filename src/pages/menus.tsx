import { MenuPdf } from '../components/MenuPdf'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Plus, CalendarDays, Users, ChevronRight, Link2, Unlink } from 'lucide-react'
import {
  freshMenu,
  norm,
  recent,
  put,
  revise,
  base,
  decimal,
  whole,
  num,
  type Recipe,
  type Menu,
} from '../domain/model'
import { meals, estimate, money, amount } from '../domain/math'
import {
  useApp,
  Title,
  Modal,
  Save,
  Order,
  NumberField,
  Missing,
  useDirty,
  adjustArray,
  Price,
  safe,
  Empty,
  dateText,
  count,
  SearchBox,
} from '../components/ui'
import { Library, RecordActions, Archives } from './recipes'
import { Generate } from './shopping'

export function MenuCard({ menu: m }: { menu: Menu }) {
  const { book } = useApp()
  const c = estimate(meals(m, book).flatMap((d) => d.parts))
  return (
    <Link className="panel between menuCard" to={'/menus/' + m.id}>
      <div className="row">
        <span className="stamp">
          <CalendarDays />
        </span>
        <div>
          <h3>{m.name}</h3>
          <div className="meta">
            {dateText(m.date)} · {count(m.guests, 'convive')} · {count(m.dishes.length, 'recette')}
          </div>
        </div>
      </div>
      <div className="row">
        {m.dishes.length ? <Price cost={c} /> : <span className="tag">Brouillon</span>}
        <ChevronRight />
      </div>
    </Link>
  )
}
export function Menus() {
  const { book } = useApp(),
    [archived, set] = useState(false),
    [q, setQ] = useState('')
  const ms = book.menus
    .filter((m) => m.archived === archived && norm(m.name).includes(norm(q)))
    .sort(recent)
  return (
    <>
      <Title title="Menus">
        <Archives active={archived} set={set} />
        <Link className="btn primary" to="/menus/nouveau">
          <Plus />
          Créer un menu
        </Link>
      </Title>
      <SearchBox placeholder="Rechercher un menu" value={q} change={setQ} />
      {archived && <h2>Menus archivés</h2>}
      {ms.map((m) => (
        <MenuCard key={m.id} menu={m} />
      ))}
      {!ms.length && (
        <Empty>
          <h3>{archived || q ? 'Aucun menu trouvé' : 'Aucun menu pour le moment'}</h3>
          <p>Composez un repas en choisissant des recettes dans votre carnet.</p>
        </Empty>
      )}
    </>
  )
}
function Overview({ menu: m }: { menu: Menu }) {
  const { book } = useApp()
  if (!m.dishes.length)
    return (
      <section className="panel sage">
        <h3>Budget du repas</h3>
        <p>Ajoutez des recettes pour estimer le coût du menu.</p>
      </section>
    )
  const lines = meals(m, book).flatMap((d) => d.parts),
    c = estimate(lines)
  const gap = decimal.safeParse(m.budget).success ? num(m.budget).sub(c.total) : null
  return (
    <section className="panel stack sage summary">
      <h3>Budget du repas</h3>
      <div>
        <span>{c.partial ? 'Sous-total connu' : 'Coût estimé'}</span>
        <div className="big">
          <Price cost={c} />
        </div>
      </div>
      <div className="between">
        <span>Par convive</span>
        <strong>{c.text(m.guests)}</strong>
      </div>
      {gap && (
        <>
          <div className="between">
            <span>Budget fixé</span>
            <strong>{money(num(m.budget))}</strong>
          </div>
          {gap.lt(0) ? (
            <strong className="warn">Dépassement de {money(gap.abs())}</strong>
          ) : !c.partial ? (
            <strong>Marge de {money(gap)}</strong>
          ) : (
            <small>Écart provisoire de {money(gap)}. Budget à confirmer.</small>
          )}
        </>
      )}
      {c.partial && (
        <p className="warn">
          Prix à compléter ·{' '}
          {[...new Set(lines.filter((l) => !l.cost).map((l) => l.ingredient.name))].join(', ')}
        </p>
      )}
    </section>
  )
}
function Dishes({
  menu: m,
  set,
  add,
}: {
  menu: Menu
  set?: (a: Menu['dishes']) => void
  add?: () => void
}) {
  const { book } = useApp()
  const safeMenu = {
    ...m,
    guests: safe(m.guests),
    dishes: m.dishes.map((d) => ({ ...d, portions: d.portions === null ? null : safe(d.portions) })),
  }
  if (m.dishes.some((d) => !book.recipes.some((x) => x.id === d.recipe)))
    return <p>Recette supprimée ailleurs. Rechargez le carnet.</p>
  return (
    <div className="split">
      <div className="stack">
        {meals(safeMenu, book).map(({ r, parts, cost, portions }, i) => {
          const linked = m.dishes[i].portions === null
          return (
            <div key={r.id} className="panel stack smallgap">
              <div className="between">
                <h3>
                  <Link to={'/recettes/' + r.id}>{r.name}</Link>
                </h3>
                <Price cost={cost} />
              </div>
              {set ? (
                <>
                  <div className="between">
                    <label>
                      Portions
                      <input
                        id={'portion-' + r.id}
                        type="number"
                        min={1}
                        max={9999}
                        inputMode="numeric"
                        required
                        value={(linked ? m.guests : m.dishes[i].portions) || ''}
                        onChange={(e) =>
                          set(adjustArray(m.dishes, i, { portions: e.target.valueAsNumber }))
                        }
                      />
                    </label>
                    <Order a={m.dishes} i={i} set={set} />
                  </div>
                  <label>
                    Description pour les invités
                    <input
                      placeholder="Facultatif · sur la carte PDF"
                      maxLength={180}
                      value={m.dishes[i].description ?? ''}
                      onChange={(e) => set(adjustArray(m.dishes, i, { description: e.target.value }))}
                    />
                  </label>
                  <div className="row">
                    {linked ? (
                      <span className="tag">
                        <Link2 />
                        Lié aux convives
                      </span>
                    ) : (
                      <>
                        <span className="tag warm">
                          <Unlink />
                          Personnalisé
                        </span>
                        <button
                          type="button"
                          className="plain"
                          onClick={() => set(adjustArray(m.dishes, i, { portions: null }))}
                        >
                          Revenir au nombre de convives
                        </button>
                      </>
                    )}
                  </div>
                </>
              ) : (
                <small>
                  {count(portions, 'portion')} · {linked ? 'Lié aux convives' : 'Personnalisé'}
                </small>
              )}
              {parts.map((p, j) => (
                <div className="between meta" key={j}>
                  <span>{p.ingredient.name}</span>
                  <span>{amount(p.qty, p.unit)}</span>
                </div>
              ))}
            </div>
          )
        })}
        {!m.dishes.length && !set && <p>Brouillon sans recette.</p>}
        {add && (
          <button type="button" className="dashed" onClick={add}>
            <Plus />
            Ajouter une recette
          </button>
        )}
      </div>
      <Overview menu={safeMenu} />
    </div>
  )
}
export function MenuEditor({ id }: { id?: string }) {
  const { book, commit } = useApp(),
    nav = useNavigate()
  const current = book.menus.find((x) => x.id === id)
  const [original] = useState(() => current ?? freshMenu()),
    [m, set] = useState(original),
    [open, toggle] = useState(false)
  const bypass = useDirty(m !== original)
  if (id && !current && m === original) return <Missing />
  const changed = id && current?.rev !== original.rev
  const setDishes = (dishes: Menu['dishes']) => set({ ...m, dishes })
  function add(r: Recipe) {
    if (!m.dishes.find((d) => d.recipe === r.id))
      setDishes([...m.dishes, { recipe: r.id, portions: null }])
    toggle(false)
    requestAnimationFrame(() => document.getElementById('portion-' + r.id)?.focus())
  }
  async function save(e: FormEvent) {
    e.preventDefault()
    if (
      !m.name.trim() ||
      !whole.safeParse(m.guests).success ||
      (m.budget && !decimal.safeParse(m.budget).success)
    )
      return alert('Vérifiez le nom du menu, les convives et le budget positif ou nul.')
    const target = changed
      ? { ...m, ...base(), name: m.name.slice(0, 110) + ' (copie)' }
      : id
        ? revise(m)
        : m
    if (await commit(put(book, target))) {
      bypass()
      nav('/menus/' + target.id, { replace: true })
    }
  }
  return (
    <>
      <Title title={id ? 'Modifier le menu' : 'Créer un menu'} back={['/menus', 'Menus']} />
      <form className="stack" onSubmit={save}>
        <section className="panel stack">
          <label>
            Nom du menu
            <input
              required
              maxLength={120}
              value={m.name}
              placeholder="Ex. Déjeuner du dimanche"
              onChange={(e) => set({ ...m, name: e.target.value })}
            />
          </label>
          <div className="fields">
            <NumberField label="Convives" value={m.guests} change={(guests) => set({ ...m, guests })} />
            <label>
              Date
              <input type="date" value={m.date} onChange={(e) => set({ ...m, date: e.target.value })} />
            </label>
            <label>
              Budget global (€)
              <input
                inputMode="decimal"
                placeholder="Facultatif"
                value={m.budget}
                onChange={(e) => set({ ...m, budget: e.target.value })}
              />
            </label>
          </div>
          <label>
            Description du menu (visible sur le PDF)
            <input
              value={m.description}
              maxLength={500}
              placeholder="Facultatif"
              onChange={(e) => set({ ...m, description: e.target.value })}
            />
          </label>
        </section>
        <h2>Recettes du menu</h2>
        <Dishes menu={m} set={setDishes} add={() => toggle(true)} />
        {changed && (
          <div className="notice">
            Ce menu a changé.{' '}
            <button type="button" onClick={() => location.reload()}>
              Recharger
            </button>
          </div>
        )}
        <Save
          label={
            changed
              ? 'Enregistrer une copie'
              : m.dishes.length
                ? 'Enregistrer le menu'
                : 'Enregistrer le brouillon'
          }
        />
      </form>
      {open && (
        <Modal title="Ajouter une recette" close={() => toggle(false)}>
          <Library menu={m} add={add} />
        </Modal>
      )}
    </>
  )
}
export function MenuDetail({ id }: { id?: string }) {
  const { book } = useApp(),
    m = book.menus.find((x) => x.id === id)
  if (!m) return <Missing />
  return (
    <>
      <Title title={m.name} back={['/menus', 'Menus']}>
        {!!m.dishes.length && (
          <>
            <Generate menu={m} />
            <MenuPdf menu={m} />
          </>
        )}
      </Title>
      <div className="row meta">
        <CalendarDays />
        {dateText(m.date)}
        <Users />
        {count(m.guests, 'convive')}
        {m.archived && ' · Archivé'}
      </div>
      {m.description && <p>{m.description}</p>}
      <Dishes menu={m} />
      <RecordActions entity={m} />
    </>
  )
}
