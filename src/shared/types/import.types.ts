import type { TransferTarget, ImportColumnMapping } from './data-transfer.types'

export type ImportFormat = 'csv' | 'json' | 'xlsx'
export interface ImportSource { fileToken: string; format: ImportFormat }
export interface ImportPreviewRequest extends ImportSource { rowLimit?: number }
export type ImportCell = string | number | boolean | null
export interface ImportPreview { columns: string[]; rows: ImportCell[][]; truncated: boolean }
export interface ImportPlan extends ImportSource {
    target: TransferTarget
    mapping: ImportColumnMapping[]
    conflictPolicy: 'abort'
}
export type ImportPreviewResult = { status: 'completed'; preview: ImportPreview } | { status: 'error'; message: string }
export interface ImportOptions { delimiter?: ',' | ';' | '\t'; headers?: boolean }
export interface ImportReviewRequest extends ImportSource { options?: ImportOptions }
export interface ImportReview extends ImportPreview { totalRows: number; digest: string }
export type ImportReviewResult = { status: 'completed'; preview: ImportReview } | { status: 'error'; message: string }
export interface ImportExecutionRequest extends ImportPlan { options?: ImportOptions; digest: string; confirmed: true }
export type ImportExecutionResult = { status: 'completed'; rows: number } | { status: 'cancelled' } | { status: 'error' | 'unknown'; message: string }
