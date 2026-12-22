import { buildQueryChangePreview } from '@shared/utils/query-change-preview.utils'
import { enforceQueryGuardian } from './query-guardian.guard'
import { buildExplainSql } from './explain-sql.validator'
import type { ManualTransactionManager } from './manual-transaction.manager'
import { parseSqlScript } from '@shared/utils/sql-script.parser'
import type { QueryBatchResult } from '@shared/types/query-batch.types'
import { executeMySQLBatch } from './mysql-batch.executor'
import type { ConnectionConfig } from '@shared/types/database.types'
import type { QueryExecutionOutcome, QueryCancellationResult } from '@shared/types/query-execution.types'
import { validateQueryExecution } from './query-execution.validator'
import { QueryExecutionRegistry } from './query-execution.registry'
import { executeMySQLQuery } from './mysql-query.executor'

// Main-process-only resolver: must validate the live session and return its
// authenticated configuration, never credentials supplied by the renderer.
export type ExecutionConfigResolver = (connectionId: string, expectedConnectedAt: number) => ConnectionConfig

export class QueryExecutionManager {
    private readonly registry = new QueryExecutionRegistry()
    private closed = false

    constructor(private readonly resolveConfig: ExecutionConfigResolver, private readonly manual?: ManualTransactionManager) {}

    async run(ownerId: number, input: unknown): Promise<QueryExecutionOutcome> {
        if (this.closed) throw new Error('Execution manager is shutting down.')
        const request = validateQueryExecution(input)
        enforceQueryGuardian(request, false)
        const config = this.resolveConfig(request.connectionId, request.expectedConnectedAt)
        if (config.engine !== 'mysql' && config.engine !== 'mariadb') throw new Error('Unsupported database engine.')
        const entry = this.registry.register(request, ownerId)
        try {
            if (this.manual?.route(ownerId, request)) return await this.manual.run(ownerId, entry)
            if (request.transactionId) throw new Error('Transaction service unavailable.')
            return await executeMySQLQuery(config, entry, () => {
                if (this.closed) throw new Error('Execution manager is shutting down.')
                this.resolveConfig(request.connectionId, request.expectedConnectedAt)
            })
        } finally {
            this.registry.release(entry)
        }
    }

    async preview(ownerId: number, input: unknown): Promise<QueryExecutionOutcome> {
        if (this.closed) throw new Error('Execution manager is shutting down.')
        const request = validateQueryExecution(input)
        if (!request.tabId || !request.databaseName) throw new Error('A query tab and database are required.')
        if (request.transactionId || this.manual?.route(ownerId, request)) throw new Error('Preview unavailable inside manual transactions.')
        const plan = buildQueryChangePreview(request.sql)
        if (plan.table.includes('.')) throw new Error('Select the target database and use an unqualified table name for preview.')
        const config = this.resolveConfig(request.connectionId, request.expectedConnectedAt)
        if (config.engine !== 'mysql' && config.engine !== 'mariadb') throw new Error('Unsupported database engine.')
        const entry = this.registry.register({ ...request, sql: plan.sampleSql }, ownerId)
        try {
            return await executeMySQLQuery(config, entry, () => {
                if (this.closed) throw new Error('Execution manager is shutting down.')
                this.resolveConfig(request.connectionId, request.expectedConnectedAt)
                if (this.manual?.route(ownerId, request)) throw new Error('Transaction context changed.')
            }, plan.table.replace(/`/g, ''))
        } finally { this.registry.release(entry) }
    }

    async explain(ownerId: number, input: unknown): Promise<QueryExecutionOutcome> {
        if (this.closed) throw new Error('Execution manager is shutting down.')
        const request = validateQueryExecution(input)
        if (!request.tabId) throw new Error('A query tab is required.')
        if (request.transactionId || this.manual?.route(ownerId, request)) {
            throw new Error('Execution plans are unavailable inside manual transactions.')
        }
        const sql = buildExplainSql(request.sql)
        const config = this.resolveConfig(request.connectionId, request.expectedConnectedAt)
        if (config.engine !== 'mysql' && config.engine !== 'mariadb') throw new Error('Unsupported database engine.')
        const entry = this.registry.register({ ...request, sql }, ownerId)
        try {
            return await executeMySQLQuery(config, entry, () => {
                if (this.closed) throw new Error('Execution manager is shutting down.')
                this.resolveConfig(request.connectionId, request.expectedConnectedAt)
                if (this.manual?.route(ownerId, request)) throw new Error('Transaction context changed.')
            })
        } finally {
            this.registry.release(entry)
        }
    }

    async runBatch(ownerId: number, input: unknown): Promise<QueryBatchResult> {
        if (this.closed) throw new Error('Execution manager is shutting down.')
        const request = validateQueryExecution(input)
        if (this.manual?.route(ownerId, request) || request.transactionId) throw new Error('Run All is not supported inside manual transactions yet.')
        enforceQueryGuardian(request, true)
        const statements = parseSqlScript(request.sql)
        if (!statements.length) throw new Error('No executable statements.')
        const config = this.resolveConfig(request.connectionId, request.expectedConnectedAt)
        if (config.engine !== 'mysql' && config.engine !== 'mariadb') throw new Error('Unsupported database engine.')
        const entry = this.registry.register(request, ownerId)
        try {
            return await executeMySQLBatch(config, entry, statements, () => {
                if (this.closed) throw new Error('Execution manager is shutting down.')
                this.resolveConfig(request.connectionId, request.expectedConnectedAt)
            })
        } finally {
            this.registry.release(entry)
        }
    }

    cancel(ownerId: number, requestId: string): QueryCancellationResult {
        const entry = typeof requestId === 'string' ? this.registry.get(requestId, ownerId) : undefined
        if (!entry) return { accepted: false, message: 'No active execution found.' }
        this.registry.cancel(entry)
        return { accepted: true, message: entry.dispatched ? 'Execution connection closed. Server outcome is not confirmed.' : 'Cancellation requested before SQL dispatch.' }
    }

    cancelOwner(ownerId: number): void {
        this.registry.cancelOwner(ownerId)
    }

    shutdown(): void {
        this.closed = true
        this.registry.cancelAll()
    }
}
