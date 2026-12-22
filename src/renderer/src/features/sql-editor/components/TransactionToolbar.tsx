import { useTabsStore } from '@/features/workspace/stores/tabs.store'
import { useConnectionSessionStore } from '@/features/connections/stores/connection-session.store'
import { useEffect } from 'react'
import { Database, Check, Undo2, RefreshCw } from 'lucide-react'
import { useManualTransactionStore } from '../stores/manual-transaction.store'

interface Props {
    beginBlocked?: boolean
    tabId: string
    active: boolean
    running: boolean
}

export default function TransactionToolbar({ tabId, active, running, beginBlocked = false }: Props): React.JSX.Element {
    const transaction = useManualTransactionStore(s => s.transactions[tabId])
    const busy = useManualTransactionStore(s => s.busy)
    const synchronized = useManualTransactionStore(s => s.synchronized)
    const error = useManualTransactionStore(s => s.error)
    const refresh = useManualTransactionStore(s => s.refresh)
    const finish = useManualTransactionStore(s => s.finish)

    useEffect(() => {
        const state = useManualTransactionStore.getState()
        if (active && !state.synchronized && !state.busy && !state.error) {
            void refresh().catch(() => {})
        }
    }, [active, refresh])

    async function complete(action: 'commit' | 'rollback'): Promise<void> {
        const state = useManualTransactionStore.getState()
        if (!active || running || state.busy || !state.synchronized || state.transactions[tabId]?.state !== 'active') return
        if (!window.confirm(`${action === 'commit' ? 'Commit' : 'Rollback'} this read-only transaction?`)) return
        try {
            const result = await finish(tabId, action)
            if (result.status === 'outcome-unknown') window.alert(result.message)
        } catch (err) {
            window.alert(err instanceof Error ? err.message : 'Transaction operation failed.')
        }
    }

    const tab = useTabsStore(s => s.tabs.find(t => t.id === tabId))
    const connectionId = tab?.type === 'query' ? tab.connectionId : undefined
    const session = useConnectionSessionStore(s => connectionId ? s.sessions[connectionId] : undefined)
    const pending = useConnectionSessionStore(s => !!connectionId && s.pendingIds.includes(connectionId))
    const canBegin = !beginBlocked && active && !running && !busy && synchronized && !transaction && !pending && session?.status === 'connected' && !!session.connectedAt && tab?.type === 'query' && !!tab.databaseName

    async function begin(): Promise<void> {
        if (!canBegin || !window.confirm('Start a read-only transaction? Finish it before closing this tab or disconnecting.')) return
        const workspace = useTabsStore.getState()
        const live = workspace.tabs.find(t => t.id === tabId)
        if (workspace.activeTabId !== tabId || live?.type !== 'query' || !live.connectionId || !live.databaseName) return
        const sessions = useConnectionSessionStore.getState()
        const current = sessions.sessions[live.connectionId]
        if (current?.status !== 'connected' || !current.connectedAt || sessions.pendingIds.includes(live.connectionId)) return
        try {
            await useManualTransactionStore.getState().begin({ tabId, connectionId: live.connectionId, databaseName: live.databaseName, expectedConnectedAt: current.connectedAt })
        } catch (err) { window.alert(err instanceof Error ? err.message : 'Unable to start transaction.') }
    }

    const canFinish = active && !running && !busy && synchronized && transaction?.state === 'active'
    const buttonClass = 'no-drag flex h-7 items-center gap-1 rounded px-2 text-xs enabled:hover:bg-secondary disabled:opacity-40 disabled:cursor-not-allowed'
    return (
        <div className="no-drag flex shrink-0 flex-wrap items-center gap-1 border-b border-border bg-surface px-2 py-1">
            <button type="button" disabled={!canBegin} onClick={() => void begin()} title="Start read-only transaction" className={buttonClass}><Database size={14}/>Begin</button>
            <button type="button" disabled={!canFinish} onClick={() => void complete('commit')} className={buttonClass}><Check size={14} className="text-success"/>Commit</button>
            <button type="button" disabled={!canFinish} onClick={() => void complete('rollback')} className={buttonClass}><Undo2 size={14} className="text-danger"/>Rollback</button>
            <button type="button" aria-label="Refresh transaction status" title="Refresh transaction status" disabled={!active || busy || running} onClick={() => void refresh().catch(() => {})} className={buttonClass}><RefreshCw size={14}/></button>
            <span role="status" className={`ml-auto text-xs ${transaction || !synchronized ? 'text-warning' : 'text-muted'}`}>
                {busy ? 'Synchronizing…' : !synchronized ? 'Transaction status unverified' : transaction ? `Read-only transaction · ${transaction.state}` : 'No active transaction'}
            </span>
            {error && <div role="alert" className="w-full break-words text-xs text-danger">{error}</div>}
        </div>
    )
}
