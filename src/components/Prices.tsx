import { useEffect, useRef, useState } from 'react'
import { Sparkles, ExternalLink } from 'lucide-react'
import { byName, type Ingredient } from '../domain/model'
import { applyPrices, undoPrices, indexOffers, analyze, describe, type Result } from '../domain/prices'
import { feed, readOffers, browserModel, chooseLocally } from '../domain/provider'
import { useApp, Modal } from './ui'

const key = 'toque-releves'
function enabled() {
  try {
    return localStorage.getItem(key) === '1'
  } catch {
    return false
  }
}
export function PriceSetting() {
  const [active, set] = useState(enabled)
  return (
    <section className="panel stack smallgap">
      <h2>Comparaison des prix</h2>
      <label className="check">
        <input
          type="checkbox"
          checked={active}
          onChange={(e) => {
            try {
              localStorage.setItem(key, e.target.checked ? '1' : '0')
              set(e.target.checked)
            } catch {
              alert('Stockage local indisponible.')
            }
          }}
        />
        Autoriser les relevés et l’IA locale sur cet appareil
      </label>
      <small>
        Sur demande dans Ingrédients.{' '}
        {feed
          ? 'Un catalogue public est configuré.'
          : 'Aucun fournisseur connecté. Vous pouvez charger un fichier de relevés autorisés.'}{' '}
        Si le navigateur dispose déjà d’un modèle compatible, il peut départager des références proches.
        Aucun envoi de votre carnet.
      </small>
    </section>
  )
}

