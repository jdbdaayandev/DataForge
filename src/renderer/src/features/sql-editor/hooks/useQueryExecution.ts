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
    const [mode, setMode] = useState<'query' | 'explain'>('query')
    const [running, setRunning] = useState(false)
    const [cancelling, setCancelling] = useState(false)
    const [outcome, setOutcome] = useState<QueryExecutionOutcome | null>(null)
    const [batch, setBatch] = useState<QueryBatchResult | null>(null)
    const [message, setMessage] = useState('')
    const [elapsed, setElapsed] = useState(0)
    async function execute(input: Omit<QueryExecutionRequest, 'requestId'>, isBatch: boolean, explain = false) {
        if (pending.current) return
        const requestId = crypto.randomUUID()
        const token = useWorkspaceLockStore.getState().acquire(tabId, 'saving', 'SQL execution in progress.')
        if (!token) return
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
            historyOutcome = { status: 'outcome-unknown', message: error instanceof Error ? error.message : 'Execution response lost.' }
            setOutcome(historyOutcome)
        } finally {
            pending.current = null
            setElapsed(Math.round(performance.now() - start)); setRunning(false); setCancelling(false); setMessage('')
            useWorkspaceLockStore.getState().release(tabId, token)
            if (historyEnabled && !explain) recordQueryHistory({ ...input, tabId, requestId }, isBatch ? 'batch' : 'single', executedAt, Math.round(performance.now() - start), historyOutcome, historyBatch)
        }
    }
    async function cancel() {
        const id = pending.current
        if (!id || stopping.current) return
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
