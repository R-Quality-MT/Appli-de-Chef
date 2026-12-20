import { openDB } from 'idb'
import { all, canonical, group, validate, type Entity, type Book } from '../domain/model'
export const conflict =
  'Le carnet a changé sur un autre appareil. Rechargez les données ou enregistrez une copie.'
export type Data = { book: Book; revision: number }
export type Feed = Data & { pending: boolean; cached: boolean; verified: boolean }
export interface Store {
  cloud: boolean
  trusted: boolean
  uid?: string
  subscribe: (next: (s: Feed) => void, error: (message: string) => void) => () => void
  save: (current: Data, next: Book, replace: boolean) => Promise<void>
  check: (id: string, target: boolean) => Promise<void>
  logout?: () => Promise<void>
}
export function changes(current: Data, next: Book, replace: boolean) {
  const before = new Map(all(current.book).map((x) => [x.id, x]))
  const after = all(validate(next))
  const writes = after.filter((x) => canonical(before.get(x.id)) !== canonical(x))
  const deletes = [...before.keys()].filter((k) => !after.some((x) => x.id === k))
  if (writes.length + deletes.length > 490)
    throw Error('Plus de 490 modifications en une opération. Restauration refusée avant écriture.')
  const archived = writes.flatMap((x) => (x.kind === 'list' && x.archived ? [x.id] : []))
  const guard = current.book.items.filter(
    (i) =>
      replace ||
      archived.includes(i.listId) ||
      writes.some((w) => w.id === i.id) ||
      deletes.includes(i.id),
  )
  return {
    writes,
    deletes,
    guard,
    state: { rev: current.revision + 1, count: after.length, schema: 1, writer: 11 },
  }
}
export async function demoStore(): Promise<Store> {
  const db = await openDB('toque-toque-demo', 1, {
    upgrade(db) {
      db.createObjectStore('records')
    },
  })
  const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('toque-demo') : null
  let refresh: () => Promise<void> = async () => {}
  async function publish() {
    await refresh()
    channel?.postMessage('changed')
  }
  return {
    cloud: false,
    trusted: true,
    subscribe(next, error) {
      let alive = true
      refresh = async () => {
        try {
          const tx = db.transaction('records')
          const state = await tx.store.get('state')
          const records = (await tx.store.getAll()).filter((x) => x.kind)
          if (records.length !== (state?.count ?? 0)) throw Error('Carnet incomplet.')
          if (alive)
            next({
              book: validate(group(records)),
              revision: state?.rev ?? 0,
              pending: false,
              cached: false,
              verified: true,
            })
        } catch {
          error('Impossible de lire la démo dans IndexedDB. Vérifiez le stockage du navigateur.')
        }
      }
      if (channel) channel.onmessage = refresh
      refresh()
      return () => {
        alive = false
        channel?.close()
        db.close()
      }
    },
    async save(current, next, replace) {
      const { writes, deletes, guard, state } = changes(current, next, replace)
      const tx = db.transaction('records', 'readwrite'),
        s = tx.store
      if (((await s.get('state'))?.rev ?? 0) !== current.revision) throw Error(conflict)
      for (const i of guard) if ((await s.get(i.id))?.checked !== i.checked) throw Error(conflict)
      await Promise.all([
        tx.done,
        ...writes.map((x) => s.put(x, x.id)),
        ...deletes.map((k) => s.delete(k)),
        s.put(state, 'state'),
      ])
      await publish()
    },
    async check(key, target) {
      const tx = db.transaction('records', 'readwrite')
      const item: Entity = await tx.store.get(key)
      if (item?.kind !== 'item') throw Error('Cette ligne a été supprimée.')
      await tx.store.put({ ...item, checked: target }, key)
      await tx.done
      await publish()
    },
  }
}
