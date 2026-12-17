import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react'
import { Link, useBlocker } from 'react-router-dom'
import { ArrowDown, ArrowUp, ArrowLeft, Trash2, X, Search } from 'lucide-react'
import type { Feed, Store } from '../storage/store'
import { whole, type Book, type Item } from '../domain/model'
import type { estimate } from '../domain/math'
export type Context = Feed & {
  store: Store
  undo?: () => void
  busy: boolean
  blocked: boolean
  ready: boolean
  commit: (next: Book, replace?: boolean) => Promise<boolean>
  check: (i: Item, value: boolean) => void
  notify: (message: string) => void
  examples: () => void
}
export const AppContext = createContext<Context>(null!)
export const useApp = () => useContext(AppContext)
export const dateText = (value: string | number) =>
  value
    ? new Date(typeof value === 'string' ? value + 'T12:00' : value).toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : 'Sans date'
export const count = (n: number, s: string) => n + ' ' + s + (n > 1 ? 's' : '')
export function useDirty(dirty: boolean) {
  const bypass = useRef(false)
  useBlocker(() => dirty && !bypass.current && !confirm('Quitter sans enregistrer vos modifications ?'))
  useEffect(() => {
    function warn(e: BeforeUnloadEvent) {
      if (dirty && !bypass.current) {
        e.preventDefault()
        e.returnValue = true
      }
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  return () => {
    bypass.current = true
  }
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const prev = document.activeElement,
      el = ref.current!
    el.showModal()
    return () => {
      el.close()
      if (prev instanceof HTMLElement) prev.focus()
    }
  }, [])
  return (
    <dialog
      aria-label={title}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
    >
      <div className="stack">
        <div className="between">
          <h2>{title}</h2>
          <button className="icon" aria-label="Fermer" type="button" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function Title({
  back,
  title,
  children,
}: {
  back?: [string, string]
  title: string
  children?: ReactNode
}) {
  return (
    <>
      <title>{title + ' · Toque Toque'}</title>
      {back && (
        <Link className="textlink" to={back[0]}>
          <ArrowLeft />
          {back[1]}
        </Link>
      )}
      <header className="between">
        <h1>{title}</h1>
        {children && <div className="row">{children}</div>}
      </header>
    </>
  )
}
export function Missing() {
  return (
    <>
      <h2>Fiche introuvable</h2>
      <Link className="btn" to="/">
        Retour au carnet
      </Link>
    </>
  )
}
export function SearchBox({
  value,
  placeholder,
  change,
}: {
  value: string
  placeholder: string
  change: (s: string) => void
}) {
  return (
    <label className="search">
      <Search />
      <input
        aria-label={placeholder}
        placeholder={placeholder}
        type="search"
        value={value}
        onChange={(e) => change(e.target.value)}
      />
    </label>
  )
}
export function Choice({
  label,
  value,
  options,
  change,
}: {
  label: string
  value: string
  options: readonly string[]
  change: (v: string) => void
}) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => change(e.target.value)}>
        {options.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
    </label>
  )
}
export function NumberField({
  label,
  value,
  change,
  min = 1,
  optional = false,
}: {
  label: string
  value: number | null
  change: (n: number) => void
  min?: number
  optional?: boolean
}) {
  return (
    <label>
      {label}
      <input
        type="number"
        inputMode="numeric"
        min={min}
        max={9999}
        required={!optional}
        value={value == null || Number.isNaN(value) ? '' : value}
        onChange={(e) => change(e.target.valueAsNumber)}
      />
    </label>
  )
}
export const safe = (n: number) => (whole.safeParse(n).success ? n : 1)
export function Price({ cost, per = 1 }: { cost: ReturnType<typeof estimate>; per?: number }) {
  return (
    <div>
      <strong>{cost.text(per)}</strong>
      {cost.partial && <div className="warn small">Estimation partielle</div>}
    </div>
  )
}
export function adjustArray<T>(a: T[], i: number, patch: Partial<T>) {
  return a.map((v, j) => (j === i ? { ...v, ...patch } : v))
}
export function Order<T>({ a, i, set }: { a: T[]; i: number; set: (next: T[]) => void }) {
  function move(n: number) {
    const b = [...a]
    b.splice(i, 1)
    b.splice(i + n, 0, a[i])
    set(b)
  }
  return (
    <div className="row tight">
      <button
        type="button"
        className="icon"
        aria-label={'Monter la ligne ' + (i + 1)}
        disabled={!i}
        onClick={() => move(-1)}
      >
        <ArrowUp />
      </button>
      <button
        type="button"
        className="icon"
        aria-label={'Descendre la ligne ' + (i + 1)}
        disabled={i === a.length - 1}
        onClick={() => move(1)}
      >
        <ArrowDown />
      </button>
      <button
        className="icon danger"
        type="button"
        aria-label={'Retirer la ligne ' + (i + 1)}
        onClick={() => {
          if (confirm('Retirer cette ligne ?')) set(a.filter((_, j) => i !== j))
        }}
      >
        <Trash2 />
      </button>
    </div>
  )
}
export function Save({ label = 'Enregistrer' }: { label?: string }) {
  const { busy, blocked } = useApp()
  return (
    <>
      {blocked && (
        <p role="status" className="warn">
          L’enregistrement sera disponible dès la synchronisation du carnet.
        </p>
      )}
      <button type="submit" className="primary" disabled={busy || blocked}>
        {busy ? 'Enregistrement…' : label}
      </button>
    </>
  )
}
export function Empty({ children }: { children: ReactNode }) {
  return <section className="panel stack empty">{children}</section>
}
