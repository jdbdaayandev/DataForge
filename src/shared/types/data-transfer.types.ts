import type { TableReference, DatabaseValue } from './database.types'

export type TransferFormat = 'csv' | 'json' | 'sql' | 'xlsx'
export type TransferDirection = 'import' | 'export'
export interface TransferTarget {
    connectionId: string
    expectedConnectedAt: number
    table: TableReference
}
export interface CsvOptions {
    delimiter: ',' | ';' | '\t'
    includeHeader: boolean
    nullToken: string
    protectFormulas: boolean
}
export interface CsvExportInput {
    columns: string[]
    rows: DatabaseValue[][]
    options: CsvOptions
}
export interface CsvPreview {
    columns: string[]
    rows: string[][]
    truncated: boolean
}
export interface ImportColumnMapping {
    sourceIndex: number
    targetColumn: string
}
export interface TransferProgress {
    jobId: string
    direction: TransferDirection
    status: 'queued' | 'running' | 'completed' | 'failed' | 'cancelled'
    processedRows: number
    totalRows?: number
    message?: string
}

export interface ExportSelection {
    columns?: string[]
    rowLimit?: number
}
export interface ExportJobStatus {
    processedRows: number
    totalRows?: number
    stage: string
    cancellable: boolean
}

export interface CsvExportRequest extends ExportSelection {
    target: TransferTarget
    fileToken: string
    options: CsvOptions
    utf8Bom: boolean
}

export type CsvExportResult =
    | { status: 'completed'; rows: number; bytes: number }
    | { status: 'error'; message: string }
    | { status: 'cancelled' }

export interface JsonExportRequest extends ExportSelection {
    target: TransferTarget
    fileToken: string
    pretty: boolean
}

export type JsonExportResult = CsvExportResult

export interface SqlExportRequest extends ExportSelection {
    target: TransferTarget
    fileToken: string
}

export type SqlExportResult = CsvExportResult

export interface XlsxExportRequest extends ExportSelection {
    target: TransferTarget
    fileToken: string
    includeHeader: boolean
}

export type XlsxExportResult = CsvExportResult
