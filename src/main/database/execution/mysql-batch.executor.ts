import mysql from 'mysql2/promise'
import type { ResultSetHeader } from 'mysql2/promise'
import type { ConnectionConfig, QueryResult } from '@shared/types/database.types'
import type { QueryExecutionOutcome } from '@shared/types/query-execution.types'
import type { QueryBatchResult, QueryBatchItem } from '@shared/types/query-batch.types'
import type { SqlStatement } from '@shared/utils/sql-script.parser'
import { createConnectionOptions, normalizeDatabaseValue } from '../drivers/mysql/mysql.utils'
import type { ActiveExecution } from './query-execution.registry'

export async function executeMySQLBatch(
    config: ConnectionConfig,
    entry: ActiveExecution,
    statements: SqlStatement[],
    assertSession: () => void
): Promise<QueryBatchResult> {
    const started = Date.now()
    const items: QueryBatchItem[] = []
    let stopped = false
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
        if (entry.cancelled) throw new Error('Cancelled before dispatch.')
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
        for (const statement of statements) {
            if (stopped || entry.cancelled) break
            let outcome: QueryExecutionOutcome
            let dispatched = false
            const statementStarted = Date.now()
            try {
                assertSession()
                const timeout = config.queryTimeout * 1000
                timer = setTimeout(() => connection.destroy(), timeout)
                dispatched = true
                entry.dispatched = true
                const [raw, fields] = await connection.query({ sql: statement.sql, rowsAsArray: true, timeout })
                const duration = Date.now() - statementStarted
                let result: QueryResult
                if (Array.isArray(raw)) {
                    if (!fields || fields.some(f => !f || Array.isArray(f)) || raw.some(row => !Array.isArray(row) || row.length !== fields.length || row.some(Array.isArray))) {
                        throw new Error('Unsupported result shape. SQL may already have executed.')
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
                outcome = { status: 'completed', result }
            } catch (error) {
                outcome = { status: dispatched ? 'outcome-unknown' : 'failed', message: error instanceof Error ? error.message : 'Execution failed.' }
                stopped = true
            } finally {
                if (timer) clearTimeout(timer)
                timer = undefined
            }
            items.push({ index: statement.index, sql: statement.sql, outcome })
        }
    } catch (error) {
        const first = statements[0]
        if (first && items.length === 0) items.push({ index: first.index, sql: first.sql, outcome: { status: entry.cancelled ? 'cancelled-before-dispatch' : 'failed', message: error instanceof Error ? error.message : 'Connection failed.' } })
    } finally {
        if (timer) clearTimeout(timer)
        entry.connection?.destroy()
        entry.connection = undefined
    }
    for (const statement of statements.slice(items.length)) {
        items.push({ index: statement.index, sql: statement.sql, outcome: { status: 'skipped', message: 'Batch stopped before dispatch.' } })
    }
    return { items, duration: Date.now() - started }
}
