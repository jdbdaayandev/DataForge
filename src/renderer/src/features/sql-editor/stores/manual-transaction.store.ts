import { create } from 'zustand'
import type { ManualTransactionContext, ManualTransactionInfo, ManualTransactionFinish } from '@shared/types/manual-transaction.types'
import type { QueryExecutionRequest } from '@shared/types/query-execution.types'

interface TransactionState {
    transactions: Record<string, ManualTransactionInfo>
    busy: boolean
    synchronized: boolean
    error: string | null
    refresh: () => Promise<void>
    begin: (context: ManualTransactionContext) => Promise<ManualTransactionInfo>
    finish: (tabId: string, action: 'commit' | 'rollback') => Promise<ManualTransactionFinish>
    prepareExecution: (tabId: string, input: Omit<QueryExecutionRequest, 'requestId'>, batch: boolean) => string | undefined
}

const messageOf = (error: unknown): string => error instanceof Error ? error.message : 'Transaction request failed.'

async function loadTransactions(): Promise<Record<string, ManualTransactionInfo>> {
    const response = await window.dataforge.database.manualTransaction.list()
    if (!response.success) throw new Error(response.error.message)
    return Object.fromEntries(response.data.map(info => [info.tabId, info]))
}

export const useManualTransactionStore = create<TransactionState>((set, get) => ({
    transactions: {}, busy: false, synchronized: false, error: null,
    refresh: async () => {
        if (get().busy) throw new Error('Transaction operation in progress.')
        set({ busy: true, error: null })
        try {
            set({ transactions: await loadTransactions(), synchronized: true })
        } catch (error) {
            set({ synchronized: false, error: messageOf(error) })
            throw error
        } finally { set({ busy: false }) }
    },
    begin: async context => {
        if (get().busy) throw new Error('Transaction operation in progress.')
        set({ busy: true, error: null })
        try {
            const transactions = await loadTransactions()
            set({ transactions, synchronized: true })
            if (transactions[context.tabId]) throw new Error('This tab already has a transaction.')
            const response = await window.dataforge.database.manualTransaction.begin(context)
            if (!response.success) throw new Error(response.error.message)
            set(state => ({ transactions: { ...state.transactions, [context.tabId]: response.data } }))
            return response.data
        } catch (error) {
            set({ synchronized: false, error: messageOf(error) })
            throw error
        } finally { set({ busy: false }) }
    },
    finish: async (tabId, action) => {
        if (get().busy) throw new Error('Transaction operation in progress.')
        const info = get().transactions[tabId]
        if (!info || info.state !== 'active') throw new Error('No active transaction.')
        set({ busy: true, error: null })
        try {
            const response = await window.dataforge.database.manualTransaction.finish(tabId, info.transactionId, action)
            if (!response.success) throw new Error(response.error.message)
            const transactions = await loadTransactions()
            set({ transactions, synchronized: true, error: response.data.status === 'outcome-unknown' ? response.data.message : null })
            return response.data
        } catch (error) {
            set({ synchronized: false, error: messageOf(error) })
            throw error
        } finally { set({ busy: false }) }
    },
    prepareExecution: (tabId, input, batch) => {
        const state = get()
        if (state.busy || !state.synchronized) throw new Error('Refresh transaction status before executing SQL.')
        const info = state.transactions[tabId]
        if (!info) {
            if (input.transactionId) throw new Error('Transaction no longer active.')
            return undefined
        }
        if (batch) throw new Error('Run All is unavailable inside manual transactions.')
        if (info.state !== 'active' || info.connectionId !== input.connectionId || info.expectedConnectedAt !== input.expectedConnectedAt || info.databaseName !== input.databaseName || (input.transactionId && input.transactionId !== info.transactionId)) throw new Error('Transaction context changed. Execution blocked.')
        return info.transactionId
    }
}))
