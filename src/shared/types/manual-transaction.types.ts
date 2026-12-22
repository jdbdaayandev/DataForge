export interface ManualTransactionContext {
    tabId: string
    connectionId: string
    expectedConnectedAt: number
    databaseName?: string
}

export interface ManualTransactionInfo extends ManualTransactionContext {
    transactionId: string
    startedAt: number
    state: 'starting' | 'active' | 'finishing'
    readOnly: true
}

export type ManualTransactionFinish = {
    status: 'committed' | 'rolled-back' | 'outcome-unknown'
    message: string
}
