import type { ImportReviewRequest, ImportReviewResult, ImportExecutionRequest, ImportExecutionResult } from './import.types'
import type { ExportJobStatus, TransferFormat, CsvExportRequest, CsvExportResult, JsonExportRequest, JsonExportResult, SqlExportRequest, SqlExportResult, XlsxExportRequest, XlsxExportResult } from './data-transfer.types'

export interface TransferFileSelection {
    token: string
    name: string
    format: TransferFormat
    size?: number
}

export type TransferFileResult =
    | { status: 'selected'; file: TransferFileSelection }
    | { status: 'cancelled' }
    | { status: 'error'; message: string }

export interface TransferFileAPI {
    selectImport(format: TransferFormat): Promise<TransferFileResult>
    selectExport(format: TransferFormat, suggestedName?: string): Promise<TransferFileResult>
    exportCsv(input: CsvExportRequest): Promise<CsvExportResult>
    exportJson(input: JsonExportRequest): Promise<JsonExportResult>
    exportSql(input: SqlExportRequest): Promise<SqlExportResult>
    exportXlsx(input: XlsxExportRequest): Promise<XlsxExportResult>
    exportStatus(): Promise<ExportJobStatus | null>
    cancelExport(): Promise<boolean>
    reviewImport(input: ImportReviewRequest): Promise<ImportReviewResult>
    executeImport(input: ImportExecutionRequest): Promise<ImportExecutionResult>
    importStatus(): Promise<ExportJobStatus | null>
    cancelImport(): Promise<boolean>
    release(token: string): Promise<void>
}
