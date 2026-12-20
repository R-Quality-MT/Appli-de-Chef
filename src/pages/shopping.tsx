import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  Plus,
  ChevronDown,
  ChevronUp,
  RotateCw,
  ShoppingBasket,
  Trash2,
  Pencil,
  Archive,
  WifiOff,
  CheckCheck,
  Undo2,
} from 'lucide-react'
import F from 'fraction.js'
import {
  base,
  recent,
  put,
  remove,
  revise,
  byName,
  aisles,
  type Menu,
  type Recipe,
  whole,
  type Aisle,
  type Item,
  type List,
} from '../domain/model'
import {
  fromRecipe,
  activeFor,
  amount,
  money,
  generate,
  snapshot,
  quantity,
  estimate,
} from '../domain/math'
import {
  useApp,
  Title,
  Modal,
  Save,
  Choice,
  Missing,
  Empty,
  dateText,
  Price,
  useDirty,
  NumberField,
  safe,
  count,
} from '../components/ui'
export function Generate({ menu: m, inside = false }: { menu: Menu; inside?: boolean }) {
  const { book, commit, blocked, busy, revision } = useApp()
  const nav = useNavigate()
  const [preview, show] = useState<number>()
  const active = book.lists.find((l) => l.menuId === m.id && !l.archived)
  const diff = snapshot(m, book, active)
  const stale = active && active.fingerprint !== diff.list.fingerprint
  async function run(mode: 'new' | 'refresh' | 'restart') {
    if (
      mode === 'restart' &&
      !confirm('Archiver la liste et repartir sans articles manuels ni coches ?')
    )
      return
    const result = generate(m, book, mode)
    if (result.book === book || (await commit(result.book))) {
      show(undefined)
      nav('/courses/' + result.list.id)
    }
  }
  if (inside && !stale) return null
  if (!active)
    return (
      <button
        disabled={busy || blocked || !m.dishes.length}
        className="primary"
        onClick={() => run('new')}
      >
        <ShoppingBasket />
        Générer ma liste
      </button>
    )
  return (
    <>
      <div className="row">
        {!inside && (
          <Link className="btn primary" to={'/courses/' + active.id}>
            Reprendre mes courses <ArrowRight />
          </Link>
        )}
        {stale && <span className="tag warm">Menu modifié</span>}
        {stale &&
          (!m.dishes.length ? (
            <p>Ajoutez une recette au menu pour actualiser.</p>
          ) : (
            <button disabled={blocked || busy} onClick={() => show(revision)}>
              <RotateCw />
              Mettre à jour
            </button>
          ))}
        {!inside && (
          <button disabled={blocked || busy || !m.dishes.length} onClick={() => run('restart')}>
            Archiver et recommencer
          </button>
        )}
      </div>
      {preview !== undefined && (
        <Modal title="Actualiser les courses" close={() => show(undefined)}>
          <p>
            La version actuelle restera dans l’historique. Vos articles manuels et leurs coches seront
            conservés.
          </p>
          <Differences diff={diff} />
          {preview !== revision && (
            <p role="alert">Le carnet a changé. Fermez cet aperçu puis rouvrez-le.</p>
          )}
          <div className="row">
            <button onClick={() => show(undefined)}>Annuler</button>
            <button
              className="primary"
              disabled={busy || blocked || preview !== revision}
              onClick={() => run('refresh')}
            >
              Confirmer la mise à jour
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}
function Differences({ diff }: { diff: ReturnType<typeof snapshot> }) {
  return (
    <>
      {' '}
      <h3>Ajouts ({diff.added.length})</h3>
      {diff.added.map((i) => (
        <p key={i.key}>
          {i.name} · {quantity(i)}
        </p>
      ))}
      <h3>Changements ({diff.changed.length})</h3>
      {diff.changed.map(({ from, to }) => (
        <p key={to.key}>
          {from.name} · {quantity(from)} → {to.name} · {quantity(to)}
          {from.aisle !== to.aisle && ' · ' + to.aisle}
          {to.verify ? ' · Quantité à vérifier' : from.checked ? ' · Coche conservée' : ''}
          {from.qty === to.qty && ' · Source ou tarif modifié'}
        </p>
      ))}
      <h3>Retraits ({diff.removed.length})</h3>
      {diff.removed.map((i) => (
        <p key={i.key}>
          {i.name} · {quantity(i)}
        </p>
      ))}
    </>
  )
}
export function RecipeList({
  recipe,
  portions,
  inside = false,
}: {
  recipe: Recipe
  portions: number
  inside?: boolean
}) {
  const { book, revision, blocked, busy, commit } = useApp()
  const nav = useNavigate()
  const [preview, open] = useState<number>()
  const [value, setValue] = useState(portions)
  const source = fromRecipe(recipe, safe(value))
  const active = activeFor(book, source)
  const diff = snapshot(source, book, active)
  const stale = active && active.fingerprint !== diff.list.fingerprint
  const modified =
    active &&
    active.fingerprint !==
      snapshot(fromRecipe(recipe, active.recipeSource!.portions), book).list.fingerprint
  const valid = whole.safeParse(value).success
  const disabled = !valid || busy || blocked || preview !== revision
  async function run(restart = false) {
    if (disabled) return
    if (restart && !confirm('Archiver la liste et repartir sans articles manuels ni coches ?')) return
    const result = generate(source, book, restart ? 'restart' : active ? 'refresh' : 'new')
    if (result.book === book || (await commit(result.book))) {
      open(undefined)
      nav('/courses/' + result.list.id)
    }
  }
  return (
    <>
      {modified && <span className="tag warm">Recette modifiée</span>}
      <button
        type="button"
        className={inside ? '' : 'primary'}
        onClick={() => {
          setValue(whole.safeParse(portions).success ? portions : recipe.servings)
          open(revision)
        }}
      >
        <ShoppingBasket />
        {inside ? 'Ajuster ou actualiser' : 'Générer ma liste de courses'}
      </button>
      {preview !== undefined && (
        <Modal title="Courses de la recette" close={() => open(undefined)}>
          <h3>{recipe.name}</h3>
          {active && (
            <div className="notice">
              Liste active pour {count(active.recipeSource!.portions, 'portion')}.{' '}
              <Link className="textlink" onClick={() => open(undefined)} to={'/courses/' + active.id}>
                Reprendre mes courses <ArrowRight />
              </Link>
            </div>
          )}
          <NumberField label="Portions à préparer" value={value} change={setValue} />
          {valid ? (
            <>
              <div className="panel stack smallgap">
                {diff.items
                  .filter((i) => !i.manual)
                  .map((i) => (
                    <div key={i.key} className="between">
                      <strong>{i.name}</strong>
                      <span>{quantity(i)}</span>
                    </div>
                  ))}
                <Price
                  cost={estimate(
                    diff.items.flatMap((i) =>
                      i.sources.map((s) => ({ cost: s.cost !== null ? new F(s.cost) : null })),
                    ),
                  )}
                />
              </div>
              {stale && (
                <>
                  <p>
                    La version précédente restera dans l’historique. Vos articles manuels seront
                    conservés.
                  </p>
                  <Differences diff={diff} />
                </>
              )}
            </>
          ) : (
            <p role="alert">Indiquez de 1 à 9 999 portions entières.</p>
          )}
          {preview !== revision && (
            <p role="alert">Le carnet a changé. Fermez puis rouvrez cet aperçu.</p>
          )}
          {blocked && <p>Attendez la synchronisation pour créer ou modifier une liste.</p>}
          <div className="row">
            <button onClick={() => open(undefined)}>Annuler</button>
            {(!active || stale) && (
              <button className="primary" disabled={disabled} onClick={() => run()}>
                {active ? 'Confirmer la mise à jour' : 'Générer ma liste'}
              </button>
            )}
            {active && (
              <button disabled={disabled} onClick={() => run(true)}>
                Archiver et recommencer
              </button>
            )}
          </div>
        </Modal>
      )}
    </>
  )
}
function Origin({ list }: { list: List }) {
  return (
    <span className="tag">
      {list.recipeSource ? 'Recette · ' + count(list.recipeSource.portions, 'portion') : 'Menu'}
      {!(list.recipeSource?.id || list.menuId) && ' · source supprimée'}
    </span>
  )
}
function ListCard({ list: l }: { list: List }) {
  const { book } = useApp(),
    items = book.items.filter((i) => i.listId === l.id),
    done = items.filter((i) => i.checked).length
  return (
    <Link to={'/courses/' + l.id} className="panel between menuCard">
      <div>
        <h3>{l.name}</h3>
        <Origin list={l} />
        <span className="meta">
          {dateText(l.created)} · {done} / {items.length} cochés
        </span>
      </div>
      <ArrowRight />
    </Link>
  )
}
export function Shopping() {
  const { book } = useApp()
  const [selected, set] = useState('')
  const m = book.menus.find((x) => x.id === selected)
  const sorted = [...book.lists].sort(recent)
  const history = sorted.filter((l) => l.archived)
  return (
    <>
      <Title title="Courses" />
      {sorted
        .filter((l) => !l.archived)
        .map((l) => (
          <ListCard key={l.id} list={l} />
        ))}
      {book.menus.some((m) => m.dishes.length) ? (
        <section className="panel stack">
          <h2>Courses d’un menu</h2>
          <label>
            Choisir un menu
            <select value={selected} onChange={(e) => set(e.target.value)}>
              <option value="">Sélectionner un menu</option>
              {[...book.menus]
                .sort(recent)
                .filter((x) => x.dishes.length)
                .map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                    {x.archived ? ' (archivé)' : ''}
                  </option>
                ))}
            </select>
          </label>
          {m && <Generate menu={m} />}
        </section>
      ) : (
        <Empty>
          <h3>Préparez vos courses</h3>
          <p>Ajoutez des recettes à un menu pour générer une liste.</p>
          <Link className="btn primary" to="/menus">
            Voir les menus
          </Link>
        </Empty>
      )}
      {!!history.length && (
        <>
          <h2>Historique</h2>
          {history.map((l) => (
            <ListCard key={l.id} list={l} />
          ))}
        </>
      )}
    </>
  )
}
function Manual({ initial, close }: { initial: Item; close: () => void }) {
  const { book, commit } = useApp()
  const [d, set] = useState(initial)
  const leave = () => {
    if (d === initial || confirm('Abandonner la saisie ?')) close()
  }
  async function submit(e: FormEvent) {
    e.preventDefault()
    const current = book.items.find((i) => i.id === d.id)
    if (current && current.rev !== initial.rev) return alert('Cet article a changé. Rouvrez sa fiche.')
    if (await commit(put(book, current ? revise({ ...d, checked: current.checked }) : d))) close()
  }
  return (
    <Modal title="Article manuel" close={leave}>
      <form className="stack" onSubmit={submit}>
        <label>
          Nom de l’article
          <input
            autoFocus
            required
            maxLength={120}
            value={d.name}
            onChange={(e) => set({ ...d, name: e.target.value })}
          />
        </label>
        <label>
          Quantité libre
          <input
            maxLength={80}
            placeholder="Ex. 2 paquets"
            value={d.text}
            onChange={(e) => set({ ...d, text: e.target.value })}
          />
        </label>
        <Choice
          label="Rayon"
          value={d.aisle}
          change={(aisle) => set({ ...d, aisle: aisle as Aisle })}
          options={aisles}
        />
        <small>Article séparé des calculs du menu.</small>
        <Save />
      </form>
    </Modal>
  )
}
function Row({ item: i, readonly, edit }: { item: Item; readonly: boolean; edit: (x: Item) => void }) {
  const { check, blocked, book, commit } = useApp()
  const [open, set] = useState(false)
  const buy = !i.manual && i.unit === 'pièce' && new F(i.qty).d !== 1n
  return (
    <div className="shopEntry">
      <div className="shopRow">
        <label className="check">
          <input
            type="checkbox"
            checked={i.checked}
            disabled={readonly}
            onChange={(e) => {
              if (e.target.matches(':focus-visible')) {
                const boxes = [...document.querySelectorAll<HTMLInputElement>('.shopRow input')]
                const pos = boxes.indexOf(e.target)
                const next = boxes[pos + 1] ?? boxes[pos - 1]
                next?.focus({ preventScroll: true })
              }
              check(i, e.target.checked)
            }}
          />
          <span className="grow">
            <strong className={i.checked ? 'line-through' : ''}>{i.name}</strong>
            {i.manual && <small> · Manuel</small>}
            {i.verify && !i.checked && <span className="warn block small">Quantité à vérifier</span>}
          </span>
          <span className="q">
            {quantity(i)}
            {buy && <small className="block">Acheter {new F(i.qty).ceil().toFraction()}</small>}
          </span>
        </label>
        {i.manual ? (
          !readonly && (
            <div className="row tight">
              <button
                className="icon"
                title="Modifier l’article"
                disabled={blocked}
                onClick={() => edit(i)}
              >
                <Pencil />
              </button>
              <button
                className="icon danger"
                title="Retirer l’article"
                disabled={blocked}
                onClick={() => confirm('Supprimer cet article manuel ?') && commit(remove(book, i))}
              >
                <Trash2 />
              </button>
            </div>
          )
        ) : (
          <button
            className="icon"
            aria-expanded={open}
            aria-label={'D’où vient cette quantité ? ' + i.name}
            onClick={() => set(!open)}
          >
            {open ? <ChevronUp /> : <ChevronDown />}
          </button>
        )}
      </div>
      {open && (
        <div className="sources">
          <strong>D’où vient cette quantité ?</strong>
          {i.sources.map((s) => (
            <p key={s.recipe}>
              {s.name} · {amount(new F(s.qty), i.unit)} ·{' '}
              {s.cost === null ? 'Prix à compléter' : money(new F(s.cost))}
            </p>
          ))}
        </div>
      )}
    </div>
  )
}
export function ListDetail({ id }: { id?: string }) {
  const { book, commit, ready, blocked, busy, undo } = useApp(),
    nav = useNavigate()
  const [manual, edit] = useState<Item>()
  useDirty(!!manual)
  const list = book.lists.find((l) => l.id === id)
  const m = book.menus.find((x) => x.id === list?.menuId)
  const recipe = book.recipes.find((x) => x.id === list?.recipeSource?.id)
  const source = m ?? (recipe && fromRecipe(recipe, list!.recipeSource!.portions))
  const replacement = source && list?.archived && activeFor(book, source)
  const lines = book.items.filter((i) => i.listId === id).sort(byName),
    done = lines.filter((i) => i.checked)
  const previous = useRef(list?.archived)
  useEffect(() => {
    if (previous.current === false && list?.archived) edit(undefined)
    previous.current = list?.archived
  }, [list])
  if (!list) return <Missing />
  const cost = estimate(
    lines.flatMap((i) => i.sources.map((s) => ({ cost: s.cost !== null ? new F(s.cost) : null }))),
  )
  function add() {
    const data = base()
    edit({
      ...data,
      key: data.id,
      kind: 'item',
      name: '',
      text: '',
      listId: list!.id,
      checked: false,
      manual: true,
      qty: '0',
      unit: 'pièce',
      aisle: 'Autres',
      sources: [],
      verify: false,
    })
  }
  return (
    <div className="shopping stack">
      <Title title={list.name} back={['/courses', 'Courses']} />
      <div>
        <Origin list={list} />
      </div>
      <div className="between listMeta">
        <div>
          <p>
            {dateText(list.created)} · {list.archived ? 'Historique' : 'Liste active'}
          </p>
          <small className="row tight">
            {ready ? (
              <>
                <CheckCheck />
                Disponible hors connexion
              </>
            ) : (
              <>
                <WifiOff />
                Hors ligne non garanti · cache incomplet
              </>
            )}
          </small>
        </div>
        <div>
          <small>Estimation à la génération</small>
          <Price cost={cost} />
        </div>
      </div>
      {list.archived ? (
        <div className="notice" role="status">
          {replacement
            ? 'Cette liste a été remplacée. Les coches tardives restent sur cette version.'
            : 'Version archivée en lecture seule.'}{' '}
          {replacement && (
            <Link className="textlink" to={'/courses/' + replacement.id}>
              Ouvrir la liste active <ArrowRight />
            </Link>
          )}
        </div>
      ) : recipe ? (
        <div className="row">
          <RecipeList recipe={recipe} portions={list.recipeSource!.portions} inside />
        </div>
      ) : m ? (
        <Generate menu={m} inside />
      ) : (
        <p>La source a été supprimée. Cette liste reste autonome.</p>
      )}
      <div className="progress stack smallgap">
        <div className="between">
          <strong aria-live="polite">
            {done.length} / {lines.length} cochés
          </strong>
          {!list.archived && (
            <div className="row tight">
              {undo && (
                <button className="plain" onClick={undo}>
                  <Undo2 />
                  Annuler
                </button>
              )}
              <button disabled={blocked} aria-label="Ajouter un article" onClick={add}>
                <Plus />
                <span>Ajouter un article</span>
              </button>
            </div>
          )}
        </div>
        <progress aria-label="Progression des courses" value={done.length} max={lines.length} />
      </div>
      {aisles.map((aisle) => {
        const rows = lines.filter((i) => !i.checked && i.aisle === aisle)
        return rows.length ? (
          <section key={aisle}>
            <h3>{aisle}</h3>
            <div className="shopGroup">
              {rows.map((i) => (
                <Row key={i.id} item={i} readonly={list.archived} edit={edit} />
              ))}
            </div>
          </section>
        ) : null
      })}
      {done.length === lines.length && <h2>Tout est coché !</h2>}
      <section>
        <h3>Déjà à la maison ou acheté</h3>
        {done.length ? (
          <div className="shopGroup done">
            {done.map((i) => (
              <Row key={i.id} item={i} readonly={list.archived} edit={edit} />
            ))}
          </div>
        ) : (
          <p>Aucun article coché.</p>
        )}
      </section>
      <div className="row">
        {!list.archived && (
          <button
            disabled={blocked || busy}
            onClick={async () => {
              if (
                confirm('Archiver cette liste ?') &&
                (await commit(put(book, revise({ ...list, archived: true }))))
              )
                nav('/courses')
            }}
          >
            <Archive />
            Archiver
          </button>
        )}
        <button
          className="danger"
          disabled={blocked || busy}
          onClick={async () => {
            if (
              confirm('Supprimer cette liste et tous ses articles ?') &&
              (await commit(remove(book, list)))
            )
              nav('/courses')
          }}
        >
          <Trash2 />
          Supprimer la liste
        </button>
      </div>
      {manual && <Manual initial={manual} close={() => edit(undefined)} />}
    </div>
  )
}
