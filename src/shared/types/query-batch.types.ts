import type { QueryExecutionOutcome } from './query-execution.types'

export interface QueryBatchItem {
    index: number
    sql: string
    outcome: QueryExecutionOutcome | { status: 'skipped'; message: string }
}

export interface QueryBatchResult {
    items: QueryBatchItem[]
    duration: number
}
