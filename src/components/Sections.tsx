import { useState, type ReactNode } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'

// Les sections restent montées à vide pour conserver le choix de repli pendant une recherche.
export function Sections<T>({
  rows,
  order,
  section,
  search,
  children,
  flat = false,
  layout = 'panel',
}: {
  rows: T[]
  order: readonly string[]
  section: (row: T) => string
  search: string
  children: (row: T) => ReactNode
  flat?: boolean
  layout?: string
}) {
  const [closed, setClosed] = useState<string[]>([])
  if (flat) return <div className="stack smallgap">{rows.map(children)}</div>
  if (!rows.length) return null
  const searching = !!search.trim()
  return (
    <div className="stack smallgap">
      <div className="between">
        <small role="status">
          {rows.length} résultat{rows.length === 1 ? '' : 's'}
        </small>
        {searching ? (
          <small>Résultats dépliés pendant la recherche</small>
        ) : (
          <div className="row tight">
            <button className="plain" type="button" onClick={() => setClosed([])}>
              Tout ouvrir
            </button>
            <button className="plain" type="button" onClick={() => setClosed([...order])}>
              Tout replier
            </button>
          </div>
        )}
      </div>
      {order.map((label) => {
        const group = rows.filter((x) => section(x) === label)
        if (!group.length) return null
        const open = searching || !closed.includes(label)
        return (
          <section key={label} className="catalog">
            <h2>
              <button
                className="section-toggle"
                type="button"
                aria-expanded={open}
                aria-disabled={searching}
                onClick={() => {
                  if (!searching)
                    setClosed(open ? [...closed, label] : closed.filter((x) => x !== label))
                }}
              >
                {open ? <ChevronDown /> : <ChevronRight />}
                {label}
                <span className="tag">{group.length}</span>
              </button>
            </h2>
            {open && <div className={layout}>{group.map(children)}</div>}
          </section>
        )
      })}
    </div>
  )
}
