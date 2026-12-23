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
}
export function createExportDraft(target: TransferTarget): ExportWizardDraft {
    return { target, format: null, csv: { delimiter: ',', includeHeader: true, nullToken: '', protectFormulas: true }, utf8Bom: true, prettyJson: true, xlsxHeader: true }
}
