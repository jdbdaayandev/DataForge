import { randomUUID } from 'node:crypto'
import mysql from 'mysql2/promise'
import type { ActiveExecution } from './query-execution.registry'
import type { QueryExecutionOutcome, QueryExecutionRequest } from '@shared/types/query-execution.types'
import { normalizeDatabaseValue } from '../drivers/mysql/mysql.utils'
import type { Connection } from 'mysql2/promise'
import type { ManualTransactionContext, ManualTransactionInfo, ManualTransactionFinish } from '@shared/types/manual-transaction.types'
import type { ExecutionConfigResolver } from './query-execution.manager'
import { createConnectionOptions } from '../drivers/mysql/mysql.utils'

interface Entry {
    ownerId: number
    info: ManualTransactionInfo
    connection?: Connection
    timeout: number
    busy?: boolean
}

function validate(input: unknown): ManualTransactionContext {
    if (!input || typeof input !== 'object') throw new Error('Invalid transaction context.')
    const r = input as Record<string, unknown>
    const valid = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0 && v.length <= 255 && !v.includes('\0')
    if (!valid(r.tabId) || !valid(r.connectionId)) throw new Error('Invalid tab or connection ID.')
    if (typeof r.expectedConnectedAt !== 'number' || !Number.isSafeInteger(r.expectedConnectedAt) || r.expectedConnectedAt <= 0) throw new Error('Invalid session identity.')
    if (r.databaseName !== undefined && !valid(r.databaseName)) throw new Error('Invalid database name.')
    return { tabId: r.tabId, connectionId: r.connectionId, expectedConnectedAt: r.expectedConnectedAt, databaseName: r.databaseName as string | undefined }
}

// Read-only foundation. Do not expose arbitrary SQL or enable write transactions
// until execution routing, lifecycle protection and integration tests are in place.
export class ManualTransactionManager {
    private readonly entries = new Map<string, Entry>()
    private closed = false
    constructor(private readonly resolveConfig: ExecutionConfigResolver) {}

    private key(ownerId: number, tabId: string): string {
        return JSON.stringify([ownerId, tabId])
    }

    private assertLive(key: string, entry: Entry): void {
        if (this.closed || this.entries.get(key) !== entry) throw new Error('Transaction is no longer available.')
        this.resolveConfig(entry.info.connectionId, entry.info.expectedConnectedAt)
    }

    private release(key: string, entry: Entry): void {
        if (this.entries.get(key) === entry) this.entries.delete(key)
        entry.connection?.destroy()
        entry.connection = undefined
    }

    private async control(entry: Entry, sql: string): Promise<void> {
        const connection = entry.connection
        if (!connection) throw new Error('Transaction connection unavailable.')
        const timer = setTimeout(() => connection.destroy(), entry.timeout)
        try {
            await connection.query({ sql, timeout: entry.timeout })
        } finally {
            clearTimeout(timer)
        }
    }

    async begin(ownerId: number, input: unknown): Promise<ManualTransactionInfo> {
        if (this.closed) throw new Error('Transaction manager is shutting down.')
        const context = validate(input)
        const key = this.key(ownerId, context.tabId)
        if (this.entries.has(key)) throw new Error('This tab already has a transaction.')
        if (this.entries.size >= 4) throw new Error('Transaction capacity reached.')
        const config = this.resolveConfig(context.connectionId, context.expectedConnectedAt)
        if (config.engine !== 'mysql' && config.engine !== 'mariadb') throw new Error('Unsupported database engine.')
        const entry: Entry = { ownerId, info: { ...context, transactionId: randomUUID(), startedAt: Date.now(), state: 'starting', readOnly: true }, timeout: Math.max(1000, Math.min(60000, config.queryTimeout * 1000)) }
        this.entries.set(key, entry)
        try {
            entry.connection = await mysql.createConnection({ ...createConnectionOptions(config), database: context.databaseName ?? config.database, multipleStatements: false, rowsAsArray: true, supportBigNumbers: true, bigNumberStrings: true, dateStrings: true })
            this.assertLive(key, entry)
            await this.control(entry, 'START TRANSACTION READ ONLY')
            this.assertLive(key, entry)
            entry.info.state = 'active'
            return { ...entry.info }
        } catch (error) {
            this.release(key, entry)
            throw error
        }
    }

    list(ownerId: number): ManualTransactionInfo[] {
        return [...this.entries.values()].filter(e => e.ownerId === ownerId).map(e => ({ ...e.info }))
    }

