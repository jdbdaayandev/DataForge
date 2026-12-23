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
