import mysql from 'mysql2/promise'
import type { ResultSetHeader } from 'mysql2/promise'
import type { ConnectionConfig, QueryResult } from '@shared/types/database.types'
import type { QueryExecutionOutcome } from '@shared/types/query-execution.types'
import { createConnectionOptions, normalizeDatabaseValue } from '../drivers/mysql/mysql.utils'
import type { ActiveExecution } from './query-execution.registry'

export async function executeMySQLQuery(
    config: ConnectionConfig,
    entry: ActiveExecution,
    assertSession: () => void,
    previewTable?: string
): Promise<QueryExecutionOutcome> {
    const started = Date.now()
    const cancelled = (): QueryExecutionOutcome => ({ status: 'cancelled-before-dispatch', message: 'SQL was not sent to the server.' })
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
        if (entry.cancelled) return cancelled()
        assertSession()
        const connection = await mysql.createConnection({
            ...createConnectionOptions(config),
            database: entry.request.databaseName ?? config.database,
            multipleStatements: false,
            rowsAsArray: true,
            supportBigNumbers: true,
            bigNumberStrings: true,
            dateStrings: true
        })
        entry.connection = connection
        if (entry.cancelled) return cancelled()
        assertSession()
        const timeout = config.queryTimeout * 1000
        timer = setTimeout(() => connection.destroy(), timeout)
        if (previewTable !== undefined) {
            await connection.query('START TRANSACTION READ ONLY')
            const [rawMetadata] = await connection.query({ sql: 'SELECT TABLE_TYPE FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?', values: [entry.request.databaseName, previewTable], rowsAsArray: true, timeout })
            const metadata: unknown = rawMetadata
            if (!Array.isArray(metadata) || metadata.length !== 1 || !Array.isArray(metadata[0]) || metadata[0][0] !== 'BASE TABLE') throw new Error('Preview requires an existing base table.')
            if (entry.cancelled) return cancelled()
            assertSession()
        }
        entry.dispatched = true
        const [raw, fields] = await connection.query({ sql: entry.request.sql, rowsAsArray: true, timeout })
        if (entry.cancelled) return { status: 'outcome-unknown', message: 'Cancellation raced with execution. Verify the server outcome.' }
        const duration = Date.now() - started
        let result: QueryResult
        if (Array.isArray(raw)) {
            if (!fields || fields.some(f => !f || Array.isArray(f)) || raw.some(row => !Array.isArray(row) || row.length !== fields.length || row.some(Array.isArray))) {
                return { status: 'outcome-unknown', message: 'Unsupported result shape. SQL may already have executed.' }
            }
            result = {
                columns: fields.map(f => ({ name: f.name, dataType: String(f.columnType), tableName: f.table, databaseName: f.db })),
                rows: (raw as unknown as unknown[][]).map(row => row.map(normalizeDatabaseValue)),
                rowCount: raw.length, affectedRows: 0, duration, warnings: []
            }
        } else {
            const header = raw as ResultSetHeader
            result = { columns: [], rows: [], rowCount: 0, affectedRows: header.affectedRows ?? 0, insertId: header.insertId ? String(header.insertId) : undefined, duration, warnings: header.warningStatus ? [`Server warning count: ${header.warningStatus}`] : [] }
        }
        return { status: 'completed', result }
    } catch (error) {
        if (!entry.dispatched && entry.cancelled) return cancelled()
        return { status: entry.dispatched ? 'outcome-unknown' : 'failed', message: error instanceof Error ? error.message : 'Execution failed.' }
    } finally {
        if (timer) clearTimeout(timer)
        entry.connection?.destroy()
        entry.connection = undefined
    }
}
