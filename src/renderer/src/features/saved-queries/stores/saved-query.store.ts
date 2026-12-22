import { create } from 'zustand'
import type { SavedQuery, SavedQueryDraft } from '../types/saved-query.types'

const KEY = 'dataforge-saved-queries-v1'
const MAX_SIZE = 750_000
function valid(x: unknown): x is SavedQuery {
    if (!x || typeof x !== 'object') return false
    const q = x as SavedQuery
    return typeof q.id === 'string' && typeof q.name === 'string' && typeof q.description === 'string' && typeof q.folder === 'string' && typeof q.sql === 'string' && (q.kind === 'query' || q.kind === 'snippet') && typeof q.favorite === 'boolean' && Number.isFinite(q.updatedAt)
}
function load(): { entries: SavedQuery[]; loadError: string } {
    try {
        const raw = localStorage.getItem(KEY)
        if (!raw) return { entries: [], loadError: '' }
        const data: unknown = JSON.parse(raw)
        if (!Array.isArray(data) || !data.every(valid) || new Set(data.map(q => q.id)).size !== data.length) throw new Error('Invalid saved queries')
        return { entries: data, loadError: '' }
    } catch { return { entries: [], loadError: 'Saved queries could not be loaded. Existing storage will not be overwritten.' } }
}
interface State {
    entries: SavedQuery[]
    loadError: string
    save: (draft: SavedQueryDraft, id?: string) => string
    remove: (id: string) => void
}
export const useSavedQueryStore = create<State>((set, get) => {
    function commit(entries: SavedQuery[]): void {
        if (get().loadError) throw new Error(get().loadError)
        const raw = JSON.stringify(entries)
        if (entries.length > 500 || raw.length > MAX_SIZE) throw new Error('Saved query storage limit reached. Remove unused scripts first.')
        localStorage.setItem(KEY, raw)
        set({ entries })
    }
    return {
        ...load(),
        save: (draft, id) => {
            const name = draft.name.trim()
            if (!name || name.length > 120 || draft.folder.length > 120 || draft.description.length > 1000 || !draft.sql.trim() || draft.sql.length > 100_000) throw new Error('Enter a name and SQL within the displayed limits.')
            if (id && !get().entries.some(q => q.id === id)) throw new Error('Script no longer exists.')
            const entry: SavedQuery = { ...draft, name, folder: draft.folder.trim(), id: id ?? crypto.randomUUID(), updatedAt: Date.now() }
            commit([entry, ...get().entries.filter(q => q.id !== entry.id)])
            return entry.id
        },
        remove: id => commit(get().entries.filter(q => q.id !== id))
    }
})
