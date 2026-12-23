import mysql from 'mysql2/promise'
import { open, rename, unlink } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { randomUUID } from 'node:crypto'
import type { SqlExportRequest, SqlExportResult } from '../../../shared/types/data-transfer.types'
import { sqlLiteral } from './sql-literal'
import { connectionManager } from '../managers/connection.manager'
import { createConnectionOptions, quoteMySQLIdentifier, qualifyTable } from '../drivers/mysql/mysql.utils'
import { validateTransferTarget } from './transfer.validator'
import { resolveTransferFile, releaseTransferFile } from './transfer-file.registry'

const MAX_ROWS = 100_000
const MAX_BYTES = 100 * 1024 * 1024

export async function exportSql(owner: number, input: SqlExportRequest): Promise<SqlExportResult> {
    if (!input || typeof input.fileToken !== 'string' || input.fileToken.length !== 36) throw new Error('Invalid export request.')
    validateTransferTarget(input.target)
    const { target, fileToken } = input
    if (target.table.schemaName !== undefined && target.table.schemaName !== target.table.databaseName) throw new Error('Unsupported schema selection.')
    const grant = resolveTransferFile(owner, fileToken, 'export', 'sql')
    const assertSession = () => connectionManager.resolveExecutionConfig(target.connectionId, target.expectedConnectedAt)
    const config = assertSession()
    const timeout = config.queryTimeout * 1000
    if (!Number.isFinite(timeout) || timeout <= 0 || timeout > 2147483647) throw new Error('Invalid query timeout.')
    const connection = await mysql.createConnection({ ...createConnectionOptions(config), database: target.table.databaseName, rowsAsArray: true, jsonStrings: true, multipleStatements: false })
    const timer = setTimeout(() => connection.destroy(), timeout)
    const temporary = join(dirname(grant.path), `.dataforge-${randomUUID()}.tmp`)
    let created = false
    try {
        assertSession()
        await connection.query('START TRANSACTION READ ONLY')
        const table = qualifyTable(target.table)
        const [metadata] = await connection.query({ sql: `SHOW FULL COLUMNS FROM ${table}`, rowsAsArray: true, timeout })
        if (!Array.isArray(metadata)) throw new Error('Unable to read table columns.')
        const selected: string[] = []
        for (const item of metadata as unknown as unknown[][]) {
            if (!Array.isArray(item) || typeof item[0] !== 'string' || typeof item[6] !== 'string') throw new Error('Invalid column metadata.')
            if (/\b(?:VIRTUAL|STORED|PERSISTENT) GENERATED\b/i.test(item[6])) continue
            if (typeof item[1] === 'string' && /^(geometry|point|linestring|polygon|multipoint|multilinestring|multipolygon|geometrycollection)\b/i.test(item[1])) throw new Error('Spatial columns are not supported by SQL export.')
            selected.push(quoteMySQLIdentifier(item[0]))
        }
        if (!selected.length) throw new Error('No writable columns found.')
        const [raw, fields] = await connection.query({ sql: `SELECT ${selected.join(', ')} FROM ${table} LIMIT ${MAX_ROWS + 1}`, rowsAsArray: true, timeout })
        assertSession()
        if (!Array.isArray(raw) || !fields?.length || raw.some(row => !Array.isArray(row) || row.length !== fields.length)) throw new Error('Unsupported export result.')
        if (raw.length > MAX_ROWS) throw new Error('SQL export exceeds the 100,000 row limit.')
        const columns = fields.map(field => field.name)
        const handle = await open(temporary, 'wx', 0o600)
        created = true
        let bytes = 0
        try {
            const write = async (text: string): Promise<void> => {
                bytes += Buffer.byteLength(text, 'utf8')
                if (bytes > MAX_BYTES) throw new Error('SQL export exceeds the 100 MiB output limit.')
                await handle.writeFile(text, 'utf8')
            }
            if (new Set(columns).size !== columns.length) throw new Error('Duplicate SQL column names.')
            const prefix = `INSERT INTO ${table} (${columns.map(quoteMySQLIdentifier).join(', ')}) VALUES `
            await write('-- DataForge SQL data export\n-- Requires an existing compatible table.\nSTART TRANSACTION;\n')
            for (let offset = 0; offset < raw.length; offset += 250) {
                assertSession()
                resolveTransferFile(owner, fileToken, 'export', 'sql')
                for (const row of raw.slice(offset, offset + 250) as unknown as unknown[][]) {
                    await write(`${prefix}(${row.map(sqlLiteral).join(', ')});\n`)
                }
            }
            await write('COMMIT;\n')
            await handle.sync()
        } finally { await handle.close() }
        assertSession()
        resolveTransferFile(owner, fileToken, 'export', 'sql')
        await rename(temporary, grant.path)
        created = false
        releaseTransferFile(owner, fileToken)
        return { status: 'completed', rows: raw.length, bytes }
    } finally {
        clearTimeout(timer)
        connection.destroy()
        if (created) await unlink(temporary).catch(() => undefined)
    }
}