export function Prices({ edit }: { edit: (i: Ingredient) => void }) {
  const [open, set] = useState(false)
  return (
    <>
      <button onClick={() => set(true)}>
        <Sparkles />
        Actualiser les prix par IA
      </button>
      {open && (
        <Review
          close={() => set(false)}
          edit={(i) => {
            set(false)
            edit(i)
          }}
        />
      )}
    </>
  )
}
function Review({ close, edit }: { close: () => void; edit: (i: Ingredient) => void }) {
  const { book, commit, busy, blocked } = useApp()
  const active = book.ingredients.filter((i) => !i.archived).sort(byName)
  const [selected, choose] = useState(() => active.map((i) => i.id))
  const [place, zone] = useState(''),
    [file, setFile] = useState<File>()
  const [results, set] = useState<Result[]>([]),
    [checked, pick] = useState<string[]>([])
  const [running, run] = useState(false),
    [message, say] = useState('')
  const [online, connect] = useState(navigator.onLine)
  const [report, show] = useState<string[]>()
  const controller = useRef<AbortController | null>(null)
  const index = useRef<ReturnType<typeof indexOffers> | null>(null)
  const [queue, prepare] = useState<Ingredient[]>([])
  useEffect(() => {
    function status() {
      connect(navigator.onLine)
      if (!navigator.onLine) controller.current?.abort()
    }
    window.addEventListener('online', status)
    window.addEventListener('offline', status)
    return () => {
      controller.current?.abort()
      window.removeEventListener('online', status)
      window.removeEventListener('offline', status)
    }
  }, [])
  const permitted = enabled()
  const changes = results.filter((r) => r.proposal && !r.proposal.unchanged)
  const uncertain = results.filter((r) => r.reason && r.reason !== 'Introuvable')
  const log = book.ingredients.find((i) => i.lastPrice && i.rev === i.lastPrice.rev)?.lastPrice
  const toggle = (a: string[], id: string) => (a.includes(id) ? a.filter((k) => k !== id) : [...a, id])
  const automatic = (row: Result) => row.proposal && !row.proposal.warning && !row.proposal.unchanged
  function reset() {
    set([])
    prepare([])
    say('')
    pick([])
    show(undefined)
    index.current = null
  }
  async function start() {
    if (running || !online || !permitted) return
    const abort = new AbortController()
    controller.current = abort
    const items = queue.length ? queue : active.filter((i) => selected.includes(i.id))
    prepare(items)
    run(true)
    say('')
    try {
      index.current ??= indexOffers(await readOffers(file, abort.signal))
      await analyze(
        items.slice(results.length),
        index.current,
        place,
        abort.signal,
        (r) => {
          set((old) => [...old, r])
          if (automatic(r)) pick((old) => [...old, r.item.id])
        },
        browserModel() ? chooseLocally : undefined,
      )
    } catch (e) {
      say(
        e instanceof SyntaxError
          ? 'JSON illisible.'
          : e instanceof TypeError || e instanceof DOMException
            ? 'Catalogue inaccessible ou délai dépassé.'
            : (e as Error).message,
      )
    } finally {
      if (abort.signal.aborted)
        say('Analyse arrêtée. Aucune écriture. Les résultats restent consultables.')
      run(false)
    }
  }
  async function save(undo = false) {
    if (
      !confirm(
        undo
          ? 'Annuler le dernier lot pour les fiches restées identiques ?'
          : 'Avez-vous vérifié les sources et les prix sélectionnés ? Les tarifs seront enregistrés ensemble.',
      )
    )
      return
    const { next, saved, skipped } =
      undo && log
        ? undoPrices(book, log.batch)
        : applyPrices(
            book,
            changes.filter((r) => checked.includes(r.item.id)),
          )
    const ok = !saved.length || (await commit(next))
    show([
      ok
        ? saved.length + ' tarif(s) ' + (undo ? 'restauré(s)' : 'enregistré(s)')
        : 'Échec de l’écriture. Aucun tarif enregistré.',
      ...(ok ? saved : []),
      ...skipped.map((n) => n + ' · Ignoré, fiche modifiée ou donnée périmée.'),
    ])
  }
  const empty = !queue.length
  const partial = results.length < queue.length
  const quit = () => {
    if (!busy) {
      controller.current?.abort()
      close()
    }
  }
  return (
    <Modal title="Actualiser les prix par IA" close={quit}>
      {report ? (
        <div className="stack smallgap">
          <h3>Bilan</h3>
          {report.map((text, i) => (
            <p key={i}>{text}</p>
          ))}
          <button onClick={reset}>Retour aux produits</button>
        </div>
      ) : (
        <>
          {empty && (
            <>
              {log && (
                <button disabled={busy || blocked} onClick={() => save(true)}>
                  Annuler le dernier lot
                </button>
              )}
              {!feed && (
                <div className="notice">
                  Aucun fournisseur de prix connecté. Les liens ouvrent Google sur les sites des
                  enseignes. Vérifiez le prix sur la fiche du produit avant de le saisir.
                </div>
              )}
              {!permitted ? (
                <small>
                  La comparaison de relevés est désactivée. Vous pouvez l’autoriser dans Réglages.
                </small>
              ) : (
                <>
                  <small>
                    {browserModel()
                      ? 'L’IA locale intervient seulement si un modèle est déjà disponible et plusieurs références concordent.'
                      : 'IA locale indisponible. Seules les références sans ambiguïté sont comparées.'}{' '}
                    Les prix viennent exclusivement des relevés.
                  </small>
                  <label className="btn file">
                    {file ? file.name : 'Charger des relevés JSON'}
                    <input
                      type="file"
                      accept=".json,application/json"
                      onChange={(e) => setFile(e.target.files?.[0])}
                    />
                  </label>
                  <label>
                    Code postal ou magasin (facultatif)
                    <input
                      maxLength={100}
                      value={place}
                      placeholder="France entière"
                      onChange={(e) => zone(e.target.value)}
                    />
                  </label>
                  {!feed && !file ? (
                    <small>Chargez un fichier de source autorisée pour lancer l’analyse.</small>
                  ) : (
                    <button className="primary" disabled={!selected.length || !online} onClick={start}>
                      Analyser la sélection ({selected.length})
                    </button>
                  )}
                </>
              )}
              {!active.length ? (
                <p>Ajoutez d’abord un ingrédient actif.</p>
              ) : (
                <>
                  {permitted && (
                    <button
                      onClick={() =>
                        choose(selected.length === active.length ? [] : active.map((i) => i.id))
                      }
                    >
                      {selected.length === active.length ? 'Tout désélectionner' : 'Tout sélectionner'}
                    </button>
                  )}
                  {active.map((i) => (
                    <section className="panel stack tight" key={i.id}>
                      <div className="between">
                        <label className="check">
                          {permitted && (
                            <input
                              type="checkbox"
                              checked={selected.includes(i.id)}
                              onChange={() => choose(toggle(selected, i.id))}
                            />
                          )}
                          {i.name}
                        </label>
                        <button className="plain" onClick={() => edit(i)}>
                          Saisir le prix
                        </button>
                      </div>
                      <small>{describe(i.price)}</small>
                      {i.lastPrice && (
                        <small>
                          Dernier relevé ·{' '}
                          <a href={i.lastPrice.offer.source} target="_blank" rel="noreferrer">
                            {i.lastPrice.offer.retailer} · {i.lastPrice.offer.date}
                          </a>
                        </small>
                      )}
                      <div className="row">
                        {['intermarche.com', 'carrefour.fr'].map((domain, j) => (
                          <a
                            key={domain}
                            className="textlink"
                            target="_blank"
                            rel="noreferrer"
                            href={
                              'https://www.google.fr/search?q=' +
                              encodeURIComponent('site:www.' + domain + ' ' + i.name + ' ' + place)
                            }
                          >
                            {j ? 'Carrefour' : 'Intermarché'} <ExternalLink />
                          </a>
                        ))}
                      </div>
                    </section>
                  ))}
                </>
              )}
            </>
          )}
          {!online && <p className="warn">Hors connexion. Reconnectez-vous pour analyser les prix.</p>}
          {!empty && (
            <>
              <div className="stack tight" role="status">
                <strong>
                  {results.length} / {queue.length} analysés
                </strong>
                <progress style={{ width: '100%' }} value={results.length} max={queue.length} />
                <small>
                  {changes.length} changement(s) proposé(s) ·{' '}
                  {results.filter((r) => r.proposal?.unchanged).length} inchangé(s) ·{' '}
                  {results.filter((r) => r.reason === 'Introuvable').length} introuvable(s) ·{' '}
                  {uncertain.length} à vérifier
                </small>
              </div>
              {message && <p className="warn">{message}</p>}
              {running ? (
                <button onClick={() => controller.current?.abort()}>Arrêter l’analyse</button>
              ) : (
                <div className="row">
                  {partial && (
                    <button disabled={!online} onClick={start}>
                      Reprendre
                    </button>
                  )}
                  <button onClick={reset}>Changer la sélection</button>
                  {!!changes.length && (
                    <button onClick={() => pick(results.filter(automatic).map((r) => r.item.id))}>
                      Tout sélectionner hors alertes
                    </button>
                  )}
                  {!!checked.length && <button onClick={() => pick([])}>Tout décocher</button>}
                </div>
              )}
              {results.map(({ item, offer, reason, proposal: p, ai }) => (
                <section className="panel stack smallgap" key={item.id}>
                  <h3>{item.name}</h3>
                  {p && offer ? (
                    <>
                      <small>
                        {offer.product} · {offer.kind} · {describe(offer)} · {p.rate}
                      </small>
                      <small>
                        {offer.location} {offer.store} · {offer.date}
                        {ai ? ' · Choix de l’IA locale' : ''}
                      </small>
                      <a href={offer.source} target="_blank" rel="noreferrer" className="textlink">
                        {offer.retailer} <ExternalLink />
                      </a>
                      {p.unchanged ? (
                        <strong>Inchangé · {describe(item.price)}</strong>
                      ) : (
                        <>
                          {p.warning && (
                            <strong className="warn">{p.warning} · à valider individuellement</strong>
                          )}
                          <label className="check">
                            <input
                              type="checkbox"
                              disabled={running}
                              checked={checked.includes(item.id)}
                              onChange={() => pick(toggle(checked, item.id))}
                            />
                            <span>
                              {item.price ? describe(item.price) : 'Premier tarif'} → {describe(p.price)}{' '}
                              {p.delta !== undefined &&
                                ' (' +
                                  p.delta.toLocaleString('fr-FR', {
                                    maximumFractionDigits: 1,
                                    signDisplay: 'always',
                                  }) +
                                  ' %)'}
                            </span>
                          </label>
                        </>
                      )}
                    </>
                  ) : (
                    <small>{reason} · Prix conservé</small>
                  )}
                </section>
              ))}
              {!running && !!changes.length && (
                <button
                  className="primary"
                  disabled={busy || blocked || !checked.length || !online}
                  onClick={() => save()}
                >
                  Appliquer les prix sélectionnés ({checked.length})
                </button>
              )}
            </>
          )}
        </>
      )}
      <button onClick={quit} disabled={busy}>
        {report ? 'Fermer le bilan' : 'Annuler'}
      </button>
    </Modal>
  )
}
