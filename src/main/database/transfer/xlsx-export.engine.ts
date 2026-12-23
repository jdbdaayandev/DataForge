import { buildExportSelect, checkExport, reportExport, commitExport } from './export-job'
import mysql from 'mysql2/promise'
import { Workbook } from 'exceljs'
import { open, rename, unlink } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { randomUUID } from 'node:crypto'
import type { XlsxExportRequest, XlsxExportResult } from '../../../shared/types/data-transfer.types'
import { connectionManager } from '../managers/connection.manager'
import { createConnectionOptions, qualifyTable } from '../drivers/mysql/mysql.utils'
import { validateTransferTarget } from './transfer.validator'
import { resolveTransferFile, releaseTransferFile } from './transfer-file.registry'
import { xlsxCell } from './xlsx-cell'

const MAX_ROWS = 100_000
const MAX_BYTES = 100 * 1024 * 1024
const MAX_CELLS = 2_000_000

export async function exportXlsx(owner: number, input: XlsxExportRequest): Promise<XlsxExportResult> {
    if (!input || typeof input.fileToken !== 'string' || input.fileToken.length !== 36 || typeof input.includeHeader !== 'boolean') throw new Error('Invalid Excel export request.')
    validateTransferTarget(input.target)
    const { target, fileToken } = input
    if (target.table.schemaName !== undefined && target.table.schemaName !== target.table.databaseName) throw new Error('Unsupported schema selection.')
    const grant = resolveTransferFile(owner, fileToken, 'export', 'xlsx')
    const assertSession = () => connectionManager.resolveExecutionConfig(target.connectionId, target.expectedConnectedAt)
    const config = assertSession()
    const timeout = config.queryTimeout * 1000
    if (!Number.isFinite(timeout) || timeout <= 0 || timeout > 2147483647) throw new Error('Invalid query timeout.')
    const connection = await mysql.createConnection({ ...createConnectionOptions(config), database: target.table.databaseName, rowsAsArray: true, jsonStrings: true, multipleStatements: false })
    const timer = setTimeout(() => connection.destroy(), timeout)
    const temporary = join(dirname(grant.path), `.dataforge-${randomUUID()}.tmp`)
    let created = false
    const assertLive = () => { assertSession(); resolveTransferFile(owner, fileToken, 'export', 'xlsx') }
    try {
        assertLive()
        await connection.query('START TRANSACTION READ ONLY')
        const table = qualifyTable(target.table)
        const [metadata] = await connection.query({ sql: `SHOW FULL COLUMNS FROM ${table}`, rowsAsArray: true, timeout })
        checkExport(owner)
        const [raw, fields] = await connection.query({ sql: buildExportSelect(table, metadata, input), rowsAsArray: true, timeout })
        assertLive()
        if (!Array.isArray(raw) || !fields?.length || raw.some(row => !Array.isArray(row) || row.length !== fields.length)) throw new Error('Unsupported export result.')
        if (raw.length > MAX_ROWS || fields.length > 16384 || (raw.length + 1) * fields.length > MAX_CELLS) throw new Error('Excel export exceeds the row or cell limit.')
        const workbook = new Workbook()
        const sheet = workbook.addWorksheet('Data')
        let textBytes = 0
        const convert = (value: unknown) => {
            const cell = xlsxCell(value)
            textBytes += typeof cell === 'string' ? Buffer.byteLength(cell, 'utf8') : 16
            if (textBytes > MAX_BYTES) throw new Error('Excel export exceeds the 100 MiB input limit.')
            return cell
        }
        if (input.includeHeader) {
            const header = sheet.addRow(fields.map(field => convert(field.name)))
            header.font = { bold: true }
            sheet.views = [{ state: 'frozen', ySplit: 1 }]
        }
        for (let offset = 0; offset < raw.length; offset += 250) {
                reportExport(owner, offset, raw.length)
            assertLive()
            for (const row of raw.slice(offset, offset + 250) as unknown as unknown[][]) sheet.addRow(row.map(convert))
            await new Promise<void>(resolve => setImmediate(resolve))
        }
        const buffer = Buffer.from(await workbook.xlsx.writeBuffer())
        if (buffer.length > MAX_BYTES) throw new Error('Excel export exceeds the 100 MiB output limit.')
        assertLive()
        checkExport(owner)
        const handle = await open(temporary, 'wx', 0o600)
        created = true
        try { await handle.writeFile(buffer); await handle.sync() } finally { await handle.close() }
        assertLive()
        reportExport(owner, raw.length, raw.length)
        commitExport(owner)
        await rename(temporary, grant.path)
        created = false
        releaseTransferFile(owner, fileToken)
        return { status: 'completed', rows: raw.length, bytes: buffer.length }
    } finally {
        clearTimeout(timer)
        connection.destroy()
        if (created) await unlink(temporary).catch(() => undefined)
    }
}
