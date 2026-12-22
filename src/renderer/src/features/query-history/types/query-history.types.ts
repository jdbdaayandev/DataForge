export type QueryHistoryStatus =
    | 'completed'
    | 'failed'
    | 'cancelled-before-dispatch'
    | 'outcome-unknown'
    | 'skipped'

export interface QueryHistoryEntry {
    id: string
    requestId: string
    connectionId: string
    databaseName?: string
    sql: string
    executedAt: number
    duration: number
    mode: 'single' | 'batch'
    statementIndex?: number
    status: QueryHistoryStatus
    rowCount?: number
    affectedRows?: number
    error?: string
}

export interface QueryHistorySettings {
    enabled: boolean
    maxEntries: number
    retentionDays: number
}
