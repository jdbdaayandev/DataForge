import { buildExportSelect, checkExport, reportExport, commitExport } from './export-job'
import mysql from 'mysql2/promise'
import { open, rename, unlink } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { randomUUID } from 'node:crypto'
import type { CsvExportRequest, CsvExportResult } from '../../../shared/types/data-transfer.types'
import { serializeCsv } from '../../../shared/utils/csv-transfer'
import { connectionManager } from '../managers/connection.manager'
import { createConnectionOptions, normalizeDatabaseValue, qualifyTable } from '../drivers/mysql/mysql.utils'
import { validateTransferTarget } from './transfer.validator'
import { resolveTransferFile, releaseTransferFile } from './transfer-file.registry'

const MAX_ROWS = 100_000
const MAX_BYTES = 100 * 1024 * 1024

export async function exportCsv(owner: number, input: CsvExportRequest): Promise<CsvExportResult> {
    if (!input || typeof input.fileToken !== 'string' || input.fileToken.length !== 36) throw new Error('Invalid export request.')
    validateTransferTarget(input.target)
    const { target, options, fileToken } = input
    if (!options || ![',', ';', '\t'].includes(options.delimiter) || typeof options.includeHeader !== 'boolean' || typeof options.protectFormulas !== 'boolean' || typeof options.nullToken !== 'string' || options.nullToken.length > 256 || typeof input.utf8Bom !== 'boolean') throw new Error('Invalid CSV options.')
    if (target.table.schemaName !== undefined && target.table.schemaName !== target.table.databaseName) throw new Error('Unsupported schema selection.')
    const grant = resolveTransferFile(owner, fileToken, 'export', 'csv')
    const assertSession = () => connectionManager.resolveExecutionConfig(target.connectionId, target.expectedConnectedAt)
    const config = assertSession()
    const timeout = config.queryTimeout * 1000
    if (!Number.isFinite(timeout) || timeout <= 0 || timeout > 2147483647) throw new Error('Invalid query timeout.')
    const connection = await mysql.createConnection({ ...createConnectionOptions(config), database: target.table.databaseName, rowsAsArray: true, multipleStatements: false })
    const timer = setTimeout(() => connection.destroy(), timeout)
    const temporary = join(dirname(grant.path), `.dataforge-${randomUUID()}.tmp`)
    let created = false
    try {
        assertSession()
        await connection.query('START TRANSACTION READ ONLY')
        const table = qualifyTable(target.table)
        const [metadata] = await connection.query({ sql: `SHOW FULL COLUMNS FROM ${table}`, rowsAsArray: true, timeout })
        checkExport(owner)
        const [raw, fields] = await connection.query({ sql: buildExportSelect(table, metadata, input), rowsAsArray: true, timeout })
        assertSession()
        if (!Array.isArray(raw) || !fields?.length || raw.some(row => !Array.isArray(row) || row.length !== fields.length)) throw new Error('Unsupported export result.')
        if (raw.length > MAX_ROWS) throw new Error('CSV export exceeds the 100,000 row limit.')
        const columns = fields.map(field => field.name)
        checkExport(owner)
        const handle = await open(temporary, 'wx', 0o600)
        created = true
        let bytes = 0
        try {
            const write = async (text: string): Promise<void> => {
                bytes += Buffer.byteLength(text, 'utf8')
                if (bytes > MAX_BYTES) throw new Error('CSV export exceeds the 100 MiB output limit.')
                await handle.writeFile(text, 'utf8')
            }
            if (input.utf8Bom) await write('\uFEFF')
            if (options.includeHeader) await write(serializeCsv({ columns, rows: [], options }))
            for (let offset = 0; offset < raw.length; offset += 250) {
                reportExport(owner, offset, raw.length)
                assertSession()
                resolveTransferFile(owner, fileToken, 'export', 'csv')
                const rows = (raw.slice(offset, offset + 250) as unknown as unknown[][]).map(row => row.map(normalizeDatabaseValue))
                await write(serializeCsv({ columns, rows, options: { ...options, includeHeader: false } }))
            }
            await handle.sync()
        } finally { await handle.close() }
        assertSession()
        resolveTransferFile(owner, fileToken, 'export', 'csv')
        reportExport(owner, raw.length, raw.length)
        commitExport(owner)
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
