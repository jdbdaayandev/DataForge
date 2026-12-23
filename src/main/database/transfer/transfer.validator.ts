import type { ImportColumnMapping, TransferTarget } from '../../../shared/types/data-transfer.types'

export function validateTransferTarget(target: TransferTarget): void {
    const validName = (value: unknown): boolean => typeof value === 'string' && value.trim().length > 0 && !value.includes('\0') && value.length <= 256
    if (!target || !validName(target.connectionId) || !Number.isSafeInteger(target.expectedConnectedAt) || target.expectedConnectedAt <= 0 || !target.table || !validName(target.table.databaseName) || !validName(target.table.tableName) || (target.table.schemaName !== undefined && !validName(target.table.schemaName))) throw new Error('Invalid transfer target')
}

export function validateImportMapping(mapping: ImportColumnMapping[], sourceWidth: number, allowedColumns: readonly string[]): void {
    if (!Number.isSafeInteger(sourceWidth) || sourceWidth < 1 || !Array.isArray(mapping) || !mapping.length) throw new Error('Import requires column mappings')
    const used = new Set<string>()
    for (const item of mapping) {
        if (!item || !Number.isSafeInteger(item.sourceIndex) || item.sourceIndex < 0 || item.sourceIndex >= sourceWidth || !allowedColumns.includes(item.targetColumn) || used.has(item.targetColumn)) throw new Error('Invalid or duplicate import column mapping')
        used.add(item.targetColumn)
    }
}
