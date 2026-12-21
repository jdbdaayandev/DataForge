import { useConnectionSessionStore } from '@/features/connections/stores/connection-session.store'
const TTL = 60_000
const MAX = 128
const cache = new Map<string, { expires: number; value: Promise<unknown> }>()
function assertSession(id: string, epoch: number) {
    const state = useConnectionSessionStore.getState()
    if (state.sessions[id]?.status !== 'connected' || state.sessions[id]?.connectedAt !== epoch || state.pendingIds.includes(id)) throw new Error('Connection changed.')
}
function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
    const hit = cache.get(key)
    if (hit && hit.expires > Date.now()) return hit.value as Promise<T>
    cache.delete(key)
    if (cache.size >= MAX) cache.delete(cache.keys().next().value!)
    const value = Promise.resolve().then(load)
    cache.set(key, { expires: Date.now()+TTL, value })
    void value.catch(() => { if (cache.get(key)?.value === value) cache.delete(key) })
    return value
}
export function loadTables(id: string, epoch: number, database: string): Promise<string[]> {
    assertSession(id, epoch)
    return cached(JSON.stringify(['tables',id,epoch,database]), async () => {
        assertSession(id, epoch)
        const response = await window.dataforge.database.metadata.tables(id, database)
        assertSession(id, epoch)
        if (!response.success) throw new Error(response.error.message)
        return response.data.map(t => t.name)
    })
}
export function loadColumns(id: string, epoch: number, database: string, table: string): Promise<{name:string;type:string}[]> {
    assertSession(id, epoch)
    return cached(JSON.stringify(['columns',id,epoch,database,table]), async () => {
        assertSession(id, epoch)
        const response = await window.dataforge.database.metadata.structure(id, {databaseName:database,tableName:table})
        assertSession(id, epoch)
        if (!response.success) throw new Error(response.error.message)
        return response.data.columns.map(c => ({name:c.name,type:c.columnType}))
    })
}
