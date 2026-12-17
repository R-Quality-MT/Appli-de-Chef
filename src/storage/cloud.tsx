import { initializeApp } from 'firebase/app'
import {
  getAuth,
  connectAuthEmulator,
  browserLocalPersistence,
  browserSessionPersistence,
  setPersistence,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  onAuthStateChanged,
  signOut,
  signInAnonymously,
  type User,
} from 'firebase/auth'
import {
  initializeFirestore,
  connectFirestoreEmulator,
  doc,
  collection,
  onSnapshot,
  getDocFromCache,
  getDocsFromCache,
  persistentLocalCache,
  persistentMultipleTabManager,
  memoryLocalCache,
  runTransaction,
  updateDoc,
  terminate,
  clearIndexedDbPersistence,
  waitForPendingWrites,
  type Firestore,
} from 'firebase/firestore'
import { useEffect, useState, type ReactNode } from 'react'
import { group, validate, type Entity } from '../domain/model'
import { changes, conflict, type Store } from './store'

const app = initializeApp(__FIREBASE__!)
const auth = getAuth(app)
if (__EMULATOR__) connectAuthEmulator(auth, 'http://127.0.0.1:9199', { disableWarnings: true })
const key = 'toque-trusted-' + app.options.projectId
const bus = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(key) : null
let db: Firestore | undefined
let sessionUid = ''
let closing = false
let dirty = false
let persistence: Promise<boolean> | undefined
// Le SDK peut revenir au cache mémoire lorsque l’ouverture IndexedDB échoue.
async function hasPersistentCache() {
  try {
    if (!indexedDB.databases) return false
    const databases = await indexedDB.databases()
    return databases.some(
      (d) => d.name?.startsWith('firestore/') && d.name.includes('/' + app.options.projectId + '/'),
    )
  } catch {
    return false
  }
}
function friendly(e: unknown) {
  const code = (e as { code?: string })?.code
  if (code === 'auth/popup-blocked')
    return 'Fenêtre bloquée. Autorisez les fenêtres ou utilisez la redirection.'
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request')
    return 'Connexion annulée.'
  return 'Connexion impossible. Vérifiez votre réseau et le domaine Firebase. ' + (code ?? '')
}
async function clean() {
  if (!db) return
  await terminate(db)
  try {
    localStorage.removeItem(key)
    localStorage.removeItem('toque-last-' + sessionUid)
    await clearIndexedDbPersistence(db)
  } catch {
    sessionStorage.setItem(
      'toque-warning',
      'Cache local verrouillé. Fermez les autres onglets et effacez les données du site sur cet appareil.',
    )
  }
}
async function logout() {
  if (closing) return
  if (dirty && db) {
    if (
      !confirm(
        'Des coches sont en attente. Attendre leur synchronisation avant de quitter ? Annuler pour rester connecté.',
      )
    )
      return
    try {
      await Promise.race([
        waitForPendingWrites(db),
        new Promise((_, reject) => setTimeout(reject, 10000)),
      ])
    } catch {
      alert('Synchronisation en attente. Reconnectez-vous au réseau avant de quitter.')
      return
    }
  }
  closing = true
  bus?.postMessage('close')
  await signOut(auth)
  await clean()
  location.replace('/')
}
function cloudStore(db: Firestore, uid: string, trusted: boolean, denied: () => void): Store {
  const records = collection(db, 'users', uid, 'records')
  const owner = doc(db, 'owners', uid)
  return {
    uid,
    cloud: true,
    trusted,
    logout,
    subscribe(next, error) {
      let sequence = 0,
        live = true
      const unsub = onSnapshot(
        records,
        { includeMetadataChanges: true },
        async (snap) => {
          const seq = ++sequence
          const { hasPendingWrites: pending, fromCache: cached } = snap.metadata
          dirty = pending
          try {
            const state = snap.docs.find((d) => d.id === 'state')?.data()
            if (cached && !state) {
              if (!navigator.onLine)
                error('Carnet jamais chargé sur cet appareil. Connectez-vous pour récupérer vos listes.')
              return
            }
            const docs = snap.docs.filter((d) => d.id !== 'state')
            if (docs.length !== (state?.count ?? 0) || docs.some((d) => d.id !== d.data().id))
              throw Error()
            const book = validate(group(docs.map((x) => x.data() as Entity)))
            const feed = { book, revision: state?.rev ?? 0, pending, cached, verified: false }
            next(feed)
            if (trusted && state && (await (persistence ??= hasPersistentCache()))) {
              const [cache, access] = await Promise.all([
                getDocsFromCache(records),
                getDocFromCache(owner),
              ])
              const saved = new Map(cache.docs.map((d) => [d.id, d.data()]))
              if (
                live &&
                seq === sequence &&
                access.data()?.active === true &&
                saved.get('state')?.rev === state.rev &&
                docs.every((d) => saved.has(d.id) && saved.get(d.id)?.checked === d.data().checked)
              )
                next({ ...feed, verified: true })
            }
          } catch {
            if (live && seq === sequence)
              error(
                'Carnet incomplet ou stockage indisponible. Rechargez en ligne pour récupérer les données.',
              )
          }
        },
        (e) => {
          if (e.code === 'permission-denied') denied()
          else error('Échec de synchronisation. Rechargez le carnet en ligne.')
        },
      )
      return () => {
        live = false
        unsub()
      }
    },
    async check(id, target) {
      await updateDoc(doc(records, id), { checked: target })
    },
    async save(current, next, replace) {
      const delta = changes(current, next, replace)
      const stateRef = doc(records, 'state')
      try {
        await runTransaction(db, async (tx) => {
          const state = await tx.get(stateRef)
          if ((state.data()?.rev ?? 0) !== current.revision) throw Error(conflict)
          const guards = await Promise.all(delta.guard.map((i) => tx.get(doc(records, i.id))))
          if (guards.some((d, i) => d.data()?.checked !== delta.guard[i].checked)) throw Error(conflict)
          for (const id of delta.deletes) tx.delete(doc(records, id))
          for (const x of delta.writes) tx.set(doc(records, x.id), x)
          tx.set(stateRef, delta.state)
        })
      } catch (e) {
        if (e instanceof Error && e.message === conflict) throw e
        throw Error('Échec de synchronisation. Vérifiez votre accès et votre connexion, puis réessayez.')
      }
    },
  }
}
function connect(user: User, trusted: boolean) {
  if (!db) {
    sessionUid = user.uid
    db = initializeFirestore(app, {
      localCache: trusted
        ? persistentLocalCache({ tabManager: persistentMultipleTabManager() })
        : memoryLocalCache(),
    })
    if (__EMULATOR__) connectFirestoreEmulator(db, '127.0.0.1', 8180)
  }
  return db
}
export default function Cloud({ children }: { children: (store: Store) => ReactNode }) {
  const [user, setUser] = useState<User | null | undefined>()
  const [access, setAccess] = useState<'wait' | 'allowed' | 'denied'>('wait')
  const [store, setStore] = useState<Store>()
  const [trust, setTrust] = useState(false),
    [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(() => {
    try {
      return sessionStorage.getItem('toque-warning') ?? ''
    } catch {
      return 'Stockage indisponible. Autorisez les données du site.'
    }
  })
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    try {
      sessionStorage.removeItem('toque-warning')
    } catch {
      return
    }
    if (bus)
      bus.onmessage = () => {
        closing = true
        setStore(undefined)
        setUser(undefined)
        if (db) void terminate(db).then(() => location.replace('/'))
      }
    if (navigator.onLine && sessionStorage.getItem('redirect')) {
      sessionStorage.removeItem('redirect')
      getRedirectResult(auth).catch((e) => setMessage(friendly(e)))
    }
    return onAuthStateChanged(auth, (u) => {
      if (sessionUid && u?.uid !== sessionUid) {
        setStore(undefined)
        setUser(undefined)
        if (!closing) {
          closing = true
          void clean().then(() => location.replace('/'))
        }
        return
      }
      setUser(u)
    })
  }, [])
  useEffect(() => {
    if (!user) return
    setAccess('wait')
    let stored = null
    try {
      stored = localStorage.getItem(key)
    } catch {
      setMessage('Stockage local indisponible. Autorisez les données du site.')
      return
    }
    const trusted = stored === user.uid || stored === 'requested'
    if (trusted) localStorage.setItem(key, user.uid)
    const database = connect(user, trusted)
    function deny() {
      sessionStorage.setItem('blocked-' + sessionUid, '1')
      setAccess('denied')
      setStore(undefined)
    }
    const s = cloudStore(database, user.uid, trusted, deny)
    const timer = setTimeout(
      () => setMessage('Autorisation non disponible. Vérifiez la connexion et le stockage local.'),
      8000,
    )
    const stop = onSnapshot(
      doc(database, 'owners', user.uid),
      { includeMetadataChanges: true },
      (snap) => {
        if (
          snap.metadata.fromCache &&
          (!trusted || !snap.exists() || sessionStorage.getItem('blocked-' + user.uid))
        )
          return
        clearTimeout(timer)
        setMessage('')
        if (snap.data()?.active === true) {
          sessionStorage.removeItem('blocked-' + user.uid)
          setStore(s)
          setAccess('allowed')
        } else deny()
      },
      () => {
        clearTimeout(timer)
        deny()
      },
    )
    return () => {
      stop()
      clearTimeout(timer)
    }
  }, [user, retry])
  async function login(redirect: boolean) {
    setBusy(true)
    setMessage('')
    try {
      await setPersistence(auth, trust ? browserLocalPersistence : browserSessionPersistence)
      if (trust) localStorage.setItem(key, 'requested')
      else localStorage.removeItem(key)
      if (__EMULATOR__) await signInAnonymously(auth)
      else if (redirect) {
        sessionStorage.setItem('redirect', '1')
        await signInWithRedirect(auth, new GoogleAuthProvider())
      } else await signInWithPopup(auth, new GoogleAuthProvider())
    } catch (e) {
      setMessage(friendly(e))
    } finally {
      setBusy(false)
    }
  }
  if (store && access === 'allowed' && user?.uid === store.uid) return children(store)
  return (
    <main className="gate stack">
      <img src="/toque.svg" width="72" alt="" />
      <h1>Toque Toque</h1>
      {user === undefined ? (
        <p>Ouverture du carnet…</p>
      ) : !user ? (
        <>
          <p>Connectez-vous avec votre compte Google pour retrouver votre carnet de cuisine.</p>
          <label className="check">
            <input type="checkbox" checked={trust} onChange={(e) => setTrust(e.target.checked)} /> Cet
            appareil est personnel. Conserver ma session et mes données pour les courses hors connexion.
          </label>
          <small>
            Sur un appareil partagé, laissez cette case décochée. Le mode hors connexion ne sera pas
            garanti.
          </small>
          <button
            className="primary"
            disabled={busy}
            onClick={() => login(/Android|iPhone|iPad/.test(navigator.userAgent))}
          >
            Continuer avec Google
          </button>
          <button disabled={busy} onClick={() => login(true)}>
            Connexion par redirection
          </button>
        </>
      ) : (
        <>
          {access === 'denied' ? (
            <>
              <h2>Accès non activé</h2>
              <p>Votre UID Firebase</p>
              <code>{user.uid}</code>
              <button
                onClick={() =>
                  navigator.clipboard.writeText(user.uid).then(
                    () => setMessage('UID copié.'),
                    () => setMessage('Sélectionnez le code ci-dessus.'),
                  )
                }
              >
                Copier mon UID
              </button>
            </>
          ) : (
            <p>Vérification de l’accès…</p>
          )}
          <button onClick={() => setRetry(retry + 1)}>Réessayer</button>
          <button onClick={logout}>Déconnexion</button>
        </>
      )}
      {message && <p role="alert">{message}</p>}
    </main>
  )
}
