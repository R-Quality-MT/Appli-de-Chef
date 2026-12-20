import { useState } from 'react'
import { FileDown, Download } from 'lucide-react'
import type { Menu } from '../domain/model'
import type { makeCard } from '../domain/pdf'
import { Modal, useApp } from './ui'

type Result = Awaited<ReturnType<typeof makeCard>>
export function MenuPdf({ menu }: { menu: Menu }) {
  const { book } = useApp()
  const [open, setOpen] = useState(false)
  const [card, set] = useState<Result>()
  const [error, fail] = useState(false)
  const [busy, working] = useState(false)
  function close() {
    setOpen(false)
    set(undefined)
  }
  async function preview() {
    setOpen(true)
    fail(false)
    working(true)
    try {
      const { makeCard } = await import('../domain/pdf')
      const { name, description, date, dishes } = menu
      set(
        await makeCard({
          name,
          description,
          date,
          dishes: dishes.map((d) => {
            const r = book.recipes.find((x) => x.id === d.recipe)!
            return { name: r.name, category: r.category, description: d.description ?? '' }
          }),
        }),
      )
    } catch {
      fail(true)
    } finally {
      working(false)
    }
  }
  function download(result: Result) {
    const url = URL.createObjectURL(result.file)
    const link = document.createElement('a')
    link.href = url
    link.download = result.filename
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  }
  return (
    <>
      <button
        disabled={busy}
        onClick={() => {
          set(undefined)
          void preview()
        }}
      >
        <FileDown /> {busy ? 'Préparation du PDF…' : 'Télécharger le menu en PDF'}
      </button>
      {open && (
        <Modal title="Menu des invités" close={close}>
          {error ? (
            <p role="alert">
              La carte n’a pas pu être créée. Vérifiez la connexion et rechargez l’application pour
              récupérer les polices.
            </p>
          ) : busy ? (
            <p role="status">Composition de la carte…</p>
          ) : (
            card && (
              <>
                <div className="between">
                  <span>
                    A4 · {card.pages.length} page{card.pages.length > 1 ? 's' : ''}
                  </span>
                  <button className="primary" onClick={() => download(card)}>
                    <Download /> Télécharger le PDF
                  </button>
                </div>
                {card.fallback && (
                  <p className="warn">
                    Certains caractères non pris en charge ont été remplacés par « ? ». Vérifiez la
                    carte.
                  </p>
                )}
                {card.pages.map((src, i) => (
                  <img
                    key={i}
                    style={{ width: '100%', border: '1px solid var(--line)' }}
                    src={src}
                    alt={'Aperçu du menu · page ' + (i + 1)}
                  />
                ))}
              </>
            )
          )}
          <button onClick={close}>Revenir au menu</button>
        </Modal>
      )}
    </>
  )
}
