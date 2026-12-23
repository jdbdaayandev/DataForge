import type { TransferFormat, TransferTarget, CsvOptions } from '@shared/types/data-transfer.types'

export const EXPORT_STEPS = ['Format', 'Columns', 'Scope', 'Settings', 'Destination', 'Review'] as const
export type ExportStep = typeof EXPORT_STEPS[number]
export interface ExportWizardDraft {
    target: TransferTarget
    format: TransferFormat | null
    csv: CsvOptions
    utf8Bom: boolean
    prettyJson: boolean
    xlsxHeader: boolean
    columns: string[] | null
    scope: 'all' | 'limit'
    rowLimit: string
}
export function createExportDraft(target: TransferTarget): ExportWizardDraft {
    return { target, format: null, csv: { delimiter: ',', includeHeader: true, nullToken: '', protectFormulas: true }, utf8Bom: true, prettyJson: true, xlsxHeader: true, columns: null, scope: 'all', rowLimit: '1000' }
}

export function validateExportFormat(draft: ExportWizardDraft): string | null {
    if (!draft.format) return 'Select an export format.'
    if (draft.format === 'csv') {
        if (![',', ';', '\t'].includes(draft.csv.delimiter)) return 'Invalid CSV delimiter.'
        if (draft.csv.nullToken.length > 64 || /[\r\n\0]/.test(draft.csv.nullToken)) return 'NULL representation must be at most 64 characters without line breaks or NUL.'
    }
    return null
}
