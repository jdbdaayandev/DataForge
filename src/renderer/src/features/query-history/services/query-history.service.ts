import type { QueryExecutionOutcome, QueryExecutionRequest } from '@shared/types/query-execution.types'
import type { QueryBatchResult } from '@shared/types/query-batch.types'
import type { QueryHistoryEntry } from '../types/query-history.types'
import { useQueryHistoryStore } from '../stores/query-history.store'

type Outcome = QueryExecutionOutcome | { status: 'skipped'; message: string }

export function recordQueryHistory(
    request: QueryExecutionRequest,
    mode: 'single' | 'batch',
    executedAt: number,
    duration: number,
    outcome: QueryExecutionOutcome | null,
    batch: QueryBatchResult | null
): void {
    // History must never change the execution result or prevent lock release.
    try {
        if (!useQueryHistoryStore.getState().settings.enabled) return
        function entry(sql: string, result: Outcome, index?: number): QueryHistoryEntry {
            return {
                id: `${request.requestId}:${index ?? 'request'}`,
                requestId: request.requestId,
                connectionId: request.connectionId,
                databaseName: request.databaseName,
                sql,
                executedAt,
                duration: result.status === 'completed' ? result.result.duration : duration,
                mode,
                statementIndex: index,
                status: result.status,
                ...(result.status === 'completed' ? {
                    rowCount: result.result.rowCount,
                    affectedRows: result.result.affectedRows
                } : { error: result.message.slice(0, 2048) })
            }
        }
        const entries = batch
            ? batch.items.map(item => entry(item.sql, item.outcome, item.index))
            : outcome ? [entry(request.sql, outcome)] : []
        if (entries.length) useQueryHistoryStore.getState().record(entries)
    } catch (error) {
        console.warn('Query history could not be persisted.', error instanceof Error ? error.name : 'Unknown error')
    }
}
