import { reviewImport, executeImport, importStatus, cancelImport } from '../database/transfer/import-job'
import type { ImportReviewRequest, ImportExecutionRequest, ImportReviewResult, ImportExecutionResult } from '../../shared/types/import.types'
import { beginExport, endExport, exportStatus, cancelExport, ExportCancelled } from '../database/transfer/export-job'
import { exportXlsx } from '../database/transfer/xlsx-export.engine'
import { exportSql } from '../database/transfer/sql-export.engine'
import { exportJson } from '../database/transfer/json-export.engine'
import { exportCsv } from '../database/transfer/csv-export.engine'
import { BrowserWindow, dialog, ipcMain, type IpcMainInvokeEvent } from 'electron'
import { stat } from 'node:fs/promises'
import { basename, extname } from 'node:path'
import { TRANSFER_FILE_CHANNELS as CHANNELS } from '../../shared/constants/transfer-file.channels'
import type { TransferFormat, CsvExportRequest, CsvExportResult, JsonExportRequest, JsonExportResult, SqlExportRequest, SqlExportResult, XlsxExportRequest, XlsxExportResult } from '../../shared/types/data-transfer.types'
import type { TransferFileResult } from '../../shared/types/transfer-file.types'
import { grantTransferFile, releaseOwnerTransferFiles, releaseTransferFile } from '../database/transfer/transfer-file.registry'

const MAX_IMPORT_BYTES = 100 * 1024 * 1024
const labels: Record<TransferFormat, string> = { csv: 'CSV files', json: 'JSON files', sql: 'SQL files', xlsx: 'Excel workbooks' }
const owners = new Set<number>()
const busy = new Set<number>()
const exporting = new Set<number>()

export function registerTransferFileWindow(window: BrowserWindow): void {
    const contents = window.webContents
    const owner = contents.id
    owners.add(owner)
    contents.on('did-start-navigation', (_event, _url, isInPlace, isMainFrame) => {
        if (isMainFrame && !isInPlace) releaseOwnerTransferFiles(owner)
    })
    contents.once('destroyed', () => {
        cancelImport(owner)
        owners.delete(owner)
        busy.delete(owner)
        releaseOwnerTransferFiles(owner)
    })
}

function getWindow(event: IpcMainInvokeEvent): BrowserWindow {
    const window = BrowserWindow.fromWebContents(event.sender)
    if (!window || window.isDestroyed() || !owners.has(event.sender.id) || !event.senderFrame || event.senderFrame !== event.sender.mainFrame) {
        throw new Error('Invalid file request.')
    }
    return window
}

function validateFormat(value: unknown): TransferFormat {
    if (value !== 'csv' && value !== 'json' && value !== 'sql' && value !== 'xlsx') throw new Error('Unsupported file format.')
    return value
}

function validateExtension(path: string, format: TransferFormat): void {
    if (extname(path).toLowerCase() !== `.${format}`) throw new Error(`Select a .${format} file.`)
}

function defaultName(value: unknown, format: TransferFormat): string {
    if (value !== undefined && (typeof value !== 'string' || value.length > 200)) throw new Error('Invalid suggested filename.')
    const name = typeof value === 'string' ? value.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/^\.+/, '').slice(0, 120) : ''
    const stem = name.replace(/\.[^.]+$/, '') || 'dataforge-export'
    return `${stem}.${format}`
}

async function select(event: IpcMainInvokeEvent, direction: 'import' | 'export', rawFormat: unknown, suggestedName?: unknown): Promise<TransferFileResult> {
    const window = getWindow(event)
    const owner = event.sender.id
    const frame = event.senderFrame
    if (busy.has(owner)) return { status: 'error', message: 'A file dialog is already open.' }
    busy.add(owner)
    try {
        const format = validateFormat(rawFormat)
        const filters = [{ name: labels[format], extensions: [format] }]
        let path: string
        let size: number | undefined
        if (direction === 'import') {
            const result = await dialog.showOpenDialog(window, { title: 'Select import file', properties: ['openFile'], filters })
            if (result.canceled || !result.filePaths[0]) return { status: 'cancelled' }
            path = result.filePaths[0]
            validateExtension(path, format)
            const info = await stat(path)
            if (!info.isFile()) throw new Error('Select a regular file.')
            if (info.size > MAX_IMPORT_BYTES) throw new Error('Import file exceeds the 100 MiB limit.')
            size = info.size
        } else {
            const result = await dialog.showSaveDialog(window, { title: 'Save export file', defaultPath: defaultName(suggestedName, format), filters })
            if (result.canceled || !result.filePath) return { status: 'cancelled' }
            path = result.filePath
            validateExtension(path, format)
        }
        if (window.isDestroyed() || !owners.has(owner) || event.senderFrame !== frame || event.sender.mainFrame !== frame) return { status: 'cancelled' }
        const token = grantTransferFile({ owner, path, direction, format })
        return { status: 'selected', file: { token, name: basename(path), format, ...(size === undefined ? {} : { size }) } }
    } catch (error) {
        // Avoid leaking absolute paths from filesystem errors to the renderer.
        const message = error instanceof Error && !('code' in error) ? error.message : 'Unable to access the selected file.'
        return { status: 'error', message }
    } finally {
        busy.delete(owner)
    }
}

