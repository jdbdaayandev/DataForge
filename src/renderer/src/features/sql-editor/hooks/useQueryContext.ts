import { useEffect, useState } from 'react'
import { useConnectionSessionStore } from '@/features/connections/stores/connection-session.store'
import { useTabsStore } from '@/features/workspace/stores/tabs.store'
import type { QueryTab } from '@/features/workspace/types/tab.types'

interface DatabaseState {
    key: string
    names: string[]
    error: string | null
}

export function useQueryContext(tab: QueryTab, active: boolean) {
    const sessions = useConnectionSessionStore(s => s.sessions)
    const pending = useConnectionSessionStore(s => s.pendingIds)
    const connections = Object.values(sessions).filter(s => s.status === 'connected' && !pending.includes(s.connectionId))
    const session = tab.connectionId ? sessions[tab.connectionId] : undefined
    const connected = !!session && session.status === 'connected' && !pending.includes(session.connectionId) && typeof session.connectedAt === 'number'
    const [revision, setRevision] = useState(0)
    const [state, setState] = useState<DatabaseState | null>(null)
    const key = JSON.stringify([tab.connectionId, session?.connectedAt, revision, connected])
    const current = state?.key === key ? state : null

    useEffect(() => {
        if (!active || !connected || !tab.connectionId) return
        const id = tab.connectionId
        const connectedAt = session?.connectedAt
        let cancelled = false
        async function load() {
            try {
                const response = await window.dataforge.database.metadata.databases(id)
                if (!response.success) throw new Error(response.error.message)
                const live = useConnectionSessionStore.getState()
                if (cancelled || live.sessions[id]?.connectedAt !== connectedAt || live.sessions[id]?.status !== 'connected' || live.pendingIds.includes(id)) return
                setState({ key, names: [...new Set(response.data.map(db => db.name))].sort((a,b) => a.localeCompare(b)), error: null })
            } catch (error) {
                if (!cancelled) setState({ key, names: [], error: error instanceof Error ? error.message : 'Unable to load databases.' })
            }
        }
        void load()
        return () => { cancelled = true }
    }, [active, connected, tab.connectionId, session?.connectedAt, key])

    function changeConnection(id: string) {
        const live = useConnectionSessionStore.getState()
        if (id && (live.sessions[id]?.status !== 'connected' || live.pendingIds.includes(id))) return
        useTabsStore.getState().setQueryContext(tab.id, id || undefined)
    }
    function changeDatabase(name: string) {
        if (!connected || !tab.connectionId || (name && !current?.names.includes(name))) return
        const live = useConnectionSessionStore.getState()
        if (live.sessions[tab.connectionId]?.connectedAt !== session?.connectedAt || live.sessions[tab.connectionId]?.status !== 'connected' || live.pendingIds.includes(tab.connectionId)) return
        useTabsStore.getState().setQueryContext(tab.id, tab.connectionId, name || undefined)
    }
    return { connections, connected, names: connected ? current?.names ?? [] : [], loading: connected && !current, error: connected ? current?.error ?? null : null, changeConnection, changeDatabase, refresh: () => setRevision(v => v + 1) }
}