    async finish(ownerId: number, tabId: string, transactionId: string, action: 'commit' | 'rollback'): Promise<ManualTransactionFinish> {
        if (action !== 'commit' && action !== 'rollback') throw new Error('Invalid transaction action.')
        const key = this.key(ownerId, tabId)
        const entry = this.entries.get(key)
        if (!entry || entry.info.transactionId !== transactionId || entry.info.state !== 'active' || entry.busy) throw new Error('No matching active transaction.')
        entry.info.state = 'finishing'
        try {
            this.assertLive(key, entry)
            await this.control(entry, action === 'commit' ? 'COMMIT' : 'ROLLBACK')
            this.assertLive(key, entry)
            return { status: action === 'commit' ? 'committed' : 'rolled-back', message: 'Server acknowledged transaction completion.' }
        } catch {
            return { status: 'outcome-unknown', message: 'Transaction completion could not be confirmed. Connection closed.' }
        } finally {
            this.release(key, entry)
        }
    }

    // A missing or stale transaction token must never fall back to autocommit.
    route(ownerId: number, request: QueryExecutionRequest): boolean {
        const entry = request.tabId ? this.entries.get(this.key(ownerId, request.tabId)) : undefined
        if (!entry) {
            if (request.transactionId || (!request.tabId && [...this.entries.values()].some(e => e.ownerId === ownerId))) throw new Error('Transaction context is missing or stale.')
            return false
        }
        if (entry.info.transactionId !== request.transactionId || entry.info.connectionId !== request.connectionId || entry.info.expectedConnectedAt !== request.expectedConnectedAt || entry.info.databaseName !== request.databaseName || entry.info.state !== 'active' || entry.busy) throw new Error('Transaction context does not match an idle active transaction.')
        return true
    }

    async run(ownerId: number, execution: ActiveExecution): Promise<QueryExecutionOutcome> {
        const request = execution.request
        if (!this.route(ownerId, request)) throw new Error('Transaction required.')
        const key = this.key(ownerId, request.tabId!)
        const entry = this.entries.get(key)!
        // Deliberately narrow grammar: numeric literals and simple table reads.
        // No expressions, comments, functions, joins, locking clauses or SQL control.
        const identifier = '[A-Za-z_][A-Za-z0-9_]*'
        const columns = `(?:\\*|${identifier}(?:\\s*,\\s*${identifier})*)`
        const table = `${identifier}(?:\\.${identifier})?`
        const allowed = new RegExp(`^SELECT[ \t]+(?:[0-9]{1,15}(?:[ \t]+AS[ \t]+${identifier})?|${columns}[ \t]+FROM[ \t]+${table}(?:[ \t]+LIMIT[ \t]+[0-9]{1,6})?)[ \t]*;?$`, 'i')
        if (!allowed.test(request.sql.trim()) || /[^\x20-\x7e\t]/.test(request.sql.trim())) return { status: 'failed', message: 'Only simple SELECT statements are supported in read-only transaction preview.' }
        const connection = entry.connection
        if (!connection) throw new Error('Transaction connection unavailable.')
        entry.busy = true
        execution.connection = connection
        const started = Date.now()
        let timer: ReturnType<typeof setTimeout> | undefined
        try {
            this.assertLive(key, entry)
            if (execution.cancelled) return { status: 'cancelled-before-dispatch', message: 'SQL was not sent.' }
            timer = setTimeout(() => connection.destroy(), entry.timeout)
            execution.dispatched = true
            const [raw, fields] = await connection.query({ sql: request.sql.trim(), rowsAsArray: true, timeout: entry.timeout })
            this.assertLive(key, entry)
            if (execution.cancelled || !Array.isArray(raw) || !fields || fields.some(f => !f || Array.isArray(f)) || raw.some(row => !Array.isArray(row) || row.length !== fields.length || row.some(Array.isArray))) throw new Error('Transaction query cancelled or unsupported result shape.')
            return { status: 'completed', result: { columns: fields.map(f => ({ name: f.name, dataType: String(f.columnType), tableName: f.table, databaseName: f.db })), rows: (raw as unknown as unknown[][]).map(row => row.map(normalizeDatabaseValue)), rowCount: raw.length, affectedRows: 0, duration: Date.now() - started, warnings: [] } }
        } catch (error) {
            this.release(key, entry)
            return { status: execution.dispatched ? 'outcome-unknown' : 'failed', message: `${error instanceof Error ? error.message : 'Query failed.'} Transaction connection closed; refresh transaction status.` }
        } finally {
            if (timer) clearTimeout(timer)
            execution.connection = undefined
            entry.busy = false
            if (execution.cancelled) this.release(key, entry)
        }
    }

    hasConnection(connectionId: string): boolean {
        return [...this.entries.values()].some(e => e.info.connectionId === connectionId)
    }

    cancelOwner(ownerId: number): void {
        for (const [key, entry] of this.entries) if (entry.ownerId === ownerId) this.release(key, entry)
    }

    shutdown(): void {
        this.closed = true
        for (const [key, entry] of this.entries) this.release(key, entry)
    }
}
