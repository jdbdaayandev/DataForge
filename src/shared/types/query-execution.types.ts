import type { QueryResult } from './database.types'

export interface QueryExecutionRequest {
    requestId: string
    tabId?: string
    transactionId?: string
    connectionId: string
    expectedConnectedAt: number
    databaseName?: string
    sql: string
    guardianReviewed?: boolean
}

export type QueryExecutionOutcome =
    | { status: 'completed'; result: QueryResult }
    | { status: 'cancelled-before-dispatch'; message: string }
    | { status: 'failed' | 'outcome-unknown'; message: string }

export interface QueryCancellationResult {
    accepted: boolean
    message: string
}
