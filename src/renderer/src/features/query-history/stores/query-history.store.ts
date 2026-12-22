import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { QueryHistoryEntry, QueryHistorySettings } from '../types/query-history.types'

const MAX_STORAGE_CHARS = 1_000_000
const MAX_SQL_CHARS = 32_768
const DEFAULT_SETTINGS: QueryHistorySettings = {
    enabled: false,
    maxEntries: 500,
    retentionDays: 30
}

function bounded(value: number, min: number, max: number, fallback: number): number {
    return Number.isFinite(value) ? Math.min(max, Math.max(min, Math.floor(value))) : fallback
}

function prune(entries: QueryHistoryEntry[], settings: QueryHistorySettings): QueryHistoryEntry[] {
    const cutoff = Date.now() - settings.retentionDays * 86_400_000
    const kept: QueryHistoryEntry[] = []
    let size = 0
    for (const entry of entries) {
        if (entry.executedAt < cutoff || entry.sql.length > MAX_SQL_CHARS) continue
        const length = JSON.stringify(entry).length
        if (size + length > MAX_STORAGE_CHARS || kept.length >= settings.maxEntries) break
        kept.push(entry)
        size += length
    }
    return kept
}

interface QueryHistoryState {
    entries: QueryHistoryEntry[]
    settings: QueryHistorySettings
    record: (entries: QueryHistoryEntry[]) => void
    configure: (settings: Partial<QueryHistorySettings>) => void
    remove: (id: string) => void
    clear: () => void
    pruneExpired: () => void
}

export const useQueryHistoryStore = create<QueryHistoryState>()(
    persist(
        (set, get) => ({
            entries: [],
            settings: DEFAULT_SETTINGS,
            record: entries => {
                if (!get().settings.enabled) return
                set(state => ({ entries: prune([...entries, ...state.entries], state.settings) }))
            },
            configure: patch => set(state => {
                const next = { ...state.settings, ...patch }
                const settings = {
                    enabled: next.enabled === true,
                    maxEntries: bounded(next.maxEntries, 1, 2000, 500),
                    retentionDays: bounded(next.retentionDays, 1, 365, 30)
                }
                return { settings, entries: prune(state.entries, settings) }
            }),
            remove: id => set(state => ({ entries: state.entries.filter(entry => entry.id !== id) })),
            clear: () => set({ entries: [] }),
            pruneExpired: () => set(state => ({ entries: prune(state.entries, state.settings) }))
        }),
        {
            name: 'dataforge-query-history',
            version: 1,
            storage: createJSONStorage(() => localStorage),
            partialize: state => ({ entries: state.entries, settings: state.settings })
        }
    )
)
