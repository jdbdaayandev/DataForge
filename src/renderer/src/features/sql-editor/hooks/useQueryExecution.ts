import { useRef, useState } from 'react'
import type { QueryExecutionOutcome, QueryExecutionRequest } from '@shared/types/query-execution.types'
import { useWorkspaceLockStore } from '@/features/workspace/stores/workspace-lock.store'

export function useQueryExecution(tabId: string) {
    const pending = useRef<string | null>(null)
    const stopping = useRef(false)
    const [running, setRunning] = useState(false)
    const [cancelling, setCancelling] = useState(false)
    const [outcome, setOutcome] = useState<QueryExecutionOutcome | null>(null)
    const [message, setMessage] = useState('')
    const [elapsed, setElapsed] = useState(0)
    async function run(input: Omit<QueryExecutionRequest, 'requestId'>) {
        if (pending.current) return
        const requestId = crypto.randomUUID()
        const token = useWorkspaceLockStore.getState().acquire(tabId, 'saving', 'SQL execution in progress.')
        if (!token) return
        pending.current = requestId
        setRunning(true); setOutcome(null); setMessage('Executing SQL…'); setElapsed(0)
        const start = performance.now()
        try {
            const response = await window.dataforge.database.query.run({ ...input, requestId })
            setOutcome(response.success ? response.data : { status: 'outcome-unknown', message: response.error.message })
        } catch (error) {
            setOutcome({ status: 'outcome-unknown', message: error instanceof Error ? error.message : 'Execution response lost.' })
        } finally {
            pending.current = null
            setElapsed(Math.round(performance.now() - start)); setRunning(false); setCancelling(false); setMessage('')
            useWorkspaceLockStore.getState().release(tabId, token)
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
    return { running, cancelling, outcome, message, elapsed, run, cancel }
}
