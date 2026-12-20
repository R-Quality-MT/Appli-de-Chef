import { PriceSetting } from '../components/Prices'
import { useState, type ChangeEvent } from 'react'
import { Download, Upload, Trash2, LogOut, ChefHat } from 'lucide-react'
import { all, canonical, empty, parseBackup, serialize, restored, type Book } from '../domain/model'
import { useApp, Modal, Title } from '../components/ui'
function stats(b: Book) {
  return (
    b.ingredients.length +
    ' ingrédient(s), ' +
    b.recipes.length +
    ' recette(s), ' +
    b.menus.length +
    ' menu(s), ' +
    b.lists.length +
    ' liste(s), ' +
    b.items.length +
    ' article(s) dont ' +
    b.items.filter((i) => i.manual).length +
    ' manuel(s) et ' +
    b.items.filter((i) => i.checked).length +
    ' coché(s).'
  )
}
export function Preferences() {
  const { book, store, blocked, busy, commit, examples, notify, ready } = useApp()
  const [backup, set] = useState<Book>(),
    [exported, mark] = useState(''),
    [error, fail] = useState('')
  function download() {
    const url = URL.createObjectURL(
      new Blob([serialize(book)], { type: 'application/json;charset=utf-8' }),
    )
    const a = document.createElement('a')
    a.href = url
    a.download = 'toque-toque-' + new Date().toISOString().replaceAll(':', '-') + '.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 30000)
    mark(canonical(book))
    notify('Téléchargement de la sauvegarde lancé.')
  }
  async function file(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    e.target.value = ''
    fail('')
    if (!f) return
    try {
      if (f.size > 2000000) throw Error('Fichier trop volumineux.')
      set(parseBackup(await f.text()))
    } catch (err) {
      fail(err instanceof SyntaxError ? 'JSON illisible ou corrompu.' : (err as Error).message)
    }
  }
  const mustExport = all(book).length > 0 && exported !== canonical(book)
  const exp = (
    <button onClick={download}>
      <Download />
      Exporter le carnet
    </button>
  )
  return (
    <>
      <Title title="Réglages" />
      <section className="panel stack">
        <h2>{store.cloud ? 'Compte Firebase' : 'Démo locale'}</h2>
        {store.cloud ? (
          <>
            <p>UID · {store.uid}</p>
            <p>
              {store.trusted ? 'Appareil personnel' : 'Session temporaire'} ·{' '}
              {ready ? 'Disponible hors connexion' : 'Hors connexion non garanti'}
            </p>
            <small>
              Une révocation distante prend effet à la reconnexion. Déconnectez-vous avant de prêter
              votre appareil.
            </small>
            <div>
              <button onClick={store.logout}>
                <LogOut />
                Déconnexion
              </button>
            </div>
          </>
        ) : (
          <>
            <p>Démo sur cet appareil, sans synchronisation. Les données restent dans ce navigateur.</p>
            <div className="row">
              <button disabled={busy} onClick={examples}>
                <ChefHat />
                Charger les exemples
              </button>
              <button
                className="danger"
                disabled={busy}
                onClick={async () => {
                  if (
                    confirm('Effacer toutes les données de la démo locale ?') &&
                    (await commit(empty(), true))
                  )
                    notify('Démo réinitialisée.')
                }}
              >
                <Trash2 />
                Réinitialiser la démo
              </button>
            </div>
          </>
        )}
      </section>
      <section className="panel stack">
        <h2>Sauvegarde et restauration</h2>
        <p>{stats(book)}</p>
        <p>
          Le fichier JSON contient le carnet complet, les listes archivées et les coches. Conservez-le en
          lieu sûr.
        </p>
        <div className="row">
          {exp}
          <label className="btn file">
            <Upload />
            Importer un JSON
            <input
              type="file"
              accept=".json,application/json"
              disabled={blocked || busy}
              onChange={file}
            />
          </label>
        </div>
        {error && (
          <p role="alert" className="warn">
            {error}
          </p>
        )}
      </section>
      {backup && (
        <Modal title="Restaurer le carnet" close={() => set(undefined)}>
          <p>{stats(backup)}</p>
          <strong>
            Cette opération remplace tout le carnet {store.cloud ? 'du compte connecté' : 'de démo'}.
          </strong>
          {mustExport ? (
            <>
              <p>Exportez d’abord le carnet actuel.</p>
              {exp}
            </>
          ) : (
            <p>Vérifiez que votre sauvegarde est en lieu sûr avant de confirmer.</p>
          )}
          <div className="row">
            <button onClick={() => set(undefined)}>Annuler</button>
            <button
              className="primary"
              disabled={blocked || busy || mustExport}
              onClick={async () => {
                if (backup && (await commit(restored(backup), true))) {
                  set(undefined)
                  notify('Carnet restauré.')
                }
              }}
            >
              Confirmer le remplacement
            </button>
          </div>
        </Modal>
      )}
      <PriceSetting />
      <p className="meta">Toque Toque · Version 1.1.0</p>
    </>
  )
}
