import type { TransferFormat } from './data-transfer.types'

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
    release(token: string): Promise<void>
}
