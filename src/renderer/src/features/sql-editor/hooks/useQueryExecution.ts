import { useTabsStore } from '@/features/workspace/stores/tabs.store'
import { useMetadataStore } from '@/features/explorer/stores/metadata.store'
import { useStructureStore } from '@/features/explorer/stores/structure.store'
import { useConnectionSessionStore } from '@/features/connections/stores/connection-session.store'
import { useManualTransactionStore } from '@/features/sql-editor/stores/manual-transaction.store'
import type { QueryBatchResult } from '@shared/types/query-batch.types'
import { useRef, useState } from 'react'
import { recordQueryHistory } from '@/features/query-history/services/query-history.service'
import { useQueryHistoryStore } from '@/features/query-history/stores/query-history.store'
import type { QueryExecutionOutcome, QueryExecutionRequest } from '@shared/types/query-execution.types'
import { useWorkspaceLockStore } from '@/features/workspace/stores/workspace-lock.store'

export function useQueryExecution(tabId: string) {
    const pending = useRef<string | null>(null)
    const stopping = useRef(false)
    const cancelledBeforeDispatch = useRef(false)
    const dispatched = useRef(false)
    const [mode, setMode] = useState<'query' | 'explain'>('query')
    const [running, setRunning] = useState(false)
    const [cancelling, setCancelling] = useState(false)
    const [outcome, setOutcome] = useState<QueryExecutionOutcome | null>(null)
    const [batch, setBatch] = useState<QueryBatchResult | null>(null)
    const [message, setMessage] = useState('')
    const [elapsed, setElapsed] = useState(0)
    async function execute(input: Omit<QueryExecutionRequest, 'requestId'>, isBatch: boolean, explain = false) {
        if (pending.current) return
        const tab = useTabsStore.getState().tabs.find(t => t.id === tabId)
        const schema = tab?.type === "query" ? tab.schemaReview : undefined
        const requestId = crypto.randomUUID()
        const token = useWorkspaceLockStore.getState().acquire(tabId, 'saving', 'SQL execution in progress.')
        if (!token) return
        cancelledBeforeDispatch.current = false
        dispatched.current = false
        pending.current = requestId
        setMode(explain ? 'explain' : 'query'); setRunning(true); setOutcome(null); setBatch(null); setMessage(explain ? 'Retrieving execution plan…' : 'Executing SQL…'); setElapsed(0)
        const start = performance.now()
        const executedAt = Date.now()
        const historyEnabled = useQueryHistoryStore.getState().settings.enabled
        let historyOutcome: QueryExecutionOutcome | null = null
        let historyBatch: QueryBatchResult | null = null
        try {
            const store = useManualTransactionStore.getState()
            // Initial synchronization only; do not silently clear stale transaction tokens.
            if (!store.synchronized && !store.error) await store.refresh()
            const transactionId = useManualTransactionStore.getState().prepareExecution(tabId, input, isBatch)
            if (cancelledBeforeDispatch.current) {
                historyOutcome = { status: 'cancelled-before-dispatch', message: 'Cancelled before SQL submission.' }
                setOutcome(historyOutcome)
                return
            }
            if (schema) {
                const current = useTabsStore.getState().tabs.find(t => t.id === tabId)
                const sessions = useConnectionSessionStore.getState()
                const session = sessions.sessions[input.connectionId]
                if (isBatch || explain || transactionId || current !== tab || current?.type !== 'query' || current.connectionId !== input.connectionId || current.databaseName !== input.databaseName || current.sql !== schema.sql || input.sql.trim().replace(/;$/, '').trim() !== schema.sql.trim().replace(/;$/, '').trim() || session?.status !== 'connected' || session.connectedAt !== schema.connectedAt || input.expectedConnectedAt !== schema.connectedAt || sessions.pendingIds.includes(input.connectionId)) {
                    historyOutcome = { status: 'failed', message: 'Schema execution context changed. Reopen the designer.' }
                    setOutcome(historyOutcome)
                    return
                }
            }
            dispatched.current = true
            if (explain) {
                if (transactionId) throw new Error('Explain is unavailable inside manual transactions.')
                const response = await window.dataforge.database.query.explain({ ...input, tabId, requestId })
                setOutcome(response.success ? response.data : { status: 'failed', message: response.error.message })
            } else if (isBatch) {
                const response = await window.dataforge.database.query.runBatch({ ...input, tabId, requestId, transactionId })
                if (response.success) {
                    historyBatch = response.data
                    setBatch(historyBatch)
                } else {
                    historyOutcome = { status: 'outcome-unknown', message: response.error.message }
                    setOutcome(historyOutcome)
                }
            } else {
                const response = await window.dataforge.database.query.run({ ...input, tabId, requestId, transactionId })
                historyOutcome = response.success ? response.data : { status: 'outcome-unknown', message: response.error.message }
                setOutcome(historyOutcome)
            }
        } catch (error) {
            historyOutcome = { status: dispatched.current ? 'outcome-unknown' : 'failed', message: error instanceof Error ? error.message : 'Execution response lost.' }
            setOutcome(historyOutcome)
        } finally {
            if (schema && input.databaseName && (historyOutcome?.status === 'completed' || historyOutcome?.status === 'outcome-unknown')) {
                const sessions = useConnectionSessionStore.getState()
                if (sessions.sessions[input.connectionId]?.status === 'connected' && sessions.sessions[input.connectionId]?.connectedAt === input.expectedConnectedAt && !sessions.pendingIds.includes(input.connectionId)) {
                    useStructureStore.getState().clearConnection(input.connectionId)
                    void useMetadataStore.getState().loadTables(input.connectionId, input.databaseName, true).catch(() => {})
                }
            }
            dispatched.current = false
            pending.current = null
            setElapsed(Math.round(performance.now() - start)); setRunning(false); setCancelling(false); setMessage('')
            useWorkspaceLockStore.getState().release(tabId, token)
            if (historyEnabled && !explain) recordQueryHistory({ ...input, tabId, requestId }, isBatch ? 'batch' : 'single', executedAt, Math.round(performance.now() - start), historyOutcome, historyBatch)
        }
    }
    async function cancel() {
        const id = pending.current
        if (!id || stopping.current) return
        if (!dispatched.current) {
            cancelledBeforeDispatch.current = true
            setCancelling(true)
            setMessage('Cancelling before SQL submission…')
            return
        }
        stopping.current = true; setCancelling(true)
        try {
            const response = await window.dataforge.database.query.cancel(id)
            if (pending.current === id) setMessage(response.success ? response.data.message : response.error.message)
        } catch {
            if (pending.current === id) setMessage('Cancellation request failed. Execution may still be running.')
        } finally {
            stopping.current = false
            if (pending.current === id) setCancelling(false)
        }
    }
    const run = (input: Omit<QueryExecutionRequest, 'requestId'>) => execute(input, false)
    const runBatch = (input: Omit<QueryExecutionRequest, 'requestId'>) => execute(input, true)
    const explain = (input: Omit<QueryExecutionRequest, 'requestId'>) => execute(input, false, true)
    return { mode, explain, running, cancelling, outcome, batch, message, elapsed, run, runBatch, cancel }
}