export function registerTransferFileIPC(): void {
    ipcMain.handle(CHANNELS.SELECT_IMPORT, (event, format: unknown) => select(event, 'import', format))
    ipcMain.handle(CHANNELS.SELECT_EXPORT, (event, format: unknown, name: unknown) => select(event, 'export', format, name))
    ipcMain.handle(CHANNELS.EXPORT_CSV, async (event, input: CsvExportRequest): Promise<CsvExportResult> => {
        getWindow(event)
        const owner = event.sender.id
        if (exporting.has(owner)) return { status: 'error', message: 'An export is already running.' }
        exporting.add(owner)
        beginExport(owner)
        try {
            return await exportCsv(owner, input)
        } catch (error) {
            if (error instanceof ExportCancelled) return { status: 'cancelled' }
            return { status: 'error', message: error instanceof Error && !('code' in error) ? error.message : 'CSV export failed. Check the database connection and destination.' }
        } finally { endExport(owner); exporting.delete(owner) }
    })
    ipcMain.handle(CHANNELS.EXPORT_JSON, async (event, input: JsonExportRequest): Promise<JsonExportResult> => {
        getWindow(event)
        const owner = event.sender.id
        if (exporting.has(owner)) return { status: 'error', message: 'An export is already running.' }
        exporting.add(owner)
        beginExport(owner)
        try {
            return await exportJson(owner, input)
        } catch (error) {
            if (error instanceof ExportCancelled) return { status: 'cancelled' }
            return { status: 'error', message: error instanceof Error && !('code' in error) ? error.message : 'JSON export failed. Check the database connection and destination.' }
        } finally { endExport(owner); exporting.delete(owner) }
    })
    ipcMain.handle(CHANNELS.EXPORT_SQL, async (event, input: SqlExportRequest): Promise<SqlExportResult> => {
        getWindow(event)
        const owner = event.sender.id
        if (exporting.has(owner)) return { status: 'error', message: 'An export is already running.' }
        exporting.add(owner)
        beginExport(owner)
        try {
            return await exportSql(owner, input)
        } catch (error) {
            if (error instanceof ExportCancelled) return { status: 'cancelled' }
            return { status: 'error', message: error instanceof Error && !('code' in error) ? error.message : 'SQL export failed. Check the database connection and destination.' }
        } finally { endExport(owner); exporting.delete(owner) }
    })
    ipcMain.handle(CHANNELS.EXPORT_XLSX, async (event, input: XlsxExportRequest): Promise<XlsxExportResult> => {
        getWindow(event)
        const owner = event.sender.id
        if (exporting.has(owner)) return { status: 'error', message: 'An export is already running.' }
        exporting.add(owner)
        beginExport(owner)
        try {
            return await exportXlsx(owner, input)
        } catch (error) {
            if (error instanceof ExportCancelled) return { status: 'cancelled' }
            return { status: 'error', message: error instanceof Error && !('code' in error) ? error.message : 'Excel export failed. Check the database connection and destination.' }
        } finally { endExport(owner); exporting.delete(owner) }
    })
    ipcMain.handle(CHANNELS.EXPORT_STATUS, event => { getWindow(event); return exportStatus(event.sender.id) })
    ipcMain.handle(CHANNELS.EXPORT_CANCEL, event => { getWindow(event); return cancelExport(event.sender.id) })
    ipcMain.handle(CHANNELS.IMPORT_REVIEW, async (event, input: ImportReviewRequest): Promise<ImportReviewResult> => {
        getWindow(event)
        const owner = event.sender.id
        if (busy.has(owner)) return { status: 'error', message: 'Another file operation is running.' }
        busy.add(owner)
        try { return { status: 'completed', preview: await reviewImport(owner,input) } }
        catch (error) { return { status: 'error', message: error instanceof Error && !('code' in error) ? error.message : 'Unable to preview import.' } }
        finally { busy.delete(owner) }
    })
    ipcMain.handle(CHANNELS.IMPORT_EXECUTE, async (event, input: ImportExecutionRequest): Promise<ImportExecutionResult> => {
        getWindow(event)
        try { return await executeImport(event.sender.id,input) }
        catch (error) { return { status: 'error', message: error instanceof Error && !('code' in error) ? error.message : 'Unable to start import.' } }
    })
    ipcMain.handle(CHANNELS.IMPORT_STATUS, event => { getWindow(event); return importStatus(event.sender.id) })
    ipcMain.handle(CHANNELS.IMPORT_CANCEL, event => { getWindow(event); return cancelImport(event.sender.id) })
    ipcMain.handle(CHANNELS.RELEASE, (event, token: unknown) => {
        getWindow(event)
        if (typeof token === 'string' && token.length === 36) releaseTransferFile(event.sender.id, token)
    })
}

export function unregisterTransferFileIPC(): void {
    for (const channel of Object.values(CHANNELS)) ipcMain.removeHandler(channel)
    for (const owner of owners) releaseOwnerTransferFiles(owner)
    owners.clear()
    busy.clear()
}
