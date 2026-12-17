import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  createBrowserRouter,
  RouterProvider,
  NavLink,
  Link,
  useLocation,
  useNavigate,
  matchPath,
} from 'react-router-dom'
import {
  House,
  BookOpen,
  ShoppingBasket,
  Carrot,
  Settings,
  Utensils,
  FlaskConical,
  Plus,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Menu as MenuIcon,
  X,
  ChefHat,
  Cloud,
  CloudOff,
  CheckCheck,
} from 'lucide-react'
import { demoStore, type Store, type Feed } from './storage/store'
import { all, recent, norm, type Book, type Item } from './domain/model'
import { AppContext, useApp, count, Missing } from './components/ui'
import { Recipes, Ingredients, RecipeEditor, RecipeDetail } from './pages/recipes'
import { Menus, MenuEditor, MenuDetail, MenuCard } from './pages/menus'
import { Shopping, ListDetail } from './pages/shopping'
import { Preferences } from './pages/preferences'
import './style.css'

const Firebase = __FIREBASE__ && lazy(() => import('./storage/cloud'))
function Boot() {
  const [store, setStore] = useState<Store>()
  const [error, setError] = useState('')
  useEffect(() => {
    if (!__FIREBASE__)
      demoStore()
        .then(setStore)
        .catch(() =>
          setError('Stockage IndexedDB indisponible. Autorisez le stockage local puis rechargez.'),
        )
  }, [])
  const loading = <p className="gate">{error || 'Ouverture du carnet…'}</p>
  return Firebase ? (
    <Suspense fallback={loading}>
      <Firebase>{(s) => <Kitchen store={s} key={s.uid} />}</Firebase>
    </Suspense>
  ) : store ? (
    <Kitchen store={store} />
  ) : (
    loading
  )
}
function useShell() {
  const [shell, setShell] = useState(false),
    [waiting, setWaiting] = useState<ServiceWorker | null>(null)
  useEffect(() => {
    if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return
    async function verify() {
      const worker = navigator.serviceWorker.controller
      if (!worker) return
      const c = new MessageChannel()
      c.port1.onmessage = (e) => {
        setShell(e.data === true)
        c.port1.close()
      }
      worker.postMessage('READY', [c.port2])
    }
    navigator.serviceWorker.addEventListener('controllerchange', verify)
    navigator.serviceWorker
      .register('/sw.js', { updateViaCache: 'none' })
      .then((reg) => {
        const observe = () => {
          if (reg.waiting && navigator.serviceWorker.controller) setWaiting(reg.waiting)
        }
        observe()
        reg.addEventListener('updatefound', () =>
          reg.installing?.addEventListener('statechange', observe),
        )
        navigator.serviceWorker.ready.then(verify)
      })
      .catch(() => setShell(false))
    window.addEventListener('focus', verify)
    return () => {
      navigator.serviceWorker.removeEventListener('controllerchange', verify)
      window.removeEventListener('focus', verify)
    }
  }, [])
  return { shell, waiting }
}
function Kitchen({ store }: { store: Store }) {
  const [data, setData] = useState<Feed>(),
    [error, setError] = useState(''),
    [failure, setFailure] = useState<{ item: Item; target: boolean }>()
  const [busy, setBusy] = useState(false),
    lock = useRef(false)
  const [toast, setToast] = useState<{ message: string }>()
  const [undo, setUndo] = useState<{ item: Item; target: boolean }>()
  const { pathname } = useLocation()
  useEffect(() => {
    setToast(undefined)
    setUndo(undefined)
  }, [pathname])
  const [online, setOnline] = useState(navigator.onLine)
  const { shell, waiting } = useShell()
  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    const stop = store.subscribe((s) => {
      setData(s)
      setError('')
    }, setError)
    return () => {
      stop()
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [store])
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(undefined), 6000)
      return () => clearTimeout(t)
    }
  }, [toast])
  if (!data || error)
    return (
      <div className="gate stack">
        <p role="status">{error || 'Chargement du carnet…'}</p>
        {error && (
          <>
            <button onClick={() => location.reload()}>Réessayer</button>
            {store.logout && <button onClick={store.logout}>Déconnexion</button>}
          </>
        )}
      </div>
    )
  const { pending, cached, verified } = data
  const blocked = store.cloud && (!online || cached || pending || !!failure)
  const ready = verified && shell && store.trusted
  const status = failure
    ? 'Échec de synchronisation'
    : pending
      ? 'Modifications en attente'
      : cached || !online
        ? 'Hors connexion'
        : 'Synchronisé'
  function notify(message: string) {
    setToast({ message })
  }
  async function commit(next: Book, replace = false) {
    if (lock.current || !data) return false
    if (blocked) {
      notify('Attendez la synchronisation pour modifier votre carnet.')
      return false
    }
    lock.current = true
    setBusy(true)
    try {
      await store.save(data, next, replace)
      return true
    } catch (e) {
      alert(
        e instanceof DOMException
          ? 'Échec de l’enregistrement local. Vérifiez le stockage disponible et réessayez.'
          : e instanceof Error
            ? e.message
            : 'Échec de l’enregistrement. Réessayez.',
      )
      return false
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  async function examples() {
    if (__FIREBASE__ || store.cloud || !data) return
    const { examples } = await import('./demo/examples')
    const b = data.book
    if (b.menus.some((m) => m.name === 'Réveillon de Noël')) {
      notify('Les exemples sont déjà dans le carnet.')
      return
    }
    if (
      all(b).length &&
      !confirm(
        'Ajouter les exemples fictifs à votre carnet local ? Les ingrédients existants seront conservés.',
      )
    )
      return
    const sample = examples()
    for (const i of sample.ingredients) {
      const existing = b.ingredients.find((x) => norm(x.name) === norm(i.name))
      if (existing)
        for (const r of sample.recipes)
          for (const p of r.parts) if (p.ingredient === i.id) p.ingredient = existing.id
    }
    if (
      await commit({
        ...b,
        ingredients: [
          ...b.ingredients,
          ...sample.ingredients.filter((i) => !b.ingredients.some((x) => norm(x.name) === norm(i.name))),
        ],
        menus: [...b.menus, ...sample.menus],
        recipes: [...b.recipes, ...sample.recipes],
      })
    )
      notify('Exemples chargés dans la démo.')
  }
  function check(item: Item, target: boolean) {
    if (item.id === failure?.item.id) setFailure(undefined)
    setUndo({ item, target: !target })
    store.check(item.id, target).catch(() => {
      setFailure({ item, target })
      setUndo(undefined)
    })
  }
  return (
    <AppContext.Provider
      value={{
        ...data,
        store,
        commit,
        busy,
        blocked,
        ready,
        notify,
        check,
        examples,
        undo:
          undo && data.book.items.some((i) => i.id === undo.item.id && i.checked !== undo.target)
            ? () => {
                check(undo.item, undo.target)
                setUndo(undefined)
              }
            : undefined,
      }}
    >
      <Navigation />
      <div className="desk">
        {store.cloud ? (
          <div className="banner" role="status">
            {blocked ? <CloudOff /> : <Cloud />}
            {status}
            {pending && !online && ' · Hors connexion'}
            {blocked && ' · Édition suspendue'}
            {!store.trusted && ' · Hors ligne non garanti'}
          </div>
        ) : (
          <div className="banner">
            <FlaskConical />
            Démo sur cet appareil, sans synchronisation
          </div>
        )}
        {failure && (
          <div className="notice" role="alert">
            Écriture refusée pour {failure.item.name}.{' '}
            <button onClick={() => check(failure.item, failure.target)}>Réessayer</button>{' '}
            <button onClick={() => setFailure(undefined)}>Garder la valeur enregistrée</button>
          </div>
        )}
        {waiting && (
          <div className="notice">
            Mise à jour disponible. Enregistrez votre saisie avant de recharger.{' '}
            <button
              disabled={pending || busy || !!failure}
              onClick={() => {
                if (confirm('Recharger après la mise à jour ?')) {
                  navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), {
                    once: true,
                  })
                  waiting.postMessage('ACTIVATE')
                }
              }}
            >
              Mettre à jour
            </button>
          </div>
        )}
        <main className="page stack">
          <Pages />
        </main>
      </div>
      {toast && (
        <div role="status" className="toast">
          {toast.message}
        </div>
      )}
    </AppContext.Provider>
  )
}
function useLatest() {
  const { book, store } = useApp()
  const { pathname } = useLocation()
  const key = 'toque-last-' + (store.uid ?? 'demo')
  const lists = book.lists.filter((l) => !l.archived).sort(recent)
  const opened = lists.find((l) => pathname === '/courses/' + l.id)
  useEffect(() => {
    if (opened && store.trusted)
      try {
        localStorage.setItem(key, opened.id)
      } catch {
        /* Le classement par date reste disponible. */
      }
  }, [key, opened, store.trusted])
  let preferred = null
  if (store.trusted)
    try {
      preferred = localStorage.getItem(key)
    } catch {
      /* Stockage facultatif. */
    }
  return opened ?? lists.find((l) => l.id === preferred) ?? lists[0]
}
const links = [
  ['/', 'Accueil', House],
  ['/recettes', 'Recettes', BookOpen],
  ['/menus', 'Menus', Utensils],
  ['/courses', 'Courses', ShoppingBasket],
  ['/ingredients', 'Ingrédients', Carrot],
  ['/reglages', 'Réglages', Settings],
] as const
function Navigation() {
  const [open, setOpen] = useState(false)
  const { book } = useApp()
  const active = useLatest()
  const n = book.items.filter((i) => i.listId === active?.id && !i.checked).length
  const entries = links.map(([url, label, Icon]) => (
    <NavLink key={url} to={url} onClick={() => setOpen(false)}>
      <Icon />
      {label}
      {url === '/courses' && n > 0 && <b>{n}</b>}
    </NavLink>
  ))
  return (
    <>
      <aside>
        <Link className="brand" to="/">
          <img src="/toque.svg" alt="" />
          Toque Toque
        </Link>
        <nav aria-label="Navigation principale">
          {entries.slice(0, 4)}
          <hr />
          {entries[4]}
        </nav>
        <div className="navbottom">{entries[5]}</div>
      </aside>
      <nav className="mobile" aria-label="Navigation mobile">
        {entries.slice(0, 4)}
        <button aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? <X /> : <MenuIcon />}Plus
        </button>
        {open && <div className="more">{entries.slice(4)}</div>}
      </nav>
    </>
  )
}
function Pages() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  const routes = [
    ['/', Home],
    ['/recettes', Recipes],
    ['/recettes/nouvelle', RecipeEditor],
    ['/recettes/:id/modifier', RecipeEditor],
    ['/recettes/:id', RecipeDetail],
    ['/menus', Menus],
    ['/menus/nouveau', MenuEditor],
    ['/menus/:id/modifier', MenuEditor],
    ['/menus/:id', MenuDetail],
    ['/courses', Shopping],
    ['/courses/:id', ListDetail],
    ['/ingredients', Ingredients],
    ['/reglages', Preferences],
  ] as const
  for (const [path, Page] of routes) {
    const match = matchPath(path, pathname)
    if (match) return <Page key={pathname} id={match.params.id} />
  }
  return <Missing />
}
function Home() {
  const { book, store, examples, busy } = useApp()
  const navigate = useNavigate()
  const menus = book.menus
    .filter((m) => !m.archived)
    .sort(recent)
    .slice(0, 3)
  const active = useLatest()
  const items = book.items.filter((i) => i.listId === active?.id)
  const n = book.recipes.filter((r) => !r.archived).length
  const go = active ? '/courses/' + active.id : '/courses'
  return (
    <div className="home stack">
      <header>
        <div className="phoneBrand">
          <img src="/toque.svg" alt="" />
          Toque Toque
        </div>
        <div className="date">
          <CalendarDays />
          {new Date().toLocaleDateString('fr-FR', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          })}
        </div>
        <div className="between">
          <h1>
            Mon carnet
            <span className="flourish" aria-hidden="true" />
          </h1>
          <div className="row actions">
            <Link className="btn" to="/recettes/nouvelle">
              <Plus />
              Nouvelle recette
            </Link>
            <Link className="btn primary" to="/menus/nouveau">
              <Plus />
              Créer un menu
            </Link>
          </div>
        </div>
      </header>
      {active && (
        <Link className="btn primary resume" to={go}>
          <ShoppingBasket />
          Reprendre mes courses <ArrowRight />
        </Link>
      )}
      <section>
        <div className="between sectionTitle">
          <h2>Menus récents</h2>
          <Link className="textlink" to="/menus">
            Tous les menus <ArrowRight />
          </Link>
        </div>
        {menus.length ? (
          <div className="stack smallgap">
            {menus.map((m) => (
              <MenuCard key={m.id} menu={m} />
            ))}
          </div>
        ) : (
          <div className="welcome">
            <div>
              <h2>À vos fourneaux !</h2>
              <p>
                Composez votre premier menu pour estimer le budget du repas et préparer votre liste de
                courses.
              </p>
              {!store.cloud && n === 0 ? (
                <button className="accent" disabled={busy} onClick={examples}>
                  <ChefHat />
                  Charger les exemples
                </button>
              ) : (
                <button className="accent" onClick={() => navigate('/menus/nouveau')}>
                  <Plus />
                  Créer mon premier menu
                </button>
              )}
            </div>
            <img src="/cocotte.svg" alt="" />
          </div>
        )}
      </section>
      <div className="pair">
        <Link to={go} className="shortcut sage">
          <div>
            <h2>Mes courses</h2>
            <p>
              {active
                ? active.name +
                  ' · ' +
                  count(items.filter((i) => !i.checked).length, 'article') +
                  ' à prendre'
                : 'Aucune liste en cours'}
            </p>
            <span className="textlink">
              {active ? 'Reprendre mes courses' : 'Voir mes listes'} <ArrowRight />
            </span>
          </div>
          <img src="/panier.svg" alt="" />
        </Link>
        <Link to="/recettes" className="shortcut peach">
          <div>
            <h2>Mes recettes</h2>
            <p>{n ? count(n, 'recette') + ' dans le carnet' : 'Votre carnet est vide'}</p>
            <span className="textlink">
              Voir les recettes <ArrowRight />
            </span>
          </div>
          <img src="/livre.svg" alt="" />
        </Link>
      </div>
      {active && items.every((i) => i.checked) && (
        <p className="row">
          <CheckCheck />
          Tous les articles sont cochés.
        </p>
      )}
      <Link to="/ingredients" className="textlink homeIng">
        <Carrot />
        Gérer mes ingrédients et tarifs <ArrowUpRight />
      </Link>
    </div>
  )
}
const router = createBrowserRouter([{ path: '*', element: <Boot /> }])
createRoot(document.getElementById('root')!).render(<RouterProvider router={router} />)
